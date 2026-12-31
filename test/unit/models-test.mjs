import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { ols } from '../../src/core/models.ts';
import {
  studenttCdf,
  studenttInv,
} from '../../src/core/distributions/continuous-location/laplace-studentt-noncentralt.ts';

const require = createRequire(import.meta.url);
const jStat = require('../fixtures/jstat-1.9.6.js');
const { assertApproxEqual, assertApproxDeepEqual } = require('../helpers.js');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..', '..');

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

// Exact hand-derived solution for the 9 x 3 design matrix A and response b
// (from test/models/R2-test.js):
// det(X^T X) = 48179, ybar = 5/3, SST = 260, SSE (explained) = 3864610/48179,
// SSR (residual) = 8661930/48179, df_model = 2, df_resid = 6.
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
const R2_EXPECTED_COEF = [31904 / 48179, 28212 / 48179, 651 / 48179];
const R2_EXPECTED_PREDICT = R2_EXOG.map(
  (row) =>
    row[0] * R2_EXPECTED_COEF[0] + row[1] * R2_EXPECTED_COEF[1] + row[2] * R2_EXPECTED_COEF[2]
);
const R2_EXPECTED_RESID = R2_ENDOG.map((y, i) => y - R2_EXPECTED_PREDICT[i]);
const R2_EXPECTED_YBAR = 5 / 3;
const R2_EXPECTED_SSE = 3864610 / 48179;
const R2_EXPECTED_SSR = 8661930 / 48179;
const R2_EXPECTED_SST = 260;
const R2_EXPECTED_R2 = 386461 / 1252654;
const R2_EXPECTED_ADJUST_R2 = 1 - (1 - R2_EXPECTED_R2) * (8 / 6);
const R2_EXPECTED_SIGMA_HAT = Math.sqrt(1443655 / 48179);
const R2_EXPECTED_SE = [
  R2_EXPECTED_SIGMA_HAT * Math.sqrt(15417 / 48179),
  R2_EXPECTED_SIGMA_HAT * Math.sqrt(206 / 48179),
  R2_EXPECTED_SIGMA_HAT * Math.sqrt(2106 / 48179),
];
const R2_EXPECTED_T = R2_EXPECTED_COEF.map((c, i) => c / R2_EXPECTED_SE[i]);
const R2_EXPECTED_T_P = [0.8377444317889271, 0.15296736158442337, 0.9909627983826591];
const QT_975_DF6 = 2.446911851144969;
const R2_EXPECTED_INTERVAL95 = R2_EXPECTED_COEF.map((c, i) => [
  c - QT_975_DF6 * R2_EXPECTED_SE[i],
  c + QT_975_DF6 * R2_EXPECTED_SE[i],
]);
const R2_EXPECTED_F = 1932305 / 1443655;
const R2_EXPECTED_F_P = Math.pow(1 + (2 * R2_EXPECTED_F) / 6, -3);

