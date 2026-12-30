import type {
  Dimensions,
  Matrix,
  MatrixSliceSpec,
  ReadonlyMatrix,
  ReadonlyNumericData,
  ReadonlyVector,
  SliceBounds,
  Vector,
} from '../types.ts';
import { isArray, isNumber } from '../utils.ts';
import { arange } from './create.ts';
import { copy } from './transform.ts';

function isReadonlyMatrix(arr: ReadonlyNumericData): arr is ReadonlyMatrix {
  return arr.length > 0 && isArray(arr[0]);
}

function isIndexArray(index: number | ReadonlyVector): index is ReadonlyVector {
  return isArray(index);
}

function getSliceBounds(spec: number | SliceBounds | undefined): SliceBounds {
  if (typeof spec === 'object' && spec !== null) {
    return spec;
  }
  return {};
}

function isEmptyBounds(bounds: SliceBounds): boolean {
  return bounds.start === undefined && bounds.end === undefined && bounds.step === undefined;
}

function sliceAxis<T>(list: readonly T[], bounds: SliceBounds): T[] {
  const length = list.length;
  const rawStart = bounds.start || 0;
  const rawEnd = bounds.end || length;
  const from = rawStart >= 0 ? rawStart : length + rawStart;
  const to = rawEnd >= 0 ? rawEnd : length + rawEnd;
  const effectiveStep = bounds.step || 1;
  const indices = arange(from, to, effectiveStep);
  const res: T[] = [];

  for (let i = 0; i < indices.length; i += 1) {
    res.push(list[indices[i]]);
  }

  return res;
}

function resolveAssignIndices(bounds: SliceBounds, dimLen: number): Vector {
  const start = bounds.start || 0;
  const end = bounds.end || dimLen;
  const step = bounds.step || 1;
  return arange(start, Math.min(dimLen, end), step);
}

function setCell(targetRow: Vector, colIndex: number, value: number): void {
  const len = targetRow.length;
  if (Number.isInteger(colIndex) && colIndex >= 0 && colIndex < len) {
    targetRow.splice(colIndex, 1, value);
  }
}

/**
 * Returns the row count of a matrix or vector, defaulting to `1` when empty.
 */
export function rows(arr: ReadonlyNumericData): number {
  return arr.length || 1;
}

/**
 * Returns the column count of a matrix, guarding empty arrays and non-array first elements
 * to return fallback `1` without throwing `TypeError` (REQ-027 / `V2-MAT-COLS-EMPTY`).
 */
export function cols(arr: ReadonlyNumericData): number {
  if (!isReadonlyMatrix(arr)) {
    return 1;
  }
  return arr[0].length || 1;
}

/**
 * Returns `{ rows, cols }` dimensions for a matrix or vector.
 */
export function dimensions(arr: ReadonlyNumericData): Dimensions {
  return {
    rows: rows(arr),
    cols: cols(arr),
  };
}

/**
 * Extracts a single row vector by numeric index, or a sub-matrix of selected rows
 * when `index` is an array of row indices.
 */
export function row<TRow extends ReadonlyVector, TIndex extends number | ReadonlyVector>(
  arr: readonly TRow[],
  index: TIndex
): TIndex extends number ? TRow : TRow[] {
  if (isIndexArray(index)) {
    const res: TRow[] = [];
    for (let k = 0; k < index.length; k += 1) {
      res.push(arr[index[k]]);
    }
    return res as TIndex extends number ? TRow : TRow[];
  }
  const rowIndex = index as number;
  return arr[rowIndex] as TIndex extends number ? TRow : TRow[];
}

/**
 * Returns the specified row `i` of a matrix as a flat vector.
 */
export function rowa<TRow extends ReadonlyVector>(arr: readonly TRow[], i: number): TRow {
  return arr[i];
}

/**
 * Extracts a single column as an `arr.length x 1` matrix for numeric `index`,
 * or an `arr.length x index.length` sub-matrix when `index` is an array of column indices.
 */
