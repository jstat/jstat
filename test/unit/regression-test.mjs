import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { describe, test } from 'node:test';
import {
  builddxmatrix,
  buildjxmatrix,
  buildjymatrix,
  buildxmatrix,
  buildymatrix,
  jMatYBar,
  matrixmult,
  matrixsubtract,
  regress,
  regresst,
  residuals,
  sse,
  ssr,
  sst,
  xtranspx,
  xtranspxinv,
} from '../../src/core/regression.ts';

const require = createRequire(import.meta.url);
const jStat = require('../fixtures/jstat-1.9.6.js');
const { assertApproxEqual, assertApproxDeepEqual } = require('../helpers.js');
const regressionExpectations = require('../v2-fixes/expectations/regression.js');

// Exact hand-derived 8-observation integer dataset from test/regression/regression-test.js
// (n = 8, ybar = 8, sst = 36):
//   x1 = [1, 1, 2, 2, 3, 3, 4, 4]
//   x2 = [0, 2, 1, 3, 0, 2, 3, 5]
//   y  = [8, 4, 7, 7, 10, 10, 11, 7]
const X1_DATA = [1, 1, 2, 2, 3, 3, 4, 4];
const X2_DATA = [0, 2, 1, 3, 0, 2, 3, 5];
const ROWS_2P = X1_DATA.map((x1, i) => [x1, X2_DATA[i]]);
const Y_DATA = [8, 4, 7, 7, 10, 10, 11, 7];

const EXPECTED_X1 = [
  [1, 1],
  [1, 1],
  [1, 2],
  [1, 2],
  [1, 3],
  [1, 3],
  [1, 4],
  [1, 4],
];
const EXPECTED_X2 = [
  [1, 1, 0],
  [1, 1, 2],
  [1, 2, 1],
  [1, 2, 3],
  [1, 3, 0],
  [1, 3, 2],
  [1, 4, 3],
  [1, 4, 5],
];
const EXPECTED_Y = Y_DATA.map((y) => [y]);

// Independent exact closed-form Student-t p-values from I_{df/(df+t^2)}(df/2, 1/2):
// Model 1 (n = 8, p = 2, df = 6, t^2 = [250/27, 4]):
//   two-sided = [0.022717990499650383, 0.09242631153167513]
//   1.x broken df = 4 = [0.038293214275388565, 0.11611652351681567]
const MODEL1 = {
  p: 2,
  xtx: [
    [8, 20],
    [20, 60],
  ],
  xtxinv: [
    [0.75, -0.25],
    [-0.25, 0.1],
  ],
  beta: [[5], [1.2]],
  coef: [5, 1.2],
  yBar: [[6.2], [6.2], [7.4], [7.4], [8.6], [8.6], [9.8], [9.8]],
  residuals: [[1.8], [-2.2], [-0.4], [-0.4], [1.4], [1.4], [1.2], [-2.8]],
  ssr: 14.4,
  msr: 14.4,
  sse: 21.6,
  mse: 3.6,
  sst: 36,
  mst: 36 / 7,
  r2: 0.4,
  r2adj: 0.3,
  fratio: 4,
  rmse: Math.sqrt(3.6),
  pvalue: 0.09242631153167513,
  pvalueTol: 1e-7,
  se: [Math.sqrt(2.7), 0.6],
  absT: [5 / Math.sqrt(2.7), 2],
  pValuesTwoSided: [0.022717990499650384, 0.09242631153167513],
  pValuesOneSided: [0.01135899524982519, 0.046213155765837566],
  v1BrokenPValuesTwoSided: [0.038293214275388565, 0.11611652351681567],
};

