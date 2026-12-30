import type {
  Matrix,
  ReadonlyMatrix,
  ReadonlyNumericData,
  ReadonlyVector,
  RegressionAnovaResult,
  RegressTResult,
} from './types.ts';
import { isArray } from './utils.ts';
import { mean } from './vector/aggregate.ts';
import { inv } from './linalg/decomposition.ts';
import { anovaftest, ttest } from './hypothesis.ts';

export type { RegressionAnovaResult, RegressTResult } from './types.ts';

function isReadonlyVector(value: number | ReadonlyVector): value is ReadonlyVector {
  return isArray(value);
}

function isReadonlyMatrix(value: ReadonlyNumericData): value is ReadonlyMatrix {
  return value.length > 0 && isArray(value[0]);
}

function transpose2D(mat: ReadonlyMatrix): Matrix {
  const rowCount = mat.length;
  if (rowCount === 0) {
    return [];
  }
  const colCount = mat[0].length;
  if (colCount === 0) {
    return [];
  }

  const result: Matrix = [];
  for (let c = 0; c < colCount; c += 1) {
    const outRow: number[] = [];
    for (let r = 0; r < rowCount; r += 1) {
      outRow.push(mat[r][c]);
    }
    result.push(outRow);
  }
  return result;
}

function extractColumnValues(data: ReadonlyMatrix | ReadonlyVector): number[] {
  const values: number[] = [];
  if (isReadonlyMatrix(data)) {
    for (let i = 0; i < data.length; i += 1) {
      values.push(data[i][0]);
    }
    return values;
  }
  for (let i = 0; i < data.length; i += 1) {
    values.push(data[i]);
  }
  return values;
}

function extractScalar(value: number | ReadonlyVector): number {
  if (isReadonlyVector(value)) {
    return value.length > 0 ? value[0] : NaN;
  }
  return value;
}

function regressWithInv(covar: ReadonlyMatrix, X: ReadonlyMatrix, Y: ReadonlyMatrix): Matrix {
  const xtransp = transpose2D(X);
  const next = matrixmult(covar, xtransp);
  if (next === undefined) {
    return [];
  }
  const beta = matrixmult(next, Y);
  return beta === undefined ? [] : beta;
}

/**
 * Prepends a leading intercept `1` to each variadic observation (scalar or vector row),
 * returning an `n x (1 + k)` plain 2D design matrix without mutating inputs.
 */
export function buildxmatrix(...rows: readonly (number | ReadonlyVector)[]): Matrix {
  return builddxmatrix(rows);
}

/**
 * Prepends a leading intercept `1` to each observation in an array of scalar or vector rows,
 * returning an `n x (1 + k)` plain 2D design matrix without mutating inputs.
 */
export function builddxmatrix(rows: readonly (number | ReadonlyVector)[]): Matrix {
  const result: Matrix = [];
  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i];
    const outRow: number[] = [1];
    if (isReadonlyVector(row)) {
      for (let j = 0; j < row.length; j += 1) {
        outRow.push(row[j]);
      }
    } else {
      outRow.push(row);
    }
    result.push(outRow);
  }
  return result;
}

/**
 * Prepends a leading intercept `1` to each row of an existing 2D matrix without mutating the input.
 */
export function buildjxmatrix(mat: ReadonlyMatrix): Matrix {
  return builddxmatrix(mat);
}

/**
 * Converts a 1D response vector into an `n x 1` column matrix (always 2D, even when `n === 1`).
 */
export function buildymatrix(array: ReadonlyVector): Matrix {
  const result: Matrix = [];
  for (let i = 0; i < array.length; i += 1) {
    result.push([array[i]]);
  }
  return result;
}

/**
 * Converts a 1D response vector to an `n x 1` column matrix, or transposes a 2D matrix to
 * `cols x rows`, always returning a 2D `Matrix` without unwrapping single-row results.
 */
export function buildjymatrix(mat: ReadonlyNumericData): Matrix {
  if (mat.length === 0) {
    return [];
  }
  if (isReadonlyMatrix(mat)) {
    return transpose2D(mat);
  }
  return buildymatrix(mat);
}

/**
 * Computes the 2D matrix product `A * B` directly on plain matrices without inner-loop
 * re-allocations (REQ-030), returning `undefined` when operands are empty or shape-incompatible.
 */
export function matrixmult(A: ReadonlyMatrix, B: ReadonlyMatrix): Matrix | undefined {
  if (A.length === 0 || B.length === 0 || A[0].length !== B.length) {
    return undefined;
  }

  const aRows = A.length;
  const inner = A[0].length;
  const bCols = B[0].length;
  const result: Matrix = [];

  for (let i = 0; i < aRows; i += 1) {
    const rowA = A[i];
    const outRow: number[] = [];
    for (let j = 0; j < bCols; j += 1) {
      let sum = 0;
      for (let k = 0; k < inner; k += 1) {
        sum += rowA[k] * B[k][j];
      }
      outRow.push(sum);
    }
    result.push(outRow);
  }

  return result;
}

/**
 * Subtracts equal-shape matrices element-wise (`A[i][j] - B[i][j]`), returning a fresh `Matrix`.
 */
export function matrixsubtract(A: ReadonlyMatrix, B: ReadonlyMatrix): Matrix {
  const result: Matrix = [];
  for (let i = 0; i < A.length; i += 1) {
    const rowA = A[i];
    const rowB = B[i];
    const outRow: number[] = [];
    for (let j = 0; j < rowA.length; j += 1) {
      outRow.push(rowA[j] - rowB[j]);
    }
    result.push(outRow);
  }
  return result;
}

