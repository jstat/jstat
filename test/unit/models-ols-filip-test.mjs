import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { after, describe, test } from 'node:test';
import { ols } from '../../src/core/models.ts';

const require = createRequire(import.meta.url);
const { assertApproxEqual, assertApproxDeepEqual, assertRelativeEqual } = require('../helpers.js');

const ORIGINAL_MATH_RANDOM = Math.random;

function withPoisonedMathRandom(fn) {
  Math.random = function poisonedMathRandom() {
    throw new Error('ols must not call Math.random');
  };
  try {
    return fn();
  } finally {
    Math.random = ORIGINAL_MATH_RANDOM;
  }
}

// Certified NIST StRD Filip dataset: 82 (y, x) pairs for degree-10 polynomial regression.
const FILIP_ROWS = [
  [0.8116, -6.860120914],
  [0.9072, -4.324130045],
  [0.9052, -4.358625055],
  [0.9039, -4.358426747],
  [0.8053, -6.955852379],
  [0.8377, -6.661145254],
  [0.8667, -6.355462942],
  [0.8809, -6.118102026],
  [0.7975, -7.115148017],
  [0.8162, -6.815308569],
  [0.8515, -6.519993057],
  [0.8766, -6.204119983],
  [0.8885, -5.853871964],
  [0.8859, -6.109523091],
  [0.8959, -5.79832982],
  [0.8913, -5.482672118],
  [0.8959, -5.171791386],
  [0.8971, -4.851705903],
  [0.9021, -4.517126416],
  [0.909, -4.143573228],
  [0.9139, -3.709075441],
  [0.9199, -3.499489089],
  [0.8692, -6.300769497],
  [0.8872, -5.953504836],
  [0.89, -5.642065153],
  [0.891, -5.031376979],
  [0.8977, -4.680685696],
  [0.9035, -4.329846955],
  [0.9078, -3.928486195],
  [0.7675, -8.56735134],
  [0.7705, -8.363211311],
  [0.7713, -8.107682739],
  [0.7736, -7.823908741],
  [0.7775, -7.522878745],
  [0.7841, -7.218819279],
  [0.7971, -6.920818754],
  [0.8329, -6.628932138],
  [0.8641, -6.323946875],
  [0.8804, -5.991399828],
  [0.7668, -8.781464495],
  [0.7633, -8.663140179],
  [0.7678, -8.473531488],
  [0.7697, -8.247337057],
  [0.77, -7.971428747],
  [0.7749, -7.676129393],
  [0.7796, -7.352812702],
  [0.7897, -7.072065318],
  [0.8131, -6.774174009],
  [0.8498, -6.478861916],
  [0.8741, -6.159517513],
  [0.8061, -6.835647144],
  [0.846, -6.53165267],
  [0.8751, -6.224098421],
  [0.8856, -5.910094889],
  [0.8919, -5.598599459],
  [0.8934, -5.290645224],
  [0.894, -4.974284616],
  [0.8957, -4.64454848],
  [0.9047, -4.290560426],
  [0.9129, -3.885055584],
  [0.9209, -3.408378962],
  [0.9219, -3.13200249],
  [0.7739, -8.726767166],
  [0.7681, -8.66695597],
  [0.7665, -8.511026475],
  [0.7703, -8.165388579],
  [0.7702, -7.886056648],
  [0.7761, -7.588043762],
  [0.7809, -7.283412422],
  [0.7961, -6.995678626],
  [0.8253, -6.691862621],
  [0.8602, -6.392544977],
  [0.8809, -6.067374056],
  [0.8301, -6.684029655],
  [0.8664, -6.378719832],
  [0.8834, -6.065855188],
  [0.8898, -5.752272167],
  [0.8964, -5.132414673],
  [0.8963, -4.811352704],
  [0.9074, -4.098269308],
  [0.9119, -3.66174277],
  [0.9228, -3.2644011],
];

