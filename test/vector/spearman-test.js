'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, assertApproxEqual } = require('../helpers.js');

const TOL = 1e-7;

describe('jStat.spearmancoeff', () => {
  test('return basic spearmancoeff', () => {
    assertApproxEqual(jStat.spearmancoeff([1, 2, 3, 4], [5, 6, 9, 7]), 0.8, TOL);
  });

  test('return spearmancoeff with ties', () => {
    assertApproxEqual(
      jStat.spearmancoeff([1, 2, 3, 4], [5, 5, 9, 7]),
      0.7378647873726218,
      TOL
    );
  });

  test('return spearmancoeff all ties', () => {
    assert.equal(Number.isNaN(jStat.spearmancoeff([1, 2, 3, 4], [5, 5, 5, 5])), true);
  });

  test('return spearmancoeff unequal arrays', () => {
    assert.equal(Number.isNaN(jStat.spearmancoeff([1, 2, 3, 4], [5, 6, 7])), true);
  });

  test('invariance under strictly increasing monotone transforms', () => {
    const x = [1, 2, 3, 4, 5, 6];
    const y = [2, 1, 5, 4, 6, 3];
    const base = jStat.spearmancoeff(x, y);

    assertApproxEqual(base, 0.5428571428571429, 1e-12);
    assertApproxEqual(
      jStat.spearmancoeff(x.map((v) => Math.exp(v)), y.map((v) => v ** 3)),
      base,
      1e-12
    );
    assertApproxEqual(
      jStat.spearmancoeff(x.map((v) => Math.log(v)), y.map((v) => 2 * v + 10)),
      base,
      1e-12
    );
  });
});
