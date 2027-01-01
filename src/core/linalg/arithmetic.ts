import type {
  Matrix,
  NumericData,
  ReadonlyMatrix,
  ReadonlyNumericData,
  ReadonlyVector,
  Vector,
} from '../types.ts';
import { isArray } from '../utils.ts';
import { map, transpose } from '../matrix/transform.ts';
import { inv } from './decomposition.ts';

function isReadonlyData(value: number | ReadonlyNumericData): value is ReadonlyNumericData {
  return isArray(value);
}

function isReadonlyMatrix(arr: ReadonlyNumericData): arr is ReadonlyMatrix {
  return arr.length > 0 && isArray(arr[0]);
}

function toReadonlyMatrix(arr: ReadonlyNumericData): ReadonlyMatrix {
  return isReadonlyMatrix(arr) ? arr : [arr];
}

function extractFirstRow(arr: ReadonlyNumericData): ReadonlyVector {
  return isReadonlyMatrix(arr) ? arr[0] : arr;
}

function readCell(mat: ReadonlyMatrix, row: number, col: number): number {
  if (row < 0 || row >= mat.length) {
    return NaN;
  }
  const targetRow = mat[row];
  if (col < 0 || col >= targetRow.length) {
    return NaN;
  }
  return targetRow[col];
}

function normalizeDotMatrix(arr: ReadonlyNumericData): ReadonlyMatrix {
  const mat = toReadonlyMatrix(arr);
  if (mat.length !== 1 && mat[0].length === 1) {
    return toReadonlyMatrix(transpose(mat));
  }
  return mat;
}

function dotRow(left: ReadonlyVector, right: ReadonlyVector): number {
  let sum = 0;
  for (let i = 0; i < left.length; i += 1) {
    sum += left[i] * (i < right.length ? right[i] : NaN);
  }
  return sum;
}

/**
 * Adds a scalar or element-wise vector/matrix operand to `arr` without mutating inputs.
 * Missing or shape-mismatched indices in `arg` yield `NaN` rather than throwing.
 */
export function add(arr: ReadonlyNumericData, arg: number | ReadonlyNumericData): NumericData {
  if (isReadonlyData(arg)) {
    const other = toReadonlyMatrix(arg);
    return map(arr, (value, row, col) => value + readCell(other, row, col));
  }
  return map(arr, (value) => value + arg);
}

/**
 * Subtracts a scalar or element-wise vector/matrix operand from `arr` without mutating inputs
 * (REQ-023 / AC-02). Preserves `NaN` for `NaN` operands, `Infinity - Infinity`, and missing or
 * shape-mismatched entries without 1.x's `|| 0` coercion.
 */
export function subtract(arr: ReadonlyNumericData, arg: number | ReadonlyNumericData): NumericData {
  if (isReadonlyData(arg)) {
    const other = toReadonlyMatrix(arg);
    return map(arr, (value, row, col) => value - readCell(other, row, col));
  }
  return map(arr, (value) => value - arg);
}

/**
 * Divides `arr` element-wise by a scalar, or right-divides by a square matrix via
 * `multiply(arr, inv(arg))` (returning a scalar `number` for `1x1 / 1x1`) without mutating inputs.
 */
export function divide(
  arr: ReadonlyNumericData,
  arg: number | ReadonlyNumericData
): number | NumericData {
  if (isReadonlyData(arg)) {
    return multiply(arr, inv(toReadonlyMatrix(arg)));
  }
  return map(arr, (value) => value / arg);
}

/**
 * Multiplies scalars, scalar-by-array/matrix pairs, or matrices via standard matrix product
 * without mutating inputs. Returns a scalar `number` for scalar-by-scalar and `1xN * Nx1`
 * products, and `Matrix` for all other matrix products.
 */
export function multiply(
  arr: number | ReadonlyNumericData,
  arg: number | ReadonlyNumericData
): number | NumericData {
  if (!isReadonlyData(arr)) {
    if (!isReadonlyData(arg)) {
      return arr * arg;
    }
    return map(arg, (value) => arr * value);
  }
  if (!isReadonlyData(arg)) {
    return map(arr, (value) => value * arg);
  }
  if (arr.length === 0 || arg.length === 0) {
    return [];
  }

  const left = toReadonlyMatrix(arr);
  const right = toReadonlyMatrix(arg);
  const nrow = left.length;
  const ncol = left[0].length;
  const nrescols = right[0].length;
  const innerMatch = ncol === right.length;
  const res: Matrix = [];

  for (let row = 0; row < nrow; row += 1) {
    const outRow: Vector = [];
    for (let resCol = 0; resCol < nrescols; resCol += 1) {
      if (!innerMatch) {
        outRow.push(NaN);
        continue;
      }
      let sum = 0;
      for (let col = 0; col < ncol; col += 1) {
        sum += readCell(left, row, col) * readCell(right, col, resCol);
      }
      outRow.push(sum);
    }
    res.push(outRow);
  }

  return nrow === 1 && nrescols === 1 ? res[0][0] : res;
}

