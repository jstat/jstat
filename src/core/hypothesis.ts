import type { ReadonlyMatrix, ReadonlyVector } from './types.ts';
import { isArray } from './utils.ts';
import { mean } from './vector/aggregate.ts';
import { pooledstdev, stdev } from './vector/dispersion.ts';
import {
  normalCdf,
  normalInv,
} from './distributions/continuous-location/normal-lognormal-cauchy.ts';
import {
  studenttCdf,
  studenttInv,
  studenttSf,
} from './distributions/continuous-location/laplace-studentt-noncentralt.ts';
import { centralFCdf } from './distributions/continuous-gamma/exponential-weibull-centralf.ts';
import { tukeyCdf } from './distributions/continuous-bounded/tukey.ts';

/** Pairwise comparison result `[[groupIndexA, groupIndexB], pValue]` from `tukeyhsd()`. */
export type TukeyHsdPairResult = [[number, number], number];

type TwoSampleStats = {
  readonly meanDiff: number;
  readonly var1: number;
  readonly var2: number;
  readonly bothConstant: boolean;
  readonly equalConstantMeans: boolean;
};

function isZScoreArrayArgs(
  args:
    | readonly [value: number, mean: number, sd: number]
    | readonly [value: number, array: ReadonlyVector, flag?: boolean]
): args is readonly [value: number, array: ReadonlyVector, flag?: boolean] {
  return isArray(args[1]);
}

function isZTestArrayArgs(
  args:
    | readonly [zscore: number, sides?: number]
    | readonly [value: number, mean: number, sd: number, sides?: number]
    | readonly [value: number, array: ReadonlyVector, sides?: number, flag?: boolean]
): args is readonly [value: number, array: ReadonlyVector, sides?: number, flag?: boolean] {
  return isArray(args[1]);
}

function isTTestArrayArgs(
  args:
    | readonly [tscore: number, n: number, sides?: number]
    | readonly [value: number, array: ReadonlyVector, sides?: number]
    | readonly [value: number, mean: number, sd: number, n: number, sides?: number]
): args is readonly [value: number, array: ReadonlyVector, sides?: number] {
  return isArray(args[1]);
}

function isAnovaFTestScoreArgs(
  args:
    | readonly [fscore: number, df1: number, df2: number]
    | readonly [groups: ReadonlyMatrix]
    | readonly ReadonlyVector[]
): args is readonly [fscore: number, df1: number, df2: number] {
  return typeof args[0] === 'number';
}

function isSingleMatrixArg(
  args: readonly [groups: ReadonlyMatrix] | readonly ReadonlyVector[]
): args is readonly [groups: ReadonlyMatrix] {
  if (args.length !== 1) {
    return false;
  }
  const first = args[0];
  return isArray(first) && (first.length === 0 || isArray(first[0]));
}

function normalizeAnovaGroups(
  args: readonly [groups: ReadonlyMatrix] | readonly ReadonlyVector[]
): ReadonlyMatrix {
  return isSingleMatrixArg(args) ? args[0] : args;
}

function constantGroupValue(group: ReadonlyVector): number | undefined {
  if (group.length === 0) {
    return undefined;
  }
  const first = group[0];
  if (!Number.isFinite(first)) {
    return undefined;
  }
  for (let i = 1; i < group.length; i += 1) {
    if (group[i] !== first) {
      return undefined;
    }
  }
  return first;
}

function anovaFScoreFromGroups(groups: ReadonlyMatrix): number {
  const groupCount = groups.length;
  const sample: number[] = [];
  for (let i = 0; i < groupCount; i += 1) {
    const group = groups[i];
    for (let j = 0; j < group.length; j += 1) {
      sample.push(group[j]);
    }
  }
  const grandConst = constantGroupValue(sample);
  const grandMean = grandConst === undefined ? mean(sample) : grandConst;

  let expVar = 0;
  let unexpVar = 0;
  for (let i = 0; i < groupCount; i += 1) {
    const group = groups[i];
    const groupConst = constantGroupValue(group);
    const groupMean = groupConst === undefined ? mean(group) : groupConst;
    expVar += group.length * Math.pow(groupMean - grandMean, 2);
    if (groupConst === undefined) {
      for (let j = 0; j < group.length; j += 1) {
        unexpVar += Math.pow(group[j] - groupMean, 2);
      }
    }
  }
  expVar /= groupCount - 1;
  unexpVar /= sample.length - groupCount;
  return expVar / unexpVar;
}

