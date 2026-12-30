'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, assertApproxEqual, v1Test } = require('../helpers.js');

function detTolerance(matrix) {
  const n = matrix.length;
  let maxAbs = 0;
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < matrix[i].length; j += 1) {
      const absVal = Math.abs(matrix[i][j]);
      if (absVal > maxAbs) {
        maxAbs = absVal;
      }
    }
  }
  return Math.max(1e-9, Math.pow(maxAbs, n) * 1e-12);
}

describe('jStat.det', () => {
  test('computes determinants for 2x2 and 3x3 matrices within entry-scaled tolerance', () => {
    const A2 = [
      [4, 6],
      [3, 8],
    ];
    assertApproxEqual(jStat.det(A2), 14, detTolerance(A2));

    const A3 = [
      [1, 2, 3],
      [4, 5, -6],
      [7, -8, 9],
    ];
    assertApproxEqual(jStat.det(A3), -360, detTolerance(A3));
  });

  test('returns approximately 0 for the singular 4x4 matrix from bug #270', () => {
    const A = [
      [310, -228, -190, 108],
      [-228, 310, 108, -190],
      [-190, 108, 310, -228],
      [108, -190, -228, 310],
    ];
    assertApproxEqual(jStat.det(A), 0, detTolerance(A));
  });

  test('computes determinants for identity, zero, non-trivial 4x4, row-swapped 4x4, and 5x5 matrices', () => {
    const I3 = [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ];
    assertApproxEqual(jStat.det(I3), 1, detTolerance(I3));

    const Z2 = [
      [0, 0],
      [0, 0],
    ];
    assertApproxEqual(jStat.det(Z2), 0, detTolerance(Z2));

    const M4 = [
      [3, 2, 0, 1],
      [4, 0, 1, 2],
      [3, 0, 2, 1],
      [9, 2, 3, 1],
    ];
    const M4Swapped = [M4[1], M4[0], M4[2], M4[3]];
    assertApproxEqual(jStat.det(M4), 24, detTolerance(M4));
    assertApproxEqual(jStat.det(M4Swapped), -24, detTolerance(M4Swapped));

    const M5 = [
      [2, 1, 0, 0, 0],
      [1, 2, 1, 0, 0],
      [0, 1, 2, 1, 0],
      [0, 0, 1, 2, 1],
      [0, 0, 0, 1, 2],
    ];
    assertApproxEqual(jStat.det(M5), 6, detTolerance(M5));
  });

  test('does not mutate the input matrix', () => {
    const A = [
      [3, 2, 0, 1],
      [4, 0, 1, 2],
      [3, 0, 2, 1],
      [9, 2, 3, 1],
    ];
    const snap = structuredClone(A);
    jStat.det(A);
    assert.deepEqual(A, snap);
  });

  v1Test('returns 0 for a 1x1 matrix on 1.x', () => {
    assert.equal(jStat.det([[5]]), 0);
  });
});