export function col(arr: ReadonlyMatrix, index: number | ReadonlyVector): Matrix {
  if (isIndexArray(index)) {
    const submat: Matrix = [];
    for (let r = 0; r < arr.length; r += 1) {
      const sourceRow = arr[r];
      const outRow: Vector = [];
      for (let c = 0; c < index.length; c += 1) {
        outRow.push(sourceRow[index[c]]);
      }
      submat.push(outRow);
    }
    return submat;
  }

  const column: Matrix = [];
  for (let r = 0; r < arr.length; r += 1) {
    column.push([arr[r][index]]);
  }
  return column;
}

/**
 * Returns the specified column `i` of a matrix as a flat vector.
 */
export function cola(arr: ReadonlyMatrix, i: number): Vector {
  const res: Vector = [];
  for (let r = 0; r < arr.length; r += 1) {
    res.push(arr[r][i]);
  }
  return res;
}

/**
 * Extracts the main diagonal as an `nrow x 1` column matrix, guarding empty `[]` safely.
 */
export function diag(arr: ReadonlyMatrix): Matrix {
  const nrow = arr.length;
  if (nrow === 0) {
    return [];
  }

  const res: Matrix = [];
  for (let r = 0; r < nrow; r += 1) {
    res.push([arr[r][r]]);
  }
  return res;
}

/**
 * Extracts the anti-diagonal as an `nrow x 1` column matrix (`[[arr[i][nrow - 1 - i]], ...]`),
 * guarding empty `[]` safely and avoiding 1.x's `rows - 1` off-by-one allocation (REQ-027).
 */
export function antidiag(arr: ReadonlyMatrix): Matrix {
  const nrow = arr.length;
  if (nrow === 0) {
    return [];
  }

  const res: Matrix = [];
  for (let i = 0; i < nrow; i += 1) {
    res.push([arr[i][nrow - 1 - i]]);
  }
  return res;
}

function computeSlice(list: ReadonlyMatrix, rcSlice?: MatrixSliceSpec): number | Vector | Matrix {
  if (!rcSlice) {
    return copy(list) as Matrix;
  }

  const rowSpec = rcSlice.row;
  const colSpec = rcSlice.col;

  if (isNumber(rowSpec)) {
    if (isNumber(colSpec)) {
      return list[rowSpec][colSpec];
    }

    const selectedRow = rowa(list, rowSpec);
    const colBounds = getSliceBounds(colSpec);
    return isEmptyBounds(colBounds)
      ? (copy(selectedRow) as Vector)
      : sliceAxis(selectedRow, colBounds);
  }

  if (isNumber(colSpec)) {
    const selectedCol = cola(list, colSpec);
    const rowBounds = getSliceBounds(rowSpec);
    return isEmptyBounds(rowBounds) ? selectedCol : sliceAxis(selectedCol, rowBounds);
  }

  const rowBounds = getSliceBounds(rowSpec);
  const colBounds = getSliceBounds(colSpec);
  if (isEmptyBounds(rowBounds) && isEmptyBounds(colBounds)) {
    return copy(list) as Matrix;
  }

  const selectedRows: readonly ReadonlyVector[] = isEmptyBounds(rowBounds)
    ? list
    : sliceAxis(list, rowBounds);
  const colEmpty = isEmptyBounds(colBounds);
  const res: Matrix = [];

  for (let i = 0; i < selectedRows.length; i += 1) {
    const sourceRow = selectedRows[i];
    if (colEmpty) {
      res.push(copy(sourceRow) as Vector);
    } else {
      res.push(sliceAxis(sourceRow, colBounds));
    }
  }

  return res;
}

