'use strict';

const { describe, test } = require('node:test');
const { jStat, assertApproxEqual } = require('../helpers.js');

const TOL = 1e-12;

describe('jStat.stanMoment', () => {
  test('standardized moments n = 1..4 agree with definitions and skewness/kurtosis', () => {
    const data = [1, 2, 2, 3, 5];
    assertApproxEqual(jStat.stanMoment(data, 1), 0, TOL);
    assertApproxEqual(jStat.stanMoment(data, 2), 1, TOL);
    assertApproxEqual(jStat.stanMoment(data, 3), jStat.skewness(data), TOL);
    assertApproxEqual(jStat.stanMoment(data, 4), jStat.kurtosis(data) + 3, TOL);
  });

  test('standardized moments for symmetric vector [1, 2, 3, 4]', () => {
    const data = [1, 2, 3, 4];
    assertApproxEqual(jStat.stanMoment(data, 1), 0, TOL);
    assertApproxEqual(jStat.stanMoment(data, 2), 1, TOL);
    assertApproxEqual(jStat.stanMoment(data, 3), 0, TOL);
    assertApproxEqual(jStat.stanMoment(data, 4), 1.64, TOL);
  });
});
