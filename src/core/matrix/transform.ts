import type {
  CumreduceCallback,
  MapCallback,
  Matrix,
  NumericData,
  ReadonlyMatrix,
  ReadonlyNumericData,
  Vector,
} from '../types.ts';
import { isArray } from '../utils.ts';
import { invokeBinary, invokeTernary } from '../internal/invoke.ts';

function retZero(): number {
  return 0;
}

function isReadonlyMatrix(arr: ReadonlyNumericData): arr is ReadonlyMatrix {
  return arr.length > 0 && isArray(arr[0]);
}

function isMutableMatrix(arr: NumericData): arr is Matrix {
  return arr.length > 0 && isArray(arr[0]);
}

/**
 * Transposes a 1D vector or 2D matrix without mutating the input.
 * Safely guards empty arrays (`[] -> []`) without indexing `arr[0]`.
 */
export function transpose(arr: ReadonlyNumericData): NumericData {
  if (arr.length === 0) {
    return [];
  }

  const matrix: ReadonlyMatrix = isReadonlyMatrix(arr) ? arr : [arr];
  const rows = matrix.length;
  const cols = matrix[0].length;
  const res: Matrix = [];

  for (let i = 0; i < cols; i += 1) {
    const colArr: Vector = [];
    for (let j = 0; j < rows; j += 1) {
      colArr.push(matrix[j][i]);
    }
    res.push(colArr);
  }

  return res.length === 1 ? res[0] : res;
}

/**
 * Maps `func(value, row, col)` across a 1D vector or 2D matrix.
 * Returns a new array by default, or mutates entries in place when `toAlter` is `true`,
 * preserving 1.x single-row unwrapping (`res.length === 1 ? res[0] : res`).
 */
export function map<T = number, TAlter extends boolean = false>(
  arr: [TAlter] extends [false] ? ReadonlyNumericData : NumericData,
  func: [TAlter] extends [false] ? MapCallback<T> : MapCallback<number>,
  toAlter?: TAlter
): [TAlter] extends [false] ? T[] | T[][] : NumericData {
  if (arr.length === 0) {
    return (toAlter ? (arr as NumericData) : []) as [TAlter] extends [false]
      ? T[] | T[][]
      : NumericData;
  }

  if (toAlter) {
    const mut = arr as NumericData;
    const numFn = func as MapCallback<number>;
    const rows: Matrix = isMutableMatrix(mut) ? mut : [mut];
    const nrow = rows.length;
    const ncol = rows[0].length;

    for (let r = 0; r < nrow; r += 1) {
      const targetRow = rows[r];
      for (let c = 0; c < ncol; c += 1) {
        targetRow.splice(c, 1, invokeTernary(numFn, targetRow[c], r, c));
      }
    }

    return (nrow === 1 ? rows[0] : rows) as [TAlter] extends [false] ? T[] | T[][] : NumericData;
  }

  const cb = func as MapCallback<T>;
  const rows: ReadonlyMatrix = isReadonlyMatrix(arr) ? arr : [arr];
  const nrow = rows.length;
  const ncol = rows[0].length;
  const res: T[][] = [];

  for (let r = 0; r < nrow; r += 1) {
    const sourceRow = rows[r];
    const outRow: T[] = [];
    for (let c = 0; c < ncol; c += 1) {
      outRow.push(invokeTernary(cb, sourceRow[c], r, c));
    }
    res.push(outRow);
  }

  return (res.length === 1 ? res[0] : res) as [TAlter] extends [false] ? T[] | T[][] : NumericData;
}

/**
 * Cumulatively combines elements along each row of a 1D vector or 2D matrix via `func(acc, val)`.
 * Returns a new array by default, or mutates entries in place when `toAlter` is `true`,
 * preserving 1.x single-row unwrapping (`res.length === 1 ? res[0] : res`).
 */
export function cumreduce<TAlter extends boolean = false>(
  arr: [TAlter] extends [false] ? ReadonlyNumericData : NumericData,
  func: CumreduceCallback,
  toAlter?: TAlter
): NumericData {
  if (arr.length === 0) {
    return toAlter ? (arr as NumericData) : [];
  }

  if (toAlter) {
    const mut = arr as NumericData;
    const rows: Matrix = isMutableMatrix(mut) ? mut : [mut];
    const nrow = rows.length;
    const ncol = rows[0].length;

    for (let r = 0; r < nrow; r += 1) {
      const targetRow = rows[r];
      for (let c = 1; c < ncol; c += 1) {
        targetRow.splice(c, 1, invokeBinary(func, targetRow[c - 1], targetRow[c]));
      }
    }

    return nrow === 1 ? rows[0] : rows;
  }

  const rows: ReadonlyMatrix = isReadonlyMatrix(arr) ? arr : [arr];
  const nrow = rows.length;
  const ncol = rows[0].length;
  const res: Matrix = [];

  for (let r = 0; r < nrow; r += 1) {
    const sourceRow = rows[r];
    const outRow: Vector = [];
    if (ncol > 0) {
      let acc = sourceRow[0];
      outRow.push(acc);
      for (let c = 1; c < ncol; c += 1) {
        acc = invokeBinary(func, acc, sourceRow[c]);
        outRow.push(acc);
      }
    }
    res.push(outRow);
  }

  return res.length === 1 ? res[0] : res;
}

/**
 * Destructively maps `func(value, row, col)` over a vector or matrix in place.
 */
export function alter(arr: NumericData, func: MapCallback<number>): NumericData {
  return map(arr, func, true);
}

/**
 * Returns an independent deep copy of a 2D matrix or shallow copy of a 1D vector.
 */
export function copy(arr: ReadonlyNumericData): NumericData {
  if (arr.length === 0) {
    return [];
  }

  if (isReadonlyMatrix(arr)) {
    const res: Matrix = [];
    for (let r = 0; r < arr.length; r += 1) {
      const sourceRow = arr[r];
      const outRow: Vector = [];
      for (let c = 0; c < sourceRow.length; c += 1) {
        outRow.push(sourceRow[c]);
      }
      res.push(outRow);
    }
    return res;
  }

  const res: Vector = [];
  for (let i = 0; i < arr.length; i += 1) {
    res.push(arr[i]);
  }
  return res;
}

/**
 * Returns `true` when `arr` is a square symmetric matrix (`arr[j][i] === arr[i][j]`).
 * Safely handles empty arrays (`[] -> true`), non-square matrices, and jagged rows.
 */
export function symmetric(arr: ReadonlyMatrix): boolean {
  const size = arr.length;
  if (size === 0) {
    return true;
  }

  if (!isArray(arr[0]) || arr[0].length !== size) {
    return false;
  }

  for (let r = 1; r < size; r += 1) {
    if (!isArray(arr[r]) || arr[r].length !== size) {
      return false;
    }
  }

  for (let r = 0; r < size; r += 1) {
    for (let c = r; c < size; c += 1) {
      if (arr[c][r] !== arr[r][c]) {
        return false;
      }
    }
  }

  return true;
}

/**
 * Sets all elements of a vector or matrix to `0` in place.
 */
export function clear(arr: NumericData): NumericData {
  return alter(arr, retZero);
}
