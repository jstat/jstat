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

// From normal distribution in R: > rnorm(12); skewness(set) => -0.03270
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
const EXPECTED_COLS = [0.7500308204401284, 1.1424913242469257];

describe('jStat.skewness', () => {
  test('returns accurate skewness value', () => {
    assertApproxEqual(jStat.skewness(R_SAMPLE), -0.03270, 1e-5);
  });

  test('skewness from instance', () => {
    assertApproxEqual(jStat(R_SAMPLE).skewness(), -0.03270, 1e-5);
  });

  test('skewness matrix cols', () => {
    assertApproxDeepEqual(jStat(COL_MATRIX).skewness(), EXPECTED_COLS, 1e-12);
  });

  test('#skewness vector callback', async () => {
    const instance = jStat(R_SAMPLE);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.skewness(cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assertApproxEqual(value, -0.03270, 1e-5);
  });

  test('#skewness matrix cols callback', async () => {
    const instance = jStat(COL_MATRIX);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.skewness(cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assertApproxDeepEqual(value, EXPECTED_COLS, 1e-12);
  });

  v1Test('skewness full matrix (1.x row-wise then reapplied)', () => {
    const mat = [
      [1, 2, 2, 5],
      [1, 1, 3, 9],
      [2, 4, 4, 6],
      [1, 3, 7, 20],
    ];
    assertApproxEqual(jStat(mat).skewness(true), -1.1342839988031794, 1e-12);
  });
});
