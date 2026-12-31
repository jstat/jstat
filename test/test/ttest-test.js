'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, assertApproxEqual } = require('../helpers.js');

const SAMPLE = [2, 4, 6, 8];
const MEAN = 5;
const N = SAMPLE.length;
const POP_SD = Math.sqrt(5);
const SAMPLE_SD = Math.sqrt(20 / 3);
const SE = SAMPLE_SD / Math.sqrt(N);

describe('jStat.tscore and jStat.fn.tscore', () => {
  test('(value, mean, sd, n), (value, array), and fn.tscore agree and use sample stdev', () => {
    const expected = (7 - MEAN) / SE;
    const inst = jStat(SAMPLE);

    assertApproxEqual(jStat.tscore(7, MEAN, SAMPLE_SD, N), expected, 1e-12);
    assertApproxEqual(jStat.tscore(7, SAMPLE), expected, 1e-12);
    assertApproxEqual(inst.tscore(7), expected, 1e-12);

    // Sign symmetry and zero at mean
    assertApproxEqual(jStat.tscore(3, SAMPLE), -expected, 1e-12);
    assertApproxEqual(inst.tscore(3), -expected, 1e-12);
    assertApproxEqual(jStat.tscore(MEAN, SAMPLE), 0, 1e-12);

    // Array overload uses sample stdev rather than population stdev
    const popBasedT = (7 - MEAN) / (POP_SD / Math.sqrt(N));
    assert.ok(Math.abs(jStat.tscore(7, SAMPLE) - popBasedT) > 0.2);
  });
});

describe('jStat.ttest and jStat.fn.ttest', () => {
  test('matches closed-form and reference p-values, sign symmetry, and two-sided = 2 * one-sided', () => {
    // t = 0 -> 1-sided 0.5, 2-sided 1.0
    assertApproxEqual(jStat.ttest(0, 5, 1), 0.5, 1e-12);
    assertApproxEqual(jStat.ttest(0, 5, 2), 1, 1e-12);

    // df = 1 (n = 2, Cauchy): F_1(t) = 0.5 + atan(t) / pi
    // At t = 1: 1-sided = 0.25, 2-sided = 0.5
    const df1One = jStat.ttest(1, 2, 1);
    const df1Two = jStat.ttest(1, 2, 2);
    assertApproxEqual(df1One, 0.25, 1e-7);
    assertApproxEqual(df1Two, 0.5, 1e-7);
    assertApproxEqual(df1Two, 2 * df1One, 1e-12);
    assertApproxEqual(jStat.ttest(-1, 2, 1), df1One, 1e-12);
    assertApproxEqual(jStat.ttest(-1, 2, 2), df1Two, 1e-12);

    // At t = sqrt(3), df = 1: 1-sided = 1/6, 2-sided = 1/3
    const df1Sqrt3One = jStat.ttest(Math.sqrt(3), 2, 1);
    const df1Sqrt3Two = jStat.ttest(Math.sqrt(3), 2, 2);
    assertApproxEqual(df1Sqrt3One, 1 / 6, 1e-7);
    assertApproxEqual(df1Sqrt3Two, 1 / 3, 1e-7);
    assertApproxEqual(df1Sqrt3Two, 2 * df1Sqrt3One, 1e-12);

    // df = 2 (n = 3): F_2(t) = 0.5 * (1 + t / sqrt(t^2 + 2))
    // At t = sqrt(2/3): 1-sided = 0.25, 2-sided = 0.5
    const df2HalfOne = jStat.ttest(Math.sqrt(2 / 3), 3, 1);
    const df2HalfTwo = jStat.ttest(Math.sqrt(2 / 3), 3, 2);
    assertApproxEqual(df2HalfOne, 0.25, 1e-12);
    assertApproxEqual(df2HalfTwo, 0.5, 1e-12);
    assertApproxEqual(df2HalfTwo, 2 * df2HalfOne, 1e-12);
    assertApproxEqual(jStat.ttest(-Math.sqrt(2 / 3), 3, 2), df2HalfTwo, 1e-12);

    // At t = sqrt(2), df = 2: 2-sided = 1 - 1 / sqrt(2)
    const expectedDf2Two = 1 - 1 / Math.SQRT2;
    const df2Sqrt2One = jStat.ttest(Math.SQRT2, 3, 1);
    const df2Sqrt2Two = jStat.ttest(Math.SQRT2, 3, 2);
    assertApproxEqual(df2Sqrt2Two, expectedDf2Two, 1e-12);
    assertApproxEqual(df2Sqrt2One, expectedDf2Two / 2, 1e-12);
    assertApproxEqual(df2Sqrt2Two, 2 * df2Sqrt2One, 1e-12);
    assertApproxEqual(jStat.ttest(-Math.SQRT2, 3, 1), df2Sqrt2One, 1e-12);

    // df = 9 (n = 10): critical value t_{0.025, 9} = 2.2621571627409915 -> p = 0.05 (2-sided), 0.025 (1-sided)
    const tCrit9 = 2.2621571627409915;
    const df9One = jStat.ttest(tCrit9, 10, 1);
    const df9Two = jStat.ttest(tCrit9, 10, 2);
    assertApproxEqual(df9Two, 0.05, 1e-9);
    assertApproxEqual(df9One, 0.025, 1e-9);
    assertApproxEqual(df9Two, 2 * df9One, 1e-12);
  });

  test('all three static overloads and fn.ttest agree on equivalent data and default sides', () => {
    // [1, 2, 3] has mean = 2, sample sd = 1, n = 3 (df = 2), se = 1 / sqrt(3).
    // Choosing value = 2 + sqrt(2 / 3) gives exact t = sqrt(2) and 2-sided p = 1 - 1 / sqrt(2).
    const arr = [1, 2, 3];
    const value = 2 + Math.sqrt(2 / 3);
    const expectedTwo = 1 - 1 / Math.SQRT2;
    const expectedOne = expectedTwo / 2;
    const inst = jStat(arr);

    // One-sided (5-arg overload requires all 5 arguments on 1.x)
    const oneFromParams = jStat.ttest(value, 2, 1, 3, 1);
    const oneFromT = jStat.ttest(Math.SQRT2, 3, 1);
    const oneFromArray = jStat.ttest(value, arr, 1);
    const oneFromFn = inst.ttest(value, 1);

    assertApproxEqual(oneFromParams, expectedOne, 1e-12);
    assertApproxEqual(oneFromT, expectedOne, 1e-12);
    assertApproxEqual(oneFromArray, expectedOne, 1e-12);
    assertApproxEqual(oneFromFn, expectedOne, 1e-12);
    assertApproxEqual(oneFromFn, oneFromArray, 1e-12);

    // Two-sided
    const twoFromParams = jStat.ttest(value, 2, 1, 3, 2);
    const twoFromT = jStat.ttest(Math.SQRT2, 3, 2);
    const twoFromArray = jStat.ttest(value, arr, 2);
    const twoFromFn = inst.ttest(value, 2);

    assertApproxEqual(twoFromParams, expectedTwo, 1e-12);
    assertApproxEqual(twoFromT, expectedTwo, 1e-12);
    assertApproxEqual(twoFromArray, expectedTwo, 1e-12);
    assertApproxEqual(twoFromFn, expectedTwo, 1e-12);
    assertApproxEqual(twoFromFn, 2 * oneFromFn, 1e-12);

    // Omitted sides defaults to two-sided on (tscore, n), (value, array), and fn.ttest
    assertApproxEqual(jStat.ttest(Math.SQRT2, 3), expectedTwo, 1e-12);
    assertApproxEqual(jStat.ttest(value, arr), expectedTwo, 1e-12);
    assertApproxEqual(inst.ttest(value), expectedTwo, 1e-12);
  });
});