/**
 * Computes the outer product matrix `a[i] * b[j]` of dimensions `a.length x b.length`
 * without mutating either input vector.
 */
export function outer(a: ReadonlyVector, b: ReadonlyVector): Matrix {
  const res: Matrix = [];
  for (let i = 0; i < a.length; i += 1) {
    const aVal = a[i];
    const outRow: Vector = [];
    for (let j = 0; j < b.length; j += 1) {
      const prod = aVal * b[j];
      outRow.push(prod === 0 ? 0 : prod);
    }
    res.push(outRow);
  }
  return res;
}

/**
 * Computes the dot product of 1D vectors, 1-row matrices, column vectors (`n x 1`, `n !== 1`),
 * or row-wise dot products of multi-row matrices without mutating inputs.
 */
export function dot(arr: ReadonlyNumericData, arg: ReadonlyNumericData): number | Vector {
  const left = normalizeDotMatrix(arr);
  const right = normalizeDotMatrix(arg);
  const res: Vector = [];

  for (let row = 0; row < left.length; row += 1) {
    const rightRow: ReadonlyVector = row < right.length ? right[row] : [];
    res.push(dotRow(left[row], rightRow));
  }

  return res.length === 1 ? res[0] : res;
}

/**
 * Raises every element of `arr` to the scalar power `arg` without mutating `arr`.
 */
export function pow(arr: ReadonlyNumericData, arg: number): NumericData {
  return map(arr, (value) => Math.pow(value, arg));
}

/**
 * Computes `Math.exp(value)` element-wise across `arr` without mutating `arr`.
 */
export function exp(arr: ReadonlyNumericData): NumericData {
  return map(arr, (value) => Math.exp(value));
}

/**
 * Computes the natural logarithm `Math.log(value)` element-wise across `arr` without mutating `arr`.
 */
export function log(arr: ReadonlyNumericData): NumericData {
  return map(arr, (value) => Math.log(value));
}

/**
 * Computes `Math.abs(value)` element-wise across `arr` without mutating `arr`.
 */
export function abs(arr: ReadonlyNumericData): NumericData {
  return map(arr, (value) => Math.abs(value));
}

/**
 * Computes the `p`-norm of a vector (or the first row of a 2D matrix), defaulting `p = 2`
 * when `p` is omitted or `NaN`.
 */
export function norm(arr: ReadonlyNumericData, p?: number): number {
  const effectiveP = p === undefined || Number.isNaN(p) ? 2 : p;
  const vec = extractFirstRow(arr);
  let sum = 0;

  if (effectiveP === 2) {
    let scale = 0;
    for (let i = 0; i < vec.length; i += 1) {
      scale = Math.max(scale, Math.abs(vec[i]));
    }
    if (scale === 0 || !Number.isFinite(scale)) {
      return scale;
    }
    for (let i = 0; i < vec.length; i += 1) {
      const scaled = vec[i] / scale;
      sum += scaled * scaled;
    }
    return scale * Math.sqrt(sum);
  }

  for (let i = 0; i < vec.length; i += 1) {
    sum += Math.pow(Math.abs(vec[i]), effectiveP);
  }

  return Math.pow(sum, 1 / effectiveP);
}

/**
 * Computes the angle in radians between two vectors (or the first rows of 2D matrices),
 * clamping finite floating-point cosine round-off overshoot to `[-1, 1]` while preserving `NaN`
 * for zero-norm, non-finite, or `NaN` inputs.
 */
export function angle(arr: ReadonlyNumericData, arg: ReadonlyNumericData): number {
  const left = extractFirstRow(arr);
  const right = extractFirstRow(arg);
  if (left.length !== right.length) {
    return NaN;
  }
  const cosTheta = dotRow(left, right) / (norm(left) * norm(right));
  if (Number.isFinite(cosTheta)) {
    const clamped = cosTheta > 1 ? 1 : cosTheta < -1 ? -1 : cosTheta;
    return Math.acos(clamped);
  }
  return Math.acos(cosTheta);
}
