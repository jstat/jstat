import type { ReadonlyVector, Vector } from '../types.ts';
import { cumreduce } from '../matrix/transform.ts';

/**
 * Returns the sum of all elements in a numeric vector (`[] -> 0`).
 */
export function sum(arr: ReadonlyVector): number {
  let total = 0;
  for (let i = arr.length - 1; i >= 0; i -= 1) {
    total += arr[i];
  }
  return total;
}

/**
 * Returns the sum of squared elements in a numeric vector (`[] -> 0`).
 */
export function sumsqrd(arr: ReadonlyVector): number {
  let total = 0;
  for (let i = arr.length - 1; i >= 0; i -= 1) {
    const val = arr[i];
    total += val * val;
  }
  return total;
}

/**
 * Returns the sum of squared deviations from the arithmetic mean (`[] -> 0`).
 */
export function sumsqerr(arr: ReadonlyVector): number {
  const avg = mean(arr);
  let total = 0;
  for (let i = arr.length - 1; i >= 0; i -= 1) {
    const tmp = arr[i] - avg;
    total += tmp * tmp;
  }
  return total;
}

/**
 * Returns the sum of a row vector (`[] -> 0`), matching 1.x `jStat.sumrow`.
 */
export function sumrow(arr: ReadonlyVector): number {
  return sum(arr);
}

/**
 * Returns the product of all elements in a numeric vector (`[] -> 1`).
 */
export function product(arr: ReadonlyVector): number {
  let prod = 1;
  for (let i = arr.length - 1; i >= 0; i -= 1) {
    prod *= arr[i];
  }
  return prod;
}

/**
 * Returns the minimum element in a numeric vector, or `undefined` for an empty array.
 */
export function min(arr: ReadonlyVector): number | undefined {
  if (arr.length === 0) {
    return undefined;
  }
  let low = arr[0];
  for (let i = 1; i < arr.length; i += 1) {
    if (arr[i] < low) {
      low = arr[i];
    }
  }
  return low;
}

/**
 * Returns the maximum element in a numeric vector, or `undefined` for an empty array.
 */
export function max(arr: ReadonlyVector): number | undefined {
  if (arr.length === 0) {
    return undefined;
  }
  let high = arr[0];
  for (let i = 1; i < arr.length; i += 1) {
    if (arr[i] > high) {
      high = arr[i];
    }
  }
  return high;
}

/**
 * Returns the arithmetic mean of a numeric vector (`[] -> NaN`).
 */
export function mean(arr: ReadonlyVector): number {
  return sum(arr) / arr.length;
}

/**
 * Returns the mean squared deviation from the arithmetic mean (`[] -> NaN`).
 */
export function meansqerr(arr: ReadonlyVector): number {
  return sumsqerr(arr) / arr.length;
}

/**
 * Returns the geometric mean computed in log space (`Math.exp(mean(logs))`) using
 * compensated summation and log-extrema clamping to avoid intermediate overflow,
 * underflow, and summation drift (REQ-020).
 */
export function geomean(arr: ReadonlyVector): number {
  const logs = arr.map((x) => Math.log(x));
  const len = logs.length;
  if (len === 0) {
    return NaN;
  }

  let total = 0;
  let compensation = 0;
  let minLog = Infinity;
  let maxLog = -Infinity;
  let hasNegInf = false;
  let hasPosInf = false;

  for (let i = len - 1; i >= 0; i -= 1) {
    const val = logs[i];
    if (val !== val) {
      return NaN;
    }
    if (val === -Infinity) {
      hasNegInf = true;
      continue;
    }
    if (val === Infinity) {
      hasPosInf = true;
      continue;
    }
    if (val < minLog) {
      minLog = val;
    }
    if (val > maxLog) {
      maxLog = val;
    }
    const next = total + val;
    if (Math.abs(total) >= Math.abs(val)) {
      compensation += total - next + val;
    } else {
      compensation += val - next + total;
    }
    total = next;
  }

  if (hasNegInf && hasPosInf) {
    return NaN;
  }
  if (hasNegInf) {
    return 0;
  }
  if (hasPosInf) {
    return Infinity;
  }

  let avgLog = (total + compensation) / len;
  if (avgLog < minLog) {
    avgLog = minLog;
  } else if (avgLog > maxLog) {
    avgLog = maxLog;
  }
  return Math.exp(avgLog);
}

/**
 * Returns the cumulative sum of a numeric vector without mutating the input.
 */
export function cumsum(arr: ReadonlyVector): Vector {
  return cumreduce(arr, (a, b) => a + b) as Vector;
}

/**
 * Returns the cumulative product of a numeric vector without mutating the input.
 */
export function cumprod(arr: ReadonlyVector): Vector {
  return cumreduce(arr, (a, b) => a * b) as Vector;
}

/**
 * Returns the successive differences `[arr[1] - arr[0], ...]` (`[]` for length `<= 1`).
 */
export function diff(arr: ReadonlyVector): Vector {
  const diffs: Vector = [];
  for (let i = 1; i < arr.length; i += 1) {
    diffs.push(arr[i] - arr[i - 1]);
  }
  return diffs;
}
