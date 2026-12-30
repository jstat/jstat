'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, assertApproxEqual } = require('../helpers.js');

const SAMPLE = [2, 4, 6, 8];
const MEAN = 5;
const POP_SD = Math.sqrt(5);
const SAMPLE_SD = Math.sqrt(20 / 3);

describe('jStat.zscore and jStat.fn.zscore', () => {
  test('(value, mean, sd) computes signed z-scores', () => {
    assertApproxEqual(jStat.zscore(7, MEAN, POP_SD), 2 / POP_SD, 1e-12);
    assertApproxEqual(jStat.zscore(3, MEAN, POP_SD), -2 / POP_SD, 1e-12);
    assertApproxEqual(jStat.zscore(MEAN, MEAN, POP_SD), 0, 1e-12);
  });

  test('(value, array, flag) uses population stdev when flag is omitted or false and agrees with fn.zscore', () => {
    const expected = jStat.zscore(7, MEAN, POP_SD);
    const inst = jStat(SAMPLE);

    assertApproxEqual(jStat.zscore(7, SAMPLE), expected, 1e-12);
    assertApproxEqual(jStat.zscore(7, SAMPLE, false), expected, 1e-12);
    assertApproxEqual(inst.zscore(7), expected, 1e-12);
    assertApproxEqual(inst.zscore(7, false), expected, 1e-12);
  });

  test('(value, array, flag) uses sample stdev when flag is true and agrees with fn.zscore', () => {
    const expectedSample = jStat.zscore(7, MEAN, SAMPLE_SD);
    const popZ = jStat.zscore(7, SAMPLE, false);
    const inst = jStat(SAMPLE);

    assertApproxEqual(jStat.zscore(7, SAMPLE, true), expectedSample, 1e-12);
    assertApproxEqual(inst.zscore(7, true), expectedSample, 1e-12);
    assert.ok(Math.abs(expectedSample - popZ) > 0.1);
  });
});

