'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, assertApproxEqual, assertApproxDeepEqual } = require('../helpers.js');

function assertUnitLowerTriangular(L, tol) {
  for (let i = 0; i < L.length; i += 1) {
    assertApproxEqual(L[i][i], 1, tol, `L[${i}][${i}]`);
    for (let j = i + 1; j < L[i].length; j += 1) {
      assertApproxEqual(L[i][j], 0, tol, `L[${i}][${j}]`);
    }
  }
}

function assertUpperTriangular(U, tol) {
  for (let i = 0; i < U.length; i += 1) {
    for (let j = 0; j < i; j += 1) {
      assertApproxEqual(U[i][j], 0, tol, `U[${i}][${j}]`);
    }
  }
}

describe('jStat.lu', () => {
  test('factors the legacy 3x3 example into unit lower L and upper U with L * U = A', () => {
    const A = [
      [2, 3, 0],
      [0, 1, 0],
      [4, 6, 0],
    ];
    const [L, U] = jStat.lu(A);

    assertApproxDeepEqual(
      L,
      [
        [1, 0, 0],
        [0, 1, 0],
        [2, 0, 1],
      ],
      1e-10
    );
    assertApproxDeepEqual(
      U,
      [
        [2, 3, 0],
        [0, 1, 0],
        [0, 0, 0],
      ],
      1e-10
    );
    assertUnitLowerTriangular(L, 1e-10);
    assertUpperTriangular(U, 1e-10);
    assertApproxDeepEqual(jStat.multiply(L, U), A, 1e-10);
  });

  test('factors a full-rank 3x3 matrix into unit lower L and upper U with L * U = A', () => {
    const A = [
      [2, -1, -2],
      [-4, 6, 3],
      [-4, -2, 8],
    ];
    const [L, U] = jStat.lu(A);

    assertUnitLowerTriangular(L, 1e-10);
    assertUpperTriangular(U, 1e-10);
    assertApproxDeepEqual(jStat.multiply(L, U), A, 1e-10);
  });

  test('does not mutate the input matrix', () => {
    const A = [
      [2, -1, -2],
      [-4, 6, 3],
      [-4, -2, 8],
    ];
    const snap = structuredClone(A);
    jStat.lu(A);
    assert.deepEqual(A, snap);
  });
});
