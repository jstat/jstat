'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const {
  jStat,
  assertApproxEqual,
  assertApproxDeepEqual,
  v1Test,
  v2Test,
} = require('../../helpers.js');

function trace(matrix) {
  let sum = 0;
  for (let i = 0; i < matrix.length; i += 1) {
    sum += matrix[i][i];
  }
  return sum;
}

function assertSymmetric(matrix, tol) {
  const n = matrix.length;
  assert.ok(n > 0);
  for (let i = 0; i < n; i += 1) {
    assert.equal(matrix[i].length, n);
    for (let j = i + 1; j < n; j += 1) {
      assertApproxEqual(matrix[i][j], matrix[j][i], tol, `symmetry at [${i}][${j}]`);
    }
  }
}

function assertTridiagonal(matrix, tol) {
  const n = matrix.length;
  for (let i = 0; i < n; i += 1) {
    assert.equal(matrix[i].length, n);
    for (let j = 0; j < n; j += 1) {
      if (Math.abs(i - j) > 1) {
        assertApproxEqual(matrix[i][j], 0, tol, `off-tridiagonal entry [${i}][${j}]`);
      }
    }
  }
}

function assertEigenpairs(matrix, eigenvectors, eigenvalues, tol) {
  const n = matrix.length;
  assert.equal(eigenvectors.length, n);
  assert.equal(eigenvalues.length, n);

  for (let k = 0; k < n; k += 1) {
    const vec = eigenvectors.map((row) => [row[k]]);
    const av = jStat.multiply(matrix, vec);
    for (let i = 0; i < n; i += 1) {
      assertApproxEqual(
        av[i][0],
        eigenvalues[k] * vec[i][0],
        tol,
        `eigenpair A*v = lambda*v for vector ${k}, row ${i}`
      );
    }
  }
}

describe('jStat.householder', () => {
  test('preserves tridiagonal form, symmetry, and trace on an already-tridiagonal symmetric matrix', () => {
    const tri3 = [
      [4, 1, 0],
      [1, 3, 2],
      [0, 2, 5],
    ];
    const result = jStat.householder(tri3);

    assert.equal(result.length, 3);
    assertTridiagonal(result, 1e-10);
    assertSymmetric(result, 1e-10);
    assertApproxEqual(trace(result), 12, 1e-10, 'trace preservation');
  });

  v1Test('documents 1.x no-op defect on a non-tridiagonal 3x3 symmetric matrix', () => {
    const dense3 = [
      [4, 2, 2],
      [2, 5, 1],
      [2, 1, 6],
    ];
    const result = jStat.householder(dense3);
    assert.deepEqual(result, dense3);
  });

  v2Test({
    id: 'HOUSEHOLDER-TRIDIAG-001',
    title: 'tridiagonalizes non-tridiagonal 3x3 and 4x4 symmetric matrices while preserving symmetry and trace',
    on1x: 'expect-failure',
    failsWith: 'assertion',
    run(api) {
      const matrices = [
        [
          [4, 2, 2],
          [2, 5, 1],
          [2, 1, 6],
        ],
        [
          [4, 1, -2, 2],
          [1, 2, 0, 1],
          [-2, 0, 3, -2],
          [2, 1, -2, -1],
        ],
      ];

      for (const input of matrices) {
        const result = api.householder(input);
        assertTridiagonal(result, 1e-10);
        assertSymmetric(result, 1e-10);
        assertApproxEqual(trace(result), trace(input), 1e-10, 'trace preservation');
      }
    },
  });
});

describe('jStat.jacobi', () => {
  test('computes exact eigenpairs, orthonormal eigenvectors, and trace for a 2x2 symmetric matrix', () => {
    const a2 = [
      [5, 2],
      [2, 2],
    ];
    const [eigenvectors, eigenvalues] = jStat.jacobi(a2);

    const sorted = eigenvalues.slice().sort((x, y) => x - y);
    assertApproxDeepEqual(sorted, [1, 6], 1e-10, 'sorted 2x2 eigenvalues');
    assertEigenpairs(a2, eigenvectors, eigenvalues, 1e-10);
    assertApproxDeepEqual(
      jStat.multiply(jStat.transpose(eigenvectors), eigenvectors),
      jStat.identity(2),
      1e-10,
      'orthonormal eigenvectors'
    );
    assertApproxEqual(jStat.sum(eigenvalues), 7, 1e-10, 'trace equals sum of eigenvalues');
  });

  test('computes eigenpairs, orthonormal eigenvectors, and trace for a 4x4 symmetric matrix', () => {
    const a4 = [
      [4, 1, -2, 2],
      [1, 2, 0, 1],
      [-2, 0, 3, -2],
      [2, 1, -2, -1],
    ];
    const [eigenvectors, eigenvalues] = jStat.jacobi(a4);

    assertEigenpairs(a4, eigenvectors, eigenvalues, 1e-3);
    assertApproxDeepEqual(
      jStat.multiply(jStat.transpose(eigenvectors), eigenvectors),
      jStat.identity(4),
      1e-10,
      'orthonormal eigenvectors'
    );
    assertApproxEqual(jStat.sum(eigenvalues), 8, 1e-10, 'trace equals sum of eigenvalues');
  });
});

describe('jStat.PCA', () => {
  test('returns descending variances, orthonormal components, preserved total variance, and consistent scores', () => {
    // 2 features x 5 observations; exact sample covariance is [[10, 7], [7, 6.5]].
    const X = [
      [1, 3, 5, 7, 9],
      [2, 1, 4, 7, 6],
    ];
    const disc = Math.sqrt(208.25);
    const exactVariances = [(16.5 + disc) / 2, (16.5 - disc) / 2];

    const [outX, D, Vt, Y] = jStat.PCA(X);

    assert.deepEqual(outX, X);
    assert.equal(D.length, 2);
    assert.ok(D[0] >= D[1], 'principal component variances must be descending');
    assertApproxDeepEqual(D, exactVariances, 1e-10, 'principal component variances');

    assertApproxDeepEqual(
      jStat.multiply(Vt, jStat.transpose(Vt)),
      jStat.identity(2),
      1e-10,
      'orthonormal component rows Vt'
    );

    const inputTotalVar = jStat.variance(X[0], true) + jStat.variance(X[1], true);
    assertApproxEqual(jStat.sum(D), inputTotalVar, 1e-10, 'total variance preserved in D');

    assert.equal(Y.length, 2);
    assert.equal(Y[0].length, 5);
    assert.equal(Y[1].length, 5);
    const scoreVars = [jStat.variance(Y[0], true), jStat.variance(Y[1], true)];
    assertApproxDeepEqual(scoreVars, D, 1e-10, 'projected score variances match D');
    assertApproxEqual(jStat.sum(scoreVars), inputTotalVar, 1e-10, 'total variance preserved in Y');
    assertApproxEqual(jStat.covariance(Y[0], Y[1]), 0, 1e-10, 'projected scores are uncorrelated');

    // Sign-invariant reconstruction: Vt^T * Y equals row-centered X.
    const centered = X.map((row) => {
      const m = jStat.mean(row);
      return row.map((v) => v - m);
    });
    assertApproxDeepEqual(
      jStat.multiply(jStat.transpose(Vt), Y),
      centered,
      1e-10,
      'sign-invariant centered data reconstruction'
    );
  });
});
