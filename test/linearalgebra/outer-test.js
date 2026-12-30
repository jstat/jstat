'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, assertApproxDeepEqual } = require('../helpers.js');

describe('jStat.outer', () => {
  test('computes the outer product of two equal-length vectors', () => {
    const result = jStat.outer([1, 2, 3], [4, 5, 6]);
    assertApproxDeepEqual(
      result,
      [
        [4, 5, 6],
        [8, 10, 12],
        [12, 15, 18],
      ],
      1e-12
    );
  });

  test('computes rectangular outer products with negative and zero entries', () => {
    assert.deepEqual(jStat.outer([2, -3], [4, 0, 5]), [
      [8, 0, 10],
      [-12, 0, -15],
    ]);
    assert.deepEqual(jStat.outer([1, 2, 3], [-1, 2]), [
      [-1, 2],
      [-2, 4],
      [-3, 6],
    ]);
  });

  test('does not mutate input vectors', () => {
    const a = [2, -3];
    const b = [4, 0, 5];
    const snapA = structuredClone(a);
    const snapB = structuredClone(b);
    jStat.outer(a, b);
    assert.deepEqual(a, snapA);
    assert.deepEqual(b, snapB);
  });
});