function differenceOfProportionsZ(p1: number, n1: number, p2: number, n2: number): number {
  if (p1 > 1 || p2 > 1 || p1 <= 0 || p2 <= 0) {
    throw new Error('Proportions should be greater than 0 and less than 1');
  }
  const pooled = (p1 * n1 + p2 * n2) / (n1 + n2);
  const se = Math.sqrt(pooled * (1 - pooled) * (1 / n1 + 1 / n2));
  return (p1 - p2) / se;
}

function isWelchDofArrayArgs(
  args:
    | readonly [array1: ReadonlyVector, array2: ReadonlyVector]
    | readonly [s1: number, n1: number, s2: number, n2: number]
): args is readonly [array1: ReadonlyVector, array2: ReadonlyVector] {
  return args.length === 2 && isArray(args[0]) && isArray(args[1]);
}

function twoSampleStats(
  array1: ReadonlyVector,
  array2: ReadonlyVector
): TwoSampleStats | undefined {
  const n1 = array1.length;
  const n2 = array2.length;
  if (n1 < 2 || n2 < 2) {
    return undefined;
  }

  let min1 = array1[0];
  let max1 = min1;
  if (!Number.isFinite(min1)) {
    return undefined;
  }
  for (let i = 1; i < n1; i += 1) {
    const v = array1[i];
    if (!Number.isFinite(v)) {
      return undefined;
    }
    if (v < min1) {
      min1 = v;
    } else if (v > max1) {
      max1 = v;
    }
  }

  let min2 = array2[0];
  let max2 = min2;
  if (!Number.isFinite(min2)) {
    return undefined;
  }
  for (let i = 1; i < n2; i += 1) {
    const v = array2[i];
    if (!Number.isFinite(v)) {
      return undefined;
    }
    if (v < min2) {
      min2 = v;
    } else if (v > max2) {
      max2 = v;
    }
  }

  if (min1 === max1 && min2 === max2) {
    return { meanDiff: 0, var1: 0, var2: 0, bothConstant: true, equalConstantMeans: min1 === min2 };
  }

  const maxSpan = Math.max(max1 - min1, max2 - min2);
  const step = Math.pow(2, 512);
  const scaleSteps = maxSpan < 1e-250 ? 2 : maxSpan < 1e-100 ? 1 : 0;
  const anchor1 = min1 > 0 ? min1 : max1 < 0 ? max1 : 0;
  const anchor2 = min2 > 0 ? min2 : max2 < 0 ? max2 : 0;

  let barDelta1 = 0;
  let var1 = 0;
  if (min1 !== max1) {
    let sum1 = 0;
    for (let i = 0; i < n1; i += 1) {
      const raw = array1[i] - anchor1;
      sum1 += scaleSteps === 0 ? raw : scaleSteps === 1 ? raw * step : raw * step * step;
    }
    barDelta1 = sum1 / n1;
    let sumSq1 = 0;
    for (let i = 0; i < n1; i += 1) {
      const raw = array1[i] - anchor1;
      const d = scaleSteps === 0 ? raw : scaleSteps === 1 ? raw * step : raw * step * step;
      const diff = d - barDelta1;
      sumSq1 += diff * diff;
    }
    var1 = sumSq1 / (n1 - 1);
  }

  let barDelta2 = 0;
  let var2 = 0;
  if (min2 !== max2) {
    let sum2 = 0;
    for (let i = 0; i < n2; i += 1) {
      const raw = array2[i] - anchor2;
      sum2 += scaleSteps === 0 ? raw : scaleSteps === 1 ? raw * step : raw * step * step;
    }
    barDelta2 = sum2 / n2;
    let sumSq2 = 0;
    for (let i = 0; i < n2; i += 1) {
      const raw = array2[i] - anchor2;
      const d = scaleSteps === 0 ? raw : scaleSteps === 1 ? raw * step : raw * step * step;
      const diff = d - barDelta2;
      sumSq2 += diff * diff;
    }
    var2 = sumSq2 / (n2 - 1);
  }

  if (
    !Number.isFinite(barDelta1) ||
    !Number.isFinite(barDelta2) ||
    !Number.isFinite(var1) ||
    !Number.isFinite(var2) ||
    var1 < 0 ||
    var2 < 0
  ) {
    return undefined;
  }

  const rawAnchorDiff = anchor1 - anchor2;
  const anchorDiff =
    scaleSteps === 0
      ? rawAnchorDiff
      : scaleSteps === 1
        ? rawAnchorDiff * step
        : rawAnchorDiff * step * step;
  const meanDiff = anchorDiff + (barDelta1 - barDelta2);
  if (Number.isNaN(meanDiff)) {
    return undefined;
  }
  return { meanDiff, var1, var2, bothConstant: false, equalConstantMeans: false };
}