// Model 2 (n = 8, p = 3, df = 5, t^2 = [125/6, 17, 17/2]):
//   two-sided = [0.006032883927811516, 0.009146190812177598, 0.03318773721106638]
//   1.x broken df = 3 = [0.01972200832118043, 0.025864584078718722, 0.06172192909360796]
const MODEL2 = {
  p: 3,
  xtx: [
    [8, 20, 16],
    [20, 60, 48],
    [16, 48, 52],
  ],
  xtxinv: [
    [3 / 4, -1 / 4, 0],
    [-1 / 4, 5 / 34, -1 / 17],
    [0, -1 / 17, 5 / 68],
  ],
  beta: [[5], [2], [-1]],
  coef: [5, 2, -1],
  yBar: [[7], [5], [8], [6], [11], [9], [10], [8]],
  residuals: [[1], [-1], [-1], [1], [-1], [1], [1], [-1]],
  ssr: 28,
  msr: 14,
  sse: 8,
  mse: 1.6,
  sst: 36,
  mst: 36 / 7,
  r2: 7 / 9,
  r2adj: 31 / 45,
  fratio: 8.75,
  rmse: Math.sqrt(1.6),
  pvalue: (4 * Math.sqrt(2)) / 243,
  pvalueTol: 1e-10,
  se: [Math.sqrt(1.2), Math.sqrt(4 / 17), Math.sqrt(2 / 17)],
  absT: [Math.sqrt(125 / 6), Math.sqrt(17), Math.sqrt(17 / 2)],
  pValuesTwoSided: [0.006032883927811516, 0.009146190812177598, 0.03318773721106638],
  pValuesOneSided: [0.003016441963905758, 0.004573095406088799, 0.01659386860553319],
  v1BrokenPValuesTwoSided: [0.01972200832118043, 0.025864584078718722, 0.06172192909360796],
};

// V2-REG-REGRESST-PVALUES dataset (n = 6, p = 2, df = 4):
//   exact beta = [[0.98], [2.02]], sse = 0.128, mse = 0.032
//   exact closed-form two-sided p-values = [0.004168207078009596, 0.00000120136025602157]
const V2_FIX_X = [1, 2, 3, 4, 5, 6];
const V2_FIX_Y = [3.1, 4.9, 7.2, 8.8, 11.1, 13.2];
const V2_FIX_PVALUES_TWO_SIDED = [0.004168207078009596, 0.00000120136025602157];
const V2_FIX_PVALUES_ONE_SIDED = [0.002084103539004798, 0.00000060068012801079];
const V2_FIX_V1_BROKEN_TWO_SIDED = [0.02768335468949908, 0.00044783432376749543];

const EXPECTED_REGRESST_KEYS = ['anova', 'regress', 'stats', 'yBar'];
const EXPECTED_ANOVA_KEYS = [
  'fratio',
  'mse',
  'msr',
  'mst',
  'pvalue',
  'r2',
  'r2adj',
  'residuals',
  'rmse',
  'sse',
  'ssr',
  'sst',
];

function deepFreeze(value) {
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) {
      deepFreeze(value[i]);
    }
    return Object.freeze(value);
  }
  return value;
}

function assertRegresstShapeAndCoreValues(result, expected) {
  assert.deepEqual(Object.keys(result).sort(), EXPECTED_REGRESST_KEYS);
  assert.deepEqual(Object.keys(result.anova).sort(), EXPECTED_ANOVA_KEYS);

  assert.equal(Array.isArray(result.regress), true);
  assert.equal(Array.isArray(result.yBar), true);
  assert.equal(Array.isArray(result.anova.residuals), true);

  assertApproxDeepEqual(result.regress, expected.beta, 1e-10, 'regress');
  assertApproxDeepEqual(result.yBar, expected.yBar, 1e-10, 'yBar');
  assertApproxDeepEqual(result.anova.residuals, expected.residuals, 1e-10, 'anova.residuals');

  assertApproxEqual(result.anova.ssr, expected.ssr, 1e-10, 'anova.ssr');
  assertApproxEqual(result.anova.msr, expected.msr, 1e-10, 'anova.msr');
  assertApproxEqual(result.anova.sse, expected.sse, 1e-10, 'anova.sse');
  assertApproxEqual(result.anova.mse, expected.mse, 1e-10, 'anova.mse');
  assertApproxEqual(result.anova.sst, expected.sst, 1e-10, 'anova.sst');
  assertApproxEqual(result.anova.mst, expected.mst, 1e-10, 'anova.mst');
  assertApproxEqual(result.anova.r2, expected.r2, 1e-10, 'anova.r2');
  assertApproxEqual(result.anova.r2adj, expected.r2adj, 1e-10, 'anova.r2adj');
  assertApproxEqual(result.anova.fratio, expected.fratio, 1e-10, 'anova.fratio');
  assertApproxEqual(result.anova.rmse, expected.rmse, 1e-10, 'anova.rmse');
  assertApproxEqual(result.anova.pvalue, expected.pvalue, expected.pvalueTol, 'anova.pvalue');

  assert.equal(result.stats.length, expected.p);
  for (let i = 0; i < expected.p; i += 1) {
    const row = result.stats[i];
    assert.equal(row.length, 4);
    assert.equal(Array.isArray(row[0]), true);
    assert.equal(row[0].length, 1);
    assert.notStrictEqual(row[0], result.regress[i], 'stats[i][0] must not alias regress[i]');
    assertApproxEqual(row[0][0], expected.coef[i], 1e-10, `stats[${i}][0][0]`);
    assertApproxEqual(row[1], expected.se[i], 1e-10, `stats[${i}][1] (se)`);
    assertApproxEqual(row[2], expected.absT[i], 1e-10, `stats[${i}][2] (|t|)`);
  }
}

