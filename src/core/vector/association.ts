import type { ReadonlyVector } from '../types.ts';
import { mean } from './aggregate.ts';
import { stdev } from './dispersion.ts';
import { rank } from './order.ts';

/**
 * Returns the sample covariance `sum((arr1[i] - mean(arr1)) * (arr2[i] - mean(arr2))) / (n - 1)`.
 */
export function covariance(arr1: ReadonlyVector, arr2: ReadonlyVector): number {
  const len = arr1.length;
  if (len !== arr2.length) {
    return NaN;
  }
  const u = mean(arr1);
  const v = mean(arr2);
  let total = 0;
  for (let i = len - 1; i >= 0; i -= 1) {
    total += (arr1[i] - u) * (arr2[i] - v);
  }
  return total / (len - 1);
}

/**
 * Returns Pearson's correlation coefficient between two numeric vectors using sample `stdev`.
 */
export function corrcoeff(arr1: ReadonlyVector, arr2: ReadonlyVector): number {
  return covariance(arr1, arr2) / stdev(arr1, true) / stdev(arr2, true);
}

/**
 * Returns Spearman's rank correlation coefficient (`corrcoeff(rank(arr1), rank(arr2))`).
 */
export function spearmancoeff(arr1: ReadonlyVector, arr2: ReadonlyVector): number {
  return corrcoeff(rank(arr1), rank(arr2));
}