function welchDofFromRatios(r1: number, n1: number, r2: number, n2: number): number {
  const v1 = r1 / n1;
  const v2 = r2 / n2;
  const sumV = v1 + v2;
  return (sumV * sumV) / ((v1 * v1) / (n1 - 1) + (v2 * v2) / (n2 - 1));
}

/**
 * Computes the signed z-score `(value - mean) / sd` from explicit parameters or from a data vector.
 * When given an array, `flag === true` uses the sample standard deviation; otherwise population `stdev`.
 */
export function zscore(
  ...args:
    | readonly [value: number, mean: number, sd: number]
    | readonly [value: number, array: ReadonlyVector, flag?: boolean]
): number {
  if (isZScoreArrayArgs(args)) {
    return (args[0] - mean(args[1])) / stdev(args[1], args[2]);
  }
  return (args[0] - args[1]) / args[2];
}

/**
 * Computes the p-value of a one-sided (`sides === 1`) or two-sided (default) z-test from
 * `(zscore, sides?)`, `(value, mean, sd, sides?)`, or `(value, array, sides?, flag?)`.
 */
export function ztest(
  ...args:
    | readonly [zscore: number, sides?: number]
    | readonly [value: number, mean: number, sd: number, sides?: number]
    | readonly [value: number, array: ReadonlyVector, sides?: number, flag?: boolean]
): number {
  let z: number;
  let sides: number | undefined;
  if (isZTestArrayArgs(args)) {
    z = zscore(args[0], args[1], args[3]);
    sides = args[2];
  } else if (args.length === 3 || args.length === 4) {
    z = zscore(args[0], args[1], args[2]);
    sides = args[3];
  } else {
    z = args[0];
    sides = args[1];
  }
  const p = normalCdf(-Math.abs(z), 0, 1);
  return sides === 1 ? p : 2 * p;
}

/**
 * Computes the signed t-score `(value - mean) / (sd / Math.sqrt(n))` from explicit parameters
 * or from a data vector (using sample standard deviation `stdev(array, true)`).
 */
export function tscore(
  ...args:
    | readonly [value: number, mean: number, sd: number, n: number]
    | readonly [value: number, array: ReadonlyVector]
): number {
  if (args.length === 4) {
    return (args[0] - args[1]) / (args[2] / Math.sqrt(args[3]));
  }
  return (args[0] - mean(args[1])) / (stdev(args[1], true) / Math.sqrt(args[1].length));
}

/**
 * Computes the p-value of a one-sided (`sides === 1`) or two-sided (default) Student's t-test
 * from `(tscore, n, sides?)`, `(value, array, sides?)`, or `(value, mean, sd, n, sides?)`
 * with `df = n - 1`.
 */