describe('src/core/regression.ts design and response matrix builders', () => {
  test('buildxmatrix prepends 1 to variadic scalars, vectors, empty vectors, and handles 0 args', () => {
    assert.deepEqual(buildxmatrix(...X1_DATA), EXPECTED_X1);
    assert.deepEqual(buildxmatrix(...ROWS_2P), EXPECTED_X2);
    assert.deepEqual(buildxmatrix([]), [[1]]);
    assert.deepEqual(buildxmatrix(), []);
  });

  test('builddxmatrix prepends 1 to array rows of scalars, 1-element rows, vectors, and empty input', () => {
    assert.deepEqual(builddxmatrix(X1_DATA), EXPECTED_X1);
    assert.deepEqual(builddxmatrix(X1_DATA.map((v) => [v])), EXPECTED_X1);
    assert.deepEqual(builddxmatrix(ROWS_2P), EXPECTED_X2);
    assert.deepEqual(builddxmatrix([]), []);
  });

  test('buildjxmatrix prepends 1 to each row of an existing 2D matrix and handles empty input', () => {
    assert.deepEqual(buildjxmatrix(X1_DATA.map((v) => [v])), EXPECTED_X1);
    assert.deepEqual(buildjxmatrix(ROWS_2P), EXPECTED_X2);
    assert.deepEqual(buildjxmatrix([]), []);
  });

  test('buildymatrix always returns an n x 1 2D matrix, even for 1-element and empty vectors', () => {
    assert.deepEqual(buildymatrix(Y_DATA), EXPECTED_Y);
    assert.deepEqual(buildymatrix([5]), [[5]]);
    assert.deepEqual(buildymatrix([]), []);
  });

  test('buildjymatrix handles 1D vectors and 2D transposes without ever unwrapping to 1D', () => {
    assert.deepEqual(buildjymatrix(Y_DATA), EXPECTED_Y);
    assert.deepEqual(buildjymatrix([5]), [[5]]);
    assert.deepEqual(buildjymatrix([[8, 4, 7]]), [[8], [4], [7]]);
    assert.deepEqual(buildjymatrix([[8], [4], [7]]), [[8, 4, 7]]);
    assert.deepEqual(
      buildjymatrix([
        [1, 2, 3],
        [4, 5, 6],
      ]),
      [
        [1, 4],
        [2, 5],
        [3, 6],
      ]
    );
    assert.deepEqual(buildjymatrix([[5]]), [[5]]);
    assert.deepEqual(buildjymatrix([]), []);
    assert.deepEqual(buildjymatrix([[]]), []);
  });
});

