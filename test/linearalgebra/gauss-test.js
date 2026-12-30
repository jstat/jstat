'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, assertApproxDeepEqual, v1Test } = require('../helpers.js');

function toColumn(vec) {
  return vec.map((value) => [value]);
}

describe('jStat.gauss_elimination', () => {
  test('solves migrated positive-pivot systems and satisfies A * x = b', () => {
    // Legacy example 2 (pivots: 3, 5/3)
    const A2 = [
      [1, 1],
      [3, -2],
    ];
    const b2 = [[3], [4]];
    const x2 = jStat.gauss_elimination(A2, b2);
    assertApproxDeepEqual(x2, [2, 1], 1e-10);
    assertApproxDeepEqual(jStat.multiply(A2, toColumn(x2)), b2, 1e-10);

    // Legacy example 3 (identity, pivots: 1, 1, 1, 1)
    const A3 = jStat.identity(4);
    const b3 = [[1], [2], [3], [4]];
    const x3 = jStat.gauss_elimination(A3, b3);
    assertApproxDeepEqual(x3, [1, 2, 3, 4], 1e-10);
    assertApproxDeepEqual(jStat.multiply(A3, toColumn(x3)), b3, 1e-10);

    // Legacy example 4 (upper triangular, pivots: 1, 1, 1, 1)
    const A4 = [
      [1, 1, 1, 1],
      [0, 1, 1, 1],
      [0, 0, 1, 1],
      [0, 0, 0, 1],
    ];
    const b4 = [[10], [9], [7], [4]];
    const x4 = jStat.gauss_elimination(A4, b4);
    assertApproxDeepEqual(x4, [1, 2, 3, 4], 1e-10);
    assertApproxDeepEqual(jStat.multiply(A4, toColumn(x4)), b4, 1e-10);
  });

  test('solves well-conditioned positive-pivot systems including row swaps with small residuals', () => {
    // Strictly diagonally dominant 3x3 (pivots: 4, 4.75, ~5.105)
    const A1 = [
      [4, 1, 1],
      [1, 5, 2],
      [1, 2, 6],
    ];
    const b1 = [[9], [17], [23]];
    const x1 = jStat.gauss_elimination(A1, b1);
    assertApproxDeepEqual(x1, [1, 2, 3], 1e-10);
    assertApproxDeepEqual(jStat.multiply(A1, toColumn(x1)), b1, 1e-10);

    // Positive-pivot row swap (pivots: 5, 4, 5.6)
    const A2 = [
      [0, 4, 1],
      [5, 1, 1],
      [1, 1, 6],
    ];
    const b2 = [[11], [10], [21]];
    const x2 = jStat.gauss_elimination(A2, b2);
    assertApproxDeepEqual(x2, [1, 2, 3], 1e-10);
    assertApproxDeepEqual(jStat.multiply(A2, toColumn(x2)), b2, 1e-10);
  });

  test('does not mutate input matrices', () => {
    const A = [
      [0, 4, 1],
      [5, 1, 1],
      [1, 1, 6],
    ];
    const b = [[11], [10], [21]];
    const snapA = structuredClone(A);
    const snapB = structuredClone(b);
    jStat.gauss_elimination(A, b);
    assert.deepEqual(A, snapA);
    assert.deepEqual(b, snapB);
  });

  v1Test('legacy example 1 selects negative pivots (-6 and -2.5) under 1.x signed comparison', () => {
    const A = [
      [1, -3, 1],
      [2, -8, 8],
      [-6, 3, -15],
    ];
    const b = [[4], [-2], [9]];
    const result = jStat.gauss_elimination(A, b);
    assertApproxDeepEqual(result, [3, -1, -2], 1e-6);
    assertApproxDeepEqual(jStat.multiply(A, toColumn(result)), b, 1e-6);
  });

  v1Test('swaps in a zero pivot for negative pivot system on 1.x', () => {
    const result = jStat.gauss_elimination(
      [
        [-1, 1],
        [0, 1],
      ],
      [[1], [1]]
    );
    assert.ok(result.some((value) => !Number.isFinite(value)));
  });
});

describe('jStat.gauss_jordan', () => {
  test('reduces a single-column system requiring row swaps to [I | x]', () => {
    const A = [
      [0, 2, 1],
      [1, -2, -3],
      [-1, 1, 2],
    ];
    const b = [[-8], [0], [3]];
    const reduced = jStat.gauss_jordan(A, b);
    const left = reduced.map((row) => row.slice(0, 3));
    const right = reduced.map((row) => row.slice(3));
    assertApproxDeepEqual(left, jStat.identity(3), 1e-10);
    assertApproxDeepEqual(right, [[-4], [-5], [2]], 1e-10);
    assertApproxDeepEqual(jStat.multiply(A, right), b, 1e-10);
  });

  test('reduces multi-column and identity RHS systems to [I | X] with A * X = B', () => {
    const A = [
      [0, 2, 1],
      [1, -2, -3],
      [-1, 1, 2],
    ];
    const B = [
      [-8, 1],
      [0, 2],
      [3, 3],
    ];
    const reduced = jStat.gauss_jordan(A, B);
    const left = reduced.map((row) => row.slice(0, 3));
    const right = reduced.map((row) => row.slice(3));
    assertApproxDeepEqual(left, jStat.identity(3), 1e-10);
    assertApproxDeepEqual(jStat.multiply(A, right), B, 1e-10);

    const I3 = jStat.identity(3);
    const reducedId = jStat.gauss_jordan(A, I3);
    const invPart = reducedId.map((row) => row.slice(3));
    assertApproxDeepEqual(
      reducedId.map((row) => row.slice(0, 3)),
      I3,
      1e-10
    );
    assertApproxDeepEqual(jStat.multiply(A, invPart), I3, 1e-10);
  });

  test('does not mutate input matrices', () => {
    const A = [
      [0, 2, 1],
      [1, -2, -3],
      [-1, 1, 2],
    ];
    const B = [
      [-8, 1],
      [0, 2],
      [3, 3],
    ];
    const snapA = structuredClone(A);
    const snapB = structuredClone(B);
    jStat.gauss_jordan(A, B);
    assert.deepEqual(A, snapA);
    assert.deepEqual(B, snapB);
  });
});