export function ttest(
  ...args:
    | readonly [tscore: number, n: number, sides?: number]
    | readonly [value: number, array: ReadonlyVector, sides?: number]
    | readonly [value: number, mean: number, sd: number, n: number, sides?: number]
): number {
  let t: number;
  let df: number;
  let sides: number | undefined;
  if (isTTestArrayArgs(args)) {
    t = Math.abs(tscore(args[0], args[1]));
    df = args[1].length - 1;
    sides = args[2];
  } else if (args.length === 4 || args.length === 5) {
    t = Math.abs(tscore(args[0], args[1], args[2], args[3]));
    df = args[3] - 1;
    sides = args[4];
  } else {
    t = Math.abs(args[0]);
    df = args[1] - 1;
    sides = args[2];
  }
  const p = studenttCdf(-t, df);
  return sides === 1 ? p : 2 * p;
}

/**
 * Computes the one-way ANOVA F-statistic for variadic group vectors or a single nested matrix of groups.
 */
export function anovafscore(
  ...args: readonly [groups: ReadonlyMatrix] | readonly ReadonlyVector[]
): number {
  return anovaFScoreFromGroups(normalizeAnovaGroups(args));
}

/**
 * Computes the upper-tail p-value of a one-way ANOVA F-test from `(fscore, df1, df2)`,
 * variadic group vectors, or a single nested matrix of groups.
 */
export function anovaftest(
  ...args:
    | readonly [fscore: number, df1: number, df2: number]
    | readonly [groups: ReadonlyMatrix]
    | readonly ReadonlyVector[]
): number {
  if (isAnovaFTestScoreArgs(args)) {
    return 1 - centralFCdf(args[0], args[1], args[2]);
  }
  const groups = normalizeAnovaGroups(args);
  const f = anovaFScoreFromGroups(groups);
  const df1 = groups.length - 1;
  let totalN = 0;
  for (let i = 0; i < groups.length; i += 1) {
    totalN += groups[i].length;
  }
  const df2 = totalN - df1 - 1;
  return 1 - centralFCdf(f, df1, df2);
}

/**
 * Computes the upper-tail F-test p-value `1 - centralFCdf(fscore, df1, df2)`.
 */
export function ftest(fscore: number, df1: number, df2: number): number {
  return 1 - centralFCdf(fscore, df1, df2);
}

/**
 * Computes Tukey's studentized range statistic `q` from `(mean1, mean2, n1, n2, sd)` or
 * `(array1, array2, sd)`.
 */
export function qscore(
  ...args:
    | readonly [mean1: number, mean2: number, n1: number, n2: number, sd: number]
    | readonly [array1: ReadonlyVector, array2: ReadonlyVector, sd: number]
): number {
  let mean1: number;
  let mean2: number;
  let n1: number;
  let n2: number;
  let sd: number;
  if (args.length === 5) {
    mean1 = args[0];
    mean2 = args[1];
    n1 = args[2];
    n2 = args[3];
    sd = args[4];
  } else {
    const const1 = constantGroupValue(args[0]);
    const const2 = constantGroupValue(args[1]);
    mean1 = const1 === undefined ? mean(args[0]) : const1;
    mean2 = const2 === undefined ? mean(args[1]) : const2;
    n1 = args[0].length;
    n2 = args[1].length;
    sd = args[2];
  }
  return Math.abs(mean1 - mean2) / (sd * Math.sqrt((1 / n1 + 1 / n2) / 2));
}

/**
 * Computes the upper-tail Tukey studentized range p-value `1 - tukeyCdf(q, k, n - k)` from
 * `(qscore, n, k)`, `(array1, array2, sd, n, k)`, or `(mean1, mean2, n1, n2, sd, n, k)`.
 */