describe('src/core/regression.ts matrixmult and matrixsubtract', () => {
  test('matrixmult computes rectangular products directly on plain 2D arrays', () => {
    const A = [
      [1, 2],
      [3, 4],
      [5, 6],
    ];
    const B = [
      [1, 0, -1, 2],
      [0, 1, 2, -1],
    ];
    assert.deepEqual(matrixmult(A, B), [
      [1, 2, 3, 0],
      [3, 4, 5, 2],
      [5, 6, 7, 4],
    ]);
  });

  test('matrixmult handles single-row B and single-row A, never collapsing 1x1 to scalar', () => {
    const outer = matrixmult([[2], [3], [4]], [[10, 20, 30]]);
    assert.deepEqual(outer, [
      [20, 40, 60],
      [30, 60, 90],
      [40, 80, 120],
    ]);

    const inner = matrixmult([[1, 2]], [[3], [4]]);
    assert.deepEqual(inner, [[11]]);
  });

  test('matrixmult returns undefined for empty or shape-incompatible matrices', () => {
    assert.equal(
      matrixmult(
        [
          [1, 2],
          [3, 4],
        ],
        [
          [1, 2],
          [3, 4],
          [5, 6],
        ]
      ),
      undefined
    );
    assert.equal(matrixmult([], [[1]]), undefined);
    assert.equal(matrixmult([[1]], []), undefined);
    assert.equal(matrixmult([], []), undefined);
    assert.equal(matrixmult([[]], [[1]]), undefined);
  });

  test('matrixsubtract subtracts equal-shape matrices, preserves NaN, and handles empty input', () => {
    assert.deepEqual(
      matrixsubtract(
        [
          [10, 20],
          [30, 40],
        ],
        [
          [1, 2],
          [3, 4],
        ]
      ),
      [
        [9, 18],
        [27, 36],
      ]
    );
    assert.deepEqual(matrixsubtract([], []), []);

    const withNaN = matrixsubtract([[NaN, 5]], [[1, NaN]]);
    assert.equal(Number.isNaN(withNaN[0][0]), true);
    assert.equal(Number.isNaN(withNaN[0][1]), true);
  });
});

