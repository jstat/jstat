'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const {
  jStat,
  assertApproxEqual,
  assertApproxDeepEqual,
  v1Test,
} = require('../helpers.js');

// Exact hand-derived 8-observation integer dataset (n = 8, ybar = 8, sst = 36):
//   x1 = [1, 1, 2, 2, 3, 3, 4, 4]
//   x2 = [0, 2, 1, 3, 0, 2, 3, 5]
//   y  = [8, 4, 7, 7, 10, 10, 11, 7]
//
// Model 1 (y ~ 1 + x1; n = 8, p = 2, df_model = 1, df_resid = 6, 1.x ttest df = 4):
//   X^T X = [[8, 20], [20, 60]], (X^T X)^-1 = [[0.75, -0.25], [-0.25, 0.1]]
//   beta = [5, 1.2], ssr = 14.4, msr = 14.4, sse = 21.6, mse = 3.6, sst = 36, mst = 36/7
//   r2 = 0.4, r2adj = 0.3, fratio = 4, rmse = sqrt(3.6), pvalue = 1 - F_{1,6}(4)
//   se = [sqrt(2.7), 0.6], |t| = [5 / sqrt(2.7), 2]
//
// Model 2 (y ~ 1 + x1 + x2; n = 8, p = 3, df_model = 2, df_resid = 5, 1.x ttest df = 3):
//   X^T X = [[8, 20, 16], [20, 60, 48], [16, 48, 52]]
//   (X^T X)^-1 = [[3/4, -1/4, 0], [-1/4, 5/34, -1/17], [0, -1/17, 5/68]]
//   beta = [5, 2, -1], ssr = 28, msr = 14, sse = 8, mse = 1.6, sst = 36, mst = 36/7
//   r2 = 7/9, r2adj = 31/45, fratio = 8.75, rmse = sqrt(1.6), pvalue = 4*sqrt(2)/243
//   se = [sqrt(1.2), sqrt(4/17), sqrt(2/17)], |t| = [sqrt(125/6), sqrt(17), sqrt(17/2)]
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
  v1PValuesTwoSided: [0.038293214275388565, 0.11611652351681567],
  v1PValuesOneSided: [0.019146607137694283, 0.058058261758407834],
};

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
  v1PValuesTwoSided: [
    0.01972200832118043,
    0.025864584078718722,
    0.06172192909360796,
  ],
  v1PValuesOneSided: [
    0.009861004160590215,
    0.012932292039359361,
    0.03086096454680398,
  ],
};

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

function assertRegresstUngated(result, expected) {
  assert.deepEqual(Object.keys(result).sort(), EXPECTED_REGRESST_KEYS);
  assert.deepEqual(Object.keys(result.anova).sort(), EXPECTED_ANOVA_KEYS);

  assert.ok(result.regress instanceof jStat);
  assert.ok(result.yBar instanceof jStat);
  assert.ok(result.anova.residuals instanceof jStat);

  assertApproxDeepEqual(result.regress.toArray(), expected.beta, 1e-10, 'regress');
  assertApproxDeepEqual(result.yBar.toArray(), expected.yBar, 1e-10, 'yBar');
  assertApproxDeepEqual(
    result.anova.residuals.toArray(),
    expected.residuals,
    1e-10,
    'anova.residuals'
  );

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
    assert.ok(Array.isArray(row[0]));
    assert.equal(row[0].length, 1);
    assertApproxEqual(row[0][0], expected.coef[i], 1e-10, `stats[${i}][0][0]`);
    assertApproxEqual(row[1], expected.se[i], 1e-10, `stats[${i}][1] (se)`);
    assertApproxEqual(row[2], expected.absT[i], 1e-10, `stats[${i}][2] (|t|)`);
  }
}