// Exact hand-derived solution for the 10 x 2 single-predictor dataset
// (from test/models/simple-regression-test.js):
const SIMPLE_EXOG = [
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
const SIMPLE_ENDOG = [11, 12, 13, 14, 15, 16, 17, 18, 19, 20];
const SIMPLE_EXPECTED_COEF = [763 / 76, 415 / 418];
const SIMPLE_EXPECTED_R2 = 6889 / 6897;
const SIMPLE_EXPECTED_SLOPE_T = 83;
const SIMPLE_EXPECTED_F = 6889;
const SIMPLE_EXPECTED_F_P = 4.950484466803573e-13;

function deepFreezeVector(vec) {
  return Object.freeze([...vec]);
}

function deepFreezeMatrix(mat) {
  return Object.freeze(mat.map((row) => Object.freeze([...row])));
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

function assertOlsShape(model) {
  assert.deepStrictEqual(Object.keys(model).sort(), EXPECTED_TOP_KEYS);
  assert.strictEqual(Object.keys(model).length, 16);
  assert.deepStrictEqual(Object.keys(model.t).sort(), EXPECTED_T_KEYS);
  assert.strictEqual(Object.keys(model.t).length, 5);
  assert.deepStrictEqual(Object.keys(model.f).sort(), EXPECTED_F_KEYS);
  assert.strictEqual(Object.keys(model.f).length, 2);
}

function assertOlsOracleParity(actual, expected, tol = 1e-10, largeScaleTol = tol) {
  assertOlsShape(actual);
  assert.deepStrictEqual(actual.exog, expected.exog);
  assert.deepStrictEqual(actual.endog, expected.endog);
  assert.strictEqual(actual.nobs, expected.nobs);
  assert.strictEqual(actual.df_model, expected.df_model);
  assert.strictEqual(actual.df_resid, expected.df_resid);

  assertApproxDeepEqual(actual.coef, expected.coef, tol, 'parity coef');
  assertApproxDeepEqual(actual.predict, expected.predict, tol, 'parity predict');
  assertApproxDeepEqual(actual.resid, expected.resid, tol, 'parity resid');
  assertApproxEqual(actual.ybar, expected.ybar, tol, 'parity ybar');

  assertApproxEqual(actual.SST, expected.SST, largeScaleTol, 'parity SST');
  assertApproxEqual(actual.SSE, expected.SSE, largeScaleTol, 'parity SSE');
  assertApproxEqual(actual.SSR, expected.SSR, largeScaleTol, 'parity SSR');
  assertApproxEqual(actual.R2, expected.R2, tol, 'parity R2');
  assertApproxEqual(actual.adjust_R2, expected.adjust_R2, tol, 'parity adjust_R2');

  assertApproxEqual(actual.t.sigmaHat, expected.t.sigmaHat, tol, 'parity t.sigmaHat');
  assertApproxDeepEqual(actual.t.se, expected.t.se, tol, 'parity t.se');
  assertApproxDeepEqual(actual.t.t, expected.t.t, tol, 'parity t.t');
  const distTol = Math.max(tol, 1e-6);
  assertApproxDeepEqual(actual.t.p, expected.t.p, distTol, 'parity t.p');
  assertApproxDeepEqual(actual.t.interval95, expected.t.interval95, distTol, 'parity t.interval95');

  assertApproxEqual(actual.f.F_statistic, expected.f.F_statistic, largeScaleTol, 'parity F');
  assertApproxEqual(actual.f.pvalue, expected.f.pvalue, distTol, 'parity f.pvalue');
}

function assertOlsInvariants(model, endog, exog, tol = 1e-10, hasIntercept = true) {
  assertApproxEqual(model.SST, model.SSE + model.SSR, tol, 'SST = SSE + SSR');
  assertApproxEqual(model.R2, model.SSE / model.SST, tol, 'R2 = SSE / SST');
  assertApproxEqual(
    model.adjust_R2,
    1 - (1 - model.R2) * ((model.nobs - 1) / model.df_resid),
    tol,
    'Wherry/Ezekiel adjust_R2'
  );

  for (let i = 0; i < endog.length; i += 1) {
    assertApproxEqual(
      model.predict[i] + model.resid[i],
      endog[i],
      tol,
      `predict[${i}] + resid[${i}]`
    );
  }

  for (let j = 0; j < exog[0].length; j += 1) {
    let dot = 0;
    for (let i = 0; i < exog.length; i += 1) {
      dot += exog[i][j] * model.resid[i];
    }
    assertApproxEqual(dot, 0, tol, `column ${j} orthogonal to residuals`);
  }

  if (hasIntercept) {
    let residSum = 0;
    for (let i = 0; i < model.resid.length; i += 1) {
      residSum += model.resid[i];
    }
    assertApproxEqual(residSum, 0, tol, 'sum(resid) = 0 with intercept');
  }

  const crit = studenttInv(0.975, model.df_resid);
  for (let j = 0; j < model.coef.length; j += 1) {
    const [lo, hi] = model.t.interval95[j];
    assertApproxEqual((lo + hi) / 2, model.coef[j], tol, `interval95[${j}] midpoint`);
    assertApproxEqual((hi - lo) / 2, crit * model.t.se[j], tol, `interval95[${j}] half-width`);
    assertApproxEqual(
      model.t.p[j],
      2 * studenttCdf(-Math.abs(model.t.t[j]), model.df_resid),
      tol,
      `t.p[${j}] two-sided identity`
    );
  }
}

describe('src/core/models.ts ols() — two-predictor 9x3 dataset (R2-test.js)', () => {
  test('returns exact 16-key shape, hand-derived rational values, and full 1.x oracle parity', () => {
    const model = ols(R2_ENDOG, R2_EXOG);
    const oracle = jStat.models.ols(R2_ENDOG, R2_EXOG);

    assertOlsShape(model);
    assert.deepStrictEqual(model.exog, R2_EXOG);
    assert.deepStrictEqual(model.endog, R2_ENDOG);
    assert.strictEqual(model.nobs, 9);
    assert.strictEqual(model.df_model, 2);
    assert.strictEqual(model.df_resid, 6);

    assertApproxDeepEqual(model.coef, R2_EXPECTED_COEF, 1e-10, 'coef');
    assertApproxDeepEqual(model.predict, R2_EXPECTED_PREDICT, 1e-10, 'predict');
    assertApproxDeepEqual(model.resid, R2_EXPECTED_RESID, 1e-10, 'resid');
    assertApproxEqual(model.ybar, R2_EXPECTED_YBAR, 1e-10, 'ybar');

    assertApproxEqual(model.SSE, R2_EXPECTED_SSE, 1e-10, 'SSE (explained)');
    assertApproxEqual(model.SSR, R2_EXPECTED_SSR, 1e-10, 'SSR (residual)');
    assertApproxEqual(model.SST, R2_EXPECTED_SST, 1e-10, 'SST');
    assertApproxEqual(model.R2, R2_EXPECTED_R2, 1e-10, 'R2');
    assertApproxEqual(model.adjust_R2, R2_EXPECTED_ADJUST_R2, 1e-10, 'adjust_R2');

    assertApproxEqual(model.t.sigmaHat, R2_EXPECTED_SIGMA_HAT, 1e-10, 't.sigmaHat');
    assertApproxDeepEqual(model.t.se, R2_EXPECTED_SE, 1e-10, 't.se');
    assertApproxDeepEqual(model.t.t, R2_EXPECTED_T, 1e-10, 't.t');
    assertApproxDeepEqual(model.t.p, R2_EXPECTED_T_P, 1e-10, 't.p');
    assertApproxDeepEqual(model.t.interval95, R2_EXPECTED_INTERVAL95, 1e-7, 't.interval95');

    assertApproxEqual(model.f.F_statistic, R2_EXPECTED_F, 1e-10, 'f.F_statistic');
    assertApproxEqual(model.f.pvalue, R2_EXPECTED_F_P, 1e-10, 'f.pvalue');

    // Explicitly lock SSE = explained SS and SSR = residual SS.
    const explained = model.predict.reduce(
      (acc, p) => acc + (p - model.ybar) * (p - model.ybar),
      0
    );
    const residual = model.endog.reduce(
      (acc, y, i) => acc + (y - model.predict[i]) * (y - model.predict[i]),
      0
    );
    assertApproxEqual(model.SSE, explained, 1e-10, 'SSE equals explained SS');
    assertApproxEqual(model.SSR, residual, 1e-10, 'SSR equals residual SS');
    assert.ok(model.SSE < model.SSR, 'expected SSE < SSR on 9x3 dataset');

    assertOlsOracleParity(model, oracle, 1e-10);
    assertOlsInvariants(model, R2_ENDOG, R2_EXOG, 1e-10);
  });
});

describe('src/core/models.ts ols() — single-predictor 10x2 dataset (simple-regression-test.js)', () => {
  test('matches exact solution, F = t^2 identity, and 1.x oracle parity', () => {
    const model = ols(SIMPLE_ENDOG, SIMPLE_EXOG);
    const oracle = jStat.models.ols(SIMPLE_ENDOG, SIMPLE_EXOG);

    assert.strictEqual(model.nobs, 10);
    assert.strictEqual(model.df_model, 1);
    assert.strictEqual(model.df_resid, 8);
    assertApproxDeepEqual(model.coef, SIMPLE_EXPECTED_COEF, 1e-10, 'coef');
    assertApproxEqual(model.R2, SIMPLE_EXPECTED_R2, 1e-10, 'R2');
    assertApproxEqual(model.t.t[1], SIMPLE_EXPECTED_SLOPE_T, 1e-9, 'slope t statistic');
    assertApproxEqual(model.f.F_statistic, SIMPLE_EXPECTED_F, 1e-7, 'F_statistic');
    assertApproxEqual(model.f.pvalue, SIMPLE_EXPECTED_F_P, 1e-13, 'f.pvalue');
    assertApproxEqual(
      model.f.F_statistic,
      model.t.t[1] * model.t.t[1],
      1e-7,
      'F_statistic = t.t[1]^2'
    );
    assertApproxEqual(model.f.pvalue, model.t.p[1], 1e-13, 'f.pvalue = t.p[1]');

    assertOlsOracleParity(model, oracle, 1e-10, 1e-7);
    assertOlsInvariants(model, SIMPLE_ENDOG, SIMPLE_EXOG, 1e-10);
  });

  test('preserves F = t^2 and fit summaries when intercept is in the last column', () => {
    const original = ols(SIMPLE_ENDOG, SIMPLE_EXOG);
    const swappedExog = SIMPLE_EXOG.map(([intercept, x]) => [x, intercept]);
    const swapped = ols(SIMPLE_ENDOG, swappedExog);
    const oracle = jStat.models.ols(SIMPLE_ENDOG, swappedExog);

    assertApproxDeepEqual(
      swapped.coef,
      [original.coef[1], original.coef[0]],
      1e-10,
      'swapped coef'
    );
    assertApproxDeepEqual(swapped.t.se, [original.t.se[1], original.t.se[0]], 1e-10, 'swapped se');
    assertApproxDeepEqual(swapped.t.t, [original.t.t[1], original.t.t[0]], 1e-9, 'swapped t');
    assertApproxDeepEqual(swapped.t.p, [original.t.p[1], original.t.p[0]], 1e-12, 'swapped p');
    assertApproxEqual(
      swapped.f.F_statistic,
      swapped.t.t[0] * swapped.t.t[0],
      1e-7,
      'F_statistic = t.t[0]^2'
    );
    assertApproxEqual(swapped.f.pvalue, swapped.t.p[0], 1e-13, 'f.pvalue = t.p[0]');
    assertApproxEqual(swapped.R2, original.R2, 1e-12, 'R2 invariant');
    assertApproxEqual(swapped.adjust_R2, original.adjust_R2, 1e-12, 'adjust_R2 invariant');
    assertApproxEqual(swapped.f.F_statistic, original.f.F_statistic, 1e-7, 'F invariant');
    assertApproxEqual(swapped.f.pvalue, original.f.pvalue, 1e-13, 'f.pvalue invariant');

    assertOlsOracleParity(swapped, oracle, 1e-10, 1e-7);
    assertOlsInvariants(swapped, SIMPLE_ENDOG, swappedExog, 1e-10);
  });
});

describe('src/core/models.ts ols() — 944x6 dataset & V2-REG-REGRESST-PVALUES dataset', () => {
  test('matches thousand-size-test.js published values, full 16-field 1.x parity, and invariants', () => {
    const { exog, endog } = loadThousandSizeDataset();
    const model = ols(endog, exog);
    const oracle = jStat.models.ols(endog, exog);

    assert.strictEqual(model.nobs, 944);
    assert.strictEqual(model.df_model, 5);
    assert.strictEqual(model.df_resid, 938);

    const legacyTol = 0.01;
    assertApproxEqual(model.coef[0], -0.06, legacyTol, 'coef[0]');
    assertApproxEqual(model.coef[1], 0.9772, legacyTol, 'coef[1]');
    assertApproxEqual(model.coef[2], -0.0033, legacyTol, 'coef[2]');
    assertApproxEqual(model.coef[3], 0.1608, legacyTol, 'coef[3]');
    assertApproxEqual(model.coef[4], 0.052, legacyTol, 'coef[4]');
    assertApproxEqual(model.coef[5], -2.6639, legacyTol, 'coef[5]');
    assertApproxEqual(model.R2, 0.437, legacyTol, 'R2');
    assertApproxEqual(model.f.pvalue, 0, legacyTol, 'f.pvalue');

    assertOlsOracleParity(model, oracle, 1e-10, 1e-8);
    assertOlsInvariants(model, endog, exog, 1e-8);
  });

  test('matches 1.x oracle and F = t^2 on V2-REG-REGRESST-PVALUES 6x2 dataset', () => {
    const x = [1, 2, 3, 4, 5, 6];
    const y = [3.1, 4.9, 7.2, 8.8, 11.1, 13.2];
    const exog = x.map((v) => [1, v]);

    const model = ols(y, exog);
    const oracle = jStat.models.ols(y, exog);

    assert.strictEqual(model.nobs, 6);
    assert.strictEqual(model.df_model, 1);
    assert.strictEqual(model.df_resid, 4);
    assertApproxEqual(
      model.f.F_statistic,
      model.t.t[1] * model.t.t[1],
      1e-8,
      'F_statistic = t.t[1]^2'
    );
    assertApproxEqual(model.f.pvalue, model.t.p[1], 1e-12, 'f.pvalue = t.p[1]');

    assertOlsOracleParity(model, oracle, 1e-10, 1e-8);
    assertOlsInvariants(model, y, exog, 1e-10);
  });
});

describe('src/core/models.ts ols() — column-permutation invariance', () => {
  test('permutes per-coefficient outputs and preserves model-level summaries under [0,1,2] -> [2,0,1]', () => {
    const baseline = ols(R2_ENDOG, R2_EXOG);
    const permutedExog = R2_EXOG.map((row) => [row[2], row[0], row[1]]);
    const permuted = ols(R2_ENDOG, permutedExog);
    const oracle = jStat.models.ols(R2_ENDOG, permutedExog);

    const perm = [2, 0, 1];
    assertApproxDeepEqual(
      permuted.coef,
      perm.map((idx) => baseline.coef[idx]),
      1e-10,
      'permuted coef'
    );
    assertApproxDeepEqual(
      permuted.t.se,
      perm.map((idx) => baseline.t.se[idx]),
      1e-10,
      'permuted t.se'
    );
    assertApproxDeepEqual(
      permuted.t.t,
      perm.map((idx) => baseline.t.t[idx]),
      1e-10,
      'permuted t.t'
    );
    assertApproxDeepEqual(
      permuted.t.p,
      perm.map((idx) => baseline.t.p[idx]),
      1e-10,
      'permuted t.p'
    );
    assertApproxDeepEqual(
      permuted.t.interval95,
      perm.map((idx) => baseline.t.interval95[idx]),
      1e-10,
      'permuted t.interval95'
    );

    assertApproxDeepEqual(permuted.predict, baseline.predict, 1e-10, 'predict invariant');
    assertApproxDeepEqual(permuted.resid, baseline.resid, 1e-10, 'resid invariant');
    assertApproxEqual(permuted.SST, baseline.SST, 1e-10, 'SST invariant');
    assertApproxEqual(permuted.SSE, baseline.SSE, 1e-10, 'SSE invariant');
    assertApproxEqual(permuted.SSR, baseline.SSR, 1e-10, 'SSR invariant');
    assertApproxEqual(permuted.R2, baseline.R2, 1e-10, 'R2 invariant');
    assertApproxEqual(permuted.adjust_R2, baseline.adjust_R2, 1e-10, 'adjust_R2 invariant');
    assertApproxEqual(permuted.t.sigmaHat, baseline.t.sigmaHat, 1e-10, 'sigmaHat invariant');
    assertApproxEqual(permuted.f.F_statistic, baseline.f.F_statistic, 1e-10, 'F invariant');
    assertApproxEqual(permuted.f.pvalue, baseline.f.pvalue, 1e-10, 'f.pvalue invariant');

    assertOlsOracleParity(permuted, oracle, 1e-10);
    assertOlsInvariants(permuted, R2_ENDOG, permutedExog, 1e-10);
  });
});

describe('src/core/models.ts ols() — edge cases and degenerate designs', () => {
  test('keeps standard errors finite when an auxiliary R2 rounds to one', () => {
    const m = 2 ** 28;
    const exog = [
      [1, 1, m + 1],
      [1, 1, m - 1],
      [1, -1, -m + 1],
      [1, -1, -m - 1],
    ];
    // Removing m times the second column from the third leaves [1, -1, 1, -1].
    // Its squared norm is 4, even though adding 4 to 4*m^2 rounds back to 4*m^2.
    // The response adds the orthogonal residual [1, -1, -1, 1], so sigmaHat = 2.
    const model = ols([2, -2, 0, 0], exog);
    assertApproxEqual(model.t.se[2], 1, 1e-10, 'standard error');
    assertApproxEqual(model.t.p[2], 0.5, 1e-8, 'two-sided p-value with one residual df');
  });

  test('handles single-column intercept-only design without throwing and computes exact se/t', () => {
    const exog = [[1], [1], [1], [1]];
    const endog = [2, 4, 6, 8];
    const model = ols(endog, exog);

    assertOlsShape(model);
    assert.strictEqual(model.nobs, 4);
    assert.strictEqual(model.df_model, 0);
    assert.strictEqual(model.df_resid, 3);
    assertApproxDeepEqual(model.coef, [5], 1e-12, 'intercept-only coef');
    assertApproxDeepEqual(model.predict, [5, 5, 5, 5], 1e-12, 'intercept-only predict');
    assertApproxDeepEqual(model.resid, [-3, -1, 1, 3], 1e-12, 'intercept-only resid');
    assertApproxEqual(model.ybar, 5, 1e-12, 'intercept-only ybar');
    assertApproxEqual(model.SSE, 0, 1e-12, 'intercept-only SSE');
    assertApproxEqual(model.SSR, 20, 1e-12, 'intercept-only SSR');
    assertApproxEqual(model.SST, 20, 1e-12, 'intercept-only SST');
    assertApproxEqual(model.R2, 0, 1e-12, 'intercept-only R2');
    assertApproxEqual(model.t.sigmaHat, Math.sqrt(20 / 3), 1e-12, 'intercept-only sigmaHat');
    assertApproxDeepEqual(model.t.se, [Math.sqrt(5 / 3)], 1e-12, 'intercept-only se');
    assertApproxDeepEqual(model.t.t, [Math.sqrt(15)], 1e-12, 'intercept-only t');
  });

  test('preserves 1.x IEEE-754 semantics on exact zero-residual binary-orthogonal fit', () => {
    const exog = [
      [1, -1],
      [1, 1],
      [1, -1],
      [1, 1],
    ];
    const endog = [1, 5, 1, 5];
    const model = ols(endog, exog);
    const oracle = jStat.models.ols(endog, exog);

    assertOlsShape(model);
    assertApproxDeepEqual(model.coef, [3, 2], 1e-12, 'exact fit coef');
    assert.strictEqual(model.SSR, 0);
    assert.strictEqual(model.R2, 1);
    assert.strictEqual(model.adjust_R2, 1);
    assert.strictEqual(model.t.sigmaHat, 0);
    assert.deepStrictEqual(model.t.se, [0, 0]);
    assert.deepStrictEqual(model.t.t, [Infinity, Infinity]);
    assert.strictEqual(model.f.F_statistic, Infinity);
    assert.strictEqual(Number.isNaN(model.f.pvalue), true);

    assertOlsOracleParity(model, oracle, 1e-12);
  });

  test('handles rank-deficient collinear design without throwing while preserving core decompositions', () => {
    const exog = [
      [1, 1, 2],
      [1, 2, 4],
      [1, 3, 6],
      [1, 4, 8],
      [1, 5, 10],
    ];
    const endog = [3, 5, 7, 10, 11];
    const model = ols(endog, exog);

    assertOlsShape(model);
    assert.strictEqual(model.nobs, 5);
    assert.strictEqual(model.df_model, 2);
    assert.strictEqual(model.df_resid, 2);
    assertApproxEqual(model.SST, model.SSE + model.SSR, 1e-10, 'collinear SST = SSE + SSR');
    for (let i = 0; i < endog.length; i += 1) {
      assertApproxEqual(
        model.predict[i] + model.resid[i],
        endog[i],
        1e-10,
        `collinear predict[${i}] + resid[${i}]`
      );
    }
  });
});

describe('src/core/models.ts ols() — input immutability and output non-aliasing', () => {
  test('does not mutate deeply frozen inputs', () => {
    const frozenEndog = deepFreezeVector(R2_ENDOG);
    const frozenExog = deepFreezeMatrix(R2_EXOG);

    const model = ols(frozenEndog, frozenExog);
    const baseline = ols(R2_ENDOG, R2_EXOG);

    assertOlsShape(model);
    assert.deepStrictEqual(model, baseline);
  });

  test('defensively copies endog and exog so post-call mutations never alias across inputs and outputs', () => {
    const mutableEndog = [...R2_ENDOG];
    const mutableExog = R2_EXOG.map((row) => [...row]);
    const originalEndog0 = mutableEndog[0];
    const originalExog01 = mutableExog[0][1];

    const result = ols(mutableEndog, mutableExog);

    assert.notStrictEqual(result.endog, mutableEndog);
    assert.notStrictEqual(result.exog, mutableExog);
    for (let i = 0; i < mutableExog.length; i += 1) {
      assert.notStrictEqual(result.exog[i], mutableExog[i], `row ${i} must be defensively copied`);
    }

    // Mutate caller inputs after the call and verify result is unaffected.
    mutableEndog[0] = 9999;
    mutableExog[0][1] = -9999;
    assert.strictEqual(result.endog[0], originalEndog0);
    assert.strictEqual(result.exog[0][1], originalExog01);

    // Mutate returned arrays and verify caller inputs are unaffected.
    result.endog[1] = 12345;
    result.exog[1][2] = -12345;
    assert.strictEqual(mutableEndog[1], R2_ENDOG[1]);
    assert.strictEqual(mutableExog[1][2], R2_EXOG[1][2]);
  });
});
