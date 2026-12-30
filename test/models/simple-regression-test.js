'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const {
  jStat,
  assertApproxEqual,
  assertApproxDeepEqual,
} = require('../helpers.js');

// Exact hand-derived solution for the 10 x 2 single-predictor dataset:
// coef = [763/76, 415/418], R2 = 6889/6897, t.t[1] = 83, F_statistic = 6889 = 83^2,
// f.pvalue = t.p[1] = 4.950484466803573e-13 (df_model = 1, df_resid = 8).
const EXOG = [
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
const ENDOG = [11, 12, 13, 14, 15, 16, 17, 18, 19, 20];

const EXPECTED_COEF = [763 / 76, 415 / 418];
const EXPECTED_R2 = 6889 / 6897;
const EXPECTED_SLOPE_T = 83;
const EXPECTED_F = 6889;
const EXPECTED_F_P = 4.950484466803573e-13;

describe('jStat.models.ols (simple one-predictor regression)', () => {
  test('matches expected coefficients, R2, and F-test p-value', () => {
    const model = jStat.models.ols(ENDOG, EXOG);

    assertApproxDeepEqual(model.coef, EXPECTED_COEF, 1e-10, 'coef');
    assertApproxEqual(model.R2, EXPECTED_R2, 1e-10, 'R2');
    assertApproxEqual(model.f.pvalue, EXPECTED_F_P, 1e-13, 'f.pvalue');
  });

  test('satisfies single-predictor F = t^2 invariant', () => {
    const model = jStat.models.ols(ENDOG, EXOG);

    assert.equal(model.df_model, 1);
    assertApproxEqual(model.t.t[1], EXPECTED_SLOPE_T, 1e-9, 'slope t statistic');
    assertApproxEqual(model.f.F_statistic, EXPECTED_F, 1e-7, 'F_statistic');
    assertApproxEqual(
      model.f.F_statistic,
      model.t.t[1] * model.t.t[1],
      1e-7,
      'F_statistic = t.t[1]^2'
    );
    assertApproxEqual(model.f.pvalue, model.t.p[1], 1e-13, 'f.pvalue = t.p[1]');
  });
});