describe('jStat regression statics', () => {
  describe('design and response matrix builders', () => {
    test('buildxmatrix prepends a leading 1 to each variadic observation row', () => {
      const X1 = jStat.buildxmatrix(...X1_DATA);
      assert.ok(X1 instanceof jStat);
      assert.equal(X1.rows(), 8);
      assert.equal(X1.cols(), 2);
      assert.deepEqual(X1.toArray(), EXPECTED_X1);

      const X2 = jStat.buildxmatrix(...ROWS_2P);
      assert.ok(X2 instanceof jStat);
      assert.equal(X2.rows(), 8);
      assert.equal(X2.cols(), 3);
      assert.deepEqual(X2.toArray(), EXPECTED_X2);
    });

    test('builddxmatrix prepends a leading 1 to each row in an array of observations', () => {
      const X1 = jStat.builddxmatrix(X1_DATA);
      assert.ok(X1 instanceof jStat);
      assert.deepEqual(X1.toArray(), EXPECTED_X1);

      const X2 = jStat.builddxmatrix(ROWS_2P);
      assert.ok(X2 instanceof jStat);
      assert.deepEqual(X2.toArray(), EXPECTED_X2);
    });

    test('buildjxmatrix prepends a leading 1 to each row of a jStat matrix', () => {
      const X1 = jStat.buildjxmatrix(jStat(X1_DATA.map((v) => [v])));
      assert.ok(X1 instanceof jStat);
      assert.deepEqual(X1.toArray(), EXPECTED_X1);

      const X2 = jStat.buildjxmatrix(jStat(ROWS_2P));
      assert.ok(X2 instanceof jStat);
      assert.deepEqual(X2.toArray(), EXPECTED_X2);
    });

    test('buildymatrix and buildjymatrix produce n x 1 column jStat matrices', () => {
      const Y = jStat.buildymatrix(Y_DATA);
      assert.ok(Y instanceof jStat);
      assert.equal(Y.rows(), 8);
      assert.equal(Y.cols(), 1);
      assert.deepEqual(Y.toArray(), EXPECTED_Y);

      const JY = jStat.buildjymatrix(jStat(Y_DATA));
      assert.ok(JY instanceof jStat);
      assert.equal(JY.rows(), 8);
      assert.equal(JY.cols(), 1);
      assert.deepEqual(JY.toArray(), EXPECTED_Y);
    });
  });

  describe('matrix operations (matrixmult and matrixsubtract)', () => {
    test('matrixmult computes a rectangular product on jStat instances', () => {
      const A = jStat([
        [1, 2],
        [3, 4],
        [5, 6],
      ]);
      const B = jStat([
        [1, 0, -1, 2],
        [0, 1, 2, -1],
      ]);
      const product = jStat.matrixmult(A, B);

      assert.ok(product instanceof jStat);
      assert.deepEqual(product.toArray(), [
        [1, 2, 3, 0],
        [3, 4, 5, 2],
        [5, 6, 7, 4],
      ]);
    });

    test('matrixmult supports a single-row right operand', () => {
      const left = jStat([[2], [3], [4]]);
      const right = jStat([[10, 20, 30]]);
      const product = jStat.matrixmult(left, right);

      assert.ok(product instanceof jStat);
      assert.deepEqual(product.toArray(), [
        [20, 40, 60],
        [30, 60, 90],
        [40, 80, 120],
      ]);
    });

    test('matrixmult returns undefined for incompatible matrix shapes', () => {
      const A = jStat([
        [1, 2],
        [3, 4],
      ]);
      const B = jStat([
        [1, 2],
        [3, 4],
        [5, 6],
      ]);

      assert.equal(jStat.matrixmult(A, B), undefined);
    });

    test('matrixsubtract subtracts equal-shape matrices and returns a jStat instance', () => {
      const A = jStat([
        [10, 20],
        [30, 40],
      ]);
      const B = jStat([
        [1, 2],
        [3, 4],
      ]);
      const diff = jStat.matrixsubtract(A, B);

      assert.ok(diff instanceof jStat);
      assert.deepEqual(diff.toArray(), [
        [9, 18],
        [27, 36],
      ]);
    });
  });

  describe('normal equations, fit, residuals, and sum-of-squares statics', () => {
    test('xtranspx and xtranspxinv match exact normal-equation matrices for 1 and 2 predictors', () => {
      const cases = [
        { X: jStat.buildxmatrix(...X1_DATA), expected: MODEL1 },
        { X: jStat.buildxmatrix(...ROWS_2P), expected: MODEL2 },
      ];

      for (const { X, expected } of cases) {
        const xtx = jStat.xtranspx(X);
        assert.ok(xtx instanceof jStat);
        assertApproxDeepEqual(xtx.toArray(), expected.xtx, 1e-10, 'xtranspx');

        const xtxinv = jStat.xtranspxinv(X);
        assert.ok(Array.isArray(xtxinv));
        assert.equal(xtxinv instanceof jStat, false);
        assertApproxDeepEqual(xtxinv, expected.xtxinv, 1e-10, 'xtranspxinv');
      }
    });

    test('regress, jMatYBar, residuals, ssr, sse, and sst match exact solutions for 1 and 2 predictors', () => {
      const Y = jStat.buildymatrix(Y_DATA);
      const yMeanVec = Y.mean();
      const cases = [
        { X: jStat.buildxmatrix(...X1_DATA), expected: MODEL1 },
        { X: jStat.buildxmatrix(...ROWS_2P), expected: MODEL2 },
      ];

      for (const { X, expected } of cases) {
        const beta = jStat.regress(X, Y);
        assert.ok(beta instanceof jStat);
        assertApproxDeepEqual(beta.toArray(), expected.beta, 1e-10, 'regress');

        const yBar = jStat.jMatYBar(X, beta);
        assert.ok(yBar instanceof jStat);
        assertApproxDeepEqual(yBar.toArray(), expected.yBar, 1e-10, 'jMatYBar');

        const resid = jStat.residuals(Y, yBar);
        assert.ok(resid instanceof jStat);
        assertApproxDeepEqual(resid.toArray(), expected.residuals, 1e-10, 'residuals');

        const ssrScalar = jStat.ssr(yBar, 8);
        const ssrFromMean = jStat.ssr(yBar, yMeanVec);
        const sseVal = jStat.sse(Y, yBar);
        const sstScalar = jStat.sst(Y, 8);
        const sstFromMean = jStat.sst(Y, yMeanVec);

        assertApproxEqual(ssrScalar, expected.ssr, 1e-10, 'ssr (scalar mean)');
        assertApproxEqual(ssrFromMean, expected.ssr, 1e-10, 'ssr (Y.mean())');
        assertApproxEqual(sseVal, expected.sse, 1e-10, 'sse');
        assertApproxEqual(sstScalar, expected.sst, 1e-10, 'sst (scalar mean)');
        assertApproxEqual(sstFromMean, expected.sst, 1e-10, 'sst (Y.mean())');
        assertApproxEqual(ssrScalar + sseVal, sstScalar, 1e-10, 'ssr + sse = sst');
      }
    });

    test('regress coefficients match models.ols on the same design matrix', () => {
      const Y = jStat.buildymatrix(Y_DATA);
      const matrices = [
        jStat.buildxmatrix(...X1_DATA),
        jStat.buildxmatrix(...ROWS_2P),
      ];

      for (const X of matrices) {
        const beta = jStat.regress(X, Y).toArray().map((row) => row[0]);
        const ols = jStat.models.ols(Y_DATA, X.toArray());
        assertApproxDeepEqual(beta, ols.coef, 1e-10, 'regress matches models.ols coef');
      }
    });
  });

  describe('regresst (ungated contract — preserved in v2)', () => {
    test('matches exact ungated shape, anova, and stats[i][0..2] for one predictor', () => {
      const X1 = jStat.buildxmatrix(...X1_DATA);
      const Y = jStat.buildymatrix(Y_DATA);
      const result = jStat.regresst(X1, Y, 2);

      assertRegresstUngated(result, MODEL1);
    });

    test('matches exact ungated shape, anova, and stats[i][0..2] for two predictors (including abs t on negative coef)', () => {
      const X2 = jStat.buildxmatrix(...ROWS_2P);
      const Y = jStat.buildymatrix(Y_DATA);
      const result = jStat.regresst(X2, Y, 2);

      assertRegresstUngated(result, MODEL2);
      assert.ok(result.stats[2][0][0] < 0, 'expected negative beta[2]');
      assert.ok(result.stats[2][2] > 0, 'expected positive abs t statistic for negative beta[2]');
    });
  });

  describe('regresst 1.x coefficient p-values (v1Test gated)', () => {
    v1Test(
      'uses n - p - 2 degrees of freedom for one-predictor coefficient p-values (sides=2, default, sides=1)',
      () => {
        const X1 = jStat.buildxmatrix(...X1_DATA);
        const Y = jStat.buildymatrix(Y_DATA);

        const twoSided = jStat.regresst(X1, Y, 2);
        const defaultSides = jStat.regresst(X1, Y);
        const oneSided = jStat.regresst(X1, Y, 1);

        assertApproxDeepEqual(
          twoSided.stats.map((row) => row[3]),
          MODEL1.v1PValuesTwoSided,
          1e-10,
          'sides=2 p-values (df=4)'
        );
        assertApproxDeepEqual(
          defaultSides.stats.map((row) => row[3]),
          MODEL1.v1PValuesTwoSided,
          1e-10,
          'default sides p-values (df=4)'
        );
        assertApproxDeepEqual(
          oneSided.stats.map((row) => row[3]),
          MODEL1.v1PValuesOneSided,
          1e-10,
          'sides=1 p-values (df=4)'
        );
      }
    );

    v1Test(
      'uses n - p - 2 degrees of freedom for two-predictor coefficient p-values (sides=2, default, sides=1)',
      () => {
        const X2 = jStat.buildxmatrix(...ROWS_2P);
        const Y = jStat.buildymatrix(Y_DATA);

        const twoSided = jStat.regresst(X2, Y, 2);
        const defaultSides = jStat.regresst(X2, Y);
        const oneSided = jStat.regresst(X2, Y, 1);

        assertApproxDeepEqual(
          twoSided.stats.map((row) => row[3]),
          MODEL2.v1PValuesTwoSided,
          1e-10,
          'sides=2 p-values (df=3)'
        );
        assertApproxDeepEqual(
          defaultSides.stats.map((row) => row[3]),
          MODEL2.v1PValuesTwoSided,
          1e-10,
          'default sides p-values (df=3)'
        );
        assertApproxDeepEqual(
          oneSided.stats.map((row) => row[3]),
          MODEL2.v1PValuesOneSided,
          1e-10,
          'sides=1 p-values (df=3)'
        );
      }
    );
  });
});
