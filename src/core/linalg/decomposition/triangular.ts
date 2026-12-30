import type { Matrix, ReadonlyMatrix, ReadonlyVector, Vector } from '../../types.ts';
import { extractColumnVector, isColumnMatrix, setCell, toColumnMatrix } from './helpers.ts';

/**
 * Solves an upper-triangular linear system `A * x = b` via back-substitution.
 * Accepts either a 1D vector `b` (returns `Vector`) or an `n x 1` column matrix `b`
 * (returns `Matrix`), without mutating inputs.
 */
export function triaUpSolve<TB extends ReadonlyVector | ReadonlyMatrix>(
  A: ReadonlyMatrix,
  b: TB
): TB extends ReadonlyVector ? Vector : Matrix {
  if (A.length === 0 || A[0].length === 0 || b.length === 0) {
    return [] as unknown as TB extends ReadonlyVector ? Vector : Matrix;
  }

  const size = A[0].length;
  const columnMode = isColumnMatrix(b);
  const rhs = extractColumnVector(b);
  const x: Vector = [];

  for (let i = 0; i < size; i += 1) {
    x.push(0);
  }

  for (let i = size - 1; i >= 0; i -= 1) {
    const rowA = A[i];
    let sum = 0;
    for (let j = i + 1; j < size; j += 1) {
      sum += x[j] * rowA[j];
    }
    setCell(x, i, (rhs[i] - sum) / rowA[i]);
  }

  return (columnMode ? toColumnMatrix(x) : x) as TB extends ReadonlyVector ? Vector : Matrix;
}

/**
 * Solves a lower-triangular linear system `A * x = b` via forward-substitution.
 * Accepts either a 1D vector `b` (returns `Vector`) or an `n x 1` column matrix `b`
 * (returns `Matrix`), without mutating inputs.
 */
export function triaLowSolve<TB extends ReadonlyVector | ReadonlyMatrix>(
  A: ReadonlyMatrix,
  b: TB
): TB extends ReadonlyVector ? Vector : Matrix {
  if (A.length === 0 || A[0].length === 0 || b.length === 0) {
    return [] as unknown as TB extends ReadonlyVector ? Vector : Matrix;
  }

  const size = A[0].length;
  const columnMode = isColumnMatrix(b);
  const rhs = extractColumnVector(b);
  const x: Vector = [];

  for (let i = 0; i < size; i += 1) {
    const rowA = A[i];
    let sum = 0;
    for (let j = 0; j < i; j += 1) {
      sum += rowA[j] * x[j];
    }
    x.push((rhs[i] - sum) / rowA[i]);
  }

  return (columnMode ? toColumnMatrix(x) : x) as TB extends ReadonlyVector ? Vector : Matrix;
}

/**
 * Computes the Doolittle LU factorization `A = L * U` with unit lower-triangular `L`
 * and upper-triangular `U`, preserving 1.x behavior without mutating `A`.
 */
export function lu(A: ReadonlyMatrix): [Matrix, Matrix] {
  const size = A.length;
  if (size === 0) {
    return [[], []];
  }
  const cols = A[0].length;
  const L: Matrix = [];
  const U: Matrix = [];

  const lRow0: Vector = [];
  for (let c = 0; c < size; c += 1) {
    lRow0.push(c === 0 ? 1 : 0);
  }
  L.push(lRow0);

  const uRow0: Vector = [];
  for (let t = 0; t < cols; t += 1) {
    uRow0.push(A[0][t]);
  }
  U.push(uRow0);

  for (let l = 1; l < size; l += 1) {
    const rowA = A[l];
    const lRow: Vector = [];
    const pivotLimit = l < cols ? l : cols;

    for (let i = 0; i < pivotLimit; i += 1) {
      let sum = 0;
      for (let jj = 0; jj < i; jj += 1) {
        sum += lRow[jj] * U[jj][i];
      }
      lRow.push((rowA[i] - sum) / U[i][i]);
    }
    for (let i = pivotLimit; i < l; i += 1) {
      lRow.push(0);
    }
    lRow.push(1);
    for (let c = l + 1; c < size; c += 1) {
      lRow.push(0);
    }
    L.push(lRow);

    const uRow: Vector = [];
    for (let c = 0; c < pivotLimit; c += 1) {
      uRow.push(0);
    }
    for (let j = l; j < cols; j += 1) {
      let sum = 0;
      for (let jj = 0; jj < l; jj += 1) {
        sum += lRow[jj] * U[jj][j];
      }
      uRow.push(rowA[j] - sum);
    }
    U.push(uRow);
  }

  return [L, U];
}

/**
 * Computes the lower-triangular Cholesky factor `T` satisfying `T * T^T = A`
 * for a symmetric positive-definite matrix `A`, without mutating `A`.
 */
export function cholesky(A: ReadonlyMatrix): Matrix {
  const size = A.length;
  if (size === 0) {
    return [];
  }
  const cols = A[0].length;
  const T: Matrix = [];

  for (let row = 0; row < size; row += 1) {
    const tRow: Vector = [];

    for (let col = 0; col < row; col += 1) {
      const colRow = T[col];
      let sum = 0;
      for (let k = 0; k < col; k += 1) {
        sum += colRow[k] * tRow[k];
      }
      tRow.push((A[col][row] - sum) / colRow[col]);
    }

    let diagSum = 0;
    for (let k = 0; k < row; k += 1) {
      diagSum += tRow[k] * tRow[k];
    }
    tRow.push(Math.sqrt(A[row][row] - diagSum));

    for (let col = row + 1; col < cols; col += 1) {
      tRow.push(0);
    }
    T.push(tRow);
  }

  return T;
}
