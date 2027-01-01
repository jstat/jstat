import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { after, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import * as hypothesis from '../../src/core/hypothesis.ts';
import * as linalg from '../../src/core/linalg/index.ts';
import * as models from '../../src/core/models.ts';
import * as regression from '../../src/core/regression.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..', '..');

const require = createRequire(import.meta.url);
const jStat = require('../fixtures/jstat-1.9.6.js');
const { assertApproxEqual, assertApproxDeepEqual } = require('../helpers.js');

const ORIG_MATH_RANDOM = Math.random;
const ORIG_JSTAT_RANDOM = jStat._random_fn;

after(() => {
  assert.strictEqual(Math.random, ORIG_MATH_RANDOM, 'Math.random must be restored');
  assert.strictEqual(jStat._random_fn, ORIG_JSTAT_RANDOM, 'jStat._random_fn must be restored');
});

// Complete 73-function M04 differential parity catalog (pairwise disjoint, zero omissions).
const LINALG_BIT_IDENTICAL = (
  'abs add aug dot exp hermite lagrange log multiply norm outer pow ' +
  'richardson romberg rungekutta simpson'
).split(' ');

const LINALG_CLOSE_PARITY = (
  'PCA QR SOR angle cholesky divide gauss_jacobi gauss_jordan gauss_seidel ' +
  'inv jacobi lstsq lu triaLowSolve triaUpSolve'
).split(' ');

const LINALG_PARTIAL_V2_FIX = ['det', 'gauss_elimination', 'householder', 'subtract'];
const LINALG_V2_ONLY_REPLACES_THROW = ['cubic_spline', 'gauss_quadrature'];
const LINALG_V2_ADDED = ['optimize'];

const HYPOTHESIS_PARITY_NAMES = (
  'anovafscore anovaftest ftest normalci oneSidedDifferenceOfProportions qscore qtest ' +
  'significant tci tscore ttest tukeyhsd twoSidedDifferenceOfProportions zscore ztest'
).split(' ');

const HYPOTHESIS_V2_ADDED = ['ttest2', 'welchDof', 'welchttest'];

const MODELS_PARITY_NAMES = ['ols'];

const REGRESSION_PARITY_NAMES = (
  'builddxmatrix buildjxmatrix buildjymatrix buildxmatrix buildymatrix jMatYBar matrixmult ' +
  'matrixsubtract regress regresst residuals sse ssr sst xtranspx xtranspxinv'
).split(' ');

const EXPECTED_OLS_TOP_KEYS =
  'R2 SSE SSR SST adjust_R2 coef df_model df_resid endog exog f nobs predict resid t ybar'.split(
    ' '
  );
const EXPECTED_OLS_T_KEYS = ['interval95', 'p', 'se', 'sigmaHat', 't'];
const EXPECTED_OLS_F_KEYS = ['F_statistic', 'pvalue'];

const EXPECTED_REGRESST_KEYS = ['anova', 'regress', 'stats', 'yBar'];
const EXPECTED_ANOVA_KEYS = 'fratio mse msr mst pvalue r2 r2adj residuals rmse sse ssr sst'.split(
  ' '
);

const R2_EXOG = [
  [1, 2, 3],
  [1, 1, 0],
  [1, -2, 3],
  [1, 3, 4],
  [1, -10, 2],
  [1, 4, 4],
  [1, 10, 2],
  [1, 3, 2],
  [1, 4, -1],
];
const R2_ENDOG = [1, -2, 3, 4, -5, 6, 7, -8, 9];

