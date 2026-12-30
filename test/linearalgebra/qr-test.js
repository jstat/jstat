'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, assertApproxEqual, assertApproxDeepEqual } = require('../helpers.js');

function assertUpperTriangular(R, tol) {
  for (let i = 0; i < R.length; i += 1) {
    for (let j = 0; j < i; j += 1) {
      assertApproxEqual(R[i][j], 0, tol, `R[${i}][${j}]`);
    }
  }
}

describe('jStat.QR', () => {
  test('factors the legacy 3x3 example into orthonormal Q and upper-triangular R with Q * R = A', () => {
    const A = [
      [12, -51, 4],
      [6, 167, -68],
      [-4, 24, -41],
    ];
    const [Q, R] = jStat.QR(A);

    assertApproxDeepEqual(
      Q,
      [
        [6 / 7, -69 / 175, -58 / 175],
        [3 / 7, 158 / 175, 6 / 175],
        [-2 / 7, 6 / 35, -33 / 35],
      ],
      1e-10
    );
    assertApproxDeepEqual(
      R,
      [
        [14, 21, -14],
        [0, 175, -70],
        [0, 0, 35],
      ],
      1e-10
    );
    assertUpperTriangular(R, 1e-10);
    assertApproxDeepEqual(jStat.multiply(Q, R), A, 1e-10);
    assertApproxDeepEqual(jStat.multiply(jStat.transpose(Q), Q), jStat.identity(3), 1e-10);
  });

  test('computes thin QR for a rectangular tall 4x2 matrix with orthonormal Q and upper-triangular R', () => {
    const A = [
      [1, 1],
      [1, 2],
      [1, 3],
      [1, 4],
    ];
    const [Q, R] = jStat.QR(A);

    assert.equal(Q.length, 4);
    assert.equal(Q[0].length, 2);
    assert.equal(R.length, 2);
    assert.equal(R[0].length, 2);

    assertUpperTriangular(R, 1e-10);
    assertApproxDeepEqual(jStat.multiply(Q, R), A, 1e-10);
    assertApproxDeepEqual(jStat.multiply(jStat.transpose(Q), Q), jStat.identity(2), 1e-10);
  });

  test('does not mutate square or rectangular input matrices', () => {
    const square = [
      [12, -51, 4],
      [6, 167, -68],
      [-4, 24, -41],
    ];
    const rect = [
      [1, 1],
      [1, 2],
      [1, 3],
      [1, 4],
    ];
    const snapSquare = structuredClone(square);
    const snapRect = structuredClone(rect);

    jStat.QR(square);
    jStat.QR(rect);

    assert.deepEqual(square, snapSquare);
    assert.deepEqual(rect, snapRect);
  });
});
