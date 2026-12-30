'use strict';

const { describe, test } = require('node:test');
const { jStat, assertApproxEqual } = require('../helpers.js');

const TOL = 1e-12;

describe('jStat.covariance', () => {
  test('return basic covariance', () => {
    assertApproxEqual(jStat.covariance([1, 2, 3, 4], [4, 5, 6, 7]), 5 / 3, TOL);
  });

  test('covariance symmetry and self-covariance identity', () => {
    const x = [1, 2, 4, 8];
    const y = [3, 1, 5, 2];
    assertApproxEqual(jStat.covariance(x, y), jStat.covariance(y, x), TOL);
    assertApproxEqual(jStat.covariance(x, x), jStat.variance(x, true), TOL);
  });
});
