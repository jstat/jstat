'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, assertApproxEqual } = require('../helpers.js');

const TOL = 1e-12;

describe('jStat.pooledvariance', () => {
  test('return pooledvariance for equal-size groups', () => {
    assert.equal(jStat.pooledvariance([[1, 2], [3, 4]]), 0.5);
  });

  test('return pooledvariance for unequal-size groups', () => {
    assert.equal(
      jStat.pooledvariance([[1, 2, 3], [10, 12, 14, 16], [5, 7]]),
      4
    );
  });

  test('matches weighted sample-variance formula for two groups', () => {
    const g1 = [2, 4, 6, 8];
    const g2 = [1, 3, 9];
    const expected =
      ((g1.length - 1) * jStat.variance(g1, true) +
        (g2.length - 1) * jStat.variance(g2, true)) /
      (g1.length + g2.length - 2);
    assertApproxEqual(jStat.pooledvariance([g1, g2]), expected, TOL);
  });
});