describe('jStat.welchDof, jStat.welchttest, and jStat.ttest2', () => {
  const a = [0, 5, 29, 3, 4];
  const b = [9, 4, 5, 6, 4, 2, 3, 1, 2, 4];

  test('matches #256 numerical checkpoints, unrounded DoF, summary stats, and equalVar modes', () => {
    const expectedDf = 4.154605213705262;
    const expectedWelchTwo = 0.47224236678397613;
    const expectedWelchOne = 0.23612118339198807;
    const expectedPooledTwo = 0.28048607510982404;

    const df = jStat.welchDof(a, b);
    assertApproxEqual(df, expectedDf, 1e-12);
    assert.notEqual(df, Math.floor(df));
    assert.notEqual(df, Math.round(df));

    const s1 = jStat.stdev(a, true);
    const s2 = jStat.stdev(b, true);
    assertApproxEqual(jStat.welchDof(s1, a.length, s2, b.length), expectedDf, 1e-12);
    assertApproxEqual(jStat.welchDof(b, a), expectedDf, 1e-12);

    assertApproxEqual(jStat.welchttest(a, b), expectedWelchTwo, 1e-12);
    assertApproxEqual(jStat.welchttest(a, b, 2), expectedWelchTwo, 1e-12);
    assertApproxEqual(jStat.welchttest(a, b, 1), expectedWelchOne, 1e-12);

    assertApproxEqual(jStat.ttest2(a, b), expectedWelchTwo, 1e-12);
    assertApproxEqual(jStat.ttest2(a, b, 2, false), expectedWelchTwo, 1e-12);
    assertApproxEqual(jStat.ttest2(a, b, 1, false), expectedWelchOne, 1e-12);
    assertApproxEqual(jStat.ttest2(a, b, 2, true), expectedPooledTwo, 1e-12);
    assertApproxEqual(jStat.ttest2(a, b, 1, true), expectedPooledTwo / 2, 1e-12);
    assertApproxEqual(jStat.ttest2(a, b, 2, true), jStat.anovaftest(a, b), 1e-12);
  });

  test('accepts jStat row/column/mixed instances, zero-variance degenerate limits, and NaN guards', () => {
    const rowA = jStat(a);
    const rowB = jStat(b);
    const colA = jStat(a.map((v) => [v]));
    const colB = jStat(b.map((v) => [v]));

    assertApproxEqual(jStat.welchDof(rowA, rowB), 4.154605213705262, 1e-12);
    assertApproxEqual(jStat.welchDof(colA, colB), 4.154605213705262, 1e-12);
    assertApproxEqual(jStat.welchDof(rowA, b), 4.154605213705262, 1e-12);
    assertApproxEqual(jStat.welchttest(rowA, colB), 0.47224236678397613, 1e-12);
    assertApproxEqual(jStat.ttest2(colA, rowB, 2, true), 0.28048607510982404, 1e-12);

    // Zero-variance degenerate contracts
    assert.equal(Number.isNaN(jStat.welchDof([5, 5, 5], [5, 5])), true);
    assert.equal(jStat.welchDof([5, 5, 5], [1, 2, 3, 4]), 3);
    assert.equal(jStat.welchttest([5, 5, 5], [5, 5], 2), 1);
    assert.equal(jStat.welchttest([5, 5, 5], [5, 5], 1), 1);
    assert.equal(jStat.welchttest([5, 5, 5], [6, 6], 2), 0);
    assert.equal(jStat.welchttest([5, 5, 5], [6, 6], 1), 0);
    assert.equal(jStat.ttest2([5, 5, 5], [5, 5], 2, true), 1);
    assert.equal(jStat.ttest2([5, 5, 5], [5, 5], 1, true), 1);
    assert.equal(jStat.ttest2([5, 5, 5], [6, 6], 2, true), 0);
    assert.equal(jStat.ttest2([5, 5, 5], [6, 6], 1, true), 0);

    // Invalid inputs return NaN
    assert.equal(Number.isNaN(jStat.welchDof([1], [1, 2])), true);
    assert.equal(Number.isNaN(jStat.welchDof(-1, 5, 2, 5)), true);
    assert.equal(Number.isNaN(jStat.welchDof(1, 1, 2, 5)), true);
    assert.equal(Number.isNaN(jStat.welchDof(0, 5, 0, 5)), true);
    assert.equal(Number.isNaN(jStat.welchttest([1], [1, 2])), true);
    assert.equal(Number.isNaN(jStat.welchttest([1, NaN], [1, 2])), true);
    assert.equal(Number.isNaN(jStat.ttest2([1], [1, 2], 2, true)), true);
    assert.equal(Number.isNaN(jStat.ttest2([1, Infinity], [1, 2], 2, true)), true);
    assert.equal(Number.isNaN(jStat.welchDof([1e308, -1e308], [1, 2])), true);
    assert.equal(Number.isNaN(jStat.welchttest([1e308, -1e308], [1, 2])), true);
    assert.equal(Number.isNaN(jStat.ttest2([1e308, -1e308], [1, 2], 2, true)), true);

    // Large shared offset invariance (CR1) and underflow-scale invariance (CR2)
    const x = 1700000000000000000;
    assertApproxEqual(jStat.welchDof([x, x + 256], [x + 256, x + 512, x + 768]), jStat.welchDof([0, 256], [256, 512, 768]), 1e-12);
    assertApproxEqual(jStat.welchttest([x, x + 256], [x + 256, x + 512, x + 768]), jStat.welchttest([0, 256], [256, 512, 768]), 1e-12);
    assertApproxEqual(jStat.ttest2([x, x + 256], [x + 256, x + 512, x + 768], 2, true), jStat.ttest2([0, 256], [256, 512, 768], 2, true), 1e-12);

    assertApproxEqual(jStat.welchDof([0, 1e-170], [1e-170, 2e-170]), 2, 1e-12);
    assertApproxEqual(jStat.welchttest([0, 1e-170], [1e-170, 2e-170]), jStat.welchttest([0, 1], [1, 2]), 1e-12);
    assertApproxEqual(jStat.ttest2([0, 1e-170], [1e-170, 2e-170], 2, true), jStat.ttest2([0, 1], [1, 2], 2, true), 1e-12);
  });
});
