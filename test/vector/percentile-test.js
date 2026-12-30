'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, assertApproxEqual, v1Test } = require('../helpers.js');

const TOL = 1e-7;

describe('jStat.percentile', () => {
  test('30th percentile of the list in the range', () => {
    assertApproxEqual(jStat.percentile([1, 2, 3, 4], 0.3), 1.9, 1e-12);
  });

  test('30th percentile of the list in the range with exclusive flag true', () => {
    assertApproxEqual(jStat.percentile([1, 2, 3, 4], 0.3, true), 1.5, 1e-12);
  });

  test('30th percentile of unsorted list does not mutate input array', () => {
    const input = [3, 1, 4, 2];
    const snapshot = input.slice();
    assertApproxEqual(jStat.percentile(input, 0.3), 1.9, 1e-12);
    assert.deepEqual(input, snapshot);
  });

  test('40th percentile with exclusive flag false and true', () => {
    assertApproxEqual(jStat.percentile([15, 20, 35, 40, 50], 0.4, false), 29, TOL);
    assertApproxEqual(jStat.percentile([15, 20, 35, 40, 50], 0.4, true), 26, TOL);
  });

  test('10th and 100th percentile with exclusive flag false', () => {
    assertApproxEqual(jStat.percentile([15, 20, 35, 40, 50], 0.1, false), 17, TOL);
    assertApproxEqual(jStat.percentile([15, 20, 35, 40, 50], 1, false), 50, TOL);
  });

  v1Test('10th percentile with exclusive flag true returns NaN on 1.x', () => {
    assert.equal(Number.isNaN(jStat.percentile([15, 20, 35, 40, 50], 0.1, true)), true);
  });

  v1Test('100th percentile with exclusive flag true returns undefined on 1.x', () => {
    assert.equal(jStat.percentile([15, 20, 35, 40, 50], 1, true), undefined);
  });

  v1Test('90th percentile skips top-interval interpolation on 1.x', () => {
    assert.equal(jStat.percentile([1, 2, 3, 4], 0.9), 3);
  });
});
