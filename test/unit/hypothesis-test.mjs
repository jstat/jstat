import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { describe, test } from 'node:test';
import {
  anovafscore,
  anovaftest,
  ftest,
  normalci,
  oneSidedDifferenceOfProportions,
  qscore,
  qtest,
  significant,
  tci,
  tscore,
  ttest,
  tukeyhsd,
  twoSidedDifferenceOfProportions,
  zscore,
  ztest,
} from '../../src/core/hypothesis.ts';
import { mean } from '../../src/core/vector/aggregate.ts';
import { pooledstdev } from '../../src/core/vector/dispersion.ts';

const require = createRequire(import.meta.url);
const jStat = require('../fixtures/jstat-1.9.6.js');
const { assertApproxEqual, assertApproxDeepEqual } = require('../helpers.js');

const SAMPLE = [2, 4, 6, 8];
const MEAN = 5;
const N = SAMPLE.length;
const POP_SD = Math.sqrt(5);
const SAMPLE_SD = Math.sqrt(20 / 3);
const SE = SAMPLE_SD / Math.sqrt(N);
const Z_CRIT_95 = 1.959963984540054;
const T_CRIT_DF9_95 = 2.2621571627409915;

const CONTROL = [
  433.579, 471.484, 487.407, 518.166, 444.534, 434.615, 447.401, 525.873, 421.322, 425.949,
];
const TREATMENT = [
  356.139, 315.869, 327.203, 335.308, 332.547, 336.871, 353.809, 333.462, 349.203, 340.051,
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

const TUKEY_DATA = [
  [
    31, 35, 35, 37, 37, 39, 40, 41, 41, 43, 44, 44, 44, 44, 44, 44, 46, 46, 46, 47, 49, 49, 49, 49,
    50, 52, 54, 54, 54, 54, 55, 57, 57, 57, 59, 59, 60, 60, 62, 62, 62, 62, 65, 65, 65, 65, 65,
  ],
  [
    31, 31, 31, 33, 33, 36, 37, 39, 39, 39, 40, 41, 41, 41, 41, 41, 41, 42, 44, 44, 44, 44, 44, 45,
    46, 46, 46, 46, 46, 46, 47, 49, 49, 49, 49, 50, 52, 52, 52, 52, 52, 52, 52, 52, 53, 54, 54, 54,
    54, 54, 54, 54, 54, 54, 55, 55, 57, 57, 57, 57, 57, 57, 57, 59, 59, 59, 59, 59, 59, 59, 59, 59,
    59, 59, 59, 59, 59, 59, 59, 61, 62, 62, 62, 62, 62, 62, 62, 62, 63, 65, 65, 65, 65, 67, 67,
  ],
  [
    33, 33, 36, 38, 39, 40, 41, 41, 42, 44, 49, 49, 49, 52, 52, 52, 52, 52, 52, 54, 54, 54, 54, 57,
    57, 59, 59, 59, 59, 59, 59, 59, 60, 60, 61, 61, 61, 62, 62, 62, 62, 62, 62, 63, 63, 63, 65, 65,
    65, 65, 65, 65, 65, 67, 67, 67, 67, 67,
  ],
];

// Reference p-values from R's TukeyHSD()
const R_TUKEY_PVALUES = [
  [[0, 1], 0.709695],
  [[0, 2], 0.0114079],
  [[1, 2], 0.0289035],
];

function deepFreezeMatrix(matrix) {
  return Object.freeze(matrix.map((row) => Object.freeze([...row])));
}

function expectedPooledZ(p1, n1, p2, n2) {
  const pooled = (p1 * n1 + p2 * n2) / (n1 + n2);
  const se = Math.sqrt(pooled * (1 - pooled) * (1 / n1 + 1 / n2));
  return (p1 - p2) / se;
}

describe('zscore and ztest', () => {
  test('zscore computes signed z-scores across parameter and array overloads', () => {
    const expectedPop = 2 / POP_SD;
    const expectedSample = 2 / SAMPLE_SD;

    assertApproxEqual(zscore(7, MEAN, POP_SD), expectedPop, 1e-12);
    assertApproxEqual(zscore(3, MEAN, POP_SD), -expectedPop, 1e-12);
    assertApproxEqual(zscore(MEAN, MEAN, POP_SD), 0, 1e-12);

    assertApproxEqual(zscore(7, SAMPLE), expectedPop, 1e-12);
    assertApproxEqual(zscore(7, SAMPLE, false), expectedPop, 1e-12);
    assertApproxEqual(zscore(7, SAMPLE, undefined), expectedPop, 1e-12);
    assertApproxEqual(zscore(7, SAMPLE, true), expectedSample, 1e-12);
    assert.ok(Math.abs(expectedSample - expectedPop) > 0.1);
  });

  test('ztest matches reference p-values, sign symmetry, default sides, and two-sided = 2 * one-sided', () => {
    assertApproxEqual(ztest(0, 1), 0.5, 1e-12);
    assertApproxEqual(ztest(0, 2), 1, 1e-12);
    assertApproxEqual(ztest(0), 1, 1e-12);
    assertApproxEqual(ztest(0, undefined), 1, 1e-12);

    const refTwoSided1 = 0.31731050786291415;
    const p1One = ztest(1, 1);
    const p1Two = ztest(1, 2);
    assertApproxEqual(p1Two, refTwoSided1, 1e-12);
    assertApproxEqual(p1One, refTwoSided1 / 2, 1e-12);
    assertApproxEqual(p1Two, 2 * p1One, 1e-12);
    assertApproxEqual(ztest(-1, 1), p1One, 1e-12);
    assertApproxEqual(ztest(-1, 2), p1Two, 1e-12);

    const refTwoSided196 = 0.049995790296440856;
    assertApproxEqual(ztest(1.96, 2), refTwoSided196, 1e-12);
    assertApproxEqual(ztest(-1.96, 2), refTwoSided196, 1e-12);
    assertApproxEqual(ztest(1.96, 1), refTwoSided196 / 2, 1e-12);

    assertApproxEqual(ztest(Z_CRIT_95, 2), 0.05, 1e-12);
    assertApproxEqual(ztest(Z_CRIT_95, 1), 0.025, 1e-12);
  });

  test('ztest agrees across all three overloads for population and sample stdev', () => {
    const zPop = 2 / POP_SD;
    const zSample = 2 / SAMPLE_SD;

    const popOne = ztest(zPop, 1);
    const popTwo = ztest(zPop, 2);
    assertApproxEqual(ztest(7, MEAN, POP_SD, 1), popOne, 1e-12);
    assertApproxEqual(ztest(7, SAMPLE, 1), popOne, 1e-12);
    assertApproxEqual(ztest(7, SAMPLE, 1, false), popOne, 1e-12);

    assertApproxEqual(ztest(7, MEAN, POP_SD, 2), popTwo, 1e-12);
    assertApproxEqual(ztest(7, MEAN, POP_SD), popTwo, 1e-12);
    assertApproxEqual(ztest(7, MEAN, POP_SD, undefined), popTwo, 1e-12);
    assertApproxEqual(ztest(7, SAMPLE, 2), popTwo, 1e-12);
    assertApproxEqual(ztest(7, SAMPLE, 2, false), popTwo, 1e-12);
    assertApproxEqual(ztest(7, SAMPLE), popTwo, 1e-12);
    assertApproxEqual(ztest(zPop), popTwo, 1e-12);
    assertApproxEqual(popTwo, 2 * popOne, 1e-12);

    const sampleOne = ztest(zSample, 1);
    const sampleTwo = ztest(zSample, 2);
    assertApproxEqual(ztest(7, MEAN, SAMPLE_SD, 1), sampleOne, 1e-12);
    assertApproxEqual(ztest(7, SAMPLE, 1, true), sampleOne, 1e-12);
    assertApproxEqual(ztest(7, MEAN, SAMPLE_SD, 2), sampleTwo, 1e-12);
    assertApproxEqual(ztest(7, SAMPLE, 2, true), sampleTwo, 1e-12);
    assertApproxEqual(ztest(7, SAMPLE, undefined, true), sampleTwo, 1e-12);
    assertApproxEqual(sampleTwo, 2 * sampleOne, 1e-12);
  });
});

describe('tscore and ttest', () => {
  test('tscore agrees across parameter and array overloads and uses sample stdev', () => {
    const expected = (7 - MEAN) / SE;
    assertApproxEqual(tscore(7, MEAN, SAMPLE_SD, N), expected, 1e-12);
    assertApproxEqual(tscore(7, SAMPLE), expected, 1e-12);
    assertApproxEqual(tscore(3, SAMPLE), -expected, 1e-12);
    assertApproxEqual(tscore(MEAN, SAMPLE), 0, 1e-12);

    const popBasedT = (7 - MEAN) / (POP_SD / Math.sqrt(N));
    assert.ok(Math.abs(tscore(7, SAMPLE) - popBasedT) > 0.2);
  });

  test('ttest matches closed-form and reference p-values across df = 1, 2, 9', () => {
    assertApproxEqual(ttest(0, 5, 1), 0.5, 1e-12);
    assertApproxEqual(ttest(0, 5, 2), 1, 1e-12);
    assertApproxEqual(ttest(0, 5), 1, 1e-12);
    assertApproxEqual(ttest(0, 5, undefined), 1, 1e-12);

    // df = 1 (Cauchy): at t = 1 -> 1-sided 0.25, 2-sided 0.5; at t = sqrt(3) -> 1/6, 1/3
    const df1One = ttest(1, 2, 1);
    const df1Two = ttest(1, 2, 2);
    assertApproxEqual(df1One, 0.25, 1e-7);
    assertApproxEqual(df1Two, 0.5, 1e-7);
    assertApproxEqual(df1Two, 2 * df1One, 1e-12);
    assertApproxEqual(ttest(-1, 2, 1), df1One, 1e-12);
    assertApproxEqual(ttest(-1, 2, 2), df1Two, 1e-12);

    assertApproxEqual(ttest(Math.sqrt(3), 2, 1), 1 / 6, 1e-7);
    assertApproxEqual(ttest(Math.sqrt(3), 2, 2), 1 / 3, 1e-7);

    // df = 2: F_2(t) = 0.5 * (1 + t / sqrt(t^2 + 2))
    assertApproxEqual(ttest(Math.sqrt(2 / 3), 3, 1), 0.25, 1e-12);
    assertApproxEqual(ttest(Math.sqrt(2 / 3), 3, 2), 0.5, 1e-12);
    assertApproxEqual(ttest(-Math.sqrt(2 / 3), 3, 2), 0.5, 1e-12);

    const expectedDf2Two = 1 - 1 / Math.SQRT2;
    assertApproxEqual(ttest(Math.SQRT2, 3, 2), expectedDf2Two, 1e-12);
    assertApproxEqual(ttest(Math.SQRT2, 3, 1), expectedDf2Two / 2, 1e-12);
    assertApproxEqual(ttest(-Math.SQRT2, 3, 1), expectedDf2Two / 2, 1e-12);

    // df = 9 (n = 10): critical value t_{0.025, 9}
    assertApproxEqual(ttest(T_CRIT_DF9_95, 10, 2), 0.05, 1e-9);
    assertApproxEqual(ttest(T_CRIT_DF9_95, 10, 1), 0.025, 1e-9);
  });

  test('ttest agrees across all three overloads including 4-arg default 2-sided and regression-style calls', () => {
    const arr = [1, 2, 3];
    const value = 2 + Math.sqrt(2 / 3);
    const expectedTwo = 1 - 1 / Math.SQRT2;
    const expectedOne = expectedTwo / 2;

    // One-sided
    assertApproxEqual(ttest(value, 2, 1, 3, 1), expectedOne, 1e-12);
    assertApproxEqual(ttest(Math.SQRT2, 3, 1), expectedOne, 1e-12);
    assertApproxEqual(ttest(value, arr, 1), expectedOne, 1e-12);

    // Two-sided
    assertApproxEqual(ttest(value, 2, 1, 3, 2), expectedTwo, 1e-12);
    assertApproxEqual(ttest(Math.SQRT2, 3, 2), expectedTwo, 1e-12);
    assertApproxEqual(ttest(value, arr, 2), expectedTwo, 1e-12);

    // Omitted sides defaults to 2-sided across all three overloads (including 4-arg v2 contract)
    assertApproxEqual(ttest(value, 2, 1, 3), expectedTwo, 1e-12);
    assertApproxEqual(ttest(value, 2, 1, 3, undefined), expectedTwo, 1e-12);
    assertApproxEqual(ttest(Math.SQRT2, 3), expectedTwo, 1e-12);
    assertApproxEqual(ttest(value, arr), expectedTwo, 1e-12);

    // Downstream regression.ts call shape: ttest(ts, dfResid + 1, sides)
    assertApproxEqual(ttest(T_CRIT_DF9_95, 9 + 1, undefined), 0.05, 1e-9);
    assertApproxEqual(ttest(T_CRIT_DF9_95, 9 + 1, 1), 0.025, 1e-9);
  });
});

describe('anovafscore, anovaftest, and ftest', () => {
  test('anovafscore matches legacy control/treatment dataset and closed-form three-group F = 7.5', () => {
    const expectedLegacyF = 94.76896135161758;
    assertApproxEqual(anovafscore(CONTROL, TREATMENT), expectedLegacyF, 1e-7);
    assertApproxEqual(anovafscore(TREATMENT, CONTROL), expectedLegacyF, 1e-7);
    assertApproxEqual(anovafscore([CONTROL, TREATMENT]), expectedLegacyF, 1e-7);

    const [g1, g2, g3] = UNEQUAL_GROUPS;
    const fromVariadic = anovafscore(g1, g2, g3);
    const fromNested = anovafscore(UNEQUAL_GROUPS);
    assertApproxEqual(fromVariadic, 7.5, 1e-12);
    assertApproxEqual(fromNested, 7.5, 1e-12);
    assert.strictEqual(Object.is(fromVariadic, fromNested), true);
  });

  test('anovaftest and ftest agree across variadic groups, nested matrix, and (fscore, df1, df2)', () => {
    const [g1, g2, g3] = UNEQUAL_GROUPS;
    const expectedP = 1 / 32;

    const fromVariadic = anovaftest(g1, g2, g3);
    const fromNested = anovaftest(UNEQUAL_GROUPS);
    const fromScore = anovaftest(7.5, 2, 5);
    const fromFTest = ftest(7.5, 2, 5);

    assertApproxEqual(fromVariadic, expectedP, 1e-12);
    assertApproxEqual(fromNested, expectedP, 1e-12);
    assertApproxEqual(fromScore, expectedP, 1e-12);
    assertApproxEqual(fromFTest, expectedP, 1e-12);
    assert.strictEqual(Object.is(fromVariadic, fromNested), true);
    assert.strictEqual(Object.is(fromScore, fromFTest), true);

    assertApproxEqual(ftest(0, 2, 5), 1, 1e-12);
    assertApproxEqual(anovaftest(0, 2, 5), 1, 1e-12);
    assert.strictEqual(ftest(Infinity, 5, 12), 0);
    assert.strictEqual(anovaftest(Infinity, 5, 12), 0);
    assert.strictEqual(ftest(-1, 2, 5), 1);
  });

  test('two-group anovafscore equals squared pooled two-sample t-statistic', () => {
    const g1 = [1, 2, 4, 5];
    const g2 = [6, 8, 9, 11, 12];
    const m1 = mean(g1);
    const m2 = mean(g2);
    const sp = pooledstdev([g1, g2]);
    const tTwoSample = (m1 - m2) / (sp * Math.sqrt(1 / g1.length + 1 / g2.length));

    assertApproxEqual(anovafscore(g1, g2), tTwoSample * tTwoSample, 1e-12);
    assertApproxEqual(anovafscore([g1, g2]), tTwoSample * tTwoSample, 1e-12);
  });
});

describe('qscore, qtest, and tukeyhsd', () => {
  test('qscore matches closed forms and is symmetric for equal and unequal group sizes', () => {
    const g1 = [1, 2, 3];
    const g2 = [4, 5, 6];
    const expectedEqual = 1.5 * Math.sqrt(3);

    assertApproxEqual(qscore(2, 5, 3, 3, 2), expectedEqual, 1e-12);
    assertApproxEqual(qscore(5, 2, 3, 3, 2), expectedEqual, 1e-12);
    assertApproxEqual(qscore(g1, g2, 2), expectedEqual, 1e-12);
    assertApproxEqual(qscore(g2, g1, 2), expectedEqual, 1e-12);

    const a = [1, 3];
    const b = [5, 7, 9, 7];
    const expectedUnequal = 5 * Math.sqrt(2 / 3);
    assertApproxEqual(qscore(2, 7, 2, 4, 2), expectedUnequal, 1e-12);
    assertApproxEqual(qscore(a, b, 2), expectedUnequal, 1e-12);
    assertApproxEqual(qscore(b, a, 2), expectedUnequal, 1e-12);

    assertApproxEqual(qscore(5, 5, 3, 4, 2), 0, 1e-12);
    assertApproxEqual(qscore([4, 5, 6], [3, 5, 7], 2), 0, 1e-12);
  });

  test('qtest matches R TukeyHSD() p-values across all three overloads', () => {
    const pooledSd = pooledstdev(TUKEY_DATA);
    const totalN = TUKEY_DATA[0].length + TUKEY_DATA[1].length + TUKEY_DATA[2].length;
    const groupK = TUKEY_DATA.length;

    for (const [pair, expectedP] of R_TUKEY_PVALUES) {
      const groupA = TUKEY_DATA[pair[0]];
      const groupB = TUKEY_DATA[pair[1]];
      const meanA = mean(groupA);
      const meanB = mean(groupB);

      const pFromQ = qtest(qscore(groupA, groupB, pooledSd), totalN, groupK);
      const pFromSeven = qtest(
        meanA,
        meanB,
        groupA.length,
        groupB.length,
        pooledSd,
        totalN,
        groupK
      );
      const pFromArrays = qtest(groupA, groupB, pooledSd, totalN, groupK);

      assertApproxEqual(pFromQ, expectedP, 1e-7);
      assertApproxEqual(pFromSeven, expectedP, 1e-7);
      assertApproxEqual(pFromArrays, expectedP, 1e-7);
      assertApproxEqual(pFromQ, pFromSeven, 1e-12);
      assertApproxEqual(pFromQ, pFromArrays, 1e-12);
    }

    assertApproxEqual(qtest(0, 10, 3), 1, 1e-12);
  });

  test('tukeyhsd matches R TukeyHSD(), lexicographic pairs, and two-group anovaftest', () => {
    const rResults = tukeyhsd(TUKEY_DATA);
    assert.equal(rResults.length, R_TUKEY_PVALUES.length);
    for (let i = 0; i < R_TUKEY_PVALUES.length; i += 1) {
      assert.deepEqual(rResults[i][0], R_TUKEY_PVALUES[i][0]);
      assertApproxEqual(rResults[i][1], R_TUKEY_PVALUES[i][1], 1e-7);
    }

    const groups = [
      [1, 2],
      [3, 4, 5],
      [6, 7],
      [8, 9, 10],
    ];
    const sd = pooledstdev(groups);
    const totalN = groups.reduce((acc, group) => acc + group.length, 0);
    const results = tukeyhsd(groups);
    const expectedPairs = [
      [0, 1],
      [0, 2],
      [0, 3],
      [1, 2],
      [1, 3],
      [2, 3],
    ];

    assert.equal(results.length, expectedPairs.length);
    for (let idx = 0; idx < expectedPairs.length; idx += 1) {
      const [i, j] = expectedPairs[idx];
      assert.deepEqual(results[idx][0], expectedPairs[idx]);
      const expectedP = qtest(groups[i], groups[j], sd, totalN, groups.length);
      assertApproxEqual(results[idx][1], expectedP, 1e-12);
    }

    // Two-group Tukey HSD agrees with two-group ANOVA F-test
    const g1 = [1, 2, 3];
    const g2 = [4, 5, 6];
    const twoGroupResults = tukeyhsd([g1, g2]);
    const anovaP = anovaftest(g1, g2);
    assert.equal(twoGroupResults.length, 1);
    assert.deepEqual(twoGroupResults[0][0], [0, 1]);
    assertApproxEqual(twoGroupResults[0][1], anovaP, 1e-5);
  });
});

describe('normalci, tci, significant, and CI/test duality', () => {
  test('normalci matches critical values, widens as alpha shrinks, and uses population stdev', () => {
    const ci95 = normalci(10, 0.05, 2, 4);
    assertApproxDeepEqual(ci95, [10 - Z_CRIT_95, 10 + Z_CRIT_95], 1e-12);
    assertApproxEqual((ci95[0] + ci95[1]) / 2, 10, 1e-12);

    const ci90 = normalci(10, 0.1, 2, 4);
    const ci99 = normalci(10, 0.01, 2, 4);
    assert.ok(ci90[1] - ci90[0] < ci95[1] - ci95[0]);
    assert.ok(ci95[1] - ci95[0] < ci99[1] - ci99[0]);

    const ciFromArray = normalci(MEAN, 0.05, SAMPLE);
    const ciFromPopParams = normalci(MEAN, 0.05, POP_SD, N);
    const ciFromSampleParams = normalci(MEAN, 0.05, SAMPLE_SD, N);
    assertApproxDeepEqual(ciFromArray, ciFromPopParams, 1e-12);
    assert.ok(ciFromArray[1] - ciFromArray[0] < ciFromSampleParams[1] - ciFromSampleParams[0]);
  });

  test('tci matches closed-form quantiles, is wider than normalci, and uses sample stdev', () => {
    assertApproxDeepEqual(tci(10, 0.5, 2, 2), [10 - Math.SQRT2, 10 + Math.SQRT2], 1e-6);
    assertApproxDeepEqual(tci(10, 0.5, 3, 3), [10 - Math.SQRT2, 10 + Math.SQRT2], 1e-10);
    assertApproxDeepEqual(
      tci(10, 0.05, Math.sqrt(10), 10),
      [10 - T_CRIT_DF9_95, 10 + T_CRIT_DF9_95],
      1e-7
    );

    const tInterval = tci(MEAN, 0.05, 2, 10);
    const zInterval = normalci(MEAN, 0.05, 2, 10);
    assert.ok(tInterval[1] - tInterval[0] > zInterval[1] - zInterval[0]);

    const ciFromArray = tci(MEAN, 0.05, SAMPLE);
    const ciFromSampleParams = tci(MEAN, 0.05, SAMPLE_SD, N);
    const ciFromPopParams = tci(MEAN, 0.05, POP_SD, N);
    assertApproxDeepEqual(ciFromArray, ciFromSampleParams, 1e-12);
    assert.ok(ciFromArray[1] - ciFromArray[0] > ciFromPopParams[1] - ciFromPopParams[0]);
  });

  test('significant uses strict less-than comparison', () => {
    assert.strictEqual(significant(0.049, 0.05), true);
    assert.strictEqual(significant(0, 0.05), true);
    assert.strictEqual(significant(0.05, 0.05), false);
    assert.strictEqual(significant(0, 0), false);
    assert.strictEqual(significant(0.051, 0.05), false);
    assert.strictEqual(significant(1, 0.05), false);
    assert.strictEqual(significant(NaN, 0.05), false);
  });

  test('normalci/ztest and tci/ttest satisfy exact confidence interval and hypothesis test duality', () => {
    const alpha = 0.05;

    const [zArrLow, zArrHigh] = normalci(MEAN, alpha, SAMPLE);
    const popSe = POP_SD / Math.sqrt(N);
    assertApproxEqual(ztest(zArrLow, MEAN, popSe, 2), alpha, 1e-12);
    assertApproxEqual(ztest(zArrHigh, MEAN, popSe, 2), alpha, 1e-12);
    assert.strictEqual(significant(ztest(zArrLow + 0.01, MEAN, popSe, 2), alpha), false);
    assert.strictEqual(significant(ztest(zArrHigh - 0.01, MEAN, popSe, 2), alpha), false);
    assert.strictEqual(significant(ztest(zArrLow - 0.01, MEAN, popSe, 2), alpha), true);
    assert.strictEqual(significant(ztest(zArrHigh + 0.01, MEAN, popSe, 2), alpha), true);

    const [zParamLow, zParamHigh] = normalci(10, alpha, 2, 16);
    const paramSe = 2 / Math.sqrt(16);
    assertApproxEqual(ztest(zParamLow, 10, paramSe, 2), alpha, 1e-12);
    assertApproxEqual(ztest(zParamHigh, 10, paramSe, 2), alpha, 1e-12);

    const [tArrLow, tArrHigh] = tci(MEAN, alpha, SAMPLE);
    assertApproxEqual(ttest(tArrLow, SAMPLE, 2), alpha, 1e-9);
    assertApproxEqual(ttest(tArrHigh, SAMPLE, 2), alpha, 1e-9);
    assert.strictEqual(significant(ttest(tArrLow + 0.01, SAMPLE, 2), alpha), false);
    assert.strictEqual(significant(ttest(tArrHigh - 0.01, SAMPLE, 2), alpha), false);
    assert.strictEqual(significant(ttest(tArrLow - 0.01, SAMPLE, 2), alpha), true);
    assert.strictEqual(significant(ttest(tArrHigh + 0.01, SAMPLE, 2), alpha), true);

    const [tParamLow, tParamHigh] = tci(MEAN, alpha, SAMPLE_SD, N);
    assertApproxEqual(ttest(tParamLow, MEAN, SAMPLE_SD, N, 2), alpha, 1e-9);
    assertApproxEqual(ttest(tParamHigh, MEAN, SAMPLE_SD, N, 2), alpha, 1e-9);
  });
});

describe('difference of proportions', () => {
  test('matches closed-form pooled z-test, equal proportions, symmetry, and 0 and 1 boundaries', () => {
    const cases = [
      { p1: 0.12, n1: 500, p2: 0.14, n2: 1000, refOne: 0.14137272996638717 },
      { p1: 0.5, n1: 134, p2: 0.51, n2: 101, refOne: 0.4396787610462225 },
    ];

    for (const { p1, n1, p2, n2, refOne } of cases) {
      const z = expectedPooledZ(p1, n1, p2, n2);
      const one = oneSidedDifferenceOfProportions(p1, n1, p2, n2);
      const two = twoSidedDifferenceOfProportions(p1, n1, p2, n2);

      assertApproxEqual(one, ztest(z, 1), 1e-12);
      assertApproxEqual(one, refOne, 1e-12);
      assertApproxEqual(two, ztest(z, 2), 1e-12);
      assertApproxEqual(two, 2 * refOne, 1e-12);
      assertApproxEqual(two, 2 * one, 1e-12);
    }

    assertApproxEqual(oneSidedDifferenceOfProportions(0.4, 100, 0.4, 200), 0.5, 1e-12);
    assertApproxEqual(twoSidedDifferenceOfProportions(0.4, 100, 0.4, 200), 1, 1e-12);

    assertApproxEqual(
      oneSidedDifferenceOfProportions(0.14, 1000, 0.12, 500),
      oneSidedDifferenceOfProportions(0.12, 500, 0.14, 1000),
      1e-12
    );
    assertApproxEqual(
      twoSidedDifferenceOfProportions(0.14, 1000, 0.12, 500),
      twoSidedDifferenceOfProportions(0.12, 500, 0.14, 1000),
      1e-12
    );

    // Inclusive [0, 1] boundary checkpoints (60-digit mpmath references) and swap symmetry
    const zeroBoundaryCases = [
      {
        p1: 0,
        n1: 20,
        p2: 0.2,
        n2: 20,
        refOne: 0.017507490509831254,
        refTwo: 0.03501498101966251,
      },
      {
        p1: 0,
        n1: 10,
        p2: 1,
        n2: 10,
        refOne: 3.872108215522042e-6,
        refTwo: 7.744216431044084e-6,
      },
      {
        p1: 0,
        n1: 30,
        p2: 0.1,
        n2: 70,
        refOne: 0.03624304254342324,
        refTwo: 0.07248608508684648,
      },
    ];

    for (const { p1, n1, p2, n2, refOne, refTwo } of zeroBoundaryCases) {
      const z = expectedPooledZ(p1, n1, p2, n2);
      const one = oneSidedDifferenceOfProportions(p1, n1, p2, n2);
      const two = twoSidedDifferenceOfProportions(p1, n1, p2, n2);

      assertApproxEqual(one, ztest(z, 1), 1e-12);
      assertApproxEqual(one, refOne, 1e-12);
      assertApproxEqual(two, ztest(z, 2), 1e-12);
      assertApproxEqual(two, refTwo, 1e-12);
      assertApproxEqual(two, 2 * one, 1e-12);
      assertApproxEqual(oneSidedDifferenceOfProportions(p2, n2, p1, n1), one, 1e-12);
      assertApproxEqual(twoSidedDifferenceOfProportions(p2, n2, p1, n1), two, 1e-12);
    }

    const zBoundary = expectedPooledZ(1, 50, 0.5, 50);
    assertApproxEqual(oneSidedDifferenceOfProportions(1, 50, 0.5, 50), ztest(zBoundary, 1), 1e-12);
    assertApproxEqual(twoSidedDifferenceOfProportions(1, 50, 0.5, 50), ztest(zBoundary, 2), 1e-12);

    for (const [p1, n1, p2, n2] of [
      [0, 50, 0, 50],
      [0, 50, 0, 100],
      [1, 50, 1, 50],
      [1, 50, 1, 100],
    ]) {
      assert.strictEqual(Number.isNaN(oneSidedDifferenceOfProportions(p1, n1, p2, n2)), true);
      assert.strictEqual(Number.isNaN(twoSidedDifferenceOfProportions(p1, n1, p2, n2)), true);
    }
  });

  test('throws exact error message when either proportion is below 0 or above 1', () => {
    const invalidInputs = [
      [-0.1, 100, 0.5, 100],
      [1.01, 100, 0.5, 100],
      [0.5, 100, -0.2, 100],
      [0.5, 100, 1.5, 100],
    ];
    const expectedError = {
      name: 'Error',
      message: 'Proportions should be between 0 and 1, inclusive',
    };

    for (const [p1, n1, p2, n2] of invalidInputs) {
      assert.throws(() => oneSidedDifferenceOfProportions(p1, n1, p2, n2), expectedError);
      assert.throws(() => twoSidedDifferenceOfProportions(p1, n1, p2, n2), expectedError);
    }
  });
});

describe('boundary, degenerate, and non-finite cases', () => {
  test('handles constant groups, empty/single-group ANOVA/Tukey, and non-finite scalar dispatch', () => {
    // Distinct constant groups: SSB > 0, SSW = 0 => F = Infinity, p = 0 via M03 centralFCdf(Infinity) = 1
    assert.strictEqual(anovafscore([1, 1], [2, 2]), Infinity);
    assert.strictEqual(
      anovafscore([
        [1, 1],
        [2, 2],
      ]),
      Infinity
    );
    assert.strictEqual(anovaftest([1, 1], [2, 2]), 0);
    assert.strictEqual(
      anovaftest([
        [1, 1],
        [2, 2],
      ]),
      0
    );
    assert.strictEqual(anovaftest(Infinity, 1, 2), 0);
    assert.strictEqual(ftest(Infinity, 1, 2), 0);

    // Identical constant groups: 0 / 0 => NaN (including non-binary-exact repeated 0.1)
    assert.strictEqual(Number.isNaN(anovafscore([5, 5], [5, 5])), true);
    assert.strictEqual(Number.isNaN(anovaftest([5, 5], [5, 5])), true);
    assert.strictEqual(Number.isNaN(anovafscore([0.1, 0.1, 0.1], [0.1, 0.1, 0.1])), true);
    assert.strictEqual(
      Number.isNaN(
        anovafscore([
          [0.1, 0.1, 0.1],
          [0.1, 0.1, 0.1],
        ])
      ),
      true
    );
    assert.strictEqual(Number.isNaN(anovaftest([0.1, 0.1, 0.1], [0.1, 0.1, 0.1])), true);
    assert.strictEqual(
      Number.isNaN(
        anovaftest([
          [0.1, 0.1, 0.1],
          [0.1, 0.1, 0.1],
        ])
      ),
      true
    );
    assert.strictEqual(Number.isNaN(anovafscore([0.1, 0.1, 0.1], [0.1, 0.1])), true);
    assert.strictEqual(Number.isNaN(anovaftest([0.1, 0.1, 0.1], [0.1, 0.1])), true);

    // Distinct non-binary-exact constant groups: F = Infinity and p = 0 when residual df > 0
    assert.strictEqual(anovafscore([0.1, 0.1, 0.1], [0.2, 0.2, 0.2]), Infinity);
    assert.strictEqual(
      anovafscore([
        [0.1, 0.1, 0.1],
        [0.2, 0.2, 0.2],
      ]),
      Infinity
    );
    assert.strictEqual(anovaftest([0.1, 0.1, 0.1], [0.2, 0.2, 0.2]), 0);
    assert.strictEqual(
      anovaftest([
        [0.1, 0.1, 0.1],
        [0.2, 0.2, 0.2],
      ]),
      0
    );

    // Zero residual degrees of freedom (df2 = 0) and non-finite constant groups yield NaN
    assert.strictEqual(Number.isNaN(anovafscore([0.1], [0.2])), true);
    assert.strictEqual(Number.isNaN(anovaftest([0.1], [0.2])), true);
    assert.strictEqual(Number.isNaN(anovafscore([Infinity, Infinity], [1, 2])), true);

    // tukeyhsd and qtest preserve undefined NaN statistics for identical constant groups
    // while retaining p = 0 for distinct constant groups with df >= 2
    const tukeySameInt = tukeyhsd([
      [5, 5],
      [5, 5],
    ]);
    assert.strictEqual(tukeySameInt.length, 1);
    assert.deepStrictEqual(tukeySameInt[0][0], [0, 1]);
    assert.strictEqual(Number.isNaN(tukeySameInt[0][1]), true);

    const tukeySameDecimal = tukeyhsd([
      [0.1, 0.1, 0.1],
      [0.1, 0.1, 0.1],
    ]);
    assert.strictEqual(tukeySameDecimal.length, 1);
    assert.deepStrictEqual(tukeySameDecimal[0][0], [0, 1]);
    assert.strictEqual(Number.isNaN(tukeySameDecimal[0][1]), true);

    const tukeySameUnequal = tukeyhsd([
      [0.1, 0.1, 0.1],
      [0.1, 0.1],
    ]);
    assert.strictEqual(tukeySameUnequal.length, 1);
    assert.deepStrictEqual(tukeySameUnequal[0][0], [0, 1]);
    assert.strictEqual(Number.isNaN(tukeySameUnequal[0][1]), true);

    assert.deepStrictEqual(
      tukeyhsd([
        [1, 1],
        [2, 2],
      ]),
      [[[0, 1], 0]]
    );
    assert.deepStrictEqual(
      tukeyhsd([
        [0.1, 0.1, 0.1],
        [0.2, 0.2, 0.2],
      ]),
      [[[0, 1], 0]]
    );

    const tukeyMixedConst = tukeyhsd([
      [0.1, 0.1, 0.1],
      [0.1, 0.1, 0.1],
      [0.2, 0.2, 0.2],
    ]);
    assert.strictEqual(tukeyMixedConst.length, 3);
    assert.deepStrictEqual(tukeyMixedConst[0][0], [0, 1]);
    assert.strictEqual(Number.isNaN(tukeyMixedConst[0][1]), true);
    assert.deepStrictEqual(tukeyMixedConst[1], [[0, 2], 0]);
    assert.deepStrictEqual(tukeyMixedConst[2], [[1, 2], 0]);

    assert.strictEqual(Number.isNaN(qtest(NaN, 10, 3)), true);
    assert.strictEqual(Number.isNaN(qtest(5, 5, 2, 2, 0, 4, 2)), true);
    assert.strictEqual(Number.isNaN(qtest([5, 5], [5, 5], 0, 4, 2)), true);
    assert.strictEqual(qscore([0.1, 0.1, 0.1], [0.1, 0.1], 2), 0);
    assert.strictEqual(Number.isNaN(qscore([0.1, 0.1, 0.1], [0.1, 0.1], 0)), true);

    // Empty / single-group ANOVA and Tukey edge cases
    assert.strictEqual(Number.isNaN(anovafscore([])), true);
    assert.strictEqual(Number.isNaN(anovafscore([1, 2, 3])), true);
    assert.strictEqual(Number.isNaN(anovafscore()), true);
    assert.strictEqual(Number.isNaN(anovaftest([])), true);
    assert.strictEqual(Number.isNaN(anovaftest([1, 2, 3])), true);
    assert.deepEqual(tukeyhsd([]), []);
    assert.deepEqual(tukeyhsd([[1, 2, 3]]), []);

    // Non-finite scalar dispatch never misroutes to array branch
    assert.strictEqual(Number.isNaN(zscore(7, NaN, 2)), true);
    assert.strictEqual(zscore(7, Infinity, 2), -Infinity);
    assert.strictEqual(Number.isNaN(qscore(NaN, 5, 3, 3, 2)), true);
    assert.strictEqual(Number.isNaN(ttest(NaN, 5, 2)), true);
    assert.strictEqual(Number.isNaN(anovaftest(NaN, 2, 5)), true);
  });
});

describe('scoped 1.x oracle parity and input immutability', () => {
  test('matches frozen dist/jstat.js oracle across well-posed 1.x-supported calls', () => {
    // Excludes documented v2 contract improvements (4-arg ttest, nested-matrix anovaftest,
    // non-finite scalar dispatch, infinite F-score / distinct constant groups, and invalid-domain NaN narrowing).
    const scalarPairs = [
      ['zscore(7, 5, popSd)', zscore(7, MEAN, POP_SD), jStat.zscore(7, MEAN, POP_SD)],
      ['zscore(7, sample)', zscore(7, SAMPLE), jStat.zscore(7, SAMPLE)],
      ['zscore(7, sample, true)', zscore(7, SAMPLE, true), jStat.zscore(7, SAMPLE, true)],
      ['ztest(1.96, 1)', ztest(1.96, 1), jStat.ztest(1.96, 1)],
      ['ztest(1.96, 2)', ztest(1.96, 2), jStat.ztest(1.96, 2)],
      ['ztest(7, 5, popSd, 1)', ztest(7, MEAN, POP_SD, 1), jStat.ztest(7, MEAN, POP_SD, 1)],
      ['ztest(7, sample, 2, true)', ztest(7, SAMPLE, 2, true), jStat.ztest(7, SAMPLE, 2, true)],
      ['tscore(7, 5, sd, 4)', tscore(7, MEAN, SAMPLE_SD, N), jStat.tscore(7, MEAN, SAMPLE_SD, N)],
      ['tscore(7, sample)', tscore(7, SAMPLE), jStat.tscore(7, SAMPLE)],
      ['ttest(1.8, 13, 1)', ttest(1.8, 13, 1), jStat.ttest(1.8, 13, 1)],
      ['ttest(1.8, 13, 2)', ttest(1.8, 13, 2), jStat.ttest(1.8, 13, 2)],
      ['ttest(7, sample, 2)', ttest(7, SAMPLE, 2), jStat.ttest(7, SAMPLE, 2)],
      [
        'ttest(7, 5, sd, 4, 1)',
        ttest(7, MEAN, SAMPLE_SD, N, 1),
        jStat.ttest(7, MEAN, SAMPLE_SD, N, 1),
      ],
      [
        'anovafscore(control, treatment)',
        anovafscore(CONTROL, TREATMENT),
        jStat.anovafscore(CONTROL, TREATMENT),
      ],
      ['anovafscore(unequal)', anovafscore(UNEQUAL_GROUPS), jStat.anovafscore(UNEQUAL_GROUPS)],
      ['anovaftest(7.5, 2, 5)', anovaftest(7.5, 2, 5), jStat.anovaftest(7.5, 2, 5)],
      [
        'anovaftest(g1, g2, g3)',
        anovaftest(UNEQUAL_GROUPS[0], UNEQUAL_GROUPS[1], UNEQUAL_GROUPS[2]),
        jStat.anovaftest(UNEQUAL_GROUPS[0], UNEQUAL_GROUPS[1], UNEQUAL_GROUPS[2]),
      ],
      ['ftest(4.5, 3, 12)', ftest(4.5, 3, 12), jStat.ftest(4.5, 3, 12)],
      ['qscore(2, 7, 2, 4, 2)', qscore(2, 7, 2, 4, 2), jStat.qscore(2, 7, 2, 4, 2)],
      ['qscore(a, b, 2)', qscore([1, 3], [5, 7, 9, 7], 2), jStat.qscore([1, 3], [5, 7, 9, 7], 2)],
      ['qtest(3.5, 15, 3)', qtest(3.5, 15, 3), jStat.qtest(3.5, 15, 3)],
      ['significant(0.04, 0.05)', significant(0.04, 0.05), jStat.significant(0.04, 0.05)],
      ['significant(0.05, 0.05)', significant(0.05, 0.05), jStat.significant(0.05, 0.05)],
      [
        'oneSidedDifferenceOfProportions',
        oneSidedDifferenceOfProportions(0.12, 500, 0.14, 1000),
        jStat.fn.oneSidedDifferenceOfProportions(0.12, 500, 0.14, 1000),
      ],
      [
        'twoSidedDifferenceOfProportions',
        twoSidedDifferenceOfProportions(0.12, 500, 0.14, 1000),
        jStat.fn.twoSidedDifferenceOfProportions(0.12, 500, 0.14, 1000),
      ],
    ];

    const algebraicLabels = new Set([
      'zscore(7, 5, popSd)',
      'zscore(7, sample)',
      'zscore(7, sample, true)',
      'tscore(7, 5, sd, 4)',
      'tscore(7, sample)',
      'anovafscore(control, treatment)',
      'anovafscore(unequal)',
      'qscore(2, 7, 2, 4, 2)',
      'qscore(a, b, 2)',
      'significant(0.04, 0.05)',
      'significant(0.05, 0.05)',
    ]);
    for (const [label, actual, expected] of scalarPairs) {
      if (algebraicLabels.has(label)) {
        assert.strictEqual(Object.is(actual, expected), true, `${label}: ${actual} vs ${expected}`);
      } else {
        assertApproxEqual(actual, expected, 1e-6, `${label}: ${actual} vs ${expected}`);
      }
    }

    assertApproxDeepEqual(normalci(10, 0.05, 2, 4), jStat.normalci(10, 0.05, 2, 4), 1e-6);
    assertApproxDeepEqual(normalci(MEAN, 0.05, SAMPLE), jStat.normalci(MEAN, 0.05, SAMPLE), 1e-6);
    assertApproxDeepEqual(tci(10, 0.05, 2, 10), jStat.tci(10, 0.05, 2, 10), 1e-6);
    assertApproxDeepEqual(tci(MEAN, 0.05, SAMPLE), jStat.tci(MEAN, 0.05, SAMPLE), 1e-6);
    assertApproxDeepEqual(tukeyhsd(TUKEY_DATA), jStat.tukeyhsd(TUKEY_DATA), 1e-6);
  });

  test('does not mutate deeply frozen vector and matrix inputs', () => {
    const frozenSample = Object.freeze([...SAMPLE]);
    const frozenGroups = deepFreezeMatrix(UNEQUAL_GROUPS);
    const frozenPairA = Object.freeze([1, 3]);
    const frozenPairB = Object.freeze([5, 7, 9, 7]);
    const frozenTukey = deepFreezeMatrix([
      [1, 2],
      [3, 4, 5],
      [6, 7],
    ]);

    assert.equal(Number.isFinite(zscore(7, frozenSample)), true);
    assert.equal(Number.isFinite(zscore(7, frozenSample, true)), true);
    assert.equal(Number.isFinite(ztest(7, frozenSample, 2, true)), true);
    assert.equal(Number.isFinite(tscore(7, frozenSample)), true);
    assert.equal(Number.isFinite(ttest(7, frozenSample, 2)), true);
    assert.equal(Number.isFinite(anovafscore(frozenGroups)), true);
    assert.equal(
      Number.isFinite(anovafscore(frozenGroups[0], frozenGroups[1], frozenGroups[2])),
      true
    );
    assert.equal(Number.isFinite(anovaftest(frozenGroups)), true);
    assert.equal(
      Number.isFinite(anovaftest(frozenGroups[0], frozenGroups[1], frozenGroups[2])),
      true
    );
    assert.equal(Number.isFinite(qscore(frozenPairA, frozenPairB, 2)), true);
    assert.equal(Number.isFinite(qtest(frozenPairA, frozenPairB, 2, 12, 3)), true);
    assert.equal(tukeyhsd(frozenTukey).length, 3);
    assert.equal(normalci(MEAN, 0.05, frozenSample).length, 2);
    assert.equal(tci(MEAN, 0.05, frozenSample).length, 2);

    assert.deepEqual(frozenSample, SAMPLE);
    assert.deepEqual(frozenGroups, UNEQUAL_GROUPS);
  });
});
