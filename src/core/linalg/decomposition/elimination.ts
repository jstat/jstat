import { identity } from '../../matrix/create.ts';
import type { Matrix, ReadonlyMatrix, Vector } from '../../types.ts';
import { copyMatrix, findPivotRow, normalizeZero, setCell, swapRows } from './helpers.ts';

/**
 * Horizontally concatenates matrices `a` and `b` (`[a | b]`) without mutating either input.
 */
export function aug(a: ReadonlyMatrix, b: ReadonlyMatrix): Matrix {
  const rowCount = a.length;
  if (rowCount === 0) {
    return [];
  }

  const result: Matrix = [];
  for (let i = 0; i < rowCount; i += 1) {
    const rowA = a[i];
    const rowB = b[i];
    const combined: Vector = [];
    for (let j = 0; j < rowA.length; j += 1) {
      combined.push(rowA[j]);
    }
    for (let j = 0; j < rowB.length; j += 1) {
      combined.push(rowB[j]);
    }
    result.push(combined);
  }
  return result;
}

/**
 * Performs Gauss-Jordan elimination with `Math.abs` partial pivoting on the augmented matrix
 * `[a | b]`, reducing it to `[I | X]` without mutating either input.
 */
export function gauss_jordan(a: ReadonlyMatrix, b: ReadonlyMatrix): Matrix {
  if (a.length === 0) {
    return [];
  }

  const m = aug(a, b);
  const h = m.length;
  const w = m[0].length;

  for (let y = 0; y < h; y += 1) {
    const maxRow = findPivotRow(m, y, y, h);
    swapRows(m, y, maxRow);
    const pivotRow = m[y];
    const pivotVal = pivotRow[y];
    for (let y2 = y + 1; y2 < h; y2 += 1) {
      const rowY2 = m[y2];
      const factor = rowY2[y] / pivotVal;
      if (Number.isFinite(factor)) {
        setCell(rowY2, y, 0);
        for (let col = y + 1; col < w; col += 1) {
          setCell(rowY2, col, rowY2[col] - pivotRow[col] * factor);
        }
      } else {
        for (let col = y; col < w; col += 1) {
          setCell(rowY2, col, rowY2[col] - pivotRow[col] * factor);
        }
      }
    }
  }

  for (let y = h - 1; y >= 0; y -= 1) {
    const rowY = m[y];
    const pivot = rowY[y];
    for (let y2 = 0; y2 < y; y2 += 1) {
      const rowY2 = m[y2];
      const lead = rowY2[y];
      const ratio = lead / pivot;
      if (Number.isFinite(ratio)) {
        setCell(rowY2, y, 0);
        for (let col = w - 1; col > y; col -= 1) {
          setCell(rowY2, col, rowY2[col] - (rowY[col] * lead) / pivot);
        }
      } else {
        for (let col = w - 1; col >= y; col -= 1) {
          setCell(rowY2, col, rowY2[col] - (rowY[col] * lead) / pivot);
        }
      }
    }
    setCell(rowY, y, normalizeZero(rowY[y] / pivot));
    for (let col = h; col < w; col += 1) {
      setCell(rowY, col, normalizeZero(rowY[col] / pivot));
    }
  }

  return m;
}

/**
 * Computes the inverse of a square matrix via `gauss_jordan(a, identity(rows, cols))`
 * without mutating the input.
 */
export function inv(a: ReadonlyMatrix): Matrix {
  const rows = a.length;
  if (rows === 0) {
    return [];
  }
  const cols = a[0].length;
  if (cols === 0) {
    return [];
  }

  const ident = identity(rows, cols);
  const reduced = gauss_jordan(a, ident);
  const totalCols = reduced[0].length;
  const result: Matrix = [];

  for (let i = 0; i < rows; i += 1) {
    const reducedRow = reduced[i];
    const invRow: Vector = [];
    for (let j = cols; j < totalCols; j += 1) {
      invRow.push(reducedRow[j]);
    }
    result.push(invRow);
  }
  return result;
}

/**
 * Computes the determinant of a square matrix in O(n^3) time via Gaussian elimination
 * with `Math.abs` partial pivoting (REQ-021 / AC-02), normalizing `-0` to `0` without
 * mutating the input.
 */
export function det(a: ReadonlyMatrix): number {
  const n = a.length;
  if (n === 0) {
    return 1;
  }
  if (n === 1) {
    return normalizeZero(a[0][0]);
  }
  if (n === 2) {
    return normalizeZero(a[0][0] * a[1][1] - a[0][1] * a[1][0]);
  }

  const work = copyMatrix(a);
  let sign = 1;
  let determinant = 1;

  for (let col = 0; col < n; col += 1) {
    const pivotRow = findPivotRow(work, col, col, n);
    if (pivotRow !== col) {
      swapRows(work, col, pivotRow);
      sign = -sign;
    }
    const pivotRowVals = work[col];
    const pivot = pivotRowVals[col];
    if (Number.isNaN(pivot)) {
      return NaN;
    }
    if (pivot === 0) {
      return 0;
    }
    determinant *= pivot;
    for (let row = col + 1; row < n; row += 1) {
      const targetRow = work[row];
      const factor = targetRow[col] / pivot;
      if (factor !== 0) {
        for (let c = col + 1; c < n; c += 1) {
          setCell(targetRow, c, targetRow[c] - factor * pivotRowVals[c]);
        }
      }
    }
  }

  return normalizeZero(sign * determinant);
}

/**
 * Solves `a * x = b` via Gaussian elimination with absolute-value partial pivoting
 * (REQ-022 / AC-02) and back-substitution without mutating inputs.
 */
export function gauss_elimination(a: ReadonlyMatrix, b: ReadonlyMatrix): Vector {
  const n = a.length;
  if (n === 0 || a[0].length === 0) {
    return [];
  }

  const work = aug(a, b);
  const maug = work[0].length;

  for (let i = 0; i < n; i += 1) {
    const pivotRow = findPivotRow(work, i, i, n);
    swapRows(work, i, pivotRow);
    const rowI = work[i];
    const diag = rowI[i];
    for (let j = i + 1; j < n; j += 1) {
      const rowJ = work[j];
      const factor = rowJ[i] / diag;
      for (let k = i + 1; k < maug; k += 1) {
        setCell(rowJ, k, rowJ[k] - factor * rowI[k]);
      }
    }
  }

  const solution: Vector = [];
  for (let i = 0; i < n; i += 1) {
    solution.push(0);
  }
  for (let i = n - 1; i >= 0; i -= 1) {
    const rowI = work[i];
    let sum = 0;
    for (let j = i + 1; j < n; j += 1) {
      sum += solution[j] * rowI[j];
    }
    setCell(solution, i, normalizeZero((rowI[maug - 1] - sum) / rowI[i]));
  }

  return solution;
}
