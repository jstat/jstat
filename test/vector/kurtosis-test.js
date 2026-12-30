'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const {
  jStat,
  assertApproxEqual,
  assertApproxDeepEqual,
  deferred,
  v1Test,
} = require('../helpers.js');

// From normal distribution in R: > rnorm(12); kurtosis(set) => -0.51156
const R_SAMPLE = [
  -0.28157961, -0.75577350, 0.61554139, 0.26864022, -0.42703435, -0.99927791,
  -0.07113527, -1.39327183, 0.34871138, 1.17909042, -0.22951562, 0.22341714,
];

const COL_MATRIX = [
  [1, 10],
  [2, 10],
  [2, 12],
  [3, 15],
  [5, 25],
];
const EXPECTED_COLS = [-0.6361058601134237, -0.28719188858458145];

describe('jStat.kurtosis', () => {
  test('returns accurate kurtosis value', () => {
    assertApproxEqual(jStat.kurtosis(R_SAMPLE), -0.51156, 1e-5);
  });

  test('kurtosis from instance', () => {
    assertApproxEqual(jStat(R_SAMPLE).kurtosis(), -0.51156, 1e-5);
  });

  test('kurtosis matrix cols', () => {
    assertApproxDeepEqual(jStat(COL_MATRIX).kurtosis(), EXPECTED_COLS, 1e-12);
  });

  test('#kurtosis vector callback', async () => {
    const instance = jStat(R_SAMPLE);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.kurtosis(cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assertApproxEqual(value, -0.51156, 1e-5);
  });

  test('#kurtosis matrix cols callback', async () => {
    const instance = jStat(COL_MATRIX);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.kurtosis(cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assertApproxDeepEqual(value, EXPECTED_COLS, 1e-12);
  });

  v1Test('kurtosis full matrix (1.x row-wise then reapplied)', () => {
    const mat = [
      [1, 2, 2, 5],
      [1, 1, 3, 9],
      [2, 4, 4, 6],
      [1, 3, 7, 20],
    ];
    assertApproxEqual(jStat(mat).kurtosis(true), -1.1386753356911392, 1e-12);
  });
});