describe('src/core/regression.ts normal equations, fitted values, residuals, and sums of squares', () => {
  test('xtranspx, xtranspxinv, regress, jMatYBar, and residuals match Model 1, Model 2, and models.ols', () => {
    const Y = buildymatrix(Y_DATA);
    const cases = [
      { X: buildxmatrix(...X1_DATA), expected: MODEL1 },
      { X: buildxmatrix(...ROWS_2P), expected: MODEL2 },
    ];

    for (const { X, expected } of cases) {
      assertApproxDeepEqual(xtranspx(X), expected.xtx, 1e-10, 'xtranspx');
      assertApproxDeepEqual(xtranspxinv(X), expected.xtxinv, 1e-10, 'xtranspxinv');

      const beta = regress(X, Y);
      assertApproxDeepEqual(beta, expected.beta, 1e-10, 'regress');

      const ols = jStat.models.ols(Y_DATA.slice(), X);
      assertApproxDeepEqual(
        beta.map((row) => row[0]),
        ols.coef,
        1e-10,
        'regress matches models.ols coef'
      );

      const yBar = jMatYBar(X, beta);
      assertApproxDeepEqual(yBar, expected.yBar, 1e-10, 'jMatYBar');

      const resid = residuals(Y, yBar);
      assertApproxDeepEqual(resid, expected.residuals, 1e-10, 'residuals');
    }
  });

  test('xtranspx, xtranspxinv, and regress are safe for 1-column design matrices and empty/incompatible shapes', () => {
    const oneCol = [[1], [2], [3]];
    assertApproxDeepEqual(xtranspx(oneCol), [[14]], 1e-12, '1-col xtranspx');
    assertApproxDeepEqual(xtranspxinv(oneCol), [[1 / 14]], 1e-12, '1-col xtranspxinv');

    const interceptOnly = [[1], [1], [1]];
    const yCol = [[2], [4], [6]];
    assertApproxDeepEqual(regress(interceptOnly, yCol), [[4]], 1e-12, 'intercept-only regress');

    assert.deepEqual(xtranspx([]), []);
    assert.deepEqual(xtranspx([[]]), []);
    assert.deepEqual(xtranspxinv([]), []);
    assert.deepEqual(regress([], []), []);
    assert.deepEqual(
      regress(
        [
          [1, 1],
          [1, 2],
        ],
        [[1]]
      ),
      []
    );
    assert.deepEqual(jMatYBar([], []), []);
    assert.deepEqual(jMatYBar([[1, 2]], [[1]]), []);
    assert.deepEqual(residuals([], []), []);
  });

  test('ssr, sse, and sst handle n x 1 matrices, 1D vectors, mixed inputs, scalar/[mean] averages, and empty arrays', () => {
    const Y = buildymatrix(Y_DATA);
    const cases = [
      { X: buildxmatrix(...X1_DATA), expected: MODEL1 },
      { X: buildxmatrix(...ROWS_2P), expected: MODEL2 },
    ];

    for (const { X, expected } of cases) {
      const beta = regress(X, Y);
      const yBarMat = jMatYBar(X, beta);
      const yBarVec = yBarMat.map((row) => row[0]);

      const ssrMatScalar = ssr(yBarMat, 8);
      const ssrMatArr = ssr(yBarMat, [8]);
      const ssrVecScalar = ssr(yBarVec, 8);
      const ssrVecArr = ssr(yBarVec, [8]);

      const sseMatMat = sse(Y, yBarMat);
      const sseVecVec = sse(Y_DATA, yBarVec);
      const sseMatVec = sse(Y, yBarVec);
      const sseVecMat = sse(Y_DATA, yBarMat);

      const sstMatScalar = sst(Y, 8);
      const sstMatArr = sst(Y, [8]);
      const sstVecScalar = sst(Y_DATA, 8);
      const sstVecArr = sst(Y_DATA, [8]);

      assertApproxEqual(ssrMatScalar, expected.ssr, 1e-10, 'ssr(mat, scalar)');
      assertApproxEqual(ssrMatArr, expected.ssr, 1e-10, 'ssr(mat, [mean])');
      assertApproxEqual(ssrVecScalar, expected.ssr, 1e-10, 'ssr(vec, scalar)');
      assertApproxEqual(ssrVecArr, expected.ssr, 1e-10, 'ssr(vec, [mean])');

      assertApproxEqual(sseMatMat, expected.sse, 1e-10, 'sse(mat, mat)');
      assertApproxEqual(sseVecVec, expected.sse, 1e-10, 'sse(vec, vec)');
      assertApproxEqual(sseMatVec, expected.sse, 1e-10, 'sse(mat, vec)');
      assertApproxEqual(sseVecMat, expected.sse, 1e-10, 'sse(vec, mat)');

      assertApproxEqual(sstMatScalar, expected.sst, 1e-10, 'sst(mat, scalar)');
      assertApproxEqual(sstMatArr, expected.sst, 1e-10, 'sst(mat, [mean])');
      assertApproxEqual(sstVecScalar, expected.sst, 1e-10, 'sst(vec, scalar)');
      assertApproxEqual(sstVecArr, expected.sst, 1e-10, 'sst(vec, [mean])');

      // Approximate comparison per floating-point rounding on Model 1 (36.000000000000036 vs 36).
      assertApproxEqual(ssrMatScalar + sseMatMat, sstMatScalar, 1e-10, 'ssr + sse = sst');
    }

    assert.equal(ssr([], 8), 0);
    assert.equal(sse([], []), 0);
    assert.equal(sst([], 8), 0);
    assert.equal(Number.isNaN(ssr([1], [])), true);
    assert.equal(Number.isNaN(sst([1], [])), true);
  });
});

