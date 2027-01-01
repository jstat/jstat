import type { PercentileOfScoreKind, ReadonlyVector, Vector } from '../types.ts';
import { max, min } from './aggregate.ts';

function ascNum(a: number, b: number): number {
  return a - b;
}

function sortNumbers(arr: ReadonlyVector): Vector {
  const sorted = arr.slice();
  sorted.sort(ascNum);
  return sorted;
}

function clip(arg: number, low: number, high: number): number {
  return Math.max(low, Math.min(arg, high));
}

function compareRankValues(a: number | string, b: number | string): number {
  if (typeof a === 'number' && typeof b === 'number') {
    return a - b;
  }
  if (typeof a === 'string' && typeof b === 'string') {
    return a < b ? -1 : a > b ? 1 : 0;
  }
  return typeof a === 'number' ? -1 : 1;
}

/**
 * Returns the median of a numeric vector without mutating the input (`[] -> NaN`).
 */
export function median(arr: ReadonlyVector): number {
  const arrlen = arr.length;
  if (arrlen === 0) {
    return NaN;
  }
  const sorted = sortNumbers(arr);
  const mid = Math.floor(arrlen / 2);
  return arrlen % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

/**
 * Returns the median absolute deviation from `median(arr)` (`[] -> NaN`).
 */
export function meddev(arr: ReadonlyVector): number {
  const med = median(arr);
  const absDevs: Vector = [];
  for (let i = arr.length - 1; i >= 0; i -= 1) {
    absDevs.push(Math.abs(arr[i] - med));
  }
  return median(absDevs);
}

/**
 * Returns the modal value of a numeric vector, a sorted array of tied modes, or `undefined`
 * for an empty array without mutating the input.
 */
export function mode(arr: ReadonlyVector): number | Vector | undefined {
  const arrLen = arr.length;
  if (arrLen === 0) {
    return undefined;
  }
  const sorted = sortNumbers(arr);
  const modeArr: Vector = [];
  let count = 1;
  let maxCount = 0;

  for (let i = 0; i < arrLen; i += 1) {
    if (i + 1 < arrLen && sorted[i] === sorted[i + 1]) {
      count += 1;
    } else {
      if (count > maxCount) {
        modeArr.splice(0, modeArr.length, sorted[i]);
        maxCount = count;
      } else if (count === maxCount) {
        modeArr.push(sorted[i]);
      }
      count = 1;
    }
  }

  return modeArr.length === 1 ? modeArr[0] : modeArr;
}

/**
 * Returns unique values in first-seen order using `Set<T>` so distinct types and
 * `Object.prototype` property names never collide (REQ-026).
 */
export function unique<T>(arr: readonly T[]): T[] {
  const seen = new Set<T>();
  const result: T[] = [];
  for (let i = 0; i < arr.length; i += 1) {
    const value = arr[i];
    if (!seen.has(value)) {
      seen.add(value);
      result.push(value);
    }
  }
  return result;
}

/**
 * Returns 1-based average ranks using `Map<T, number>` so `Object.prototype` keys work cleanly
 * while numeric inputs sort numerically via `(a, b) => a - b` (REQ-026).
 */
export function rank<T extends number | string>(arr: readonly T[]): number[] {
  const len = arr.length;
  const distinctValues: T[] = [];
  const valueCounts = new Map<T, number>();

  for (let i = 0; i < len; i += 1) {
    const value = arr[i];
    const existing = valueCounts.get(value);
    if (existing !== undefined) {
      valueCounts.set(value, existing + 1);
    } else {
      valueCounts.set(value, 1);
      distinctValues.push(value);
    }
  }

  distinctValues.sort(compareRankValues);

  const valueRanks = new Map<T, number>();
  let currentRank = 1;
  for (let i = 0; i < distinctValues.length; i += 1) {
    const value = distinctValues[i];
    const count = valueCounts.get(value) ?? 0;
    const first = currentRank;
    const last = currentRank + count - 1;
    valueRanks.set(value, (first + last) / 2);
    currentRank += count;
  }

  const ranks: number[] = [];
  for (let i = 0; i < len; i += 1) {
    ranks.push(valueRanks.get(arr[i]) ?? NaN);
  }
  return ranks;
}

/**
 * Returns `[Q1, Q2, Q3]` quartiles matching 1.x indexing without mutating the input.
 * Positions whose 1.x index is negative (`arr.length < 2`) return `undefined`.
 */
export function quartiles(
  arr: ReadonlyVector
): [number | undefined, number | undefined, number | undefined] {
  const arrlen = arr.length;
  if (arrlen === 0) {
    return [undefined, undefined, undefined];
  }
  const sorted = sortNumbers(arr);
  const q1Idx = Math.round(arrlen / 4) - 1;
  const q2Idx = Math.round(arrlen / 2) - 1;
  const q3Idx = Math.round((arrlen * 3) / 4) - 1;
  return [q1Idx >= 0 ? sorted[q1Idx] : undefined, sorted[q2Idx], sorted[q3Idx]];
}

/**
 * Computes SciPy-compatible quantiles with default `alphap = 3 / 8` and `betap = 3 / 8`.
 * Returns `[]` for an empty `quantilesArray` without mutating inputs (REQ-024).
 */
export function quantiles(
  arr: ReadonlyVector,
  quantilesArray: ReadonlyVector,
  alphap = 3 / 8,
  betap = 3 / 8
): Vector {
  const sorted = sortNumbers(arr);
  const quantileVals: Vector = [];
  const n = arr.length;

  for (let i = 0; i < quantilesArray.length; i += 1) {
    const p = quantilesArray[i];
    if (n === 1) {
      quantileVals.push(Number.isNaN(p) ? NaN : sorted[0]);
      continue;
    }
    const m = alphap + p * (1 - alphap - betap);
    const aleph = n * p + m;
    const k = Math.floor(clip(aleph, 1, n - 1));
    const gamma = clip(aleph - k, 0, 1);
    quantileVals.push((1 - gamma) * sorted[k - 1] + gamma * sorted[k]);
  }

  return quantileVals;
}

/**
 * Returns the `k`-th percentile (`k` in `[0, 1]`) with optional exclusive endpoint ranking.
 * Clamps out-of-range ranks to array min/max and interpolates all interior intervals including
 * the top interval `(n - 1, n)` without mutating the input (REQ-025 / ADR-004 / ADR-005).
 */
export function percentile(arr: ReadonlyVector, k: number, exclusive = false): number | undefined {
  const n = arr.length;
  if (n === 0) {
    return undefined;
  }
  const sorted = sortNumbers(arr);
  const realIndex = k * (n + (exclusive ? 1 : -1)) + (exclusive ? 0 : 1);
  if (Number.isNaN(realIndex)) {
    return NaN;
  }
  if (realIndex <= 1) {
    return sorted[0];
  }
  if (realIndex >= n) {
    return sorted[n - 1];
  }
  const index = Math.floor(realIndex);
  const frac = realIndex - index;
  if (frac === 0) {
    return sorted[index - 1];
  }
  return sorted[index - 1] + frac * (sorted[index] - sorted[index - 1]);
}

/**
 * Returns the fraction of elements in `arr` strictly less than (`'strict'`) or less than or
 * equal to (`'weak'`, default) `score` (`[] -> NaN`).
 */
export function percentileOfScore(
  arr: ReadonlyVector,
  score: number,
  kind: PercentileOfScoreKind = 'weak'
): number {
  const len = arr.length;
  const strict = kind === 'strict';
  let counter = 0;

  for (let i = 0; i < len; i += 1) {
    const value = arr[i];
    if ((strict && value < score) || (!strict && value <= score)) {
      counter += 1;
    }
  }

  return counter / len;
}

/**
 * Returns equal-width histogram bin counts across `[min(arr), max(arr)]` with default `binCnt = 4`.
 */
export function histogram(arr: ReadonlyVector, binCnt?: number): Vector {
  const count = binCnt || 4;
  const len = arr.length;
  const first = min(arr);
  const last = max(arr);
  const binCounts = new Map<number, number>();

  if (first !== undefined && last !== undefined) {
    const binWidth = (last - first) / count;
    for (let i = 0; i < len; i += 1) {
      const binIdx = Math.min(Math.floor((arr[i] - first) / binWidth), count - 1);
      if (binIdx >= 0 && binIdx < count) {
        binCounts.set(binIdx, (binCounts.get(binIdx) ?? 0) + 1);
      }
    }
  }

  const bins: Vector = [];
  for (let i = 0; i < count; i += 1) {
    bins.push(binCounts.get(i) ?? 0);
  }
  return bins;
}