export function qtest(
  ...args:
    | readonly [qscore: number, n: number, k: number]
    | readonly [array1: ReadonlyVector, array2: ReadonlyVector, sd: number, n: number, k: number]
    | readonly [
        mean1: number,
        mean2: number,
        n1: number,
        n2: number,
        sd: number,
        n: number,
        k: number,
      ]
): number {
  let q: number;
  let n: number;
  let k: number;
  if (args.length === 3) {
    q = args[0];
    n = args[1];
    k = args[2];
  } else if (args.length === 7) {
    q = qscore(args[0], args[1], args[2], args[3], args[4]);
    n = args[5];
    k = args[6];
  } else {
    q = qscore(args[0], args[1], args[2]);
    n = args[3];
    k = args[4];
  }
  if (Number.isNaN(q)) {
    return NaN;
  }
  return 1 - tukeyCdf(q, k, n - k);
}

/**
 * Performs Tukey's Honestly Significant Difference (HSD) test across all `k * (k - 1) / 2`
 * lexicographic group pairs `[[i, j], pValue]`.
 */
export function tukeyhsd(arrays: ReadonlyMatrix): TukeyHsdPairResult[] {
  const k = arrays.length;
  const means: number[] = [];
  let n = 0;
  let allConstant = k > 0;
  for (let i = 0; i < k; i += 1) {
    const group = arrays[i];
    const groupConst = constantGroupValue(group);
    if (groupConst === undefined) {
      allConstant = false;
      means.push(mean(group));
    } else {
      means.push(groupConst);
    }
    n += group.length;
  }
  const sd = allConstant ? 0 : pooledstdev(arrays);

  const results: TukeyHsdPairResult[] = [];
  for (let i = 0; i < k; i += 1) {
    for (let j = i + 1; j < k; j += 1) {
      const p = qtest(means[i], means[j], arrays[i].length, arrays[j].length, sd, n, k);
      results.push([[i, j], p]);
    }
  }
  return results;
}

/**
 * Computes a `(1 - alpha)` normal confidence interval `[low, high]` around `value` from
 * `(value, alpha, sd, n)` or `(value, alpha, array)` (using population `stdev(array)`).
 */
export function normalci(
  ...args:
    | readonly [value: number, alpha: number, sd: number, n: number]
    | readonly [value: number, alpha: number, array: ReadonlyVector]
): [number, number] {
  let change: number;
  if (args.length === 4) {
    change = Math.abs((normalInv(args[1] / 2, 0, 1) * args[2]) / Math.sqrt(args[3]));
  } else {
    change = Math.abs((normalInv(args[1] / 2, 0, 1) * stdev(args[2])) / Math.sqrt(args[2].length));
  }
  return [args[0] - change, args[0] + change];
}

/**
 * Computes a `(1 - alpha)` Student's t confidence interval `[low, high]` around `value` from
 * `(value, alpha, sd, n)` or `(value, alpha, array)` (using sample `stdev(array, true)` and `df = n - 1`).
 */
export function tci(
  ...args:
    | readonly [value: number, alpha: number, sd: number, n: number]
    | readonly [value: number, alpha: number, array: ReadonlyVector]
): [number, number] {
  let change: number;
  if (args.length === 4) {
    change = Math.abs((studenttInv(args[1] / 2, args[3] - 1) * args[2]) / Math.sqrt(args[3]));
  } else {
    change = Math.abs(
      (studenttInv(args[1] / 2, args[2].length - 1) * stdev(args[2], true)) /
        Math.sqrt(args[2].length)
    );
  }
  return [args[0] - change, args[0] + change];
}

/**
 * Returns `true` when `pvalue` is strictly less than significance level `alpha`.
 */
export function significant(pvalue: number, alpha: number): boolean {
  return pvalue < alpha;
}

/**
 * Computes the one-sided p-value for a two-sample pooled z-test of difference of proportions.
 */
export function oneSidedDifferenceOfProportions(
  p1: number,
  n1: number,
  p2: number,
  n2: number
): number {
  return ztest(differenceOfProportionsZ(p1, n1, p2, n2), 1);
}

/**
 * Computes the two-sided p-value for a two-sample pooled z-test of difference of proportions.
 */