/**
 * Computes the Gram matrix `X^T * X` using a 2D-preserving transpose (safe for 1-column `X`).
 */
export function xtranspx(X: ReadonlyMatrix): Matrix {
  const product = matrixmult(transpose2D(X), X);
  return product === undefined ? [] : product;
}

/**
 * Computes the inverse Gram matrix `(X^T * X)^(-1)`.
 */
export function xtranspxinv(X: ReadonlyMatrix): Matrix {
  return inv(xtranspx(X));
}

/**
 * Computes OLS regression coefficients `(X^T * X)^(-1) * X^T * Y` as a `p x 1` matrix.
 */
export function regress(X: ReadonlyMatrix, Y: ReadonlyMatrix): Matrix {
  return regressWithInv(xtranspxinv(X), X, Y);
}

/**
 * Computes fitted response values `X * beta` as an `n x 1` matrix.
 */
export function jMatYBar(X: ReadonlyMatrix, beta: ReadonlyMatrix): Matrix {
  const product = matrixmult(X, beta);
  return product === undefined ? [] : product;
}

/**
 * Computes residual values `Y - yBar` as an `n x 1` matrix.
 */
export function residuals(Y: ReadonlyMatrix, yBar: ReadonlyMatrix): Matrix {
  return matrixsubtract(Y, yBar);
}

/**
 * Computes the regression (explained) sum of squares `sum((yBar_i - yAverage)^2)`,
 * accepting `n x 1` matrix or 1D vector `yBar` and scalar or 1-element `[mean]` `yAverage`.
 */
export function ssr(
  yBar: ReadonlyMatrix | ReadonlyVector,
  yAverage: number | ReadonlyVector
): number {
  const fitted = extractColumnValues(yBar);
  const avg = extractScalar(yAverage);
  let total = 0;
  for (let i = 0; i < fitted.length; i += 1) {
    const diff = fitted[i] - avg;
    total += diff * diff;
  }
  return total;
}

/**
 * Computes the residual (error) sum of squares `sum((Y_i - yBar_i)^2)`,
 * accepting `n x 1` matrix or 1D vector inputs for `Y` and `yBar`.
 */
export function sse(
  Y: ReadonlyMatrix | ReadonlyVector,
  yBar: ReadonlyMatrix | ReadonlyVector
): number {
  const actual = extractColumnValues(Y);
  const fitted = extractColumnValues(yBar);
  let total = 0;
  for (let i = 0; i < actual.length; i += 1) {
    const diff = actual[i] - fitted[i];
    total += diff * diff;
  }
  return total;
}

/**
 * Computes the total sum of squares `sum((Y_i - yAverage)^2)`,
 * accepting `n x 1` matrix or 1D vector `Y` and scalar or 1-element `[mean]` `yAverage`.
 */
export function sst(Y: ReadonlyMatrix | ReadonlyVector, yAverage: number | ReadonlyVector): number {
  const actual = extractColumnValues(Y);
  const avg = extractScalar(yAverage);
  let total = 0;
  for (let i = 0; i < actual.length; i += 1) {
    const diff = actual[i] - avg;
    total += diff * diff;
  }
  return total;
}

/**
 * Fits OLS regression on design matrix `X` (`n x p`) and response column `Y` (`n x 1`),
 * returning fitted values, ANOVA table, coefficients, and per-coefficient t-test statistics
 * using residual degrees of freedom `df = n - p` (REQ-030 / AC-05).
 */
export function regresst(
  X: ReadonlyMatrix,
  Y: ReadonlyMatrix,
  sides?: number
): RegressTResult<Matrix> {
  const covar = xtranspxinv(X);
  const beta = regressWithInv(covar, X, Y);
  const yBar = jMatYBar(X, beta);
  const yAverage = mean(extractColumnValues(Y));
  const resid = residuals(Y, yBar);

  const n = Y.length;
  const p = X.length > 0 ? X[0].length : 0;
  const dfModel = p - 1;
  const dfResid = n - p;
  const dfTotal = n - 1;

  const ssrVal = ssr(yBar, yAverage);
  const msr = ssrVal / dfModel;
  const sseVal = sse(Y, yBar);
  const mse = sseVal / dfResid;
  const sstVal = sst(Y, yAverage);
  const mst = sstVal / dfTotal;

  const rawR2 = 1 - sseVal / sstVal;
  const r2 = rawR2 < 0 ? 0 : rawR2;
  const fratio = msr / mse;
  const pvalue = anovaftest(fratio, dfModel, dfResid);
  const rmse = Math.sqrt(mse);
  const rawR2Adj = 1 - mse / mst;
  const r2adj = rawR2Adj < 0 ? 0 : rawR2Adj;

  const stats: [[number], number, number, number][] = [];
  for (let i = 0; i < beta.length; i += 1) {
    const coef = beta[i][0];
    const se = Math.sqrt(mse * Math.abs(covar[i][i]));
    const absT = Math.abs(coef / se);
    const pVal = dfResid > 0 && absT === Infinity ? 0 : ttest(absT, dfResid + 1, sides);
    stats.push([[coef], se, absT, pVal]);
  }

  const anova: RegressionAnovaResult<Matrix> = {
    residuals: resid,
    ssr: ssrVal,
    msr,
    sse: sseVal,
    mse,
    sst: sstVal,
    mst,
    r2,
    fratio,
    pvalue,
    rmse,
    r2adj,
  };

  return {
    yBar,
    anova,
    stats,
    regress: beta,
  };
}
