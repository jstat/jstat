'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, assertApproxEqual, assertApproxDeepEqual } = require('../helpers.js');

const SAMPLE = [2, 4, 6, 8];
const MEAN = 5;
const N = SAMPLE.length;
const POP_SD = Math.sqrt(5);
const SAMPLE_SD = Math.sqrt(20 / 3);
const Z_CRIT_95 = 1.959963984540054;
const T_CRIT_DF9_95 = 2.2621571627409915;

describe('jStat.normalci and jStat.fn.normalci', () => {
  test('(value, alpha, sd, n) matches reference critical value, is symmetric, and widens as alpha shrinks', () => {
    // sd = 2, n = 4 -> standard error = 1 -> half-width = z_{0.025}
    const ci95 = jStat.normalci(10, 0.05, 2, 4);
    assertApproxDeepEqual(ci95, [10 - Z_CRIT_95, 10 + Z_CRIT_95], 1e-12);
    assertApproxEqual((ci95[0] + ci95[1]) / 2, 10, 1e-12);

    const ci90 = jStat.normalci(10, 0.1, 2, 4);
    const ci99 = jStat.normalci(10, 0.01, 2, 4);
    assert.ok(ci90[1] - ci90[0] < ci95[1] - ci95[0]);
    assert.ok(ci95[1] - ci95[0] < ci99[1] - ci99[0]);
  });

  test('normalci uses population standard deviation for array input (static and instance)', () => {
    const ciFromArray = jStat.normalci(MEAN, 0.05, SAMPLE);
    const ciFromPopParams = jStat.normalci(MEAN, 0.05, POP_SD, N);
    const ciFromFn = jStat(SAMPLE).normalci(MEAN, 0.05);
    const ciFromSampleParams = jStat.normalci(MEAN, 0.05, SAMPLE_SD, N);

    assertApproxDeepEqual(ciFromArray, ciFromPopParams, 1e-12);
    assertApproxDeepEqual(ciFromFn, ciFromPopParams, 1e-12);
    assert.ok(ciFromArray[1] - ciFromArray[0] < ciFromSampleParams[1] - ciFromSampleParams[0]);
  });
});

describe('jStat.tci and jStat.fn.tci', () => {
  test('(value, alpha, sd, n) matches closed-form quantiles and is wider than normalci', () => {
    // df = 1 (n = 2), alpha = 0.5 -> t_{0.25, 1} = 1 -> half-width = sd / sqrt(2)
    const ciDf1 = jStat.tci(10, 0.5, 2, 2);
    assertApproxDeepEqual(ciDf1, [10 - Math.SQRT2, 10 + Math.SQRT2], 1e-6);

    // df = 2 (n = 3), alpha = 0.5 -> t_{0.25, 2} = sqrt(2 / 3) -> half-width = sd * sqrt(2) / 3
    const ciDf2 = jStat.tci(10, 0.5, 3, 3);
    assertApproxDeepEqual(ciDf2, [10 - Math.SQRT2, 10 + Math.SQRT2], 1e-10);

    // df = 9 (n = 10), alpha = 0.05, sd = sqrt(10) -> se = 1 -> half-width = t_{0.025, 9}
    const ciDf9 = jStat.tci(10, 0.05, Math.sqrt(10), 10);
    assertApproxDeepEqual(ciDf9, [10 - T_CRIT_DF9_95, 10 + T_CRIT_DF9_95], 1e-7);

    // tci is strictly wider than normalci for identical (value, alpha, sd, n)
    const tInterval = jStat.tci(MEAN, 0.05, 2, 10);
    const zInterval = jStat.normalci(MEAN, 0.05, 2, 10);
    assert.ok(tInterval[1] - tInterval[0] > zInterval[1] - zInterval[0]);
  });

  test('tci uses sample standard deviation for array input (static and instance)', () => {
    const ciFromArray = jStat.tci(MEAN, 0.05, SAMPLE);
    const ciFromSampleParams = jStat.tci(MEAN, 0.05, SAMPLE_SD, N);
    const ciFromFn = jStat(SAMPLE).tci(MEAN, 0.05);
    const ciFromPopParams = jStat.tci(MEAN, 0.05, POP_SD, N);

    assertApproxDeepEqual(ciFromArray, ciFromSampleParams, 1e-12);
    assertApproxDeepEqual(ciFromFn, ciFromSampleParams, 1e-12);
    assert.ok(ciFromArray[1] - ciFromArray[0] > ciFromPopParams[1] - ciFromPopParams[0]);
  });
});

