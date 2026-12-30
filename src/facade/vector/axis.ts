import type { Matrix, NumericData, ReadonlyVector, Vector } from '../../core/types.ts';
import { transpose } from '../../core/matrix.ts';
import { flattenInstance, toRowMatrix } from '../helpers.ts';
import type { JStatInstance } from '../types.ts';

/**
 * Extracts the primary row vector of a 1D or single-row `JStatInstance`,
 * safely returning `[]` for zero-length instances (e.g., after `splice(0, 1)`).
 */
export function getPrimaryVector(inst: JStatInstance): Vector {
  return inst.length > 0 && Array.isArray(inst[0]) ? inst[0] : [];
}

/**
 * Transposes a multi-row `JStatInstance` into column vectors via `src/core/matrix.ts`
 * without relying on instance transpose wrappers, preserving a single-column `N x 1` matrix as
 * `[[...]]` even though `coreMatrix.transpose` unwraps 1-column results to a 1D vector.
 */
export function getMatrixColumns(inst: JStatInstance): Matrix {
  const transposed = transpose(toRowMatrix(inst));
  if (transposed.length === 0) {
    return [];
  }
  return Array.isArray(transposed[0]) ? (transposed as Matrix) : [transposed as Vector];
}

/**
 * Applies `fn` to each row of a `JStatInstance` in order.
 */
export function mapRows<T>(inst: JStatInstance, fn: (row: ReadonlyVector) => T): T[] {
  const result: T[] = [];
  for (let i = 0; i < inst.length; i += 1) {
    result.push(fn(inst[i]));
  }
  return result;
}

/**
 * Applies `fn` to each column of a `JStatInstance` in order.
 */
export function mapColumns<T>(inst: JStatInstance, fn: (col: ReadonlyVector) => T): T[] {
  const columns = getMatrixColumns(inst);
  const result: T[] = [];
  for (let i = 0; i < columns.length; i += 1) {
    result.push(fn(columns[i]));
  }
  return result;
}

/**
 * Evaluates a cumulative vector statistic (`cumsum`, `cumprod`): row-wise on matrices when
 * `fullbool === true`, column-wise on matrices otherwise, and directly on 1D vectors (`ADR-003`).
 */
export function evalCumulative(
  inst: JStatInstance,
  statFn: (arr: ReadonlyVector) => Vector,
  fullbool?: boolean
): NumericData {
  if (inst.length > 1) {
    return fullbool === true ? mapRows(inst, statFn) : mapColumns(inst, statFn);
  }
  return statFn(getPrimaryVector(inst));
}

/**
 * Evaluates a non-cumulative argument-free vector statistic in full-matrix mode (`ADR-003`):
 * flattens multi-row matrices before delegating, or applies directly to 1D vectors.
 */
export function evalFullArgFree<T>(inst: JStatInstance, statFn: (arr: ReadonlyVector) => T): T {
  return inst.length > 1 ? statFn(flattenInstance(inst)) : statFn(getPrimaryVector(inst));
}

/**
 * Evaluates a non-cumulative argument-free vector statistic along matrix rows (`sumrow`) or
 * columns (all other 25 stats), or directly on 1D vectors.
 */
export function evalAxisArgFree<T>(
  inst: JStatInstance,
  statFn: (arr: ReadonlyVector) => T,
  rowWise: boolean
): T | T[] {
  if (inst.length > 1) {
    return rowWise ? mapRows(inst, statFn) : mapColumns(inst, statFn);
  }
  return statFn(getPrimaryVector(inst));
}
