import type {
  Matrix,
  NumericData,
  ReadonlyMatrix,
  ReadonlyNumericData,
  Rng,
  Vector,
} from '../core/types.ts';
import type { JStatInstance, JStatRandomHost } from './types.ts';

/**
 * Returns `true` when `value` is an instance created by the given `jStat` constructor.
 */
export function isJStatInstance(
  value: unknown,
  ctor: new () => JStatInstance
): value is JStatInstance {
  return value instanceof ctor;
}

/**
 * Extracts `[inst[0], ..., inst[inst.length - 1]]` preserving exact row references so
 * in-place operations (`alter`, `clear`, `toAlter = true`) mutate instance rows directly.
 */
export function toRowMatrix(inst: JStatInstance): Matrix {
  const rows: Matrix = [];
  for (let i = 0; i < inst.length; i += 1) {
    rows.push(inst[i]);
  }
  return rows;
}

/**
 * Normalizes a `JStatInstance` to a plain 2D row matrix (preserving 1-row matrix shape)
 * while returning plain 1D/2D arrays unchanged without copying.
 */
export function toPlainNumericData(
  value: Matrix | JStatInstance,
  ctor: new () => JStatInstance
): Matrix;
export function toPlainNumericData(
  value: ReadonlyMatrix | JStatInstance,
  ctor: new () => JStatInstance
): ReadonlyMatrix;
export function toPlainNumericData(
  value: NumericData | JStatInstance,
  ctor: new () => JStatInstance
): NumericData;
export function toPlainNumericData(
  value: ReadonlyNumericData | JStatInstance,
  ctor: new () => JStatInstance
): ReadonlyNumericData;
export function toPlainNumericData(
  value: ReadonlyNumericData | JStatInstance,
  ctor: new () => JStatInstance
): ReadonlyNumericData {
  return isJStatInstance(value, ctor) ? toRowMatrix(value) : value;
}

/**
 * Flattens all rows of a `JStatInstance` into a fresh 1D numeric vector (`ADR-003`)
 * without mutating the instance's row arrays.
 */
export function flattenInstance(inst: JStatInstance): Vector {
  const flat: Vector = [];
  for (let i = 0; i < inst.length; i += 1) {
    const row = inst[i];
    if (Array.isArray(row)) {
      for (let j = 0; j < row.length; j += 1) {
        flat.push(row[j]);
      }
    }
  }
  return flat;
}

/**
 * Defers evaluation of `compute()` onto a timer, invoking `callback.call(context, result)`
 * asynchronously while synchronously returning `context` for method chaining.
 */
export function scheduleDeferred<TContext, TResult>(
  context: TContext,
  callback: (this: TContext, result: TResult) => void,
  compute: () => TResult,
  delayMs?: number
): TContext {
  if (delayMs === undefined) {
    setTimeout(() => {
      callback.call(context, compute());
    });
  } else {
    setTimeout(() => {
      callback.call(context, compute());
    }, delayMs);
  }
  return context;
}

/**
 * Reads `jstat._random_fn` dynamically at call time so `setRandom()` and direct
 * `_random_fn` assignments take effect immediately across all samplers (`AC-06`).
 */
export function getActiveRandomFn(jstat: JStatRandomHost): Rng {
  return jstat._random_fn;
}
