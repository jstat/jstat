'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat } = require('../helpers.js');

describe('jStat.slice', () => {
  test('slices row only, column only, both, and scalar cells', () => {
    const A = [[1, 2, 3], [4, 5, 6], [7, 8, 9]];

    // Row only
    assert.deepEqual(jStat.slice(A, { row: 2 }), [7, 8, 9]);
    assert.deepEqual(jStat.slice(A, { row: { end: 2 } }), [[1, 2, 3], [4, 5, 6]]);

    // Column only
    assert.deepEqual(jStat.slice(A, { col: 1 }), [2, 5, 8]);
    assert.deepEqual(jStat.slice(A, { col: { start: 1 } }), [[2, 3], [5, 6], [8, 9]]);

    // Both row and column (range + range and mixed scalar + range)
    assert.deepEqual(
      jStat.slice(A, { row: { start: 1 }, col: { start: 1 } }),
      [[5, 6], [8, 9]]
    );
    assert.deepEqual(
      jStat.slice(A, { row: { end: 1 }, col: { start: 1 } }),
      [[2, 3]]
    );
    assert.deepEqual(jStat.slice(A, { row: 1, col: { start: 1 } }), [5, 6]);
    assert.deepEqual(jStat.slice(A, { col: 1, row: { start: 1 } }), [5, 8]);

    // Scalar cell
    assert.equal(jStat.slice(A, { row: 2, col: 2 }), 9);
  });

  test('returns an independent copy when slice spec is omitted or empty', () => {
    const A = [[1, 2, 3], [4, 5, 6], [7, 8, 9]];

    const fullDefault = jStat.slice(A);
    assert.deepEqual(fullDefault, A);
    fullDefault[0][0] = -1;
    assert.equal(A[0][0], 1);

    const fullEmpty = jStat.slice(A, {});
    assert.deepEqual(fullEmpty, A);
    fullEmpty[1][1] = -2;
    assert.equal(A[1][1], 5);
  });

  test('supports negative indices, positive and negative steps, and empty bounds', () => {
    const A = [[1, 2, 3], [4, 5, 6], [7, 8, 9]];

    assert.deepEqual(
      jStat.slice(A, { row: { start: -2 }, col: { start: -2, end: -1 } }),
      [[5], [8]]
    );
    assert.deepEqual(
      jStat.slice(A, { row: { end: -1 } }),
      [[1, 2, 3], [4, 5, 6]]
    );
    assert.deepEqual(
      jStat.slice(A, {
        row: { start: 0, end: 3, step: 2 },
        col: { start: 0, end: 3, step: 2 },
      }),
      [[1, 3], [7, 9]]
    );
    assert.deepEqual(
      jStat.slice(A, {
        row: { start: 2, end: -4, step: -1 },
        col: { start: -1, end: -3, step: -1 },
      }),
      [[9, 8], [6, 5], [3, 2]]
    );

    assert.deepEqual(jStat.slice(A, { row: { start: 0, end: 3, step: -1 } }), []);
    assert.deepEqual(jStat.slice(A, { row: { start: 1, end: 1 } }), []);
  });
});
