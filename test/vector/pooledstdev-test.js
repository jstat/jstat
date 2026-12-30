'use strict';

const { describe, test } = require('node:test');
const { jStat, assertApproxEqual } = require('../helpers.js');

const TOL = 1e-12;

describe('jStat.pooledstdev', () => {
  test('return pooledstdev for equal-size groups', () => {
    assertApproxEqual(jStat.pooledstdev([[1, 2], [3, 4]]), Math.SQRT1_2, TOL);
  });

  test('return pooledstdev for unequal-size groups', () => {
    assertApproxEqual(
      jStat.pooledstdev([[1, 2, 3], [10, 12, 14, 16], [5, 7]]),
      2,
      TOL
    );
  });

  test('equals square root of pooledvariance', () => {
    const groups = [[2, 4, 6, 8], [1, 3, 9]];
    assertApproxEqual(
      jStat.pooledstdev(groups),
      Math.sqrt(jStat.pooledvariance(groups)),
      TOL
    );
  });
});