describe('jStat.significant', () => {
  test('returns true strictly below alpha and false equal to or above alpha', () => {
    assert.equal(jStat.significant(0.049, 0.05), true);
    assert.equal(jStat.significant(0, 0.05), true);
    assert.equal(jStat.significant(0.05, 0.05), false);
    assert.equal(jStat.significant(0, 0), false);
    assert.equal(jStat.significant(0.051, 0.05), false);
    assert.equal(jStat.significant(1, 0.05), false);
  });
});

describe('confidence interval and hypothesis test duality', () => {
  test('normalci endpoints agree with two-sided ztest (using sd / sqrt(n)) and significant', () => {
    const alpha = 0.05;

    // Array overload (population stdev)
    const [arrLow, arrHigh] = jStat.normalci(MEAN, alpha, SAMPLE);
    const popSe = POP_SD / Math.sqrt(N);
    assertApproxEqual(jStat.ztest(arrLow, MEAN, popSe, 2), alpha, 1e-12);
    assertApproxEqual(jStat.ztest(arrHigh, MEAN, popSe, 2), alpha, 1e-12);

    assert.equal(jStat.significant(jStat.ztest(arrLow + 0.01, MEAN, popSe, 2), alpha), false);
    assert.equal(jStat.significant(jStat.ztest(arrHigh - 0.01, MEAN, popSe, 2), alpha), false);
    assert.equal(jStat.significant(jStat.ztest(arrLow - 0.01, MEAN, popSe, 2), alpha), true);
    assert.equal(jStat.significant(jStat.ztest(arrHigh + 0.01, MEAN, popSe, 2), alpha), true);

    // Parameter overload (value, alpha, sd, n)
    const [paramLow, paramHigh] = jStat.normalci(10, alpha, 2, 16);
    const paramSe = 2 / Math.sqrt(16);
    assertApproxEqual(jStat.ztest(paramLow, 10, paramSe, 2), alpha, 1e-12);
    assertApproxEqual(jStat.ztest(paramHigh, 10, paramSe, 2), alpha, 1e-12);
  });

  test('tci endpoints agree with two-sided ttest and significant', () => {
    const alpha = 0.05;

    // Array overload (sample stdev)
    const [arrLow, arrHigh] = jStat.tci(MEAN, alpha, SAMPLE);
    assertApproxEqual(jStat.ttest(arrLow, SAMPLE, 2), alpha, 1e-9);
    assertApproxEqual(jStat.ttest(arrHigh, SAMPLE, 2), alpha, 1e-9);

    assert.equal(jStat.significant(jStat.ttest(arrLow + 0.01, SAMPLE, 2), alpha), false);
    assert.equal(jStat.significant(jStat.ttest(arrHigh - 0.01, SAMPLE, 2), alpha), false);
    assert.equal(jStat.significant(jStat.ttest(arrLow - 0.01, SAMPLE, 2), alpha), true);
    assert.equal(jStat.significant(jStat.ttest(arrHigh + 0.01, SAMPLE, 2), alpha), true);

    // Parameter overload (value, alpha, sd, n)
    const [paramLow, paramHigh] = jStat.tci(MEAN, alpha, SAMPLE_SD, N);
    assertApproxEqual(jStat.ttest(paramLow, MEAN, SAMPLE_SD, N, 2), alpha, 1e-9);
    assertApproxEqual(jStat.ttest(paramHigh, MEAN, SAMPLE_SD, N, 2), alpha, 1e-9);
  });
});
