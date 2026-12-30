import type { ReadonlyMatrix, ReadonlyVector } from '../../core/types.ts';
import { isArray } from '../../core/utils.ts';
import type { JStatInstance } from '../types.ts';
import { isJStatInstance, toRowMatrix } from '../helpers.ts';
import { toPlainVector } from '../linalg/helpers.ts';

export { toPlainVector } from '../linalg/helpers.ts';

/**
 * Returns `true` for plain arrays and `JStatInstance` values while rejecting scalar numbers
 * including `NaN` so multi-overload dispatch never misroutes scalar `NaN` into array branches.
 */
export function isVectorOrInstance(value: unknown, ctor: new () => JStatInstance): boolean {
  return isArray(value) || isJStatInstance(value, ctor);
}

/**
 * Normalizes a grouped matrix (`number[][]`, `jStat([[...], [...]])`, or `[jStat([...]), ...]`)
 * into a plain 2D array of group vectors.
 */
export function normalizeGroupMatrix(
  value: unknown,
  ctor: new () => JStatInstance
): ReadonlyMatrix {
  if (isJStatInstance(value, ctor)) {
    return toRowMatrix(value);
  }
  const rows = value as readonly unknown[];
  const out: ReadonlyVector[] = [];
  for (let i = 0; i < rows.length; i += 1) {
    out.push(toPlainVector(rows[i], ctor));
  }
  return out;
}

/**
 * Normalizes variadic or nested ANOVA group arguments into a plain 2D `ReadonlyMatrix`.
 */
export function normalizeAnovaArgs(
  args: readonly unknown[],
  ctor: new () => JStatInstance
): ReadonlyMatrix {
  if (args.length === 1) {
    const first = args[0];
    if (isJStatInstance(first, ctor)) {
      return toRowMatrix(first);
    }
    if (
      isArray(first) &&
      (first.length === 0 || isArray(first[0]) || isJStatInstance(first[0], ctor))
    ) {
      return normalizeGroupMatrix(first, ctor);
    }
  }
  return normalizeGroupMatrix(args, ctor);
}

/**
 * Normalizes column-matrix or vector regression inputs (`ssr`, `sse`, `sst`) so 1-row `jStat`
 * vectors (`[[v0, v1, ...]]`) unwrap to 1D vectors while multi-row `n x 1` `jStat` matrices
 * remain 2D column matrices.
 */
export function toColumnOrVectorData(
  value: ReadonlyMatrix | ReadonlyVector | JStatInstance,
  ctor: new () => JStatInstance
): ReadonlyMatrix | ReadonlyVector {
  if (isJStatInstance(value, ctor)) {
    if (value.length === 0) {
      return [];
    }
    return value.length === 1 ? value[0] : toRowMatrix(value);
  }
  return value;
}

/**
 * Normalizes `yAverage` arguments (`number`, `[mean]`, or runtime `JStatInstance`) for `ssr`/`sst`.
 */
export function toScalarOrVectorArg(
  value: number | ReadonlyVector,
  ctor: new () => JStatInstance
): number | ReadonlyVector {
  return isJStatInstance(value, ctor) ? toPlainVector(value, ctor) : value;
}