describe('src/core/regression.ts regresst contract, clamping, and fixed df = n - p p-values (AC-05)', () => {
  test('matches exact 4-key/12-key contract, ungated values, and corrected df = 6 p-values on Model 1', () => {
    const X1 = buildxmatrix(...X1_DATA);
    const Y = buildymatrix(Y_DATA);

    const twoSided = regresst(X1, Y, 2);
    const defaultSides = regresst(X1, Y);
    const oneSided = regresst(X1, Y, 1);

    assertRegresstShapeAndCoreValues(twoSided, MODEL1);
    assertRegresstShapeAndCoreValues(defaultSides, MODEL1);
    assertRegresstShapeAndCoreValues(oneSided, MODEL1);

    const twoP = twoSided.stats.map((row) => row[3]);
    const defaultP = defaultSides.stats.map((row) => row[3]);
    const oneP = oneSided.stats.map((row) => row[3]);

    assertApproxDeepEqual(twoP, MODEL1.pValuesTwoSided, 1e-10, 'Model 1 sides=2 p-values (df=6)');
    assertApproxDeepEqual(
      defaultP,
      MODEL1.pValuesTwoSided,
      1e-10,
      'Model 1 default sides p-values (df=6)'
    );
    assertApproxDeepEqual(oneP, MODEL1.pValuesOneSided, 1e-10, 'Model 1 sides=1 p-values (df=6)');
    assertApproxDeepEqual(
      oneP,
      twoP.map((p) => p / 2),
      1e-12,
      'Model 1 one-sided = half two-sided'
    );

    const ols1 = jStat.models.ols(Y_DATA.slice(), X1);
    assertApproxDeepEqual(twoP, ols1.t.p, 1e-10, 'Model 1 matches models.ols t.p');

    // Regression guard: must differ from 1.x broken df = n - p - 2 = 4 values.
    assert.ok(Math.abs(twoP[0] - MODEL1.v1BrokenPValuesTwoSided[0]) > 1e-2);
    assert.ok(Math.abs(twoP[1] - MODEL1.v1BrokenPValuesTwoSided[1]) > 1e-2);
  });

  test('matches exact ungated values (including abs t on negative coef) and corrected df = 5 p-values on Model 2', () => {
    const X2 = buildxmatrix(...ROWS_2P);
    const Y = buildymatrix(Y_DATA);

    const twoSided = regresst(X2, Y, 2);
    const defaultSides = regresst(X2, Y);
    const oneSided = regresst(X2, Y, 1);

    assertRegresstShapeAndCoreValues(twoSided, MODEL2);
    assert.ok(twoSided.stats[2][0][0] < 0, 'expected negative beta[2]');
    assert.ok(twoSided.stats[2][2] > 0, 'expected positive abs t for negative beta[2]');

    const twoP = twoSided.stats.map((row) => row[3]);
    const defaultP = defaultSides.stats.map((row) => row[3]);
    const oneP = oneSided.stats.map((row) => row[3]);

    assertApproxDeepEqual(twoP, MODEL2.pValuesTwoSided, 1e-10, 'Model 2 sides=2 p-values (df=5)');
    assertApproxDeepEqual(
      defaultP,
      MODEL2.pValuesTwoSided,
      1e-10,
      'Model 2 default sides p-values (df=5)'
    );
    assertApproxDeepEqual(oneP, MODEL2.pValuesOneSided, 1e-10, 'Model 2 sides=1 p-values (df=5)');
    assertApproxDeepEqual(
      oneP,
      twoP.map((p) => p / 2),
      1e-12,
      'Model 2 one-sided = half two-sided'
    );

    const ols2 = jStat.models.ols(Y_DATA.slice(), X2);
    assertApproxDeepEqual(twoP, ols2.t.p, 1e-10, 'Model 2 matches models.ols t.p');

    // Regression guard: must differ from 1.x broken df = n - p - 2 = 3 values.
    for (let i = 0; i < 3; i += 1) {
      assert.ok(Math.abs(twoP[i] - MODEL2.v1BrokenPValuesTwoSided[i]) > 1e-2);
    }
  });

  test('passes V2-REG-REGRESST-PVALUES dataset and fixture against closed-form df = 4 Student-t and models.ols', () => {
    const X = builddxmatrix(V2_FIX_X.map((v) => [v]));
    const Y = buildymatrix(V2_FIX_Y);

    const twoSided = regresst(X, Y, 2);
    const defaultSides = regresst(X, Y);
    const oneSided = regresst(X, Y, 1);

    const twoP = twoSided.stats.map((row) => row[3]);
    const defaultP = defaultSides.stats.map((row) => row[3]);
    const oneP = oneSided.stats.map((row) => row[3]);

    assertApproxDeepEqual(twoSided.regress, [[0.98], [2.02]], 1e-10, 'V2-REG beta');
    assertApproxDeepEqual(twoP, V2_FIX_PVALUES_TWO_SIDED, 1e-10, 'V2-REG sides=2 (df=4)');
    assertApproxDeepEqual(defaultP, V2_FIX_PVALUES_TWO_SIDED, 1e-10, 'V2-REG default sides (df=4)');
    assertApproxDeepEqual(oneP, V2_FIX_PVALUES_ONE_SIDED, 1e-10, 'V2-REG sides=1 (df=4)');
    assertApproxEqual(twoP[1], twoSided.anova.pvalue, 1e-10, 'slope p-value matches ANOVA F p');

    // Verify directly against 1.x oracle divergence.
    assert.ok(Math.abs(twoP[0] - V2_FIX_V1_BROKEN_TWO_SIDED[0]) > 2e-2);
    assert.ok(Math.abs(twoP[1] - V2_FIX_V1_BROKEN_TWO_SIDED[1]) > 4e-4);

    // Run the frozen V2-REG-REGRESST-PVALUES expectation fixture directly against pure core.
    const spec = regressionExpectations.find((item) => item.id === 'V2-REG-REGRESST-PVALUES');
    assert.ok(spec, 'expected V2-REG-REGRESST-PVALUES fixture');
    spec.run({
      builddxmatrix,
      buildymatrix,
      regresst,
      models: { ols: jStat.models.ols },
    });
  });

  test('clamps negative r2 and r2adj to 0 and handles empty matrices without throwing', () => {
    // With-intercept case where r2 = 0 and raw r2adj = -0.5 -> clamped to 0.
    const XIntercept = [
      [1, 0],
      [1, 1],
      [1, 2],
      [1, 3],
    ];
    const YOrthog = [[1], [-1], [-1], [1]];
    const resIntercept = regresst(XIntercept, YOrthog, 2);
    assertApproxEqual(resIntercept.anova.r2, 0, 1e-12, 'r2 = 0');
    assert.equal(resIntercept.anova.r2adj, 0, 'negative r2adj clamped to 0');

    // No-intercept case where both raw r2 (~ -2827.02) and raw r2adj (~ -4241.03) are negative.
    const XNoIntercept = [
      [1, 2],
      [2, 1],
      [3, 4],
      [4, 3],
    ];
    const YShifted = [[100], [101], [99], [100]];
    const resNoIntercept = regresst(XNoIntercept, YShifted, 2);
    assert.equal(resNoIntercept.anova.r2, 0, 'negative r2 clamped to 0');
    assert.equal(resNoIntercept.anova.r2adj, 0, 'negative r2adj clamped to 0');

    // Empty input boundary does not throw on X[0].length.
    const emptyRes = regresst([], []);
    assert.deepEqual(Object.keys(emptyRes).sort(), EXPECTED_REGRESST_KEYS);
    assert.deepEqual(Object.keys(emptyRes.anova).sort(), EXPECTED_ANOVA_KEYS);
    assert.deepEqual(emptyRes.regress, []);
    assert.deepEqual(emptyRes.yBar, []);
    assert.deepEqual(emptyRes.stats, []);
  });

  test('returns 0 p-values for nonzero coefficients on exact fits with dfResid > 0 while preserving NaN for 0/0', () => {
    const X = [
      [1, -1],
      [1, 0],
      [1, 1],
    ];
    const YNonzero = [[2], [4], [6]];

    for (const result of [
      regresst(X, YNonzero),
      regresst(X, YNonzero, 1),
      regresst(X, YNonzero, 2),
    ]) {
      assertApproxDeepEqual(result.regress, [[4], [2]], 1e-12, 'exact fit beta');
      assert.equal(result.anova.mse, 0);
      assert.equal(result.anova.pvalue, 0);
      assert.equal(result.stats[0][1], 0);
      assert.equal(result.stats[0][2], Infinity);
      assert.equal(result.stats[0][3], 0);
      assert.equal(result.stats[1][1], 0);
      assert.equal(result.stats[1][2], Infinity);
      assert.equal(result.stats[1][3], 0);
    }

    // Exact fit y = 2x has beta = [[0], [2]], so intercept has undefined 0/0 t-statistic (NaN)
    // while nonzero slope has |t| = Infinity and p-value = 0.
    const YZeroIntercept = [[-2], [0], [2]];
    for (const result of [
      regresst(X, YZeroIntercept),
      regresst(X, YZeroIntercept, 1),
      regresst(X, YZeroIntercept, 2),
    ]) {
      assertApproxDeepEqual(result.regress, [[0], [2]], 1e-12, 'zero-intercept exact fit beta');
      assert.equal(result.anova.mse, 0);
      assert.equal(result.stats[0][1], 0);
      assert.equal(Number.isNaN(result.stats[0][2]), true);
      assert.equal(Number.isNaN(result.stats[0][3]), true);
      assert.equal(result.stats[1][1], 0);
      assert.equal(result.stats[1][2], Infinity);
      assert.equal(result.stats[1][3], 0);
    }
  });
});