describe('jStat.ztest and jStat.fn.ztest', () => {
  test('matches reference p-values, sign symmetry, default sides, and two-sided = 2 * one-sided', () => {
    // z = 0: exact standard normal half/full tail
    assertApproxEqual(jStat.ztest(0, 1), 0.5, 1e-12);
    assertApproxEqual(jStat.ztest(0, 2), 1, 1e-12);
    assertApproxEqual(jStat.ztest(0), 1, 1e-12);

    // z = +-1: 2-sided = erfc(1 / sqrt(2)) = 0.31731050786291415
    const refTwoSided1 = 0.31731050786291415;
    const p1One = jStat.ztest(1, 1);
    const p1Two = jStat.ztest(1, 2);
    assertApproxEqual(p1Two, refTwoSided1, 1e-12);
    assertApproxEqual(p1One, refTwoSided1 / 2, 1e-12);
    assertApproxEqual(p1Two, 2 * p1One, 1e-12);
    assertApproxEqual(jStat.ztest(-1, 1), p1One, 1e-12);
    assertApproxEqual(jStat.ztest(-1, 2), p1Two, 1e-12);

    // z = +-1.96: legacy threshold check + high-precision reference
    const refTwoSided196 = 0.049995790296440856;
    const p196One = jStat.ztest(1.96, 1);
    const p196Two = jStat.ztest(1.96, 2);
    assert.equal(p196Two < 0.05, true);
    assertApproxEqual(p196Two, refTwoSided196, 1e-12);
    assertApproxEqual(p196One, refTwoSided196 / 2, 1e-12);
    assertApproxEqual(p196Two, 2 * p196One, 1e-12);
    assertApproxEqual(jStat.ztest(-1.96, 2), p196Two, 1e-12);

    // Critical value z_{0.975} = 1.959963984540054 -> 2-sided p = 0.05, 1-sided p = 0.025
    const zCrit = 1.959963984540054;
    assertApproxEqual(jStat.ztest(zCrit, 2), 0.05, 1e-12);
    assertApproxEqual(jStat.ztest(zCrit, 1), 0.025, 1e-12);
    assertApproxEqual(jStat.ztest(zCrit, 2), 2 * jStat.ztest(zCrit, 1), 1e-12);
  });

  test('all three static overloads and fn.ztest agree for population stdev (one-sided, two-sided, default)', () => {
    const z = 2 / POP_SD;
    const inst = jStat(SAMPLE);

    const oneFromParams = jStat.ztest(7, MEAN, POP_SD, 1);
    const oneFromZ = jStat.ztest(z, 1);
    const oneFromArrayDefaultFlag = jStat.ztest(7, SAMPLE, 1);
    const oneFromArrayFalse = jStat.ztest(7, SAMPLE, 1, false);
    const oneFromFnDefaultFlag = inst.ztest(7, 1);
    const oneFromFnFalse = inst.ztest(7, 1, false);

    assertApproxEqual(oneFromParams, oneFromZ, 1e-12);
    assertApproxEqual(oneFromArrayDefaultFlag, oneFromZ, 1e-12);
    assertApproxEqual(oneFromArrayFalse, oneFromZ, 1e-12);
    assertApproxEqual(oneFromFnDefaultFlag, oneFromZ, 1e-12);
    assertApproxEqual(oneFromFnFalse, oneFromZ, 1e-12);

    const twoFromParams = jStat.ztest(7, MEAN, POP_SD, 2);
    const twoFromZ = jStat.ztest(z, 2);
    const twoFromArrayDefaultFlag = jStat.ztest(7, SAMPLE, 2);
    const twoFromArrayFalse = jStat.ztest(7, SAMPLE, 2, false);
    const twoFromFnDefaultFlag = inst.ztest(7, 2);
    const twoFromFnFalse = inst.ztest(7, 2, false);

    assertApproxEqual(twoFromParams, twoFromZ, 1e-12);
    assertApproxEqual(twoFromArrayDefaultFlag, twoFromZ, 1e-12);
    assertApproxEqual(twoFromArrayFalse, twoFromZ, 1e-12);
    assertApproxEqual(twoFromFnDefaultFlag, twoFromZ, 1e-12);
    assertApproxEqual(twoFromFnFalse, twoFromZ, 1e-12);
    assertApproxEqual(twoFromZ, 2 * oneFromZ, 1e-12);

    // Omitted sides defaults to two-sided
    assertApproxEqual(jStat.ztest(7, MEAN, POP_SD), twoFromZ, 1e-12);
    assertApproxEqual(jStat.ztest(z), twoFromZ, 1e-12);
    assertApproxEqual(jStat.ztest(7, SAMPLE), twoFromZ, 1e-12);
    assertApproxEqual(inst.ztest(7), twoFromZ, 1e-12);
  });

  test('all three static overloads and fn.ztest agree for sample stdev (flag = true)', () => {
    const zSample = 2 / SAMPLE_SD;
    const inst = jStat(SAMPLE);

    const oneFromParams = jStat.ztest(7, MEAN, SAMPLE_SD, 1);
    const oneFromZ = jStat.ztest(zSample, 1);
    const oneFromArray = jStat.ztest(7, SAMPLE, 1, true);
    const oneFromFn = inst.ztest(7, 1, true);

    assertApproxEqual(oneFromParams, oneFromZ, 1e-12);
    assertApproxEqual(oneFromArray, oneFromZ, 1e-12);
    assertApproxEqual(oneFromFn, oneFromZ, 1e-12);

    const twoFromParams = jStat.ztest(7, MEAN, SAMPLE_SD, 2);
    const twoFromZ = jStat.ztest(zSample, 2);
    const twoFromArray = jStat.ztest(7, SAMPLE, 2, true);
    const twoFromFn = inst.ztest(7, 2, true);

    assertApproxEqual(twoFromParams, twoFromZ, 1e-12);
    assertApproxEqual(twoFromArray, twoFromZ, 1e-12);
    assertApproxEqual(twoFromFn, twoFromZ, 1e-12);
    assertApproxEqual(twoFromZ, 2 * oneFromZ, 1e-12);
  });

  test('preserves legacy [1, -1] unit-variance equivalence across static and instance calls', () => {
    const ref = 0.049995790296440856;
    assertApproxEqual(jStat.ztest(1.96, 0, 1, 2), ref, 1e-12);
    assertApproxEqual(jStat.ztest(1.96, 2), ref, 1e-12);
    assertApproxEqual(jStat.ztest(1.96, [1, -1], 2), ref, 1e-12);
    assertApproxEqual(jStat([1, -1]).ztest(1.96, 2), ref, 1e-12);
  });
});
