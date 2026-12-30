'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, assertApproxDeepEqual } = require('../helpers.js');

describe('jStat.inv', () => {
  test('returns the identity matrix for an identity input', () => {
    const I3 = [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ];
    assertApproxDeepEqual(jStat.inv(I3), I3, 1e-12);
  });

  test('inverts non-trivial 2x2 and 3x3 matrices and satisfies A * inv(A) = inv(A) * A = I', () => {
    const A2 = [
      [4, 7],
      [2, 6],
    ];
    const invA2 = jStat.inv(A2);
    assertApproxDeepEqual(
      invA2,
      [
        [0.6, -0.7],
        [-0.2, 0.4],
      ],
      1e-10
    );
    assertApproxDeepEqual(jStat.multiply(A2, invA2), jStat.identity(2), 1e-10);
    assertApproxDeepEqual(jStat.multiply(invA2, A2), jStat.identity(2), 1e-10);

    const A3 = [
      [2, -1, 0],
      [-1, 2, -1],
      [0, -1, 2],
    ];
    const invA3 = jStat.inv(A3);
    assertApproxDeepEqual(
      invA3,
      [
        [0.75, 0.5, 0.25],
        [0.5, 1, 0.5],
        [0.25, 0.5, 0.75],
      ],
      1e-10
    );
    assertApproxDeepEqual(jStat.multiply(A3, invA3), jStat.identity(3), 1e-10);
    assertApproxDeepEqual(jStat.multiply(invA3, A3), jStat.identity(3), 1e-10);
  });

  test('inverts matrices requiring row swaps (zero leading pivot)', () => {
    const P2 = [
      [0, 1],
      [1, 0],
    ];
    const invP2 = jStat.inv(P2);
    assertApproxDeepEqual(invP2, P2, 1e-12);
    assertApproxDeepEqual(jStat.multiply(P2, invP2), jStat.identity(2), 1e-10);
    assertApproxDeepEqual(jStat.multiply(invP2, P2), jStat.identity(2), 1e-10);

    const S3 = [
      [0, 2, 1],
      [1, -2, -3],
      [-1, 1, 2],
    ];
    const invS3 = jStat.inv(S3);
    assertApproxDeepEqual(jStat.multiply(S3, invS3), jStat.identity(3), 1e-10);
    assertApproxDeepEqual(jStat.multiply(invS3, S3), jStat.identity(3), 1e-10);
  });

  test('does not mutate the input matrix', () => {
    const A = [
      [0, 2, 1],
      [1, -2, -3],
      [-1, 1, 2],
    ];
    const snap = structuredClone(A);
    jStat.inv(A);
    assert.deepEqual(A, snap);
  });
});
