/**
 * Computes the IEEE-754 power-of-10 scaling radix used by `seq` across `[n, m]`.
 * Preserves bitwise `~~` (`ToInt32`) truncation so `0`, `±Infinity`, and `NaN` yield `1e17`.
 */
export function calcRdx(n: number, m: number): number {
  const val = n > m ? n : m;
  return Math.pow(10, 17 - ~~(Math.log(val > 0 ? val : -val) * Math.LOG10E));
}

/**
 * Returns `true` when `arg` is a standard JavaScript `Array`.
 */
export function isArray(arg: unknown): arg is unknown[] {
  return Array.isArray(arg);
}

/**
 * Returns `true` when `arg` is a callable function.
 */
export function isFunction(arg: unknown): arg is (...args: never[]) => unknown {
  return typeof arg === 'function';
}

/**
 * Returns `true` iff `num` is a finite `number` primitive.
 * Rejects `NaN`, `±Infinity`, numeric strings, boxed numbers, `BigInt`, booleans, and objects.
 */
export function isNumber(num: unknown): num is number {
  return typeof num === 'number' && num - num === 0;
}

function isReadonlyArray<T>(value: T | readonly T[]): value is readonly T[] {
  return Array.isArray(value);
}

/**
 * Flattens one level of nested arrays into a new flat array without mutating inputs.
 */
export function toVector<T>(arr: readonly (T | readonly T[])[]): T[] {
  const result: T[] = [];
  for (let i = 0; i < arr.length; i += 1) {
    const item = arr[i];
    if (isReadonlyArray(item)) {
      for (let j = 0; j < item.length; j += 1) {
        result.push(item[j]);
      }
    } else {
      result.push(item);
    }
  }
  return result;
}
