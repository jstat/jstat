import type { ReadonlyMatrix, ReadonlyVector, Vector } from '../types.ts';
import { max, mean, min, sumsqerr } from './aggregate.ts';

/**
 * Returns the range `max(arr) - min(arr)` of a numeric vector (`[] -> NaN`).
 */
export function range(arr: ReadonlyVector): number {
  const high = max(arr);
  const low = min(arr);
  if (high === undefined || low === undefined) {
    return NaN;
  }
  return high - low;
}

/**
 * Returns the population variance by default, or the sample variance (Bessel's correction)
 * when `flag` is truthy.
 */
export function variance(arr: ReadonlyVector, flag?: boolean | number): number {
  return sumsqerr(arr) / (arr.length - (flag ? 1 : 0));
}

/**
 * Returns the pooled sample variance across an array of sample vectors.
 */
export function pooledvariance(arr: ReadonlyMatrix): number {
  let totalSumSqErr = 0;
  let totalCount = 0;
  for (let i = 0; i < arr.length; i += 1) {
    const samples = arr[i];
    totalSumSqErr += sumsqerr(samples);
    totalCount += samples.length;
  }
  return totalSumSqErr / (totalCount - arr.length);
}

/**
 * Returns the vector of deviations `arr[i] - mean(arr)` without mutating the input.
 */
export function deviation(arr: ReadonlyVector): Vector {
  const avg = mean(arr);
  const dev: Vector = [];
  for (let i = 0; i < arr.length; i += 1) {
    dev.push(arr[i] - avg);
  }
  return dev;
}

/**
 * Returns the population standard deviation by default, or the sample standard deviation
 * when `flag` is truthy.
 */
export function stdev(arr: ReadonlyVector, flag?: boolean | number): number {
  return Math.sqrt(variance(arr, flag));
}

/**
 * Returns the pooled sample standard deviation across an array of sample vectors.
 */
export function pooledstdev(arr: ReadonlyMatrix): number {
  return Math.sqrt(pooledvariance(arr));
}

/**
 * Returns the mean absolute deviation from the arithmetic mean (`[] -> NaN`).
 */
export function meandev(arr: ReadonlyVector): number {
  const avg = mean(arr);
  let absSum = 0;
  for (let i = 0; i < arr.length; i += 1) {
    absSum += Math.abs(arr[i] - avg);
  }
  return absSum / arr.length;
}

/**
 * Returns the coefficient of variation `stdev(arr) / mean(arr)` using population `stdev`.
 */
export function coeffvar(arr: ReadonlyVector): number {
  return stdev(arr) / mean(arr);
}

/**
 * Returns the `n`-th standardized central moment using population `stdev(arr)`.
 */
export function stanMoment(arr: ReadonlyVector, n: number): number {
  const mu = mean(arr);
  const sigma = stdev(arr);
  const len = arr.length;
  let momentSum = 0;
  for (let i = 0; i < len; i += 1) {
    momentSum += Math.pow((arr[i] - mu) / sigma, n);
  }
  return momentSum / len;
}

/**
 * Returns Pearson's moment coefficient of skewness (`stanMoment(arr, 3)`).
 */
export function skewness(arr: ReadonlyVector): number {
  return stanMoment(arr, 3);
}

/**
 * Returns Pearson's excess kurtosis (`stanMoment(arr, 4) - 3`).
 */
export function kurtosis(arr: ReadonlyVector): number {
  return stanMoment(arr, 4) - 3;
}
