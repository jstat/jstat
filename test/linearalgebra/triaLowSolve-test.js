'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, assertApproxDeepEqual } = require('../helpers.js');

describe('jStat.triaLowSolve', () => {
  test('solves a 3x3 lower-triangular system in vector and column-matrix forms', () => {
    const A = [
      [1, 0, 0],
      [2, 3, 0],
      [4, 5, 6],
    ];
    const bVec = [7, 8, 9];
    const bCol = [[7], [8], [9]];

    const xVec = jStat.triaLowSolve(A, bVec);
    assertApproxDeepEqual(xVec, [7, -2, -1.5], 1e-10);
    assertApproxDeepEqual(
      jStat.multiply(
        A,
        xVec.map((v) => [v])
      ),
      bCol,
      1e-10
    );

    const xCol = jStat.triaLowSolve(A, bCol);
    assertApproxDeepEqual(xCol, [[7], [-2], [-1.5]], 1e-10);
    assertApproxDeepEqual(jStat.multiply(A, xCol), bCol, 1e-10);
  });

  test('solves 2x2 and 4x4 lower-triangular systems and verifies residuals', () => {
    const A2 = [
      [3, 0],
      [-2, 4],
    ];
    const b2Vec = [6, 8];
    const b2Col = [[6], [8]];

    const x2Vec = jStat.triaLowSolve(A2, b2Vec);
    assertApproxDeepEqual(x2Vec, [2, 3], 1e-10);
    assertApproxDeepEqual(
      jStat.multiply(
        A2,
        x2Vec.map((v) => [v])
      ),
      b2Col,
      1e-10
    );

    const x2Col = jStat.triaLowSolve(A2, b2Col);
    assertApproxDeepEqual(x2Col, [[2], [3]], 1e-10);
    assertApproxDeepEqual(jStat.multiply(A2, x2Col), b2Col, 1e-10);

    const A4 = [
      [2, 0, 0, 0],
      [1, 3, 0, 0],
      [-1, 2, 4, 0],
      [3, -1, 1, 5],
    ];
    const b4Vec = [2, 7, 15, 24];
    const b4Col = [[2], [7], [15], [24]];

    const x4Vec = jStat.triaLowSolve(A4, b4Vec);
    assertApproxDeepEqual(x4Vec, [1, 2, 3, 4], 1e-10);
    assertApproxDeepEqual(
      jStat.multiply(
        A4,
        x4Vec.map((v) => [v])
      ),
      b4Col,
      1e-10
    );

    const x4Col = jStat.triaLowSolve(A4, b4Col);
    assertApproxDeepEqual(x4Col, [[1], [2], [3], [4]], 1e-10);
    assertApproxDeepEqual(jStat.multiply(A4, x4Col), b4Col, 1e-10);
  });

  test('does not mutate inputs in vector or column mode', () => {
    const A = [
      [1, 0, 0],
      [2, 3, 0],
      [4, 5, 6],
    ];
    const bVec = [7, 8, 9];
    const bCol = [[7], [8], [9]];
    const snapA = structuredClone(A);
    const snapBVec = structuredClone(bVec);
    const snapBCol = structuredClone(bCol);

    jStat.triaLowSolve(A, bVec);
    jStat.triaLowSolve(A, bCol);

    assert.deepEqual(A, snapA);
    assert.deepEqual(bVec, snapBVec);
    assert.deepEqual(bCol, snapBCol);
  });
});
