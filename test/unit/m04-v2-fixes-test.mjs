import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { after, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import * as linalgIndex from '../../src/core/linalg/index.ts';
import * as modelsModule from '../../src/core/models.ts';
import * as regressionModule from '../../src/core/regression.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXPECTATIONS_DIR = path.resolve(__dirname, '..', 'v2-fixes', 'expectations');

const require = createRequire(import.meta.url);
const jStat = require('../fixtures/jstat-1.9.6.js');
const { assertApproxEqual, assertApproxDeepEqual } = require('../helpers.js');
const { evaluateV2Spec } = require('../helpers-gate.js');
const regressionExpectations = require('../v2-fixes/expectations/regression.js');

const EXPECTED_M04_SPEC_IDS = [
  'V2-LA-CUBIC-SPLINE-COLLINEAR',
  'V2-LA-CUBIC-SPLINE-KNOT-0',
  'V2-LA-CUBIC-SPLINE-KNOT-1',
  'V2-LA-CUBIC-SPLINE-KNOT-2',
  'V2-LA-CUBIC-SPLINE-MIDPOINT',
  'V2-LA-DET-1X1',
  'V2-LA-DET-20X20-TRIDIAGONAL',
  'V2-LA-GAUSS-ELIM-NEG-PIVOT',
  'V2-LA-GAUSS-QUAD-EXP',
  'V2-LA-GAUSS-QUAD-X2',
  'V2-LA-SUBTRACT-MISSING-OPERAND',
  'V2-LA-SUBTRACT-NAN-OPERAND',
];

const SKIP_ON_1X_SPEC_ID = 'V2-LA-DET-20X20-TRIDIAGONAL';

const ORIG_MATH_RANDOM = Math.random;
const ORIG_JSTAT_RANDOM = jStat._random_fn;

after(() => {
  assert.strictEqual(Math.random, ORIG_MATH_RANDOM, 'Math.random must be restored');
  assert.strictEqual(jStat._random_fn, ORIG_JSTAT_RANDOM, 'jStat._random_fn must be restored');
});

function compareLex(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

function loadM04Expectations() {
  const fileNames = fs
    .readdirSync(EXPECTATIONS_DIR, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.js'))
    .map((entry) => entry.name)
    .sort(compareLex);

  const m04Specs = [];
  for (const fileName of fileNames) {
    const specs = require(path.join(EXPECTATIONS_DIR, fileName));
    for (const spec of specs) {
      if (spec.milestone === 'M04') {
        m04Specs.push(spec);
      }
    }
  }

  return { fileNames, m04Specs };
}

async function withPoisonedMathRandom(fn) {
  const saved = Math.random;
  Math.random = () => {
    throw new Error('Math.random must never be invoked by src/core/**');
  };
  try {
    return await fn();
  } finally {
    Math.random = saved;
  }
}

function deepFreezeMatrix(mat) {
  return Object.freeze(mat.map((row) => Object.freeze([...row])));
}

function trace(mat) {
  let total = 0;
  for (let i = 0; i < mat.length; i += 1) {
    total += mat[i][i];
  }
  return total;
}

function assertSymmetric(mat, tol) {
  const n = mat.length;
  assert.ok(n > 0);
  for (let i = 0; i < n; i += 1) {
    assert.strictEqual(mat[i].length, n);
    for (let j = i + 1; j < n; j += 1) {
      assertApproxEqual(mat[i][j], mat[j][i], tol, `symmetry at [${i}][${j}]`);
    }
  }
}

function assertTridiagonal(mat, tol) {
  const n = mat.length;
  for (let i = 0; i < n; i += 1) {
    assert.strictEqual(mat[i].length, n);
    for (let j = 0; j < n; j += 1) {
      if (Math.abs(i - j) > 1) {
        assertApproxEqual(mat[i][j], 0, tol, `off-tridiagonal entry [${i}][${j}]`);
      }
    }
  }
}

const HOUSEHOLDER_TRIDIAG_001_SPEC = {
  id: 'HOUSEHOLDER-TRIDIAG-001',
  title:
    'tridiagonalizes non-tridiagonal 3x3 and 4x4 symmetric matrices while preserving symmetry and trace',
  on1x: 'expect-failure',
  failsWith: 'assertion',
  run(api) {
    const matrices = [
      [
        [4, 2, 2],
        [2, 5, 1],
        [2, 1, 6],
      ],
      [
        [4, 1, -2, 2],
        [1, 2, 0, 1],
        [-2, 0, 3, -2],
        [2, 1, -2, -1],
      ],
    ];

    for (const input of matrices) {
      const result = api.householder(input);
      assertTridiagonal(result, 1e-10);
      assertSymmetric(result, 1e-10);
      assertApproxEqual(trace(result), trace(input), 1e-10, 'trace preservation');
    }
  },
};

const { fileNames: expectationFileNames, m04Specs } = loadM04Expectations();

describe('M04 v2-fixes expectation discovery and inventory', () => {
  test('dynamically enumerates expectations/*.js and discovers exactly the 12 M04 specs', () => {
    assert.ok(expectationFileNames.length > 0, 'expected expectations/*.js modules on disk');
    assert.strictEqual(m04Specs.length, 12);

    const discoveredIds = m04Specs.map((spec) => spec.id).sort(compareLex);
    assert.deepStrictEqual(discoveredIds, EXPECTED_M04_SPEC_IDS);

    for (const spec of m04Specs) {
      assert.strictEqual(
        spec.requiresFacade,
        false,
        `M04 spec ${spec.id} must not require the 1.x facade`
      );
      assert.strictEqual(
        spec.area,
        'linearalgebra',
        `M04 spec ${spec.id} must declare area: 'linearalgebra'`
      );
      if (spec.id === SKIP_ON_1X_SPEC_ID) {
        assert.strictEqual(spec.on1x, 'skip', `${spec.id} must remain on1x: 'skip'`);
        assert.strictEqual(
          typeof spec.reason === 'string' && spec.reason.trim().length > 0,
          true,
          `${spec.id} must include a non-empty skip reason`
        );
      } else {
        assert.strictEqual(
          spec.on1x,
          'expect-failure',
          `M04 spec ${spec.id} must declare on1x: 'expect-failure'`
        );
      }
    }
  });
});

describe('M04 v2-fixes gate execution against src/core/linalg/index.ts (isV2: true)', () => {
  for (const spec of m04Specs) {
    test(`[${spec.id}] ${spec.title}`, async () => {
      const result = await withPoisonedMathRandom(() =>
        evaluateV2Spec(spec, { isV2: true, api: linalgIndex })
      );
      if (result.outcome !== 'pass') {
        throw result.error;
      }
      assert.strictEqual(result.outcome, 'pass');
    });
  }
});

describe('M04 v2-fixes 1.x oracle non-staleness contrast (isV2: false)', () => {
  test('confirms 11 non-skipped M04 specs match expected 1.x failures and V2-LA-DET-20X20-TRIDIAGONAL remains on1x skip', async () => {
    assert.strictEqual(m04Specs.length, 12);
    let passCount = 0;
    let skipCount = 0;

    for (const spec of m04Specs) {
      const result = await evaluateV2Spec(spec, { isV2: false, api: jStat });
      if (spec.id === SKIP_ON_1X_SPEC_ID) {
        assert.strictEqual(spec.on1x, 'skip');
        assert.strictEqual(result.outcome, 'skip');
        assert.strictEqual(typeof result.reason === 'string' && result.reason.length > 0, true);
        skipCount += 1;
      } else {
        if (result.outcome !== 'pass') {
          throw result.error;
        }
        assert.strictEqual(result.outcome, 'pass', `${spec.id} must remain non-stale on 1.x`);
        passCount += 1;
      }
    }

    assert.strictEqual(passCount, 11);
    assert.strictEqual(skipCount, 1);
  });
});

describe('M04 standalone v2-fixes: HOUSEHOLDER-TRIDIAG-001 and V2-REG-REGRESST-PVALUES (AC-05 / REQ-030)', () => {
  test('[HOUSEHOLDER-TRIDIAG-001] pure core linalg.householder tridiagonalizes dense 3x3 and 4x4 symmetric matrices while 1.x fails', async () => {
    const v2Result = await withPoisonedMathRandom(() =>
      evaluateV2Spec(HOUSEHOLDER_TRIDIAG_001_SPEC, { isV2: true, api: linalgIndex })
    );
    if (v2Result.outcome !== 'pass') {
      throw v2Result.error;
    }
    assert.strictEqual(v2Result.outcome, 'pass');

    // Confirm input immutability on deeply frozen symmetric input.
    const frozenDense3 = deepFreezeMatrix([
      [4, 2, 2],
      [2, 5, 1],
      [2, 1, 6],
    ]);
    const tridiag = await withPoisonedMathRandom(() => linalgIndex.householder(frozenDense3));
    assertTridiagonal(tridiag, 1e-10);
    assertSymmetric(tridiag, 1e-10);
    assertApproxEqual(trace(tridiag), 15, 1e-10, 'frozen 3x3 trace preservation');

    // Confirm 1.x non-staleness contrast (1.x householder is a no-op on dense matrices).
    const v1Result = await evaluateV2Spec(HOUSEHOLDER_TRIDIAG_001_SPEC, {
      isV2: false,
      api: jStat,
    });
    if (v1Result.outcome !== 'pass') {
      throw v1Result.error;
    }
    assert.strictEqual(v1Result.outcome, 'pass');
  });

  test('[V2-REG-REGRESST-PVALUES] pure core regression.regresst matches models.ols on x=[1..6], y=[3.1..13.2] (AC-05)', async () => {
    const regSpec = regressionExpectations.find((item) => item.id === 'V2-REG-REGRESST-PVALUES');
    assert.ok(regSpec, 'expected V2-REG-REGRESST-PVALUES expectation fixture');
    assert.strictEqual(regSpec.milestone, 'M05');
    assert.strictEqual(regSpec.requiresFacade, true);
    assert.strictEqual(regSpec.on1x, 'expect-failure');

    const pureCoreRegApi = { ...regressionModule, models: modelsModule };
    const v2Result = await withPoisonedMathRandom(() =>
      evaluateV2Spec(regSpec, { isV2: true, api: pureCoreRegApi })
    );
    if (v2Result.outcome !== 'pass') {
      throw v2Result.error;
    }
    assert.strictEqual(v2Result.outcome, 'pass');

    // Confirm 1.x non-staleness contrast (1.x regresst uses df = n - p - 2 = 2 instead of 4).
    const v1Result = await evaluateV2Spec(regSpec, { isV2: false, api: jStat });
    if (v1Result.outcome !== 'pass') {
      throw v1Result.error;
    }
    assert.strictEqual(v1Result.outcome, 'pass');

    // Directly verify two-sided, default (omitted), and one-sided p-values against pure core ols().
    const x = [1, 2, 3, 4, 5, 6];
    const y = [3.1, 4.9, 7.2, 8.8, 11.1, 13.2];
    const exog = x.map((v) => [1, v]);
    const X = regressionModule.builddxmatrix(x.map((v) => [v]));
    const Y = regressionModule.buildymatrix(y);

    const { twoSided, defaultSides, oneSided, olsRes } = await withPoisonedMathRandom(() => ({
      twoSided: regressionModule.regresst(X, Y, 2),
      defaultSides: regressionModule.regresst(X, Y),
      oneSided: regressionModule.regresst(X, Y, 1),
      olsRes: modelsModule.ols(y, exog),
    }));

    const twoP = twoSided.stats.map((row) => row[3]);
    const defaultP = defaultSides.stats.map((row) => row[3]);
    const oneP = oneSided.stats.map((row) => row[3]);

    assertApproxDeepEqual(twoP, olsRes.t.p, 1e-10, 'regresst(sides=2) vs models.ols t.p');
    assertApproxDeepEqual(defaultP, olsRes.t.p, 1e-10, 'regresst(default) vs models.ols t.p');
    assertApproxDeepEqual(
      oneP,
      olsRes.t.p.map((p) => p / 2),
      1e-12,
      'regresst(sides=1) = 0.5 * models.ols t.p'
    );
    assertApproxEqual(twoP[1], twoSided.anova.pvalue, 1e-10, 'slope p-value matches anova.pvalue');
    assertApproxEqual(twoP[1], olsRes.f.pvalue, 1e-10, 'slope p-value matches ols.f.pvalue');

    // Regression guard: confirm 1.x broken df = n - p - 2 p-values diverge substantially.
    const v1Reg = jStat.regresst(
      jStat.builddxmatrix(x.map((v) => [v])),
      jStat.buildymatrix(y.slice()),
      2
    );
    const v1P = v1Reg.stats.map((row) => row[3]);
    assert.ok(Math.abs(twoP[0] - v1P[0]) > 1e-2, 'intercept p-value must diverge from broken 1.x');
    assert.ok(Math.abs(twoP[1] - v1P[1]) > 1e-4, 'slope p-value must diverge from broken 1.x');
  });
});
