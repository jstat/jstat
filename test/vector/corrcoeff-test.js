'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, assertApproxEqual } = require('../helpers.js');

const TOL = 1e-12;

describe('jStat.corrcoeff', () => {
  test('return basic corrcoeff', () => {
    assertApproxEqual(jStat.corrcoeff([1, 2, 3, 4], [4, 5, 6, 7]), 1, TOL);
  });

  test('correlation bounds on interior, collinear, and orthogonal vectors', () => {
    const interior = jStat.corrcoeff([1, 2, 3, 4, 5], [2, 1, 4, 3, 8]);
    assert.ok(interior >= -1 && interior <= 1);

    const positive = jStat.corrcoeff([1, 2, 3, 4], [4, 5, 6, 7]);
    assert.ok(positive >= -1 - TOL && positive <= 1 + TOL);
    assertApproxEqual(positive, 1, TOL);

    const negative = jStat.corrcoeff([1, 2, 3, 4], [7, 6, 5, 4]);
    assert.ok(negative >= -1 - TOL && negative <= 1 + TOL);
    assertApproxEqual(negative, -1, TOL);

    const orthogonal = jStat.corrcoeff([-2, -1, 0, 1, 2], [4, 1, 0, 1, 4]);
    assertApproxEqual(orthogonal, 0, TOL);
  });

  test('correlation symmetry', () => {
    const pairs = [
      [[1, 2, 3, 4, 5], [2, 1, 4, 3, 8]],
      [[1, 2, 3, 4], [4, 5, 6, 7]],
      [[1, 2, 3, 4], [7, 6, 5, 4]],
    ];
    for (const [x, y] of pairs) {
      assertApproxEqual(jStat.corrcoeff(x, y), jStat.corrcoeff(y, x), TOL);
    }
  });
});
