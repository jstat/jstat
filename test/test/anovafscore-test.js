'use strict';

const { describe, test } = require('node:test');
const { jStat, assertApproxEqual } = require('../helpers.js');

const CONTROL = [
  433.579, 471.484, 487.407, 518.166, 444.534,
  434.615, 447.401, 525.873, 421.322, 425.949,
];
const TREATMENT = [
  356.139, 315.869, 327.203, 335.308, 332.547,
  336.871, 353.809, 333.462, 349.203, 340.051,
];

// Three unequal-size groups:
// grand mean = 5, group means = [2, 5, 8], SSB = 36 (df1 = 2, MSB = 18),
// SSW = 12 (df2 = 5, MSW = 2.4) => exact F = 7.5.
// Closed-form F(2, df2) tail: p = (1 + 2 * F / df2)^(-df2 / 2) = 4^(-5/2) = 1 / 32 = 0.03125.
const UNEQUAL_GROUPS = [
  [1, 3],
  [3, 5, 7, 5],
  [7, 9],
];

describe('jStat.anovafscore and jStat.fn.anovafscore', () => {
  test('matches legacy two-group control/treatment dataset in both orders with tolerance', () => {
    const expectedF = 94.76896135161758;

    assertApproxEqual(jStat.anovafscore(CONTROL, TREATMENT), expectedF, 1e-7);
    assertApproxEqual(jStat.anovafscore(TREATMENT, CONTROL), expectedF, 1e-7);
    assertApproxEqual(jStat.anovafscore([CONTROL, TREATMENT]), expectedF, 1e-7);
    assertApproxEqual(jStat([CONTROL, TREATMENT]).anovafscore(), expectedF, 1e-7);
  });

  test('separate arrays, array of arrays, and fn.anovafscore agree on closed-form three-group data', () => {
    const [g1, g2, g3] = UNEQUAL_GROUPS;
    const expectedF = 7.5;

    const fromSeparate = jStat.anovafscore(g1, g2, g3);
    const fromNested = jStat.anovafscore(UNEQUAL_GROUPS);
    const fromInstance = jStat(UNEQUAL_GROUPS).anovafscore();

    assertApproxEqual(fromSeparate, expectedF, 1e-12);
    assertApproxEqual(fromNested, expectedF, 1e-12);
    assertApproxEqual(fromInstance, expectedF, 1e-12);
    assertApproxEqual(fromSeparate, fromNested, 1e-12);
    assertApproxEqual(fromSeparate, fromInstance, 1e-12);
  });
});

describe('jStat.anovaftest, jStat.ftest, and jStat.fn.anovaftes', () => {
  test('separate arrays, (fscore, df1, df2), ftest, and ungated fn.anovaftes agree with closed form', () => {
    const [g1, g2, g3] = UNEQUAL_GROUPS;
    const expectedP = 1 / 32;

    const fromSeparate = jStat.anovaftest(g1, g2, g3);
    const fromFScore = jStat.anovaftest(7.5, 2, 5);
    const fromFTest = jStat.ftest(7.5, 2, 5);
    const fromInstance = jStat(UNEQUAL_GROUPS).anovaftes();

    assertApproxEqual(fromSeparate, expectedP, 1e-12);
    assertApproxEqual(fromFScore, expectedP, 1e-12);
    assertApproxEqual(fromFTest, expectedP, 1e-12);
    assertApproxEqual(fromInstance, expectedP, 1e-12);
    assertApproxEqual(fromSeparate, fromFScore, 1e-12);
    assertApproxEqual(fromSeparate, fromFTest, 1e-12);
    assertApproxEqual(fromSeparate, fromInstance, 1e-12);
  });

  test('jStat.ftest(0, df1, df2) returns 1', () => {
    assertApproxEqual(jStat.ftest(0, 2, 5), 1, 1e-12);
  });
});
