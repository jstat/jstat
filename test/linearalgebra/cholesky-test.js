'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, assertApproxEqual, assertApproxDeepEqual } = require('../helpers.js');

function assertLowerTriangularPositiveDiag(T, tol) {
  for (let i = 0; i < T.length; i += 1) {
    assert.ok(T[i][i] > 0, `expected T[${i}][${i}] > 0, got ${T[i][i]}`);
    for (let j = i + 1; j < T[i].length; j += 1) {
      assertApproxEqual(T[i][j], 0, tol, `T[${i}][${j}]`);
    }
  }
}

describe('jStat.cholesky', () => {
  test('factors the legacy 3x3 SPD matrix and reconstructs T * transpose(T) = A', () => {
    const A = [
      [4, 6, 10],
      [6, 58, 29],
      [10, 29, 38],
    ];
    const T = jStat.cholesky(A);

    assertApproxDeepEqual(
      T,
      [
        [2, 0, 0],
        [3, 7, 0],
        [5, 2, 3],
      ],
      1e-10
    );
    assertLowerTriangularPositiveDiag(T, 1e-12);
    assertApproxDeepEqual(jStat.multiply(T, jStat.transpose(T)), A, 1e-10);
  });

  test('factors 2x2 and 4x4 SPD matrices into lower-triangular T with T * transpose(T) = A', () => {
    const A2 = [
      [9, 3],
      [3, 5],
    ];
    const T2 = jStat.cholesky(A2);
    assertApproxDeepEqual(
      T2,
      [
        [3, 0],
        [1, 2],
      ],
      1e-10
    );
    assertLowerTriangularPositiveDiag(T2, 1e-12);
    assertApproxDeepEqual(jStat.multiply(T2, jStat.transpose(T2)), A2, 1e-10);

    const A4 = [
      [4, 2, 0, 0],
      [2, 5, 2, 0],
      [0, 2, 5, 2],
      [0, 0, 2, 5],
    ];
    const T4 = jStat.cholesky(A4);
    assertLowerTriangularPositiveDiag(T4, 1e-12);
    assertApproxDeepEqual(jStat.multiply(T4, jStat.transpose(T4)), A4, 1e-10);
  });

  test('does not mutate the input matrix', () => {
    const A = [
      [4, 6, 10],
      [6, 58, 29],
      [10, 29, 38],
    ];
    const snap = structuredClone(A);
    jStat.cholesky(A);
    assert.deepEqual(A, snap);
  });
});
