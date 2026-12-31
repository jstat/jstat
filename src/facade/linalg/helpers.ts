import type { NumericData, ReadonlyNumericData, ReadonlyVector } from '../../core/types.ts';
import type { JStatBuilderTarget, JStatInstance } from '../types.ts';
import { flattenInstance, isJStatInstance, toPlainNumericData } from '../helpers.ts';

/**
 * Normalizes a scalar or numeric data / `JStatInstance` operand to a plain scalar or array.
 */
export function normalizeScalarOrData(
  value: number | ReadonlyNumericData | JStatInstance,
  ctor: new () => JStatInstance
): number | ReadonlyNumericData {
  return typeof value === 'number' ? value : toPlainNumericData(value, ctor);
}

/**
 * Normalizes a plain 1D vector or `JStatInstance` (1-row vector or `n x 1` column matrix)
 * to a plain 1D `ReadonlyVector` without mutating inputs.
 */
export function toPlainVector(value: unknown, ctor: new () => JStatInstance): ReadonlyVector {
  if (isJStatInstance(value, ctor)) {
    if (value.length === 0) {
      return [];
    }
    return value.length === 1 ? value[0] : flattenInstance(value);
  }
  return value as ReadonlyVector;
}

/**
 * Returns scalar numeric results directly while wrapping vector/matrix outputs in `jStat(...)`.
 */
export function wrapScalarOrData(
  result: number | NumericData,
  jStat: JStatBuilderTarget
): number | JStatInstance {
  return typeof result === 'number' ? result : jStat(result);
}
