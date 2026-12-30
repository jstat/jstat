'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const {
  jStat,
  assertApproxEqual,
  assertApproxDeepEqual,
} = require('../helpers.js');

// Exact hand-derived solution for the 9 x 3 design matrix A and response b:
// det(X^T X) = 48179, ybar = 5/3, SST = 260, SSE (explained) = 3864610/48179,
// SSR (residual) = 8661930/48179, df_model = 2, df_resid = 6.
// Adjusted R^2 uses the Wherry / Ezekiel / Wherry-McNemar / Cohen-Cohen formula
// (matching R's summary.lm adjusted R^2).
const A = [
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
const b = [1, -2, 3, 4, -5, 6, 7, -8, 9];

const EXPECTED_COEF = [31904 / 48179, 28212 / 48179, 651 / 48179];
const EXPECTED_PREDICT = A.map(
  (row) => row[0] * EXPECTED_COEF[0] + row[1] * EXPECTED_COEF[1] + row[2] * EXPECTED_COEF[2]
);
const EXPECTED_RESID = b.map((y, i) => y - EXPECTED_PREDICT[i]);
const EXPECTED_YBAR = 5 / 3;
const EXPECTED_SSE = 3864610 / 48179;
const EXPECTED_SSR = 8661930 / 48179;
const EXPECTED_SST = 260;
const EXPECTED_R2 = 386461 / 1252654;
const EXPECTED_ADJUST_R2 = 1 - (1 - EXPECTED_R2) * (8 / 6);
const EXPECTED_SIGMA_HAT = Math.sqrt(1443655 / 48179);
const EXPECTED_SE = [
  EXPECTED_SIGMA_HAT * Math.sqrt(15417 / 48179),
  EXPECTED_SIGMA_HAT * Math.sqrt(206 / 48179),
  EXPECTED_SIGMA_HAT * Math.sqrt(2106 / 48179),
];
const EXPECTED_T = EXPECTED_COEF.map((c, i) => c / EXPECTED_SE[i]);
// Exact closed-form two-sided Student-t p-values for df = 6.
const EXPECTED_T_P = [
  0.8377444317889271,
  0.15296736158442337,
  0.9909627983826591,
];
// Exact Student-t 0.975 quantile for df = 6 (independent of jStat.studentt.inv).
const QT_975_DF6 = 2.446911851144969;
const EXPECTED_INTERVAL95 = EXPECTED_COEF.map((c, i) => [
  c - QT_975_DF6 * EXPECTED_SE[i],
  c + QT_975_DF6 * EXPECTED_SE[i],
]);
const EXPECTED_F = 1932305 / 1443655;
// Exact closed-form upper tail of F(2, 6): (1 + (2 * F) / 6)^(-3).
const EXPECTED_F_P = Math.pow(1 + (2 * EXPECTED_F) / 6, -3);

const EXPECTED_TOP_KEYS = [
  'R2',
  'SSE',
  'SSR',
  'SST',
  'adjust_R2',
  'coef',
  'df_model',
  'df_resid',
  'endog',
  'exog',
  'f',
  'nobs',
  'predict',
  'resid',
  't',
  'ybar',
];
const EXPECTED_T_KEYS = ['interval95', 'p', 'se', 'sigmaHat', 't'];
const EXPECTED_F_KEYS = ['F_statistic', 'pvalue'];

describe('jStat.models.ols (two-predictor R2 model)', () => {
  test('returns complete result shape and exact values for all ols fields', () => {
    const model = jStat.models.ols(b, A);

    assert.deepEqual(Object.keys(model).sort(), EXPECTED_TOP_KEYS);
    assert.deepEqual(Object.keys(model.t).sort(), EXPECTED_T_KEYS);
    assert.deepEqual(Object.keys(model.f).sort(), EXPECTED_F_KEYS);

    assert.deepEqual(model.exog, A);
    assert.deepEqual(model.endog, b);
    assert.equal(model.nobs, 9);
    assert.equal(model.df_model, 2);
    assert.equal(model.df_resid, 6);

    assertApproxDeepEqual(model.coef, EXPECTED_COEF, 1e-10, 'coef');
    assertApproxDeepEqual(model.predict, EXPECTED_PREDICT, 1e-10, 'predict');
    assertApproxDeepEqual(model.resid, EXPECTED_RESID, 1e-10, 'resid');
    assertApproxEqual(model.ybar, EXPECTED_YBAR, 1e-10, 'ybar');

    assertApproxEqual(model.SSE, EXPECTED_SSE, 1e-10, 'SSE (explained)');
    assertApproxEqual(model.SSR, EXPECTED_SSR, 1e-10, 'SSR (residual)');
    assertApproxEqual(model.SST, EXPECTED_SST, 1e-10, 'SST');
    assertApproxEqual(model.R2, EXPECTED_R2, 1e-10, 'R2');
    assertApproxEqual(model.adjust_R2, EXPECTED_ADJUST_R2, 1e-10, 'adjust_R2');

    assertApproxEqual(model.t.sigmaHat, EXPECTED_SIGMA_HAT, 1e-10, 't.sigmaHat');
    assertApproxDeepEqual(model.t.se, EXPECTED_SE, 1e-10, 't.se');
    assertApproxDeepEqual(model.t.t, EXPECTED_T, 1e-10, 't.t');
    assertApproxDeepEqual(model.t.p, EXPECTED_T_P, 1e-10, 't.p');
    assertApproxDeepEqual(model.t.interval95, EXPECTED_INTERVAL95, 1e-7, 't.interval95');
    for (let i = 0; i < model.coef.length; i += 1) {
      const [lo, hi] = model.t.interval95[i];
      assertApproxEqual((lo + hi) / 2, model.coef[i], 1e-12, `t.interval95[${i}] midpoint`);
    }

    assertApproxEqual(model.f.F_statistic, EXPECTED_F, 1e-10, 'f.F_statistic');
    assertApproxEqual(model.f.pvalue, EXPECTED_F_P, 1e-10, 'f.pvalue');
  });

  test('locks SSE as explained sum of squares and SSR as residual sum of squares', () => {
    const model = jStat.models.ols(b, A);
    const explained = model.predict.reduce(
      (acc, p) => acc + Math.pow(p - model.ybar, 2),
      0
    );
    const residual = model.endog.reduce(
      (acc, y, i) => acc + Math.pow(y - model.predict[i], 2),
      0
    );

    assertApproxEqual(model.SSE, explained, 1e-10, 'SSE equals explained SS');
    assertApproxEqual(model.SSR, residual, 1e-10, 'SSR equals residual SS');
    assert.ok(model.SSE < model.SSR, 'expected SSE < SSR on this dataset');
  });

  test('satisfies OLS invariants (SST decomposition, predict + resid, column orthogonality)', () => {
    const model = jStat.models.ols(b, A);

    assertApproxEqual(model.SST, model.SSE + model.SSR, 1e-12, 'SST = SSE + SSR');

    for (let i = 0; i < b.length; i += 1) {
      assertApproxEqual(model.predict[i] + model.resid[i], b[i], 1e-12, `predict[${i}] + resid[${i}]`);
    }

    for (let col = 0; col < A[0].length; col += 1) {
      const dot = A.reduce((acc, row, i) => acc + row[col] * model.resid[i], 0);
      assertApproxEqual(dot, 0, 1e-10, `column ${col} orthogonal to residuals`);
    }
  });
});