// Certified NIST StRD Filip [coef, se] targets for B0..B10.
const FILIP_CERTIFIED_PARAMS = [
  [-1467.4896142298, 298.084530995537],
  [-2772.17959193342, 559.77986547495],
  [-2316.37108160893, 466.477572127796],
  [-1127.97394098372, 227.204274477751],
  [-354.478233703349, 71.6478660875927],
  [-75.1242017393757, 15.28971787474],
  [-10.8753180355343, 2.23691159816033],
  [-1.06221498588947, 0.221624321934227],
  [-0.670191154593408e-1, 0.142363763154724e-1],
  [-0.246781078275479e-2, 0.535617408889821e-3],
  [-0.402962525080404e-4, 0.896632837373868e-5],
];

const FILIP_CERTIFIED_B7_PVALUE = 8.75366e-6;
const FILIP_CERTIFIED_SIGMA_HAT = 0.00334801051324544;
const FILIP_CERTIFIED_R2 = 0.99672741618562;
const FILIP_CERTIFIED_SSE = 0.242391619837339;
const FILIP_CERTIFIED_SSR = 0.000795851382172941;
const FILIP_CERTIFIED_F = 2162.43954511489;
const FILIP_CERTIFIED_F_PVALUE = 5.14346e-84;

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

function buildFilipDesign(rows) {
  const endog = [];
  const exog = [];
  for (let i = 0; i < rows.length; i += 1) {
    const [y, x] = rows[i];
    endog.push(y);
    const row = [];
    let power = 1;
    for (let k = 0; k <= 10; k += 1) {
      row.push(power);
      power *= x;
    }
    exog.push(row);
  }
  return { endog, exog };
}

function assertFilipFit(rows, label) {
  assert.strictEqual(rows.length, 82, `${label}: expected 82 Filip rows`);
  const { endog, exog } = buildFilipDesign(rows);
  const model = withPoisonedMathRandom(() => ols(endog, exog));

  assert.deepStrictEqual(Object.keys(model).sort(), EXPECTED_TOP_KEYS);
  assert.deepStrictEqual(Object.keys(model.t).sort(), EXPECTED_T_KEYS);
  assert.deepStrictEqual(Object.keys(model.f).sort(), EXPECTED_F_KEYS);
  assert.strictEqual(model.nobs, 82);
  assert.strictEqual(model.df_model, 10);
  assert.strictEqual(model.df_resid, 71);

  for (let j = 0; j < FILIP_CERTIFIED_PARAMS.length; j += 1) {
    const [expectedCoef, expectedSe] = FILIP_CERTIFIED_PARAMS[j];
    assertRelativeEqual(model.coef[j], expectedCoef, 1e-7, `${label} coef[${j}]`);
    assert.strictEqual(
      Number.isFinite(model.t.se[j]),
      true,
      `${label} t.se[${j}] must be finite (got ${model.t.se[j]})`
    );
    assertRelativeEqual(model.t.se[j], expectedSe, 1e-6, `${label} t.se[${j}]`);
  }

  for (let j = 3; j <= 8; j += 1) {
    assert.strictEqual(
      Number.isFinite(model.t.se[j]),
      true,
      `${label} B${j} standard error must be finite`
    );
  }

  assertRelativeEqual(model.t.se[7], FILIP_CERTIFIED_PARAMS[7][1], 1e-6, `${label} B7 SE`);
  assertRelativeEqual(model.t.p[7], FILIP_CERTIFIED_B7_PVALUE, 1e-5, `${label} B7 two-sided t.p`);
  assertRelativeEqual(model.t.sigmaHat, FILIP_CERTIFIED_SIGMA_HAT, 1e-6, `${label} t.sigmaHat`);
  assertRelativeEqual(model.R2, FILIP_CERTIFIED_R2, 1e-9, `${label} R2`);
  assertRelativeEqual(model.SSE, FILIP_CERTIFIED_SSE, 1e-6, `${label} SSE`);
  assertRelativeEqual(model.SSR, FILIP_CERTIFIED_SSR, 1e-6, `${label} SSR`);
  assertRelativeEqual(model.f.F_statistic, FILIP_CERTIFIED_F, 1e-6, `${label} f.F_statistic`);
  assert.ok(
    Number.isFinite(model.f.pvalue) && model.f.pvalue > 0,
    `${label} f.pvalue must be finite and strictly positive (got ${model.f.pvalue})`
  );
  assertRelativeEqual(model.f.pvalue, FILIP_CERTIFIED_F_PVALUE, 1e-3, `${label} f.pvalue`);
}

