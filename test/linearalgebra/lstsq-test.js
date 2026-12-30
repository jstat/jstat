'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, assertApproxDeepEqual, withSeededRandom } = require('../helpers.js');

function runNoisyRegression(seed, vectorMode) {
  return withSeededRandom(seed, () => {
    const A = jStat.arange(100).map(() =>
      jStat.arange(3).map(() => jStat.normal.sample(0, 1))
    );
    const e = jStat.arange(100).map(() => [jStat.normal.sample(0, 1) * 0.001]);
    const coef = [[1], [2], [3]];
    const yCol = jStat.add(jStat.multiply(A, coef), e);
    const y = vectorMode ? yCol.map((row) => row[0]) : yCol;
    return jStat.lstsq(A, y);
  });
}

describe('jStat.lstsq', () => {
  test('recovers noisy 100x3 regression coefficients deterministically in column-matrix form', () => {
    const first = runNoisyRegression(12345, false);
    const second = runNoisyRegression(12345, false);

    assert.deepEqual(first, second);
    assertApproxDeepEqual(first, [[1], [2], [3]], 0.1);
  });

  test('recovers noisy 100x3 regression coefficients deterministically in vector form', () => {
    const result = runNoisyRegression(67890, true);
    assertApproxDeepEqual(result, [1, 2, 3], 0.1);
  });

  test('solves exactly determined 2x2 and 3x3 systems in vector and column forms', () => {
    const A2 = [
      [2, 1],
      [1, 3],
    ];
    assertApproxDeepEqual(jStat.lstsq(A2, [5, 10]), [1, 3], 1e-10);
    assertApproxDeepEqual(jStat.lstsq(A2, [[5], [10]]), [[1], [3]], 1e-10);

    const A3 = [
      [2, 1, 0],
      [1, 3, 1],
      [0, 1, 2],
    ];
    assertApproxDeepEqual(jStat.lstsq(A3, [4, 10, 8]), [1, 2, 3], 1e-10);
    assertApproxDeepEqual(jStat.lstsq(A3, [[4], [10], [8]]), [[1], [2], [3]], 1e-10);
  });

  test('solves an overdetermined 4x2 system in vector and column forms and satisfies normal equations', () => {
    const A = [
      [1, 0],
      [1, 1],
      [1, 2],
      [1, 3],
    ];
    const bVec = [2, 2, 4, 8];
    const bCol = [[2], [2], [4], [8]];

    const xVec = jStat.lstsq(A, bVec);
    assertApproxDeepEqual(xVec, [1, 2], 1e-10);

    const xCol = jStat.lstsq(A, bCol);
    assertApproxDeepEqual(xCol, [[1], [2]], 1e-10);

    const residual = jStat.subtract(bCol, jStat.multiply(A, xCol));
    assertApproxDeepEqual(jStat.multiply(jStat.transpose(A), residual), [[0], [0]], 1e-10);
  });

  test('solves a one-regressor overdetermined 4x1 system in vector and column forms', () => {
    const A = [[1], [2], [3], [4]];
    const bVec = [2, 5, 6, 11];
    const bCol = [[2], [5], [6], [11]];
    const expected = 74 / 30;

    assertApproxDeepEqual(jStat.lstsq(A, bVec), [expected], 1e-10);
    assertApproxDeepEqual(jStat.lstsq(A, bCol), [[expected]], 1e-10);
  });

  test('does not mutate inputs in vector or column mode', () => {
    const A = [
      [1, 0],
      [1, 1],
      [1, 2],
      [1, 3],
    ];
    const bVec = [2, 2, 4, 8];
    const bCol = [[2], [2], [4], [8]];
    const snapA = structuredClone(A);
    const snapBVec = structuredClone(bVec);
    const snapBCol = structuredClone(bCol);

    jStat.lstsq(A, bVec);
    jStat.lstsq(A, bCol);

    assert.deepEqual(A, snapA);
    assert.deepEqual(bVec, snapBVec);
    assert.deepEqual(bCol, snapBCol);
  });
});
