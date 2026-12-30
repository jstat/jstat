import type { Matrix, ReadonlyMatrix, ReadonlyVector, Vector } from '../../types.ts';
import { isArray } from '../../utils.ts';

/**
 * Returns an independent deep copy of a 2D numeric matrix without mutating the input.
 */
export function copyMatrix(mat: ReadonlyMatrix): Matrix {
  const result: Matrix = [];
  for (let r = 0; r < mat.length; r += 1) {
    const sourceRow = mat[r];
    const rowCopy: Vector = [];
    for (let c = 0; c < sourceRow.length; c += 1) {
      rowCopy.push(sourceRow[c]);
    }
    result.push(rowCopy);
  }
  return result;
}

/**
 * Updates a single numeric vector entry in place via `splice` to avoid computed-key writes.
 */
export function setCell(row: Vector, index: number, value: number): void {
  if (Number.isInteger(index) && index >= 0 && index < row.length) {
    row.splice(index, 1, value);
  }
}

/**
 * Swaps two rows of a mutable matrix in place via `splice` when their indices differ.
 */
export function swapRows(mat: Matrix, rowA: number, rowB: number): void {
  if (rowA === rowB) {
    return;
  }
  const first = mat[rowA];
  const second = mat[rowB];
  mat.splice(rowA, 1, second);
  mat.splice(rowB, 1, first);
}

/**
 * Normalizes IEEE-754 negative zero (`-0`) to `+0` while preserving all other numbers and `NaN`.
 */
export function normalizeZero(value: number): number {
  return value === 0 ? 0 : value;
}

/**
 * Returns `true` when `b` is a non-empty 2D column matrix (`number[][]`) rather than a 1D vector.
 */
export function isColumnMatrix(b: ReadonlyVector | ReadonlyMatrix): b is ReadonlyMatrix {
  return b.length > 0 && isArray(b[0]);
}

/**
 * Extracts a fresh 1D numeric vector from either a 1D vector or an `n x 1` column matrix.
 */
export function extractColumnVector(b: ReadonlyVector | ReadonlyMatrix): Vector {
  const vec: Vector = [];
  if (isColumnMatrix(b)) {
    for (let i = 0; i < b.length; i += 1) {
      vec.push(b[i][0]);
    }
    return vec;
  }
  for (let i = 0; i < b.length; i += 1) {
    vec.push(b[i]);
  }
  return vec;
}

/**
 * Converts a 1D numeric vector `[x0, x1, ...]` into an `n x 1` column matrix `[[x0], [x1], ...]`.
 */
export function toColumnMatrix(vec: ReadonlyVector): Matrix {
  const colMat: Matrix = [];
  for (let i = 0; i < vec.length; i += 1) {
    colMat.push([vec[i]]);
  }
  return colMat;
}

/**
 * Selects the partial-pivoting row index in `[startRow, rowLimit)` maximizing `|mat[r][col]|`,
 * propagating `NaN` immediately so zero-diagonal rows cannot mask `NaN` entries below them.
 */
export function findPivotRow(
  mat: ReadonlyMatrix,
  col: number,
  startRow: number,
  rowLimit: number
): number {
  let bestRow = startRow;
  let bestAbs = Math.abs(mat[startRow][col]);
  if (Number.isNaN(bestAbs)) {
    return bestRow;
  }
  for (let r = startRow + 1; r < rowLimit; r += 1) {
    const candAbs = Math.abs(mat[r][col]);
    if (Number.isNaN(candAbs)) {
      return r;
    }
    if (candAbs > bestAbs) {
      bestAbs = candAbs;
      bestRow = r;
    }
  }
  return bestRow;
}