function compareLex(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

function assertBitIdentical(actual, expected, label) {
  if (Array.isArray(expected)) {
    assert.strictEqual(Array.isArray(actual), true, `${label}: expected array`);
    assert.strictEqual(actual.length, expected.length, `${label}: array length`);
    for (let i = 0; i < expected.length; i += 1) {
      assertBitIdentical(actual[i], expected[i], `${label}[${i}]`);
    }
    return;
  }
  assert.strictEqual(
    Object.is(actual, expected),
    true,
    `${label}: expected ${String(expected)}, got ${String(actual)}`
  );
}

function withPoisonedMathRandomSync(fn) {
  const saved = Math.random;
  Math.random = () => {
    throw new Error('Math.random must never be invoked by src/core/**');
  };
  try {
    return fn();
  } finally {
    Math.random = saved;
  }
}

function checkBit(coreMod, oracleMod, fnName, args, label = fnName) {
  assertBitIdentical(coreMod[fnName](...args), oracleMod[fnName](...args), label);
}

function checkLinalgClose(fnName, args, tol, label = fnName) {
  const actual = linalg[fnName](...args);
  const expected = jStat[fnName](...args);
  if (Array.isArray(expected)) {
    assertApproxDeepEqual(actual, expected, tol, label);
  } else {
    assertApproxEqual(actual, expected, tol, label);
  }
}

function matMul(a, b) {
  const out = [];
  for (let i = 0; i < a.length; i += 1) {
    const row = [];
    for (let j = 0; j < b[0].length; j += 1) {
      let acc = 0;
      for (let k = 0; k < a[0].length; k += 1) {
        acc += a[i][k] * b[k][j];
      }
      row.push(acc);
    }
    out.push(row);
  }
  return out;
}

function transposeMat(a) {
  return Array.from({ length: a[0].length }, (_, c) => a.map((row) => row[c]));
}

function identityMat(n) {
  return Array.from({ length: n }, (_, r) =>
    Array.from({ length: n }, (__, c) => (r === c ? 1 : 0))
  );
}

function loadThousandSizeDataset() {
  const fixturePath = path.join(ROOT_DIR, 'test', 'models', 'thousand-size-test.js');
  const source = fs.readFileSync(fixturePath, 'utf8');
  const exogMatch = source.match(/var\s+exog\s*=\s*(\[[\s\S]*?\]);/);
  const endogMatch = source.match(/var\s+endog\s*=\s*(\[[\s\S]*?\]);/);
  assert.ok(exogMatch, 'expected exog literal in test/models/thousand-size-test.js');
  assert.ok(endogMatch, 'expected endog literal in test/models/thousand-size-test.js');
  const exog = JSON.parse(exogMatch[1]);
  const endog = JSON.parse(endogMatch[1]);
  assert.strictEqual(exog.length, 944);
  assert.strictEqual(exog[0].length, 6);
  assert.strictEqual(endog.length, 944);
  return { exog, endog };
}

function assertOlsDeepParity(actual, expected, tol = 1e-10, largeScaleTol = tol, label = 'ols') {
  assert.deepStrictEqual(Object.keys(actual).sort(compareLex), EXPECTED_OLS_TOP_KEYS);
  assert.deepStrictEqual(Object.keys(expected).sort(compareLex), EXPECTED_OLS_TOP_KEYS);
  assert.deepStrictEqual(Object.keys(actual.t).sort(compareLex), EXPECTED_OLS_T_KEYS);
  assert.deepStrictEqual(Object.keys(actual.f).sort(compareLex), EXPECTED_OLS_F_KEYS);

  assert.deepStrictEqual(actual.exog, expected.exog, `${label}.exog`);
  assert.deepStrictEqual(actual.endog, expected.endog, `${label}.endog`);
  assert.strictEqual(actual.nobs, expected.nobs, `${label}.nobs`);
  assert.strictEqual(actual.df_model, expected.df_model, `${label}.df_model`);
  assert.strictEqual(actual.df_resid, expected.df_resid, `${label}.df_resid`);

  assertApproxDeepEqual(actual.coef, expected.coef, tol, `${label}.coef`);
  assertApproxDeepEqual(actual.predict, expected.predict, tol, `${label}.predict`);
  assertApproxDeepEqual(actual.resid, expected.resid, tol, `${label}.resid`);
  assertApproxEqual(actual.ybar, expected.ybar, tol, `${label}.ybar`);

  assertApproxEqual(actual.SST, expected.SST, largeScaleTol, `${label}.SST`);
  assertApproxEqual(actual.SSE, expected.SSE, largeScaleTol, `${label}.SSE`);
  assertApproxEqual(actual.SSR, expected.SSR, largeScaleTol, `${label}.SSR`);
  assertApproxEqual(actual.R2, expected.R2, tol, `${label}.R2`);
  assertApproxEqual(actual.adjust_R2, expected.adjust_R2, tol, `${label}.adjust_R2`);

  assertApproxEqual(actual.t.sigmaHat, expected.t.sigmaHat, tol, `${label}.t.sigmaHat`);
  assertApproxDeepEqual(actual.t.se, expected.t.se, tol, `${label}.t.se`);
  assertApproxDeepEqual(actual.t.t, expected.t.t, tol, `${label}.t.t`);
  const distTol = Math.max(tol, 1e-6);
  assertApproxDeepEqual(actual.t.p, expected.t.p, distTol, `${label}.t.p`);
  assertApproxDeepEqual(
    actual.t.interval95,
    expected.t.interval95,
    distTol,
    `${label}.t.interval95`
  );

  assertApproxEqual(actual.f.F_statistic, expected.f.F_statistic, largeScaleTol, `${label}.f.F`);
  assertApproxEqual(actual.f.pvalue, expected.f.pvalue, distTol, `${label}.f.pvalue`);
}

describe('M04 73-function differential parity catalog accounting', () => {
  test('accounts for all 37 1.x + 1 v2-added linalg, 15 1.x + 3 v2-added hypothesis, 1 models, and 16 regression functions', () => {
    const linalgBuckets = [
      ...LINALG_BIT_IDENTICAL,
      ...LINALG_CLOSE_PARITY,
      ...LINALG_PARTIAL_V2_FIX,
      ...LINALG_V2_ONLY_REPLACES_THROW,
    ];
    assert.deepStrictEqual(
      [
        LINALG_BIT_IDENTICAL.length,
        LINALG_CLOSE_PARITY.length,
        LINALG_PARTIAL_V2_FIX.length,
        LINALG_V2_ONLY_REPLACES_THROW.length,
      ],
      [16, 15, 4, 2]
    );
    const linalgAll = [...linalgBuckets, ...LINALG_V2_ADDED];
    assert.strictEqual(linalgBuckets.length, 37);
    assert.strictEqual(LINALG_V2_ADDED.length, 1);
    assert.strictEqual(new Set(linalgAll).size, 38);
    assert.deepStrictEqual([...linalgAll].sort(compareLex), Object.keys(linalg).sort(compareLex));
    for (const name of LINALG_V2_ADDED) {
      assert.strictEqual(jStat[name], undefined, `1.9.6 oracle must not define '${name}'`);
      assert.strictEqual(typeof linalg[name], 'function', `v2 linalg.${name}`);
    }

    const hypothesisAll = [...HYPOTHESIS_PARITY_NAMES, ...HYPOTHESIS_V2_ADDED];
    assert.strictEqual(HYPOTHESIS_PARITY_NAMES.length, 15);
    assert.strictEqual(HYPOTHESIS_V2_ADDED.length, 3);
    assert.strictEqual(new Set(hypothesisAll).size, 18);
    assert.deepStrictEqual(
      [...hypothesisAll].sort(compareLex),
      Object.keys(hypothesis).sort(compareLex)
    );
    for (const name of HYPOTHESIS_V2_ADDED) {
      assert.strictEqual(jStat[name], undefined, `1.9.6 oracle must not define '${name}'`);
      assert.strictEqual(typeof hypothesis[name], 'function', `v2 hypothesis.${name}`);
    }
    assert.deepStrictEqual(MODELS_PARITY_NAMES, Object.keys(models).sort(compareLex));
    assert.deepStrictEqual(
      [...REGRESSION_PARITY_NAMES].sort(compareLex),
      Object.keys(regression).sort(compareLex)
    );
    assert.strictEqual(
      linalgAll.length +
        hypothesisAll.length +
        MODELS_PARITY_NAMES.length +
        REGRESSION_PARITY_NAMES.length,
      73
    );
  });
});

describe('Linalg 37-function differential parity against dist/jstat.js', () => {
  test('16 bit-identical / binary-exact linalg functions (with options-adapted rungekutta)', () => {
    withPoisonedMathRandomSync(() => {
      const vecA = [1, -2, 3.5];
      const vecB = [4, 5, -1.5];
      const matA = [
        [1, 2],
        [3, 4],
      ];
      const matB = [
        [5, 6],
        [7, 8],
      ];
      const posVec = [0.5, 1, 2.5, 4];
      const posMat = [
        [1, 2],
        [4, 8],
      ];
      const poly3 = (x) => 2 * x ** 3 - 3 * x * x + x - 5;
      const lagNodes = [-1, 0, 2, 3];
      const lagVals = lagNodes.map(poly3);
      const poly5 = (x) => x ** 5 - 2 * x ** 4 + 3 * x ** 3 - x * x + 4 * x - 7;
      const dPoly5 = (x) => 5 * x ** 4 - 8 * x ** 3 + 9 * x * x - 2 * x + 4;
      const hermNodes = [-1, 0, 2];
      const hermVals = hermNodes.map(poly5);
      const hermDerivs = hermNodes.map(dPoly5);
      const grid = Array.from({ length: 33 }, (_, k) => k * 0.0625);
      const poly4Vals = grid.map((x) => x ** 4 - 3 * x * x + 2 * x + 5);
      const expVals = grid.map((x) => Math.exp(x));

      const cases = [
        ['abs', [vecA], 'abs(vec)'],
        [
          'abs',
          [
            [
              [-1, 2],
              [-3, 0],
            ],
          ],
          'abs(mat)',
        ],
        ['add', [vecA, 2.5], 'add(vec, scalar)'],
        ['add', [vecA, vecB], 'add(vec, vec)'],
        ['add', [matA, matB], 'add(mat, mat)'],
        ['add', [matA, 3], 'add(mat, scalar)'],
        ['aug', [matA, matB], 'aug(2x2, 2x2)'],
        ['aug', [matA, [[9], [10]]], 'aug(2x2, 2x1)'],
        ['dot', [vecA, vecB], 'dot(1D)'],
        ['dot', [[vecA], [vecB]], 'dot(1-row)'],
        ['dot', [matA, matB], 'dot(multi-row)'],
        ['exp', [vecA], 'exp(vec)'],
        ['exp', [matA], 'exp(mat)'],
        ['log', [posVec], 'log(vec)'],
        ['log', [posMat], 'log(mat)'],
        ['pow', [posVec, 2.5], 'pow(vec)'],
        ['pow', [posMat, 3], 'pow(mat)'],
        ['multiply', [3, 7], 'multiply(scalar, scalar)'],
        ['multiply', [vecA, 2], 'multiply(vec, scalar)'],
        ['multiply', [matA, 2.5], 'multiply(mat, scalar)'],
        [
          'multiply',
          [
            [
              [1, 2, 3],
              [4, 5, 6],
            ],
            [
              [7, 8],
              [9, 10],
              [11, 12],
            ],
          ],
          'multiply(2x3, 3x2)',
        ],
        ['multiply', [[[1, 2, 3]], [[4], [5], [6]]], 'multiply(1x3, 3x1 scalar)'],
        ['norm', [[3, -4]], 'norm(default)'],
        ['norm', [[3, -4], 1], 'norm(p=1)'],
        ['norm', [[1, 2, 3], 3], 'norm(p=3)'],
        ['norm', [[3, 4], NaN], 'norm(p=NaN)'],
        ['norm', [matA, 2], 'norm(2D first row)'],
        [
          'outer',
          [
            [1, 2, 3],
            [4, 5, 6],
          ],
          'outer(3x3)',
        ],
        [
          'outer',
          [
            [2, -3],
            [4, 5, 6],
          ],
          'outer(2x3)',
        ],
        ['simpson', [poly3, 0, 2, 2], 'simpson(poly3)'],
        ['simpson', [Math.exp, 0, 1, 16], 'simpson(exp)'],
        ['romberg', [poly3, 0, 2, 4], 'romberg(poly3)'],
        ['romberg', [Math.exp, 0, 1, 8], 'romberg(exp)'],
        ['richardson', [grid, poly4Vals, 1, 0.25], 'richardson(poly4)'],
        ['richardson', [grid, expVals, 1, 0.25], 'richardson(exp)'],
      ];

      for (const [fnName, args, label] of cases) {
        checkBit(linalg, jStat, fnName, args, label);
      }

      // Column-vector dot product works in v2 (1.x unwraps transpose to 1D and breaks).
      assert.strictEqual(linalg.dot([[1], [2], [3]], [[4], [5], [6]]), 32);

      for (const x of [-1, -0.5, 0.5, 1.5, 2.5]) {
        checkBit(linalg, jStat, 'lagrange', [lagNodes, lagVals, x], `lagrange(${x})`);
      }
      for (const x of [-1, -0.5, 0.5, 1.5]) {
        checkBit(linalg, jStat, 'hermite', [hermNodes, hermVals, hermDerivs, x], `hermite(${x})`);
      }

      // ADR-006 options-object adaptation for rungekutta (orders 2 and 4).
      const fDecay = (t, u) => -2 * t * u;
      const fExp = (_t, u) => u;
      for (const [label, f, h, p, t0, u0, order] of [
        ['rk2 decay', fDecay, 0.0625, 0.9375, 0, 1, 2],
        ['rk4 decay', fDecay, 0.0625, 0.9375, 0, 1, 4],
        ['rk2 exp', fExp, 0.125, 1, 0, 1, 2],
        ['rk4 exp', fExp, 0.125, 1, 0, 1, 4],
      ]) {
        assertBitIdentical(
          linalg.rungekutta({ f, h, p, t0, u0, order }),
          jStat.rungekutta(f, h, p, t0, u0, order),
          `rungekutta(${label})`
        );
      }
    });
  });

  test('15 close-tolerance well-conditioned linalg functions match dist/jstat.js', () => {
    withPoisonedMathRandomSync(() => {
      const sq3 = [
        [2, 1, -1],
        [-3, -1, 2],
        [-2, 1, 2],
      ];
      const upper = [
        [2, 1, -1],
        [0, 3, 2],
        [0, 0, 4],
      ];
      const lower = [
        [2, 0, 0],
        [1, 3, 0],
        [-1, 2, 4],
      ];
      const tall4x2 = [
        [1, 1],
        [1, 2],
        [1, 3],
        [1, 4],
      ];
      const luMat = [
        [2, 3, 1],
        [4, 7, 5],
        [6, 18, 22],
      ];
      const spd3 = [
        [4, 12, -16],
        [12, 37, -43],
        [-16, -43, 98],
      ];
      const ddA = [
        [4, -1, 1],
        [2, 6, -1],
        [-1, 1, 5],
      ];
      const ddB = [[9], [-13], [12]];
      const ddX0 = [[0], [0], [0]];
      const exactSol = [[1], [-2], [3]];

      checkBit(linalg, jStat, 'divide', [[4, 8, 12], 2], 'divide(scalar)');

      const closeCases = [
        [
          'angle',
          [
            [1, 0],
            [0, 1],
          ],
          1e-12,
          'angle(orthog)',
        ],
        [
          'angle',
          [
            [1, 2, 3],
            [4, -1, 2],
          ],
          1e-12,
          'angle(3D)',
        ],
        ['angle', [[[0, 1]], [[2, 2]]], 1e-12, 'angle(1-row)'],
        [
          'divide',
          [
            [
              [5, 6],
              [7, 8],
            ],
            [
              [4, 7],
              [2, 6],
            ],
          ],
          1e-12,
          'divide(2x2)',
        ],
        ['divide', [[[10]], [[4]]], 1e-12, 'divide(1x1)'],
        ['gauss_jordan', [sq3, [[8], [-11], [-3]]], 1e-12, 'gauss_jordan'],
        ['inv', [sq3], 1e-12, 'inv(3x3)'],
        ['triaUpSolve', [upper, [5, 7, 8]], 1e-12, 'triaUpSolve(vec)'],
        ['triaUpSolve', [upper, [[5], [7], [8]]], 1e-12, 'triaUpSolve(col)'],
        ['triaLowSolve', [lower, [5, 7, 8]], 1e-12, 'triaLowSolve(vec)'],
        ['triaLowSolve', [lower, [[5], [7], [8]]], 1e-12, 'triaLowSolve(col)'],
        ['lu', [luMat], 1e-12, 'lu(3x3)'],
        ['cholesky', [spd3], 1e-12, 'cholesky(3x3)'],
        ['QR', [sq3], 1e-12, 'QR(3x3)'],
        ['QR', [tall4x2], 1e-12, 'QR(4x2)'],
        ['lstsq', [tall4x2, [6, 5, 7, 10]], 1e-10, 'lstsq(4x2 vec)'],
        ['lstsq', [tall4x2, [[6], [5], [7], [10]]], 1e-10, 'lstsq(4x2 col)'],
        ['lstsq', [R2_EXOG, R2_ENDOG], 1e-10, 'lstsq(9x3 vec)'],
        ['lstsq', [R2_EXOG, R2_ENDOG.map((v) => [v])], 1e-10, 'lstsq(9x3 col)'],
      ];

      for (const [fnName, args, tol, label] of closeCases) {
        checkLinalgClose(fnName, args, tol, label);
      }

      // v2 angle properly extracts first row of multi-row matrices (1.x returns NaN).
      assertApproxEqual(
        linalg.angle(
          [
            [0, 1],
            [10, 20],
          ],
          [
            [2, 2],
            [30, 40],
          ]
        ),
        Math.PI / 4,
        1e-12,
        'angle(multi-row first-row extraction)'
      );
      assert.strictEqual(
        Number.isNaN(
          jStat.angle(
            [
              [0, 1],
              [10, 20],
            ],
            [
              [2, 2],
              [30, 40],
            ]
          )
        ),
        true
      );

      // Iterative solvers: gauss_jacobi, gauss_seidel, SOR
      for (const [label, fnName, args] of [
        ['gauss_jacobi', 'gauss_jacobi', [ddA, ddB, ddX0, 1e-12]],
        ['gauss_seidel', 'gauss_seidel', [ddA, ddB, ddX0, 1e-12]],
        ['SOR', 'SOR', [ddA, ddB, ddX0, 1e-12, 1.1]],
      ]) {
        const coreSol = linalg[fnName](...args);
        const v1Sol = jStat[fnName](...args);
        assertApproxDeepEqual(coreSol, v1Sol, 1e-11, `${label} vs 1.x`);
        assertApproxDeepEqual(coreSol, exactSol, 1e-10, `${label} vs exact`);
      }

      // jacobi: exact 2x2 parity + 4x4 eigenvalue parity with tightened v2 eigenpair check
      checkBit(
        linalg,
        jStat,
        'jacobi',
        [
          [
            [5, 2],
            [2, 2],
          ],
        ],
        'jacobi(2x2)'
      );

      const sym4 = [
        [4, 1, -2, 2],
        [1, 2, 0, 1],
        [-2, 0, 3, -2],
        [2, 1, -2, -1],
      ];
      const [coreV4, coreD4] = linalg.jacobi(sym4);
      const [, v1D4] = jStat.jacobi(sym4);
      assertApproxDeepEqual(
        [...coreD4].sort((x, y) => x - y),
        [...v1D4].sort((x, y) => x - y),
        5e-3,
        'jacobi(4x4) sorted eigenvalues vs 1.x'
      );
      assertApproxDeepEqual(
        matMul(transposeMat(coreV4), coreV4),
        identityMat(4),
        1e-10,
        'jacobi(4x4) V^T*V = I'
      );
      for (let k = 0; k < 4; k += 1) {
        const colK = coreV4.map((row) => [row[k]]);
        assertApproxDeepEqual(
          matMul(sym4, colK),
          colK.map(([v]) => [coreD4[k] * v]),
          1e-10,
          `jacobi(4x4) eigenpair ${k}`
        );
      }

      // PCA: deep-copied outX (non-aliasing), eigenvalue parity, sign-invariant reconstruction
      const pcaX = [
        [1, 3, 5, 7, 9],
        [2, 1, 4, 7, 6],
      ];
      const [outX, coreD, coreVt, coreY] = linalg.PCA(pcaX);
      const [oracleX, oracleD, oracleVt, oracleY] = jStat.PCA(pcaX);
      assert.deepStrictEqual(outX, pcaX, 'PCA outX deep-equals input X');
      assert.deepStrictEqual(outX, oracleX, 'PCA outX deep-equals 1.x oracleX');
      assert.notStrictEqual(outX, pcaX, 'PCA outX must be an independent copy of X');
      assert.notStrictEqual(outX[0], pcaX[0], 'PCA outX rows must be deep-copied');
      assertApproxDeepEqual(coreD, oracleD, 1e-10, 'PCA eigenvalues D vs 1.x');
      assertApproxDeepEqual(
        matMul(coreVt, transposeMat(coreVt)),
        identityMat(2),
        1e-10,
        'PCA Vt*Vt^T = I'
      );
      assertApproxDeepEqual(
        matMul(transposeMat(coreVt), coreY),
        matMul(transposeMat(oracleVt), oracleY),
        1e-10,
        'PCA sign-invariant reconstruction Vt^T*Y vs 1.x'
      );
    });
  });

  test('4 partial-domain v2-fix functions match 1.x on well-posed inputs and diverge on defects', () => {
    withPoisonedMathRandomSync(() => {
      // det: well-conditioned 2x2, 3x3, 4x4 match 1.x; 1x1 diverges (AC-02).
      const detMats = [
        [
          [3, 8],
          [4, 6],
        ],
        [
          [6, 1, 1],
          [4, -2, 5],
          [2, 8, 7],
        ],
        [
          [1, 2, 0, -1],
          [3, 1, 2, 1],
          [-1, 0, 4, 2],
          [2, -1, 1, 3],
        ],
      ];
      for (const mat of detMats) {
        checkLinalgClose('det', [mat], 1e-10, `det(${mat.length}x${mat.length})`);
      }
      assert.strictEqual(linalg.det([[5]]), 5);
      assert.strictEqual(jStat.det([[5]]), 0);

      // gauss_elimination: positive-pivot matches 1.x; negative pivot diverges (AC-02).
      const geA = [
        [2, 1, -1],
        [1, 3, 2],
        [3, 2, 4],
      ];
      checkLinalgClose('gauss_elimination', [geA, [[1], [13], [19]]], 1e-10, 'gauss_elim');
      const negA = [
        [-1, 1],
        [0, 1],
      ];
      assertApproxDeepEqual(linalg.gauss_elimination(negA, [[1], [1]]), [0, 1], 1e-12);
      assert.strictEqual(Number.isNaN(jStat.gauss_elimination(negA, [[1], [1]])[0]), true);

      // subtract: valid equal-shape & scalar match 1.x; NaN & missing diverge (AC-02).
      checkBit(linalg, jStat, 'subtract', [[5, 7, 9], 2], 'subtract(scalar)');
      checkBit(
        linalg,
        jStat,
        'subtract',
        [
          [5, 7, 9],
          [1, 2, 3],
        ],
        'subtract(1D)'
      );
      checkBit(
        linalg,
        jStat,
        'subtract',
        [
          [
            [10, 20],
            [30, 40],
          ],
          [
            [1, 2],
            [3, 4],
          ],
        ],
        'subtract(2D)'
      );
      assert.strictEqual(Number.isNaN(linalg.subtract([NaN], [1])[0]), true);
      assert.deepStrictEqual(jStat.subtract([NaN], [1]), [0]);
      assertApproxDeepEqual(linalg.subtract([1, 2, 3], [1]), [0, NaN, NaN], 0);
      assert.deepStrictEqual(jStat.subtract([1, 2, 3], [1]), [0, 0, 0]);

      // householder: already-tridiagonal & 2x2 match 1.x; dense 3x3 diverges.
      checkBit(
        linalg,
        jStat,
        'householder',
        [
          [
            [4, 1, 0],
            [1, 3, 2],
            [0, 2, 5],
          ],
        ],
        'householder(tri3)'
      );
      checkBit(
        linalg,
        jStat,
        'householder',
        [
          [
            [4, 0],
            [0, 5],
          ],
        ],
        'householder(diag2)'
      );
      const dense3 = [
        [4, 2, 2],
        [2, 5, 1],
        [2, 1, 6],
      ];
      assertApproxEqual(linalg.householder(dense3)[0][2], 0, 1e-10, 'v2 householder [0][2]');
      assert.deepStrictEqual(jStat.householder(dense3), dense3, '1.x householder no-op');
    });
  });

  test('2 v2-only linalg functions replace throwing 1.x stubs (AC-04, ADR-004)', () => {
    withPoisonedMathRandomSync(() => {
      assertApproxEqual(
        linalg.gauss_quadrature((x) => x * x, 0, 1, 3),
        1 / 3,
        1e-12
      );
      assertApproxEqual(
        linalg.gauss_quadrature((x) => Math.exp(x), 0, 1, 5),
        Math.E - 1,
        1e-10
      );
      assert.throws(
        () => jStat.gauss_quadrature((x) => x * x, 0, 1, 3),
        /gauss_quadrature not yet implemented/
      );

      assertApproxEqual(linalg.cubic_spline([0, 1, 2], [0, 1, 0], 0.5), 0.6875, 1e-12);
      assertApproxEqual(linalg.cubic_spline([0, 1, 3, 6], [1, 3, 7, 13], 2), 5, 1e-12);
      assert.throws(() => jStat.cubic_spline([0, 1, 2], [0, 1, 0], 0.5), TypeError);
    });
  });
});

describe('Hypothesis 15-function differential parity against dist/jstat.js', () => {
  test('matches dist/jstat.js across every 1.x static overload and jStat.fn proportions', () => {
    const sample = [2, 4, 6, 8];
    const sampleMean = 5;
    const popSd = Math.sqrt(5);
    const sampleSd = Math.sqrt(20 / 3);
    const unequalGroups = [
      [1, 3],
      [3, 5, 7, 5],
      [7, 9],
    ];
    const tukeyGroups = [
      [1, 2, 3],
      [3, 4, 5, 6],
      [6, 7, 8],
    ];
    const tukeySd = jStat.pooledstdev(tukeyGroups);

    withPoisonedMathRandomSync(() => {
      const staticCases = [
        ['zscore', [7, sampleMean, popSd]],
        ['zscore', [7, sample]],
        ['zscore', [7, sample, false]],
        ['zscore', [7, sample, true]],
        ['ztest', [1.96]],
        ['ztest', [1.96, 1]],
        ['ztest', [1.96, 2]],
        ['ztest', [7, sampleMean, popSd]],
        ['ztest', [7, sampleMean, popSd, 1]],
        ['ztest', [7, sampleMean, popSd, 2]],
        ['ztest', [7, sample]],
        ['ztest', [7, sample, 1]],
        ['ztest', [7, sample, 2]],
        ['ztest', [7, sample, 1, false]],
        ['ztest', [7, sample, 2, false]],
        ['ztest', [7, sample, 1, true]],
        ['ztest', [7, sample, 2, true]],
        ['tscore', [7, sampleMean, sampleSd, 4]],
        ['tscore', [7, sample]],
        ['ttest', [1.8, 13]],
        ['ttest', [1.8, 13, 1]],
        ['ttest', [1.8, 13, 2]],
        ['ttest', [7, sample]],
        ['ttest', [7, sample, 1]],
        ['ttest', [7, sample, 2]],
        ['ttest', [7, sampleMean, sampleSd, 4, 1]],
        ['ttest', [7, sampleMean, sampleSd, 4, 2]],
        ['anovafscore', unequalGroups],
        ['anovafscore', [unequalGroups]],
        ['anovaftest', [7.5, 2, 5]],
        ['anovaftest', unequalGroups],
        ['ftest', [7.5, 2, 5]],
        ['ftest', [0, 2, 5]],
        ['qscore', [2, 7, 2, 4, 2]],
        ['qscore', [[1, 3], [5, 7, 9, 7], 2]],
        ['qtest', [3.5, 15, 3]],
        ['qtest', [tukeyGroups[0], tukeyGroups[2], tukeySd, 10, 3]],
        ['qtest', [2, 7, 3, 3, tukeySd, 10, 3]],
        ['tukeyhsd', [tukeyGroups]],
        ['normalci', [10, 0.05, 2, 4]],
        ['normalci', [sampleMean, 0.05, sample]],
        ['tci', [10, 0.05, 2, 10]],
        ['tci', [sampleMean, 0.05, sample]],
        ['significant', [0.04, 0.05]],
        ['significant', [0.05, 0.05]],
        ['significant', [0.06, 0.05]],
      ];

      const bitExactHypothesis = new Set([
        'zscore',
        'tscore',
        'anovafscore',
        'qscore',
        'significant',
      ]);
      for (const [fnName, args] of staticCases) {
        const label = `${fnName}(${args.length} args)`;
        if (bitExactHypothesis.has(fnName)) {
          checkBit(hypothesis, jStat, fnName, args, label);
        } else {
          const actual = hypothesis[fnName](...args);
          const expected = jStat[fnName](...args);
          if (Array.isArray(expected)) {
            assertApproxDeepEqual(actual, expected, 1e-6, label);
          } else {
            assertApproxEqual(actual, expected, 1e-6, label);
          }
        }
      }

      for (const fnName of ['oneSidedDifferenceOfProportions', 'twoSidedDifferenceOfProportions']) {
        for (const args of [
          [0.12, 500, 0.14, 1000],
          [0.4, 100, 0.4, 200],
          [0.5, 134, 0.51, 101],
        ]) {
          assertApproxEqual(
            hypothesis[fnName](...args),
            jStat.fn[fnName](...args),
            1e-6,
            `${fnName}(${args.join(', ')})`
          );
        }
      }

      const v2PropErr = /Proportions should be between 0 and 1, inclusive/;
      const v1PropErr = /Proportions should be greater than 0 and less than 1/;
      for (const badArgs of [
        [-0.1, 100, 0.5, 100],
        [1.01, 100, 0.5, 100],
        [0.5, 100, -0.2, 100],
        [0.5, 100, 1.5, 100],
      ]) {
        assert.throws(() => hypothesis.oneSidedDifferenceOfProportions(...badArgs), v2PropErr);
        assert.throws(() => jStat.fn.oneSidedDifferenceOfProportions(...badArgs), v1PropErr);
        assert.throws(() => hypothesis.twoSidedDifferenceOfProportions(...badArgs), v2PropErr);
        assert.throws(() => jStat.fn.twoSidedDifferenceOfProportions(...badArgs), v1PropErr);
      }

      // Documented v2 improvement: p = 0 is valid in [0, 1] inclusive while 1.9.6 rejected p <= 0.
      assertApproxEqual(
        hypothesis.oneSidedDifferenceOfProportions(0, 20, 0.2, 20),
        0.017507490509831254,
        1e-12,
        'v2 oneSidedDifferenceOfProportions accepts p = 0'
      );
      assertApproxEqual(
        hypothesis.twoSidedDifferenceOfProportions(0, 20, 0.2, 20),
        0.03501498101966251,
        1e-12,
        'v2 twoSidedDifferenceOfProportions accepts p = 0'
      );
      assert.throws(() => jStat.fn.oneSidedDifferenceOfProportions(0, 20, 0.2, 20), v1PropErr);
      assert.throws(() => jStat.fn.twoSidedDifferenceOfProportions(0, 20, 0.2, 20), v1PropErr);

      // Documented v2 overload improvements (4-arg ttest & nested-matrix anovaftest).
      assertBitIdentical(
        hypothesis.ttest(7, sampleMean, sampleSd, 4),
        hypothesis.ttest(7, sampleMean, sampleSd, 4, 2),
        'v2 4-arg ttest defaults to two-sided'
      );
      assertBitIdentical(
        hypothesis.anovaftest(unequalGroups),
        hypothesis.anovaftest(...unequalGroups),
        'v2 nested-matrix anovaftest'
      );
      assert.strictEqual(Number.isNaN(jStat.anovaftest(unequalGroups)), true);
    });
  });
});

describe('Models ols() exact 16-key deep parity across R2, simple, and thousand-size datasets', () => {
  test('matches jStat.models.ols on all 16 keys across R2 (9x3), simple (10x2), and 944x6', () => {
    const simpleExog = [
      [1, 0.9],
      [1, 2.1],
      [1, 2.9],
      [1, 4.1],
      [1, 4.9],
      [1, 6.1],
      [1, 6.9],
      [1, 8.1],
      [1, 8.9],
      [1, 10.1],
    ];
    const simpleEndog = [11, 12, 13, 14, 15, 16, 17, 18, 19, 20];

    const { exog: thousandExog, endog: thousandEndog } = loadThousandSizeDataset();

    withPoisonedMathRandomSync(() => {
      assertOlsDeepParity(
        models.ols(R2_ENDOG, R2_EXOG),
        jStat.models.ols(R2_ENDOG, R2_EXOG),
        1e-10,
        1e-10,
        'R2-test.js'
      );
      assertOlsDeepParity(
        models.ols(simpleEndog, simpleExog),
        jStat.models.ols(simpleEndog, simpleExog),
        1e-10,
        1e-7,
        'simple-regression-test.js'
      );
      assertOlsDeepParity(
        models.ols(thousandEndog, thousandExog),
        jStat.models.ols(thousandEndog, thousandExog),
        1e-10,
        1e-8,
        'thousand-size-test.js'
      );
    });
  });
});

describe('Regression 16-function differential parity and AC-05 regresst p-values', () => {
  const X1_DATA = [1, 1, 2, 2, 3, 3, 4, 4];
  const X2_DATA = [0, 2, 1, 3, 0, 2, 3, 5];
  const ROWS_2P = X1_DATA.map((x1, i) => [x1, X2_DATA[i]]);
  const Y_DATA = [8, 4, 7, 7, 10, 10, 11, 7];

  test('all 15 supporting regression functions match dist/jstat.js (.toArray() / scalar)', () => {
    withPoisonedMathRandomSync(() => {
      const rect = [
        [1, 2, 3],
        [4, 5, 6],
      ];
      const mmA = [
        [1, 2],
        [3, 4],
        [5, 6],
      ];
      const mmB = [
        [1, 0, -1, 2],
        [0, 1, 2, -1],
      ];
      const subA = [
        [10, 20],
        [30, 40],
      ];
      const subB = [
        [1, 2],
        [3, 4],
      ];

      assert.deepStrictEqual(
        regression.buildxmatrix(...X1_DATA),
        jStat.buildxmatrix(...X1_DATA).toArray()
      );
      assert.deepStrictEqual(
        regression.buildxmatrix(...ROWS_2P),
        jStat.buildxmatrix(...ROWS_2P).toArray()
      );
      assert.deepStrictEqual(
        regression.builddxmatrix(X1_DATA),
        jStat.builddxmatrix(X1_DATA).toArray()
      );
      assert.deepStrictEqual(
        regression.builddxmatrix(ROWS_2P),
        jStat.builddxmatrix(ROWS_2P).toArray()
      );
      assert.deepStrictEqual(
        regression.buildjxmatrix(ROWS_2P),
        jStat.buildjxmatrix(jStat(ROWS_2P)).toArray()
      );
      assert.deepStrictEqual(regression.buildymatrix(Y_DATA), jStat.buildymatrix(Y_DATA).toArray());
      assert.deepStrictEqual(
        regression.buildjymatrix(Y_DATA),
        jStat.buildjymatrix(jStat(Y_DATA)).toArray()
      );
      assert.deepStrictEqual(
        regression.buildjymatrix(rect),
        jStat.buildjymatrix(jStat(rect)).toArray()
      );
      assert.deepStrictEqual(
        regression.matrixmult(mmA, mmB),
        jStat.matrixmult(jStat(mmA), jStat(mmB)).toArray()
      );
      assert.deepStrictEqual(
        regression.matrixmult([[2], [3], [4]], [[10, 20, 30]]),
        jStat.matrixmult(jStat([[2], [3], [4]]), jStat([[10, 20, 30]])).toArray()
      );
      assert.strictEqual(regression.matrixmult(mmA, mmA), undefined);
      assert.strictEqual(jStat.matrixmult(jStat(mmA), jStat(mmA)), undefined);
      assert.deepStrictEqual(
        regression.matrixsubtract(subA, subB),
        jStat.matrixsubtract(jStat(subA), jStat(subB)).toArray()
      );

      const coreY = regression.buildymatrix(Y_DATA);
      const v1Y = jStat.buildymatrix(Y_DATA);
      const yMeanVec = v1Y.mean();

      for (const [label, coreX, v1X] of [
        ['Model1', regression.buildxmatrix(...X1_DATA), jStat.buildxmatrix(...X1_DATA)],
        ['Model2', regression.buildxmatrix(...ROWS_2P), jStat.buildxmatrix(...ROWS_2P)],
      ]) {
        assertApproxDeepEqual(
          regression.xtranspx(coreX),
          jStat.xtranspx(v1X).toArray(),
          1e-10,
          `${label} xtranspx`
        );
        assertApproxDeepEqual(
          regression.xtranspxinv(coreX),
          jStat.xtranspxinv(v1X),
          1e-10,
          `${label} xtranspxinv`
        );

        const coreBeta = regression.regress(coreX, coreY);
        const v1Beta = jStat.regress(v1X, v1Y);
        assertApproxDeepEqual(coreBeta, v1Beta.toArray(), 1e-10, `${label} regress`);

        const coreYBar = regression.jMatYBar(coreX, coreBeta);
        const v1YBar = jStat.jMatYBar(v1X, v1Beta);
        assertApproxDeepEqual(coreYBar, v1YBar.toArray(), 1e-10, `${label} jMatYBar`);

        assertApproxDeepEqual(
          regression.residuals(coreY, coreYBar),
          jStat.residuals(v1Y, v1YBar).toArray(),
          1e-10,
          `${label} residuals`
        );

        assertApproxEqual(regression.ssr(coreYBar, 8), jStat.ssr(v1YBar, 8), 1e-10);
        assertApproxEqual(regression.ssr(coreYBar, [8]), jStat.ssr(v1YBar, yMeanVec), 1e-10);
        assertApproxEqual(regression.sse(coreY, coreYBar), jStat.sse(v1Y, v1YBar), 1e-10);
        assertApproxEqual(regression.sst(coreY, 8), jStat.sst(v1Y, 8), 1e-10);
        assertApproxEqual(regression.sst(coreY, [8]), jStat.sst(v1Y, yMeanVec), 1e-10);
      }
    });
  });

  test('regresst matches 1.x ungated fields while v2 stats[i][3] matches models.ols(...).t.p', () => {
    const v2FixX = [1, 2, 3, 4, 5, 6];
    const v2FixY = [3.1, 4.9, 7.2, 8.8, 11.1, 13.2];

    const datasets = [
      { label: 'Model1 (8x2)', X: regression.buildxmatrix(...X1_DATA), y: Y_DATA },
      { label: 'Model2 (8x3)', X: regression.buildxmatrix(...ROWS_2P), y: Y_DATA },
      {
        label: 'V2-REG-REGRESST-PVALUES (6x2)',
        X: regression.builddxmatrix(v2FixX.map((v) => [v])),
        y: v2FixY,
      },
    ];

    withPoisonedMathRandomSync(() => {
      for (const { label, X, y } of datasets) {
        const Y = regression.buildymatrix(y);
        const coreTwo = regression.regresst(X, Y, 2);
        const coreDefault = regression.regresst(X, Y);
        const coreOne = regression.regresst(X, Y, 1);
        const v1Two = jStat.regresst(jStat(X), jStat(Y), 2);
        const olsRes = models.ols(y, X);

        assert.deepStrictEqual(Object.keys(coreTwo).sort(compareLex), EXPECTED_REGRESST_KEYS);
        assert.deepStrictEqual(Object.keys(coreTwo.anova).sort(compareLex), EXPECTED_ANOVA_KEYS);

        assertApproxDeepEqual(coreTwo.regress, v1Two.regress.toArray(), 1e-10, `${label} regress`);
        assertApproxDeepEqual(coreTwo.yBar, v1Two.yBar.toArray(), 1e-10, `${label} yBar`);
        assertApproxDeepEqual(
          coreTwo.anova.residuals,
          v1Two.anova.residuals.toArray(),
          1e-10,
          `${label} residuals`
        );

        for (const field of 'ssr msr sse mse sst mst r2 fratio pvalue rmse r2adj'.split(' ')) {
          const tol = field === 'pvalue' ? 1e-7 : 1e-10;
          assertApproxEqual(coreTwo.anova[field], v1Two.anova[field], tol, `${label}.${field}`);
        }

        assert.strictEqual(coreTwo.stats.length, v1Two.stats.length);
        assert.strictEqual(coreTwo.stats.length, olsRes.t.p.length);
        for (let i = 0; i < coreTwo.stats.length; i += 1) {
          assertApproxDeepEqual(coreTwo.stats[i][0], v1Two.stats[i][0], 1e-10);
          assertApproxEqual(coreTwo.stats[i][1], v1Two.stats[i][1], 1e-10);
          assertApproxEqual(coreTwo.stats[i][2], v1Two.stats[i][2], 1e-10);

          // AC-05: v2 p-values use df = n - p and match models.ols(...).t.p
          assertApproxEqual(coreTwo.stats[i][3], olsRes.t.p[i], 1e-10, `${label} sides=2 p[${i}]`);
          assertApproxEqual(coreDefault.stats[i][3], olsRes.t.p[i], 1e-10, `${label} def p[${i}]`);
          assertApproxEqual(
            coreOne.stats[i][3],
            olsRes.t.p[i] / 2,
            1e-12,
            `${label} sides=1 p[${i}]`
          );
          assert.ok(
            Math.abs(coreTwo.stats[i][3] - v1Two.stats[i][3]) > 1e-4,
            `${label} p[${i}] must diverge from broken 1.x df = n - p - 2`
          );
        }
      }
    });
  });
});