function applySliceAssign(
  A: Matrix,
  rcSlice: MatrixSliceSpec,
  B: number | ReadonlyNumericData
): number | Matrix {
  if (A.length === 0) {
    throw new TypeError("Cannot read properties of undefined (reading 'length')");
  }

  const rowSpec = rcSlice.row;
  const colSpec = rcSlice.col;

  if (isNumber(rowSpec)) {
    if (isNumber(colSpec)) {
      const scalar = B as number;
      setCell(A[rowSpec], colSpec, scalar);
      return scalar;
    }

    const nl = resolveAssignIndices(getSliceBounds(colSpec), A[0].length);
    const targetRow = A[rowSpec];
    const bVec = B as ReadonlyVector;
    for (let i = 0; i < nl.length; i += 1) {
      setCell(targetRow, nl[i], bVec[i]);
    }
    return A;
  }

  if (isNumber(colSpec)) {
    const ml = resolveAssignIndices(getSliceBounds(rowSpec), A.length);
    const bVec = B as ReadonlyVector;
    for (let j = 0; j < ml.length; j += 1) {
      setCell(A[ml[j]], colSpec, bVec[j]);
    }
    return A;
  }

  const bData = B as ReadonlyNumericData;
  if (bData.length === 0) {
    throw new TypeError("Cannot read properties of undefined (reading 'length')");
  }

  const sourceRows: ReadonlyMatrix = isArray(bData[0])
    ? (bData as ReadonlyMatrix)
    : [bData as ReadonlyVector];
  const ml = resolveAssignIndices(getSliceBounds(rowSpec), A.length);
  const nl = resolveAssignIndices(getSliceBounds(colSpec), A[0].length);

  for (let i = 0; i < ml.length; i += 1) {
    const targetRow = A[ml[i]];
    const sourceRow = sourceRows[i];
    for (let j = 0; j < nl.length; j += 1) {
      setCell(targetRow, nl[j], sourceRow[j]);
    }
  }

  return A;
}

/**
 * Extracts a scalar cell, 1D row/column slice, or 2D sub-matrix using NumPy-style slice bounds.
 * Always returns independent array copies for non-scalar results and never mutates inputs.
 */
export function slice<TSpec extends MatrixSliceSpec | undefined = undefined>(
  list: ReadonlyMatrix,
  rcSlice?: TSpec
): TSpec extends { readonly row: number; readonly col: number }
  ? number
  : TSpec extends { readonly row: number; readonly col?: SliceBounds }
    ? Vector
    : TSpec extends { readonly col: number; readonly row?: SliceBounds }
      ? Vector
      : TSpec extends { readonly row?: SliceBounds; readonly col?: SliceBounds } | undefined
        ? Matrix
        : number | Vector | Matrix {
  return computeSlice(list, rcSlice) as TSpec extends {
    readonly row: number;
    readonly col: number;
  }
    ? number
    : TSpec extends { readonly row: number; readonly col?: SliceBounds }
      ? Vector
      : TSpec extends { readonly col: number; readonly row?: SliceBounds }
        ? Vector
        : TSpec extends { readonly row?: SliceBounds; readonly col?: SliceBounds } | undefined
          ? Matrix
          : number | Vector | Matrix;
}

/**
 * Mutates a target matrix `A` in place at the cells selected by `rcSlice` without mutating
 * the caller's `rcSlice` specification. Returns the assigned scalar `B` for scalar cell
 * assignments and `A` for row, column, and 2D range assignments.
 */
export function sliceAssign<TSpec extends MatrixSliceSpec>(
  A: Matrix,
  rcSlice: TSpec,
  B: TSpec extends { readonly row: number; readonly col: number }
    ? number
    : TSpec extends { readonly row: number; readonly col?: SliceBounds }
      ? ReadonlyVector
      : TSpec extends { readonly col: number; readonly row?: SliceBounds }
        ? ReadonlyVector
        : TSpec extends { readonly row?: SliceBounds; readonly col?: SliceBounds }
          ? ReadonlyNumericData
          : number | ReadonlyNumericData
): TSpec extends { readonly row: number; readonly col: number }
  ? number
  : TSpec extends { readonly row: number; readonly col?: SliceBounds }
    ? Matrix
    : TSpec extends { readonly col: number; readonly row?: SliceBounds }
      ? Matrix
      : TSpec extends { readonly row?: SliceBounds; readonly col?: SliceBounds }
        ? Matrix
        : number | Matrix {
  return applySliceAssign(A, rcSlice, B) as TSpec extends {
    readonly row: number;
    readonly col: number;
  }
    ? number
    : TSpec extends { readonly row: number; readonly col?: SliceBounds }
      ? Matrix
      : TSpec extends { readonly col: number; readonly row?: SliceBounds }
        ? Matrix
        : TSpec extends { readonly row?: SliceBounds; readonly col?: SliceBounds }
          ? Matrix
          : number | Matrix;
}