describe('src/core/regression.ts input immutability', () => {
  test('never mutates deep-frozen inputs across all 16 functions', () => {
    const frozenX1Vec = deepFreeze([...X1_DATA]);
    const frozenRows2P = deepFreeze(ROWS_2P.map((row) => [...row]));
    const frozenYVec = deepFreeze([...Y_DATA]);
    const frozenX1Mat = deepFreeze(EXPECTED_X1.map((row) => [...row]));
    const frozenYMat = deepFreeze(EXPECTED_Y.map((row) => [...row]));
    const frozenBeta = deepFreeze([[5], [1.2]]);
    const frozenYBar = deepFreeze(MODEL1.yBar.map((row) => [...row]));
    const frozenMeanArr = deepFreeze([8]);
    const frozenA = deepFreeze([
      [1, 2],
      [3, 4],
    ]);
    const frozenB = deepFreeze([
      [5, 6],
      [7, 8],
    ]);

    assert.deepEqual(buildxmatrix(...frozenX1Vec), EXPECTED_X1);
    assert.deepEqual(builddxmatrix(frozenRows2P), EXPECTED_X2);
    assert.deepEqual(buildjxmatrix(frozenRows2P), EXPECTED_X2);
    assert.deepEqual(buildymatrix(frozenYVec), EXPECTED_Y);
    assert.deepEqual(buildjymatrix(frozenYVec), EXPECTED_Y);
    assert.deepEqual(buildjymatrix(frozenA), [
      [1, 3],
      [2, 4],
    ]);
    assert.deepEqual(matrixmult(frozenA, frozenB), [
      [19, 22],
      [43, 50],
    ]);
    assert.deepEqual(matrixsubtract(frozenB, frozenA), [
      [4, 4],
      [4, 4],
    ]);
    assertApproxDeepEqual(xtranspx(frozenX1Mat), MODEL1.xtx, 1e-10);
    assertApproxDeepEqual(xtranspxinv(frozenX1Mat), MODEL1.xtxinv, 1e-10);
    assertApproxDeepEqual(regress(frozenX1Mat, frozenYMat), MODEL1.beta, 1e-10);
    assertApproxDeepEqual(jMatYBar(frozenX1Mat, frozenBeta), MODEL1.yBar, 1e-10);
    assertApproxDeepEqual(residuals(frozenYMat, frozenYBar), MODEL1.residuals, 1e-10);
    assertApproxEqual(ssr(frozenYBar, frozenMeanArr), MODEL1.ssr, 1e-10);
    assertApproxEqual(sse(frozenYMat, frozenYBar), MODEL1.sse, 1e-10);
    assertApproxEqual(sst(frozenYMat, frozenMeanArr), MODEL1.sst, 1e-10);
    const res = regresst(frozenX1Mat, frozenYMat, 2);
    assertRegresstShapeAndCoreValues(res, MODEL1);
  });
});
