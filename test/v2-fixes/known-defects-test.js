'use strict';

const { after, describe, test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { jStat, v2Test } = require('../helpers.js');
const { evaluateV2Spec } = require('../helpers-gate.js');

const EXPECTATIONS_DIR = path.join(__dirname, 'expectations');
const VALID_MILESTONES = new Set(['M02', 'M03', 'M04', 'M05']);

const EXPECTATION_MODULES = {
  matrix: require('./expectations/matrix.js'),
  vector: require('./expectations/vector.js'),
  special: require('./expectations/special.js'),
  linearalgebra: require('./expectations/linearalgebra.js'),
  distributions: require('./expectations/distributions.js'),
  regression: require('./expectations/regression.js'),
  hypothesis: require('./expectations/hypothesis.js'),
};

const allSpecs = Object.values(EXPECTATION_MODULES).flat();

function findSpec(id) {
  const spec = allSpecs.find((item) => item.id === id);
  assert.ok(spec, `expected spec ${id} to be registered`);
  return spec;
}

function createReturningRngAdapter(initialRng, buildMethods) {
  let currentRng = initialRng;
  return {
    setRandom(nextRng) {
      const prev = currentRng;
      currentRng = nextRng;
      return prev;
    },
    getCurrentRng() {
      return currentRng;
    },
    ...buildMethods(() => currentRng),
  };
}

const origMathRandom = Math.random;
const origApiRandom = jStat._random_fn;

after(() => {
  assert.equal(Math.random, origMathRandom, 'Math.random must be restored after v2-fixes suite');
  assert.equal(jStat._random_fn, origApiRandom, 'jStat._random_fn must be restored after v2-fixes suite');
});

describe('v2-fixes expectation registry', () => {
  test('registers every expectations/*.js module with unique spec ids and valid metadata', () => {
    const diskAreas = fs
      .readdirSync(EXPECTATIONS_DIR)
      .filter((name) => name.endsWith('.js'))
      .map((name) => name.slice(0, -3))
      .sort();

    assert.deepEqual(Object.keys(EXPECTATION_MODULES).sort(), diskAreas);

    const seenIds = new Set();
    for (const [area, specs] of Object.entries(EXPECTATION_MODULES)) {
      assert.equal(Array.isArray(specs), true, `expectations/${area}.js must export an array`);
      assert.ok(specs.length > 0, `expectations/${area}.js must not be empty`);

      for (const spec of specs) {
        assert.equal(seenIds.has(spec.id), false, `duplicate expectation id: ${spec.id}`);
        seenIds.add(spec.id);
        assert.equal(spec.area, area, `spec ${spec.id} area mismatch`);
        assert.equal(
          VALID_MILESTONES.has(spec.milestone),
          true,
          `spec ${spec.id} has invalid milestone ${String(spec.milestone)}`
        );
        assert.equal(
          typeof spec.requiresFacade,
          'boolean',
          `spec ${spec.id} must declare boolean requiresFacade`
        );
      }
    }
  });

  test('marks only the 20x20 determinant expectation as skipped on 1.x', () => {
    const skippedIds = allSpecs.filter((spec) => spec.on1x === 'skip').map((spec) => spec.id);
    assert.deepEqual(skippedIds, ['V2-LA-DET-20X20-TRIDIAGONAL']);
  });
});

describe('v2-fixes guard and RNG restoration contracts', () => {
  test('rejects missing or non-function targets via requireFunction without matching expected 1.x failures', async () => {
    const colsSpec = findSpec('V2-MAT-COLS-EMPTY');
    const quantilesSpec = findSpec('V2-VEC-QUANTILES-EMPTY');

    assert.throws(
      () => colsSpec.run({}),
      (err) => err instanceof TypeError && /Target function api\.cols does not exist on api/.test(err.message)
    );

    const colsResult = await evaluateV2Spec(colsSpec, { isV2: false, api: {} });
    assert.equal(colsResult.outcome, 'fail');
    assert.equal(colsResult.stale, true);
    assert.ok(colsResult.error.cause instanceof TypeError);
    assert.match(colsResult.error.cause.message, /Target function api\.cols does not exist on api/);

    const quantilesResult = await evaluateV2Spec(quantilesSpec, {
      isV2: false,
      api: { quantiles: 'not-a-function' },
    });
    assert.equal(quantilesResult.outcome, 'fail');
    assert.equal(quantilesResult.stale, true);
    assert.ok(quantilesResult.error.cause instanceof TypeError);
    assert.match(
      quantilesResult.error.cause.message,
      /Target function api\.quantiles does not exist on api/
    );
  });

  test('fails V2-DIST-POISSON-SAMPLE-LARGE-RNG when sampleLarge ignores the injected setRandom RNG', async () => {
    const poissonSpec = findSpec('V2-DIST-POISSON-SAMPLE-LARGE-RNG');
    const initialRng = () => 0.37;
    const savedMathRandom = Math.random;
    const ignoringAdapter = createReturningRngAdapter(initialRng, () => ({
      poisson: {
        sampleLarge: () => 25,
      },
    }));

    const result = await evaluateV2Spec(poissonSpec, { isV2: true, api: ignoringAdapter });

    assert.equal(result.outcome, 'fail');
    assert.ok(result.error instanceof assert.AssertionError);
    assert.match(result.error.message, /consume the injected setRandom RNG/);
    assert.equal(ignoringAdapter.getCurrentRng(), initialRng);
    assert.equal(Math.random, savedMathRandom);
  });

  test('restores adapter RNG returned by setRandom (and Math.random for Poisson) after success and throw', async () => {
    const randgSpec = findSpec('V2-SPEC-RANDG-MATRIX');
    const poissonSpec = findSpec('V2-DIST-POISSON-SAMPLE-LARGE-RNG');
    const initialRng = () => 0.42;
    const savedMathRandom = Math.random;
    assert.notEqual(initialRng, savedMathRandom);

    const randgOkAdapter = createReturningRngAdapter(initialRng, (getRng) => ({
      randg(_shape, n, m) {
        return Array.from({ length: n }, () => Array.from({ length: m }, () => getRng()() + 0.5));
      },
    }));
    const randgOk = await evaluateV2Spec(randgSpec, { isV2: true, api: randgOkAdapter });
    assert.equal(randgOk.outcome, 'pass');
    assert.equal(randgOkAdapter.getCurrentRng(), initialRng);

    const randgFailAdapter = createReturningRngAdapter(initialRng, () => ({
      randg() {
        throw new TypeError('mat.alter is not a function');
      },
    }));
    const randgFail = await evaluateV2Spec(randgSpec, { isV2: false, api: randgFailAdapter });
    assert.equal(randgFail.outcome, 'pass');
    assert.equal(randgFailAdapter.getCurrentRng(), initialRng);

    const poissonOkAdapter = createReturningRngAdapter(initialRng, (getRng) => ({
      poisson: {
        sampleLarge(lam) {
          return Math.floor(getRng()() * lam);
        },
      },
    }));
    const poissonOk = await evaluateV2Spec(poissonSpec, { isV2: true, api: poissonOkAdapter });
    assert.equal(poissonOk.outcome, 'pass');
    assert.equal(poissonOkAdapter.getCurrentRng(), initialRng);
    assert.equal(Math.random, savedMathRandom);

    const poissonFailAdapter = createReturningRngAdapter(initialRng, () => ({
      poisson: {
        sampleLarge() {
          return Math.random();
        },
      },
    }));
    const poissonFail = await evaluateV2Spec(poissonSpec, {
      isV2: false,
      api: poissonFailAdapter,
    });
    assert.equal(poissonFail.outcome, 'pass');
    assert.equal(poissonFailAdapter.getCurrentRng(), initialRng);
    assert.equal(Math.random, savedMathRandom);
  });
});

for (const [area, specs] of Object.entries(EXPECTATION_MODULES)) {
  describe(`v2-fixes: ${area}`, () => {
    for (const spec of specs) {
      v2Test(spec);
    }
  });
}