after(() => {
  assert.strictEqual(Math.random, ORIGINAL_MATH_RANDOM);
});

describe('src/core/models.ts ols() — NIST StRD Filip and cancellation regression suite', () => {
  test('matches certified NIST StRD Filip degree-10 values in forward row order', () => {
    assertFilipFit(FILIP_ROWS, 'Filip forward');
  });

  test('matches certified NIST StRD Filip degree-10 values in reversed row order', () => {
    assertFilipFit([...FILIP_ROWS].reverse(), 'Filip reversed');
  });

  test('avoids 1 - R^2 and 1 - cdf cancellation on high-R2 Walsh-Hadamard 8x6 design', () => {
    const exog = [
      [1, 1, 1, 1, 1, 1],
      [1, -1, 1, -1, 1, -1],
      [1, 1, -1, -1, 1, 1],
      [1, -1, -1, 1, 1, -1],
      [1, 1, 1, 1, -1, -1],
      [1, -1, 1, -1, -1, 1],
      [1, 1, -1, -1, -1, -1],
      [1, -1, -1, 1, -1, 1],
    ];
    const orthoCol6 = [1, 1, -1, -1, -1, -1, 1, 1];
    const eps = 1.5e-8;
    const endog = exog.map(
      (row, i) => row[0] + row[1] + row[2] + row[3] + row[4] + row[5] + eps * orthoCol6[i]
    );

    const model = withPoisonedMathRandom(() => ols(endog, exog));

    assert.strictEqual(model.nobs, 8);
    assert.strictEqual(model.df_model, 5);
    assert.strictEqual(model.df_resid, 2);
    assert.ok(1 - model.R2 < 1e-16, `expected 1 - R2 < 1e-16, got ${1 - model.R2}`);
    assert.strictEqual(model.R2, 1);

    const expectedSse = 40;
    const expectedSsr = 1.8e-15;
    const expectedF = expectedSse / 5 / (expectedSsr / 2);
    const expectedAdjustR2 = 1 - (expectedSsr / (expectedSse + expectedSsr)) * (7 / 2);
    const expectedTailP = 1.125e-16;

    assert.strictEqual(Number.isFinite(model.f.F_statistic), true);
    assertRelativeEqual(model.f.F_statistic, expectedF, 1e-6, 'high-R2 F_statistic');
    assert.ok(
      model.adjust_R2 < 1,
      `expected adjust_R2 < 1 without 1 - R2 cancellation, got ${model.adjust_R2}`
    );
    assertApproxEqual(model.adjust_R2, expectedAdjustR2, 1e-15, 'high-R2 adjust_R2');

    for (let j = 0; j < model.t.p.length; j += 1) {
      assert.ok(
        Number.isFinite(model.t.p[j]) && model.t.p[j] > 0,
        `high-R2 t.p[${j}] must be finite and strictly positive (got ${model.t.p[j]})`
      );
      assertRelativeEqual(model.t.p[j], expectedTailP, 1e-6, `high-R2 t.p[${j}]`);
    }

    assert.ok(
      Number.isFinite(model.f.pvalue) && model.f.pvalue > 0,
      `high-R2 f.pvalue must be finite and strictly positive (got ${model.f.pvalue})`
    );
    assertRelativeEqual(model.f.pvalue, expectedTailP, 1e-6, 'high-R2 f.pvalue');
  });

  test('matches analytical control values on well-conditioned 6x2 degree-1 fit', () => {
    const exog = [1, 2, 3, 4, 5, 6].map((x) => [1, x]);
    const endog = [3.1, 4.8, 7.1, 9.1, 10.8, 13.1];

    const model = withPoisonedMathRandom(() => ols(endog, exog));

    assertApproxDeepEqual(model.coef, [1, 2], 1e-12, 'control coef');
    for (let j = 0; j < model.t.se.length; j += 1) {
      assert.strictEqual(Number.isFinite(model.t.se[j]), true, `control t.se[${j}] finite`);
    }
    assertApproxDeepEqual(
      model.t.se,
      [Math.sqrt(0.026), Math.sqrt(0.03 / 17.5)],
      1e-12,
      'control t.se'
    );
    assertApproxEqual(model.adjust_R2, 1 - (0.12 / 70.12) * (5 / 4), 1e-12, 'control adjust_R2');
    assertRelativeEqual(model.f.F_statistic, 70 / 0.03, 1e-12, 'control f.F_statistic');
    assertApproxEqual(
      model.f.F_statistic,
      model.t.t[1] * model.t.t[1],
      1e-12,
      'control F === t[1]^2'
    );
    assertApproxEqual(model.f.pvalue, model.t.p[1], 1e-12, 'control f.pvalue === t.p[1]');
  });

  test('handles PR #331 exact 4-row design where auxiliary R2 rounds to 1 while sub.SSR > 0', () => {
    const m = 2 ** 28;
    const exog = [
      [1, 1, m + 1],
      [1, 1, m - 1],
      [1, -1, -m + 1],
      [1, -1, -m - 1],
    ];
    const endog = [2, -2, 0, 0];

    const model = withPoisonedMathRandom(() => ols(endog, exog));

    assert.strictEqual(model.df_resid, 1);
    assert.strictEqual(Number.isFinite(model.t.se[2]), true, 'PR #331 t.se[2] must be finite');
    assertApproxEqual(model.t.se[2], 1, 1e-10, 'PR #331 t.se[2]');
    assertApproxEqual(model.t.p[2], 0.5, 1e-8, 'PR #331 t.p[2]');
  });

  test('produces Infinity SE and unit p-value on exact rank-deficient collinear predictors', () => {
    const exog = [
      [1, 1, 2],
      [1, 2, 4],
      [1, 3, 6],
      [1, 4, 8],
      [1, 5, 10],
    ];
    const endog = [3, 5, 7, 10, 11];

    const model = withPoisonedMathRandom(() => ols(endog, exog));

    assert.strictEqual(model.df_resid, 2);
    assert.ok(model.t.sigmaHat > 0, `expected positive sigmaHat, got ${model.t.sigmaHat}`);
    assert.strictEqual(Number.isFinite(model.t.se[0]), true, 'intercept SE must remain finite');
    assert.strictEqual(model.t.se[1], Infinity);
    assert.strictEqual(model.t.se[2], Infinity);
    assert.strictEqual(model.t.t[1], 0);
    assert.strictEqual(model.t.t[2], 0);
    assert.strictEqual(model.t.p[1], 1);
    assert.strictEqual(model.t.p[2], 1);
  });

  test('preserves NaN p-values for exact zero-residual fits with infinite t and F statistics (ADR-019)', () => {
    const exog = [
      [1, -1],
      [1, 1],
      [1, -1],
      [1, 1],
    ];

    const positiveSlope = withPoisonedMathRandom(() => ols([1, 5, 1, 5], exog));
    assert.strictEqual(positiveSlope.SSR, 0);
    assert.strictEqual(positiveSlope.adjust_R2, 1);
    assert.deepStrictEqual(positiveSlope.t.se, [0, 0]);
    assert.deepStrictEqual(positiveSlope.t.t, [Infinity, Infinity]);
    assert.strictEqual(Number.isNaN(positiveSlope.t.p[0]), true);
    assert.strictEqual(Number.isNaN(positiveSlope.t.p[1]), true);
    assert.strictEqual(positiveSlope.f.F_statistic, Infinity);
    assert.strictEqual(Number.isNaN(positiveSlope.f.pvalue), true);

    const negativeSlope = withPoisonedMathRandom(() => ols([5, 1, 5, 1], exog));
    assert.strictEqual(negativeSlope.SSR, 0);
    assert.strictEqual(negativeSlope.adjust_R2, 1);
    assert.deepStrictEqual(negativeSlope.t.se, [0, 0]);
    assert.deepStrictEqual(negativeSlope.t.t, [Infinity, -Infinity]);
    assert.strictEqual(Number.isNaN(negativeSlope.t.p[0]), true);
    assert.strictEqual(Number.isNaN(negativeSlope.t.p[1]), true);
    assert.strictEqual(negativeSlope.f.F_statistic, Infinity);
    assert.strictEqual(Number.isNaN(negativeSlope.f.pvalue), true);
  });
});
