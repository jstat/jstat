'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, assertApproxDeepEqual } = require('../helpers.js');

describe('jStat.triaUpSolve', () => {
  test('solves a 3x3 upper-triangular system in vector and column-matrix forms', () => {
    const A = [
      [1, 2, 3],
      [0, 4, 5],
      [0, 0, 6],
    ];
    const bVec = [8, 9, 10];
    const bCol = [[8], [9], [10]];

    const xVec = jStat.triaUpSolve(A, bVec);
    assertApproxDeepEqual(xVec, [8 / 3, 1 / 6, 5 / 3], 1e-10);
    assertApproxDeepEqual(
      jStat.multiply(
        A,
        xVec.map((v) => [v])
      ),
      bCol,
      1e-10
    );

    const xCol = jStat.triaUpSolve(A, bCol);
    assertApproxDeepEqual(xCol, [[8 / 3], [1 / 6], [5 / 3]], 1e-10);
    assertApproxDeepEqual(jStat.multiply(A, xCol), bCol, 1e-10);
  });

  test('solves 2x2 and 4x4 upper-triangular systems and verifies residuals', () => {
    const A2 = [
      [2, 5],
      [0, 3],
    ];
    const b2Vec = [19, 9];
    const b2Col = [[19], [9]];

    const x2Vec = jStat.triaUpSolve(A2, b2Vec);
    assertApproxDeepEqual(x2Vec, [2, 3], 1e-10);
    assertApproxDeepEqual(
      jStat.multiply(
        A2,
        x2Vec.map((v) => [v])
      ),
      b2Col,
      1e-10
    );

    const x2Col = jStat.triaUpSolve(A2, b2Col);
    assertApproxDeepEqual(x2Col, [[2], [3]], 1e-10);
    assertApproxDeepEqual(jStat.multiply(A2, x2Col), b2Col, 1e-10);

    const A4 = [
      [2, 1, -1, 3],
      [0, 3, 2, -1],
      [0, 0, 4, 1],
      [0, 0, 0, 5],
    ];
    const b4Vec = [13, 8, 16, 20];
    const b4Col = [[13], [8], [16], [20]];

    const x4Vec = jStat.triaUpSolve(A4, b4Vec);
    assertApproxDeepEqual(x4Vec, [1, 2, 3, 4], 1e-10);
    assertApproxDeepEqual(
      jStat.multiply(
        A4,
        x4Vec.map((v) => [v])
      ),
      b4Col,
      1e-10
    );

    const x4Col = jStat.triaUpSolve(A4, b4Col);
    assertApproxDeepEqual(x4Col, [[1], [2], [3], [4]], 1e-10);
    assertApproxDeepEqual(jStat.multiply(A4, x4Col), b4Col, 1e-10);
  });

  test('does not mutate inputs in vector or column mode', () => {
    const A = [
      [1, 2, 3],
      [0, 4, 5],
      [0, 0, 6],
    ];
    const bVec = [8, 9, 10];
    const bCol = [[8], [9], [10]];
    const snapA = structuredClone(A);
    const snapBVec = structuredClone(bVec);
    const snapBCol = structuredClone(bCol);

    jStat.triaUpSolve(A, bVec);
    jStat.triaUpSolve(A, bCol);

    assert.deepEqual(A, snapA);
    assert.deepEqual(bVec, snapBVec);
    assert.deepEqual(bCol, snapBCol);
  });
});
