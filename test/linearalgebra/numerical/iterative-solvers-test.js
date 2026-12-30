'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, assertApproxDeepEqual } = require('../../helpers.js');

// Coupled strictly diagonally dominant 3x3 system with exact solution [1, -2, 3]^T.
const A = [
  [4, -1, 1],
  [2, 6, -1],
  [-1, 1, 5],
];
const b = [[9], [-13], [12]];
const x0 = [[0], [0], [0]];
const expected = [[1], [-2], [3]];
const SOLVER_TOL = 1e-12;
const ASSERT_TOL = 1e-9;

function assertSolutionAndResidual(mat, rhs, sol, exact, tol) {
  assert.ok(Array.isArray(sol), 'solution must be a column matrix');
  assert.equal(sol.length, mat.length);
  for (let i = 0; i < sol.length; i += 1) {
    assert.ok(Array.isArray(sol[i]) && sol[i].length === 1, `row ${i} must be a 1-element column`);
    assert.ok(Number.isFinite(sol[i][0]), `row ${i} entry must be finite`);
  }

  assertApproxDeepEqual(sol, exact, tol, 'solution vector');

  const product = jStat.multiply(mat, sol);
  for (let i = 0; i < rhs.length; i += 1) {
    const residual = Math.abs(product[i][0] - rhs[i][0]);
    assert.ok(
      residual <= tol,
      `residual at row ${i} exceeded ${tol}: got ${residual}`
    );
  }
}

describe('jStat.gauss_jacobi', () => {
  test('solves a coupled diagonally dominant 3x3 system with small full residual', () => {
    const sol = jStat.gauss_jacobi(A, b, x0, SOLVER_TOL);
    assertSolutionAndResidual(A, b, sol, expected, ASSERT_TOL);
  });
});

describe('jStat.gauss_seidel', () => {
  test('solves a coupled diagonally dominant 3x3 system with small full residual', () => {
    const sol = jStat.gauss_seidel(A, b, x0, SOLVER_TOL);
    assertSolutionAndResidual(A, b, sol, expected, ASSERT_TOL);
  });
});

describe('jStat.SOR', () => {
  test('solves a coupled diagonally dominant 3x3 system with relaxation factor w = 1.1', () => {
    const sol = jStat.SOR(A, b, x0, SOLVER_TOL, 1.1);
    assertSolutionAndResidual(A, b, sol, expected, ASSERT_TOL);
  });
});
