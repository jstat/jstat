'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const Module = require('node:module');
const os = require('node:os');
const path = require('node:path');

const helpers = require('./helpers.js');
const {
  jStat,
  isV2,
  assertApproxEqual,
  assertApproxDeepEqual,
  assertRelativeEqual,
  createSeededRandom,
  withSeededRandom,
  deferred,
  v1Test,
  v2Test,
} = helpers;

const {
  createV1TestDecision,
  evaluateV2Spec,
  matchesExpectedFailure,
  validateV2Spec,
} = require('./helpers-gate.js');

const EXPECTED_EXPORTS = [
  'assertApproxDeepEqual',
  'assertApproxEqual',
  'assertRelativeEqual',
  'createSeededRandom',
  'deferred',
  'isV2',
  'jStat',
  'v1Test',
  'v2Test',
  'withSeededRandom',
];

function reloadHelpersWithEnv(envOverrides) {
  const helpersPath = require.resolve('./helpers.js');
  const prevCacheEntry = require.cache[helpersPath];
  const prevEnv = {
    JSTAT_TEST_TARGET: process.env.JSTAT_TEST_TARGET,
    JSTAT_TEST_CONTRACT: process.env.JSTAT_TEST_CONTRACT,
  };

  try {
    for (const [key, value] of Object.entries(envOverrides)) {
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
    delete require.cache[helpersPath];
    return require(helpersPath);
  } finally {
    for (const [key, value] of Object.entries(prevEnv)) {
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
    if (prevCacheEntry) {
      require.cache[helpersPath] = prevCacheEntry;
    } else {
      delete require.cache[helpersPath];
    }
  }
}

function loadWithStubbedNodeTest(modulePath, envOverrides) {
  const resolved = require.resolve(modulePath);
  const helpersPath = require.resolve('./helpers.js');
  const keys = [...new Set([resolved, helpersPath])];
  const prevCache = new Map();
  for (const key of keys) {
    if (Object.prototype.hasOwnProperty.call(require.cache, key)) {
      prevCache.set(key, require.cache[key]);
    }
    delete require.cache[key];
  }

  const prevEnv = {
    JSTAT_TEST_TARGET: process.env.JSTAT_TEST_TARGET,
    JSTAT_TEST_CONTRACT: process.env.JSTAT_TEST_CONTRACT,
  };
  const registered = [];
  const stubTest = (name, optsOrFn, maybeFn) => {
    const hasOpts = typeof optsOrFn === 'object' && optsOrFn !== null;
    const options = hasOpts ? optsOrFn : {};
    const fn = hasOpts ? maybeFn : optsOrFn;
    const entry = { name, options, fn };
    registered.push(entry);
    return entry;
  };
  const stubDescribe = (_name, fn) => {
    fn();
  };

  const origLoad = Module._load;
  try {
    for (const [key, value] of Object.entries(envOverrides || {})) {
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
    Module._load = function patchedLoad(request, parent, isMain) {
      if (request === 'node:test') {
        return { test: stubTest, describe: stubDescribe };
      }
      return origLoad.call(this, request, parent, isMain);
    };
    const exportsObj = require(resolved);
    return { exportsObj, registered };
  } finally {
    Module._load = origLoad;
    for (const [key, value] of Object.entries(prevEnv)) {
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
    for (const key of keys) {
      if (prevCache.has(key)) {
        require.cache[key] = prevCache.get(key);
      } else {
        delete require.cache[key];
      }
    }
  }
}

describe('test/helpers.js export contract & target loading', () => {
  test('exports literally the 10 contract keys and does not pollute global.jStat', () => {
    assert.deepEqual(Object.keys(helpers).sort(), EXPECTED_EXPORTS);
    assert.equal(global.jStat, undefined);
  });

  test('loads default dist/jstat.js and reflects JSTAT_TEST_CONTRACT', () => {
    assert.equal(typeof jStat, 'function');
    assert.equal(jStat.jStat, jStat);
    assert.equal(typeof jStat.mean, 'function');
    assert.equal(typeof jStat.poisson.sampleLarge, 'function');
    assert.equal(isV2, process.env.JSTAT_TEST_CONTRACT === 'v2');
  });

  test('JSTAT_TEST_TARGET resolves relative to process.cwd() and supports default export unwrapping', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'jstat-helpers-target-'));
    try {
      const fnModule = path.join(tmpDir, 'callable-target.js');
      fs.writeFileSync(
        fnModule,
        'function fakeJStat() { return "callable"; }\nfakeJStat.marker = "direct";\nmodule.exports = fakeJStat;\n'
      );
      const relFnPath = path.relative(process.cwd(), fnModule);
      const loadedDirect = reloadHelpersWithEnv({ JSTAT_TEST_TARGET: relFnPath });
      assert.equal(typeof loadedDirect.jStat, 'function');
      assert.equal(loadedDirect.jStat.marker, 'direct');

      const defaultModule = path.join(tmpDir, 'default-target.js');
      fs.writeFileSync(
        defaultModule,
        'function esmDefault() { return "esm"; }\nesmDefault.marker = "unwrapped";\nmodule.exports = { default: esmDefault };\n'
      );
      const relDefaultPath = path.relative(process.cwd(), defaultModule);
      const loadedDefault = reloadHelpersWithEnv({ JSTAT_TEST_TARGET: relDefaultPath });
      assert.equal(typeof loadedDefault.jStat, 'function');
      assert.equal(loadedDefault.jStat.marker, 'unwrapped');

      const missingPath = path.join(tmpDir, 'does-not-exist.js');
      assert.throws(
        () => reloadHelpersWithEnv({ JSTAT_TEST_TARGET: missingPath }),
        { code: 'MODULE_NOT_FOUND' }
      );
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  test('isV2 is true only when JSTAT_TEST_CONTRACT is exactly "v2"', () => {
    assert.equal(reloadHelpersWithEnv({ JSTAT_TEST_CONTRACT: undefined }).isV2, false);
    assert.equal(reloadHelpersWithEnv({ JSTAT_TEST_CONTRACT: '' }).isV2, false);
    assert.equal(reloadHelpersWithEnv({ JSTAT_TEST_CONTRACT: '1x' }).isV2, false);
    assert.equal(reloadHelpersWithEnv({ JSTAT_TEST_CONTRACT: 'V2' }).isV2, false);
    assert.equal(reloadHelpersWithEnv({ JSTAT_TEST_CONTRACT: 'v2' }).isV2, true);
  });
});

describe('assertApproxEqual', () => {
  test('passes for matching numbers within tolerance and IEEE special values', () => {
    assertApproxEqual(1, 1);
    assertApproxEqual(1 + 5e-8, 1);
    assertApproxEqual(1.25, 1.0, 0.25);
    assertApproxEqual(1.05, 1.0, 0.1);
    assertApproxEqual(2, 2, 0);
    assertApproxEqual(-0, 0, 0);
    assertApproxEqual(NaN, NaN);
    assertApproxEqual(Infinity, Infinity);
    assertApproxEqual(-Infinity, -Infinity);
  });

  test('fails on out-of-tolerance values, non-numbers, NaN/Infinity mismatches, and overflow', () => {
    assert.throws(() => assertApproxEqual(1 + 2e-7, 1), assert.AssertionError);
    assert.throws(() => assertApproxEqual(1.2, 1.0, 0.1, 'custom label'), (err) => {
      assert.ok(err instanceof assert.AssertionError);
      assert.match(err.message, /custom label/);
      return true;
    });

    for (const bad of ['1', null, undefined, true, {}, []]) {
      assert.throws(() => assertApproxEqual(bad, 1), assert.AssertionError);
      assert.throws(() => assertApproxEqual(1, bad), assert.AssertionError);
    }

    assert.throws(() => assertApproxEqual(NaN, 0), assert.AssertionError);
    assert.throws(() => assertApproxEqual(0, NaN), assert.AssertionError);
    assert.throws(() => assertApproxEqual(NaN, Infinity), assert.AssertionError);
    assert.throws(() => assertApproxEqual(Infinity, -Infinity), assert.AssertionError);
    assert.throws(() => assertApproxEqual(Infinity, 1), assert.AssertionError);
    assert.throws(() => assertApproxEqual(-Infinity, 1), assert.AssertionError);
    assert.throws(() => assertApproxEqual(1e308, -1e308, 1e-7), assert.AssertionError);
  });

  test('rejects invalid tolerance arguments', () => {
    for (const badTol of [-1e-7, NaN, Infinity, '1e-7', null]) {
      assert.throws(() => assertApproxEqual(1, 1, badTol), RangeError);
    }
  });
});

describe('assertApproxDeepEqual', () => {
  test('passes for nested arrays, empty arrays, IEEE specials, and top-level scalars', () => {
    assertApproxDeepEqual([], []);
    assertApproxDeepEqual([[]], [[]]);
    assertApproxDeepEqual([1, 2, 3], [1 + 1e-8, 2 - 1e-8, 3]);
    assertApproxDeepEqual(
      [
        [1, NaN],
        [Infinity, -Infinity],
      ],
      [
        [1 + 1e-9, NaN],
        [Infinity, -Infinity],
      ]
    );
    assertApproxDeepEqual([[[1.04]]], [[[1.0]]], 0.05);
    assertApproxDeepEqual(3.14, 3.14000001);
  });

  test('fails on element mismatch with index path, length mismatch, non-arrays, and sparse holes', () => {
    assert.throws(
      () =>
        assertApproxDeepEqual(
          [
            [1, 2],
            [3.5, 4],
          ],
          [
            [1, 2],
            [3, 4],
          ],
          1e-7,
          'matrix check'
        ),
      (err) => {
        assert.ok(err instanceof assert.AssertionError);
        assert.match(err.message, /matrix check/);
        assert.match(err.message, /\[1\]\[0\]/);
        return true;
      }
    );

    assert.throws(() => assertApproxDeepEqual([1, 2], [1, 2, 3]), assert.AssertionError);
    assert.throws(() => assertApproxDeepEqual([[1], [2, 3]], [[1], [2]]), assert.AssertionError);
    assert.throws(() => assertApproxDeepEqual([1], 1), assert.AssertionError);
    assert.throws(() => assertApproxDeepEqual(1, [1]), assert.AssertionError);
    assert.throws(() => assertApproxDeepEqual({ 0: 1, length: 1 }, [1]), assert.AssertionError);
    assert.throws(() => assertApproxDeepEqual(jStat([1, 2]), [1, 2]), assert.AssertionError);
    assert.throws(() => assertApproxDeepEqual(['1'], [1]), assert.AssertionError);
    assert.throws(() => assertApproxDeepEqual([undefined], [undefined]), assert.AssertionError);

    // eslint-disable-next-line no-sparse-arrays
    const sparse = [1, , 3];
    assert.throws(() => assertApproxDeepEqual(sparse, [1, 2, 3]), assert.AssertionError);
    assert.throws(() => assertApproxDeepEqual([1], [1], -1), RangeError);
  });
});

describe('assertRelativeEqual', () => {
  test('passes within relative tolerance across scales and for exact zero and specials', () => {
    assertRelativeEqual(1, 1);
    assertRelativeEqual(1e12 * (1 + 5e-11), 1e12);
    assertRelativeEqual(1e-12 * (1 - 5e-11), 1e-12);
    assertRelativeEqual(-100 * (1 + 5e-11), -100);
    assertRelativeEqual(0, 0);
    assertRelativeEqual(-0, 0);
    assertRelativeEqual(105, 100, 0.05);
    assertRelativeEqual(NaN, NaN);
    assertRelativeEqual(Infinity, Infinity);
    assertRelativeEqual(-Infinity, -Infinity);
    assertRelativeEqual(1e308, -1e308, 2);
  });

  test('requires exact 0 when expected is 0 and rejects mismatches or invalid inputs', () => {
    assert.throws(() => assertRelativeEqual(Number.MIN_VALUE, 0), assert.AssertionError);
    assert.throws(() => assertRelativeEqual(1e-15, 0, 1), assert.AssertionError);
    assert.throws(() => assertRelativeEqual(1e12 * (1 + 2e-10), 1e12), assert.AssertionError);
    assert.throws(() => assertRelativeEqual(1e-12 * (1 + 2e-10), 1e-12), assert.AssertionError);
    assert.throws(() => assertRelativeEqual(1.1, 1.0, 0.01, 'rel msg'), (err) => {
      assert.ok(err instanceof assert.AssertionError);
      assert.match(err.message, /rel msg/);
      return true;
    });

    for (const bad of ['1', null, undefined, true, {}]) {
      assert.throws(() => assertRelativeEqual(bad, 1), assert.AssertionError);
      assert.throws(() => assertRelativeEqual(1, bad), assert.AssertionError);
    }

    assert.throws(() => assertRelativeEqual(NaN, 1), assert.AssertionError);
    assert.throws(() => assertRelativeEqual(Infinity, -Infinity), assert.AssertionError);
    assert.throws(() => assertRelativeEqual(Infinity, 1), assert.AssertionError);
    assert.throws(() => assertRelativeEqual(1e308, -1e308, 1e-10), assert.AssertionError);
    assert.throws(() => assertRelativeEqual(1e308, -1e308, 2 - 1e-12), assert.AssertionError);
    assert.throws(() => assertRelativeEqual(1, 1, -1e-10), RangeError);
    assert.throws(() => assertRelativeEqual(1, 1, NaN), RangeError);
  });
});

describe('createSeededRandom', () => {
  test('produces deterministic sequences in [0, 1) for numeric and string seeds', () => {
    const rngA = createSeededRandom(42);
    const rngB = createSeededRandom(42);
    const seqA = [];
    const seqB = [];
    for (let i = 0; i < 1000; i += 1) {
      const a = rngA();
      const b = rngB();
      assert.equal(typeof a, 'number');
      assert.ok(Number.isFinite(a) && a >= 0 && a < 1);
      assert.equal(a, b);
      seqA.push(a);
      seqB.push(b);
    }
    assert.ok(new Set(seqA).size > 900);

    const strA = createSeededRandom('jstat-seed');
    const strB = createSeededRandom('jstat-seed');
    const strC = createSeededRandom('other-seed');
    const valsA = Array.from({ length: 10 }, () => strA());
    const valsB = Array.from({ length: 10 }, () => strB());
    const valsC = Array.from({ length: 10 }, () => strC());
    assert.deepEqual(valsA, valsB);
    assert.notDeepEqual(valsA, valsC);

    const zeroRng = createSeededRandom(0);
    const oneRng = createSeededRandom(1);
    const zeroSeq = Array.from({ length: 10 }, () => zeroRng());
    const oneSeq = Array.from({ length: 10 }, () => oneRng());
    assert.ok(new Set(zeroSeq).size > 5);
    assert.notDeepEqual(zeroSeq, oneSeq);
  });

  test('rejects invalid seed values', () => {
    for (const bad of [undefined, null, NaN, Infinity, -Infinity, {}, []]) {
      assert.throws(() => createSeededRandom(bad), TypeError);
    }
  });
});

describe('withSeededRandom', () => {
  test('seeds both jStat._random_fn and Math.random deterministically and restores both', () => {
    const origMathRandom = Math.random;
    const origJStatRandom = jStat._random_fn;

    const first = withSeededRandom(12345, (rng) => {
      assert.equal(Math.random, rng);
      assert.equal(jStat._random_fn, rng);
      return {
        normal: jStat.normal.sample(0, 1),
        matrix: jStat.rand(2, 2),
        poissonLarge: jStat.poisson.sampleLarge(100),
      };
    });

    assert.equal(Math.random, origMathRandom);
    assert.equal(jStat._random_fn, origJStatRandom);

    const second = withSeededRandom(12345, () => ({
      normal: jStat.normal.sample(0, 1),
      matrix: jStat.rand(2, 2),
      poissonLarge: jStat.poisson.sampleLarge(100),
    }));

    assert.deepEqual(first, second);
    assert.equal(Math.random, origMathRandom);
    assert.equal(jStat._random_fn, origJStatRandom);
  });

  test('restores both random sources after throw, internal mutation, or nested calls', () => {
    const origMathRandom = Math.random;
    const origJStatRandom = jStat._random_fn;

    assert.throws(
      () =>
        withSeededRandom(7, () => {
          Math.random = () => 0.123;
          jStat.setRandom(() => 0.456);
          throw new Error('boom inside seeded block');
        }),
      /boom inside seeded block/
    );

    assert.equal(Math.random, origMathRandom);
    assert.equal(jStat._random_fn, origJStatRandom);

    withSeededRandom(10, (outerRng) => {
      const innerVal = withSeededRandom(20, (innerRng) => {
        assert.equal(Math.random, innerRng);
        assert.equal(jStat._random_fn, innerRng);
        return Math.random();
      });
      assert.equal(typeof innerVal, 'number');
      assert.equal(Math.random, outerRng);
      assert.equal(jStat._random_fn, outerRng);
    });

    assert.equal(Math.random, origMathRandom);
    assert.equal(jStat._random_fn, origJStatRandom);
  });

  test('rejects non-function and async/thenable callbacks while restoring globals', () => {
    const origMathRandom = Math.random;
    const origJStatRandom = jStat._random_fn;

    assert.throws(() => withSeededRandom(1, 'not-a-fn'), TypeError);
    assert.throws(() => withSeededRandom(1, async () => 1), TypeError);
    assert.throws(() => withSeededRandom(1, () => Promise.resolve(1)), TypeError);

    assert.equal(Math.random, origMathRandom);
    assert.equal(jStat._random_fn, origJStatRandom);
  });

  test('falls back to direct jStat._random_fn assignment when setRandom is absent', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'jstat-helpers-fallback-'));
    const origMathRandom = Math.random;
    try {
      const targetFile = path.join(tmpDir, 'no-setrandom-target.js');
      fs.writeFileSync(
        targetFile,
        [
          'function fakeJStat() { return []; }',
          'function prevRandom() { return 0.99; }',
          'fakeJStat._random_fn = prevRandom;',
          'fakeJStat.initialRandom = prevRandom;',
          'module.exports = fakeJStat;',
          '',
        ].join('\n')
      );

      const relTarget = path.relative(process.cwd(), targetFile);
      const reloaded = reloadHelpersWithEnv({ JSTAT_TEST_TARGET: relTarget });
      const origTargetRandom = reloaded.jStat.initialRandom;

      assert.equal(reloaded.jStat.setRandom, undefined);
      assert.equal(reloaded.jStat._random_fn, origTargetRandom);

      const drawn = reloaded.withSeededRandom(42, (rng) => {
        assert.equal(Math.random, rng);
        assert.equal(reloaded.jStat._random_fn, rng);
        return reloaded.jStat._random_fn();
      });

      assert.equal(drawn, createSeededRandom(42)());
      assert.equal(Math.random, origMathRandom);
      assert.equal(reloaded.jStat._random_fn, origTargetRandom);

      assert.throws(
        () =>
          reloaded.withSeededRandom(42, (rng) => {
            assert.equal(Math.random, rng);
            assert.equal(reloaded.jStat._random_fn, rng);
            throw new Error('fallback failure');
          }),
        /fallback failure/
      );

      assert.equal(Math.random, origMathRandom);
      assert.equal(reloaded.jStat._random_fn, origTargetRandom);
    } finally {
      Math.random = origMathRandom;
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});

describe('deferred', () => {
  test('resolves { value, context } with plain callback accepted by 1.x isFunction', async () => {
    const vec = jStat([1, 2, 3]);
    let cbRecognized = false;
    const meanRes = await deferred((cb) => {
      cbRecognized = jStat.utils.isFunction(cb);
      vec.mean(cb);
    });
    assert.equal(cbRecognized, true);
    assert.equal(meanRes.value, 2);
    assert.equal(meanRes.context, vec);

    const mat = jStat([
      [1, 2],
      [3, 4],
    ]);
    const transRes = await deferred((cb) => mat.transpose(cb));
    assert.deepEqual(transRes.value.toArray(), [
      [1, 3],
      [2, 4],
    ]);
    assert.equal(transRes.context, mat);

    const linalgInst = jStat([[1, 2]]);
    const addRes = await deferred((cb) => linalgInst.add(10, cb));
    assert.deepEqual(addRes.value.toArray(), [11, 12]);
    assert.equal(addRes.context, linalgInst);

    const syncCtx = { tag: 'sync' };
    const syncRes = await deferred((cb) => cb.call(syncCtx, 99));
    assert.equal(syncRes.value, 99);
    assert.equal(syncRes.context, syncCtx);
  });

  test('rejects invalid start, synchronous throws, and rejected promises', async () => {
    await assert.rejects(() => deferred(null), TypeError);
    await assert.rejects(
      () =>
        deferred(() => {
          throw new Error('sync start failure');
        }),
      /sync start failure/
    );
    await assert.rejects(
      () => deferred(() => Promise.reject(new Error('async start failure'))),
      /async start failure/
    );
  });
});

describe('v1Test and v2Test live registration and pure gate logic', () => {
  v1Test('v1Test executes on 1.x and skips with reason on v2', () => {
    assert.equal(isV2, false);
  });

  v2Test({
    id: 'HELPERS-LIVE-ASSERTION',
    title: 'live v2Test expect-failure with assertion works across 1.x and v2',
    on1x: 'expect-failure',
    failsWith: 'assertion',
    run(api) {
      assert.equal(api, jStat);
      assert.equal(isV2, true);
    },
  });

  v2Test({
    id: 'HELPERS-LIVE-REGEX',
    title: 'live v2Test expect-failure with regex works across 1.x and v2',
    on1x: 'expect-failure',
    failsWith: /expected 1x error/,
    run(api) {
      assert.equal(api, jStat);
      if (!isV2) {
        throw new Error('expected 1x error');
      }
    },
  });

  v2Test({
    id: 'HELPERS-LIVE-SKIP',
    title: 'live v2Test skip works on 1.x and runs on v2',
    on1x: 'skip',
    reason: 'verifying skip behavior on 1.x',
    run(api) {
      assert.equal(api, jStat);
      assert.equal(isV2, true);
    },
  });

  test('createV1TestDecision handles 1.x, v2, and invalid arguments', () => {
    assert.deepEqual(createV1TestDecision('case', () => {}, false), { skip: false });
    const v2Decision = createV1TestDecision('case', () => {}, true);
    assert.equal(typeof v2Decision.skip, 'string');
    assert.ok(v2Decision.skip.length > 0);
    assert.throws(() => createV1TestDecision('', () => {}, false), TypeError);
    assert.throws(() => createV1TestDecision('case', null, false), TypeError);
  });

  test('validateV2Spec and v2Test reject malformed specs synchronously', () => {
    const base = {
      id: 'V2-1',
      title: 'valid title',
      on1x: 'expect-failure',
      failsWith: 'assertion',
      run() {},
    };
    validateV2Spec(base);

    const invalidSpecs = [
      null,
      [],
      { ...base, id: '' },
      { ...base, id: '   ' },
      { ...base, title: '' },
      { ...base, run: null },
      { ...base, on1x: 'pass' },
      { ...base, failsWith: 'other' },
      { ...base, failsWith: null },
      { id: 'V2-2', title: 'skip missing reason', on1x: 'skip', run() {} },
      { id: 'V2-3', title: 'skip blank reason', on1x: 'skip', reason: '  ', run() {} },
    ];
    for (const bad of invalidSpecs) {
      assert.throws(() => validateV2Spec(bad), TypeError);
      assert.throws(() => v2Test(bad), TypeError);
    }
  });

  test('evaluateV2Spec handles all v2 and 1.x pass, skip, and stale-gate failure outcomes', async () => {
    const fakeApi = { answer: 42 };

    // v2: passes when run passes, fails with original error when run throws/rejects
    const v2Pass = await evaluateV2Spec(
      {
        id: 'V2-PASS',
        title: 'passes on v2',
        on1x: 'expect-failure',
        failsWith: 'assertion',
        run(api) {
          assert.equal(api, fakeApi);
        },
      },
      { isV2: true, api: fakeApi }
    );
    assert.equal(v2Pass.outcome, 'pass');

    const origErr = new Error('real v2 regression');
    const v2Fail = await evaluateV2Spec(
      {
        id: 'V2-FAIL',
        title: 'fails on v2',
        on1x: 'expect-failure',
        failsWith: 'assertion',
        async run() {
          throw origErr;
        },
      },
      { isV2: true, api: fakeApi }
    );
    assert.equal(v2Fail.outcome, 'fail');
    assert.equal(v2Fail.stale, false);
    assert.equal(v2Fail.error, origErr);

    // v2 still runs specs that skip on 1.x
    let skipSpecRanOnV2 = false;
    const v2RanSkip = await evaluateV2Spec(
      {
        id: 'V2-SKIP-RUNS',
        title: 'skip spec runs on v2',
        on1x: 'skip',
        reason: 'cannot finish on 1.x',
        run(api) {
          assert.equal(api, fakeApi);
          skipSpecRanOnV2 = true;
        },
      },
      { isV2: true, api: fakeApi }
    );
    assert.equal(v2RanSkip.outcome, 'pass');
    assert.equal(skipSpecRanOnV2, true);

    // 1.x skip: skips without invoking run
    let skipSpecRanOn1x = false;
    const v1Skip = await evaluateV2Spec(
      {
        id: 'V1-SKIP',
        title: 'skips on 1.x',
        on1x: 'skip',
        reason: 'O(n!) hangs on 1.x',
        run() {
          skipSpecRanOn1x = true;
        },
      },
      { isV2: false, api: fakeApi }
    );
    assert.deepEqual(v1Skip, {
      outcome: 'skip',
      name: '[V1-SKIP] skips on 1.x',
      reason: 'O(n!) hangs on 1.x',
    });
    assert.equal(skipSpecRanOn1x, false);

    // 1.x expect-failure with 'assertion'
    const v1AssertPass = await evaluateV2Spec(
      {
        id: 'V1-ASSERT-OK',
        title: 'fails with AssertionError',
        on1x: 'expect-failure',
        failsWith: 'assertion',
        run() {
          assert.equal(1, 2);
        },
      },
      { isV2: false, api: fakeApi }
    );
    assert.equal(v1AssertPass.outcome, 'pass');

    const v1StalePass = await evaluateV2Spec(
      {
        id: 'V1-STALE-PASS',
        title: 'unexpectedly passes on 1.x',
        on1x: 'expect-failure',
        failsWith: 'assertion',
        run() {},
      },
      { isV2: false, api: fakeApi }
    );
    assert.equal(v1StalePass.outcome, 'fail');
    assert.equal(v1StalePass.stale, true);
    assert.ok(v1StalePass.error instanceof assert.AssertionError);
    assert.match(v1StalePass.error.message, /Stale v2Test gate \[V1-STALE-PASS\]/);

    const wrongErr = new TypeError('wrong kind');
    const v1WrongKind = await evaluateV2Spec(
      {
        id: 'V1-WRONG-KIND',
        title: 'throws TypeError instead of AssertionError',
        on1x: 'expect-failure',
        failsWith: 'assertion',
        run() {
          throw wrongErr;
        },
      },
      { isV2: false, api: fakeApi }
    );
    assert.equal(v1WrongKind.outcome, 'fail');
    assert.equal(v1WrongKind.stale, true);
    assert.ok(v1WrongKind.error instanceof assert.AssertionError);
    assert.match(v1WrongKind.error.message, /Stale v2Test gate \[V1-WRONG-KIND\]/);
    assert.match(v1WrongKind.error.message, /TypeError: wrong kind/);
    assert.equal(v1WrongKind.error.cause, wrongErr);

    // 1.x expect-failure with RegExp (message match, String(err) match, /g flag repeatability, mismatch, async)
    const statefulRe = /not implemented/gi;
    for (let i = 0; i < 2; i += 1) {
      const res = await evaluateV2Spec(
        {
          id: 'V1-REGEX-OK',
          title: 'matches stateful regex repeatedly',
          on1x: 'expect-failure',
          failsWith: statefulRe,
          async run() {
            throw new Error('Method Not Implemented');
          },
        },
        { isV2: false, api: fakeApi }
      );
      assert.equal(res.outcome, 'pass');
    }

    assert.equal(matchesExpectedFailure(new TypeError('bad arg'), /^TypeError: bad arg$/), true);
    assert.equal(matchesExpectedFailure(new TypeError('bad arg'), /^bad arg$/), true);
    assert.equal(matchesExpectedFailure('raw boom', /raw boom/), true);
    assert.equal(matchesExpectedFailure(new Error('other'), 'invalid-matcher'), false);

    const v1RegexMismatch = await evaluateV2Spec(
      {
        id: 'V1-REGEX-MISMATCH',
        title: 'regex does not match',
        on1x: 'expect-failure',
        failsWith: /expected failure/,
        run() {
          throw new Error('different failure');
        },
      },
      { isV2: false, api: fakeApi }
    );
    assert.equal(v1RegexMismatch.outcome, 'fail');
    assert.equal(v1RegexMismatch.stale, true);
    assert.ok(v1RegexMismatch.error instanceof assert.AssertionError);
    assert.match(v1RegexMismatch.error.message, /Stale v2Test gate \[V1-REGEX-MISMATCH\]/);

    const v1RegexStalePass = await evaluateV2Spec(
      {
        id: 'V1-REGEX-STALE',
        title: 'regex gate passed unexpectedly',
        on1x: 'expect-failure',
        failsWith: /expected failure/,
        run() {},
      },
      { isV2: false, api: fakeApi }
    );
    assert.equal(v1RegexStalePass.outcome, 'fail');
    assert.equal(v1RegexStalePass.stale, true);
    assert.match(v1RegexStalePass.error.message, /Stale v2Test gate \[V1-REGEX-STALE\]/);
  });

  test('v2Test registered callback rejects on 1.x stale gates and propagates original v2 errors', async () => {
    const stub1x = loadWithStubbedNodeTest('./helpers.js', { JSTAT_TEST_CONTRACT: undefined });
    stub1x.exportsObj.v2Test({
      id: 'CR2-STALE-PASS',
      title: 'unexpectedly passes on 1.x',
      on1x: 'expect-failure',
      failsWith: 'assertion',
      run() {},
    });
    const wrongErr = new TypeError('unexpected non-assertion error');
    stub1x.exportsObj.v2Test({
      id: 'CR2-WRONG-ERR',
      title: 'fails with wrong error kind on 1.x',
      on1x: 'expect-failure',
      failsWith: 'assertion',
      run() {
        throw wrongErr;
      },
    });
    stub1x.exportsObj.v2Test({
      id: 'CR2-SKIP-1X',
      title: 'skips on 1.x',
      on1x: 'skip',
      reason: 'cannot finish on 1.x',
      run() {
        throw new Error('must not run on 1.x');
      },
    });

    assert.equal(stub1x.registered.length, 3);
    await assert.rejects(
      () => stub1x.registered[0].fn(),
      (err) => err instanceof assert.AssertionError && /Stale v2Test gate \[CR2-STALE-PASS\]/.test(err.message)
    );
    await assert.rejects(
      () => stub1x.registered[1].fn(),
      (err) =>
        err instanceof assert.AssertionError &&
        /Stale v2Test gate \[CR2-WRONG-ERR\]/.test(err.message) &&
        err.cause === wrongErr
    );
    assert.equal(stub1x.registered[2].options.skip, 'cannot finish on 1.x');

    const stubV2 = loadWithStubbedNodeTest('./helpers.js', { JSTAT_TEST_CONTRACT: 'v2' });
    const origV2Err = new Error('original v2 failure');
    stubV2.exportsObj.v2Test({
      id: 'CR2-V2-FAIL',
      title: 'fails on v2',
      on1x: 'expect-failure',
      failsWith: 'assertion',
      run() {
        throw origV2Err;
      },
    });
    stubV2.exportsObj.v1Test('v1-only skipped on v2', () => {
      throw new Error('must not run on v2');
    });

    assert.equal(stubV2.registered.length, 2);
    await assert.rejects(
      () => stubV2.registered[0].fn(),
      (err) => err === origV2Err
    );
    assert.equal(typeof stubV2.registered[1].options.skip, 'string');
    assert.ok(stubV2.registered[1].options.skip.length > 0);
  });
});

describe('test/template.js starter regression', () => {
  test('starter runs cleanly under both 1.x and v2 contracts without spawning nested node:test', async () => {
    const on1x = loadWithStubbedNodeTest('./template.js', {
      JSTAT_TEST_CONTRACT: undefined,
      JSTAT_TEST_TARGET: undefined,
    });
    assert.ok(on1x.registered.length >= 5);
    const example1x = on1x.registered.find((entry) => entry.name.includes('EXAMPLE-001'));
    assert.ok(example1x, 'starter must register EXAMPLE-001 v2Test');
    for (const entry of on1x.registered) {
      assert.ok(!entry.options.skip, `starter test should run on 1.x: ${entry.name}`);
      await entry.fn();
    }

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'jstat-template-v2-'));
    try {
      const distPath = path.resolve(__dirname, '..', 'dist', 'jstat.js');
      const v2TargetFile = path.join(tmpDir, 'v2-like-jstat.js');
      fs.writeFileSync(
        v2TargetFile,
        [
          `const base = require(${JSON.stringify(distPath)});`,
          'function v2Like(...args) { return base(...args); }',
          'Object.assign(v2Like, base);',
          'v2Like.quantiles = function quantiles(arr, qs, a, b) {',
          '  if (Array.isArray(qs) && qs.length === 0) return [];',
          '  return base.quantiles(arr, qs, a, b);',
          '};',
          'module.exports = v2Like;',
          '',
        ].join('\n')
      );

      const relV2Target = path.relative(process.cwd(), v2TargetFile);
      const onV2 = loadWithStubbedNodeTest('./template.js', {
        JSTAT_TEST_CONTRACT: 'v2',
        JSTAT_TEST_TARGET: relV2Target,
      });

      const v1Entry = onV2.registered.find((entry) => entry.name === '1.x-only behavior');
      assert.ok(v1Entry, 'starter must register v1Test');
      assert.equal(typeof v1Entry.options.skip, 'string');
      assert.ok(v1Entry.options.skip.length > 0);

      const exampleV2 = onV2.registered.find((entry) => entry.name.includes('EXAMPLE-001'));
      assert.ok(exampleV2, 'starter must register EXAMPLE-001 on v2');
      assert.ok(!exampleV2.options.skip);

      for (const entry of onV2.registered) {
        if (!entry.options.skip) {
          await entry.fn();
        }
      }
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