export function twoSidedDifferenceOfProportions(
  p1: number,
  n1: number,
  p2: number,
  n2: number
): number {
  return ztest(differenceOfProportionsZ(p1, n1, p2, n2), 2);
}

/**
 * Computes the exact unrounded Welch–Satterthwaite degrees of freedom from two data vectors
 * `(array1, array2)` or from summary statistics `(s1, n1, s2, n2)` (sample standard deviations
 * and sample sizes).
 */
export function welchDof(
  ...args:
    | readonly [array1: ReadonlyVector, array2: ReadonlyVector]
    | readonly [s1: number, n1: number, s2: number, n2: number]
): number {
  if (isWelchDofArrayArgs(args)) {
    const stats = twoSampleStats(args[0], args[1]);
    if (stats === undefined || stats.bothConstant) {
      return NaN;
    }
    const maxVar = Math.max(stats.var1, stats.var2);
    if (maxVar === 0) {
      return NaN;
    }
    return welchDofFromRatios(
      stats.var1 / maxVar,
      args[0].length,
      stats.var2 / maxVar,
      args[1].length
    );
  }
  const s1 = args[0];
  const n1 = args[1];
  const s2 = args[2];
  const n2 = args[3];
  if (
    !Number.isFinite(s1) ||
    !Number.isFinite(n1) ||
    !Number.isFinite(s2) ||
    !Number.isFinite(n2) ||
    s1 < 0 ||
    s2 < 0 ||
    n1 < 2 ||
    n2 < 2
  ) {
    return NaN;
  }
  const maxS = Math.max(s1, s2);
  if (maxS === 0) {
    return NaN;
  }
  const q1 = s1 / maxS;
  const q2 = s2 / maxS;
  return welchDofFromRatios(q1 * q1, n1, q2 * q2, n2);
}

/**
 * Computes the p-value of Welch's unequal-variance two-sample t-test using exact unrounded
 * Welch–Satterthwaite degrees of freedom and cancellation-free Student's t tails.
 * `sides === 1` computes a one-sided p-value; otherwise defaults to two-sided (`sides = 2`).
 */
export function welchttest(array1: ReadonlyVector, array2: ReadonlyVector, sides?: number): number {
  const stats = twoSampleStats(array1, array2);
  if (stats === undefined) {
    return NaN;
  }
  if (stats.bothConstant) {
    return stats.equalConstantMeans ? 1 : 0;
  }
  const n1 = array1.length;
  const n2 = array2.length;
  const maxVar = Math.max(stats.var1, stats.var2);
  const df = welchDofFromRatios(stats.var1 / maxVar, n1, stats.var2 / maxVar, n2);
  const se = Math.sqrt(stats.var1 / n1 + stats.var2 / n2);
  const t = stats.meanDiff / se;
  const p = studenttSf(Math.abs(t), df);
  return sides === 1 ? p : 2 * p;
}

/**
 * Computes the p-value of a two-sample t-test for independent samples `array1` and `array2`.
 * Defaults to two-sided (`sides = 2`) Welch's unequal-variance test (`equalVar = false`);
 * pass `equalVar = true` for Student's pooled equal-variance two-sample t-test.
 */
export function ttest2(
  array1: ReadonlyVector,
  array2: ReadonlyVector,
  sides?: number,
  equalVar?: boolean
): number {
  if (equalVar !== true) {
    return welchttest(array1, array2, sides);
  }
  const stats = twoSampleStats(array1, array2);
  if (stats === undefined) {
    return NaN;
  }
  if (stats.bothConstant) {
    return stats.equalConstantMeans ? 1 : 0;
  }
  const n1 = array1.length;
  const n2 = array2.length;
  const df = n1 + n2 - 2;
  const sp2 = ((n1 - 1) * stats.var1 + (n2 - 1) * stats.var2) / df;
  const se = Math.sqrt(sp2 * (1 / n1 + 1 / n2));
  const t = stats.meanDiff / se;
  const p = studenttSf(Math.abs(t), df);
  return sides === 1 ? p : 2 * p;
}
