import type { Rng } from '../../types.ts';
import { erfc, erfcinv } from '../../special/erf.ts';
import { randg, randn } from '../../special/samplers.ts';

const HALF_LN_2PI = 0.5 * Math.log(2 * Math.PI);

/** Pure continuous normal distribution namespace contract. */
export interface NormalDistribution {
  readonly pdf: (x: number, mean: number, std: number) => number;
  readonly cdf: (x: number, mean: number, std: number) => number;
  readonly sf: (x: number, mean: number, std: number) => number;
  readonly logpdf: (x: number, mean: number, std: number) => number;
  readonly inv: (p: number, mean: number, std: number) => number;
  readonly mean: (mean: number, std?: number) => number;
  readonly median: (mean: number, std?: number) => number;
  readonly mode: (mean: number, std?: number) => number;
  readonly sample: (mean: number, std: number, rng: Rng) => number;
  readonly variance: (mean: number, std: number) => number;
}

/** Pure continuous lognormal distribution namespace contract. */
export interface LognormalDistribution {
  readonly pdf: (x: number, mu: number, sigma: number) => number;
  readonly cdf: (x: number, mu: number, sigma: number) => number;
  readonly sf: (x: number, mu: number, sigma: number) => number;
  readonly logpdf: (x: number, mu: number, sigma: number) => number;
  readonly inv: (p: number, mu: number, sigma: number) => number;
  readonly mean: (mu: number, sigma: number) => number;
  readonly median: (mu: number, sigma?: number) => number;
  readonly mode: (mu: number, sigma: number) => number;
  readonly sample: (mu: number, sigma: number, rng: Rng) => number;
  readonly variance: (mu: number, sigma: number) => number;
}

/** Pure continuous Cauchy distribution namespace contract. */
export interface CauchyDistribution {
  readonly pdf: (x: number, local: number, scale: number) => number;
  readonly cdf: (x: number, local: number, scale: number) => number;
  readonly sf: (x: number, local: number, scale: number) => number;
  readonly logpdf: (x: number, local: number, scale: number) => number;
  readonly inv: (p: number, local: number, scale: number) => number;
  readonly median: (local: number, scale?: number) => number;
  readonly mode: (local: number, scale?: number) => number;
  readonly sample: (local: number, scale: number, rng: Rng) => number;
}

function normalPdf(x: number, mean: number, std: number): number {
  return Math.exp(
    -0.5 * Math.log(2 * Math.PI) - Math.log(std) - Math.pow(x - mean, 2) / (2 * std * std)
  );
}

/**
 * Evaluates the normal CDF `Phi((x - mean) / std)`.
 * Exported directly for downstream pure-core callers (`noncentralt`, `tukey`, `hypothesis`).
 */
export function normalCdf(x: number, mean: number, std: number): number {
  return 0.5 * erfc(-(x - mean) / Math.sqrt(2 * std * std));
}

function normalSf(x: number, mean: number, std: number): number {
  if (!(std > 0) || Number.isNaN(x) || Number.isNaN(mean)) {
    return NaN;
  }
  const diff = x - mean;
  const z =
    Number.isFinite(x) && Number.isFinite(mean) && !Number.isFinite(diff)
      ? x / std - mean / std
      : diff / std;
  return 0.5 * erfc(z / Math.SQRT2);
}

function normalLogpdf(x: number, mean: number, std: number): number {
  if (!(std > 0) || Number.isNaN(x) || Number.isNaN(mean)) {
    return NaN;
  }
  const diff = x - mean;
  const z =
    Number.isFinite(x) && Number.isFinite(mean) && !Number.isFinite(diff)
      ? x / std - mean / std
      : diff / std;
  return -HALF_LN_2PI - Math.log(std) - 0.5 * z * z;
}

/**
 * Evaluates the normal quantile function `mean + std * Phi^-1(p)`.
 * Exported directly for downstream pure-core callers (`hypothesis`).
 */
export function normalInv(p: number, mean: number, std: number): number {
  return -1.4142135623730951 * std * erfcinv(2 * p) + mean;
}

function normalMean(mean: number): number {
  return mean;
}

function normalMedian(mean: number): number {
  return mean;
}

function normalMode(mean: number): number {
  return mean;
}

function normalSample(mean: number, std: number, rng: Rng): number {
  return randn(rng) * std + mean;
}

function normalVariance(mean: number, std: number): number {
  return std * std;
}

function lognormalPdf(x: number, mu: number, sigma: number): number {
  if (x <= 0) {
    return 0;
  }
  return Math.exp(
    -Math.log(x) -
      0.5 * Math.log(2 * Math.PI) -
      Math.log(sigma) -
      Math.pow(Math.log(x) - mu, 2) / (2 * sigma * sigma)
  );
}

function lognormalCdf(x: number, mu: number, sigma: number): number {
  if (x <= 0) {
    return 0;
  }
  return 0.5 * erfc(-(Math.log(x) - mu) / Math.sqrt(2 * sigma * sigma));
}

function lognormalSf(x: number, mu: number, sigma: number): number {
  if (!(sigma > 0) || Number.isNaN(x) || Number.isNaN(mu)) {
    return NaN;
  }
  if (x <= 0) {
    return 1;
  }
  const z = (Math.log(x) - mu) / sigma;
  return 0.5 * erfc(z / Math.SQRT2);
}

function lognormalLogpdf(x: number, mu: number, sigma: number): number {
  if (!(sigma > 0) || Number.isNaN(x) || Number.isNaN(mu)) {
    return NaN;
  }
  if (x <= 0) {
    return -Infinity;
  }
  if (x === Infinity && Number.isFinite(mu) && Number.isFinite(sigma)) {
    return -Infinity;
  }
  const lx = Math.log(x);
  const z = (lx - mu) / sigma;
  return -lx - HALF_LN_2PI - Math.log(sigma) - 0.5 * z * z;
}

function lognormalInv(p: number, mu: number, sigma: number): number {
  return Math.exp(-1.4142135623730951 * sigma * erfcinv(2 * p) + mu);
}

function lognormalMean(mu: number, sigma: number): number {
  return Math.exp(mu + (sigma * sigma) / 2);
}

function lognormalMedian(mu: number): number {
  return Math.exp(mu);
}

function lognormalMode(mu: number, sigma: number): number {
  return Math.exp(mu - sigma * sigma);
}

function lognormalSample(mu: number, sigma: number, rng: Rng): number {
  return Math.exp(randn(rng) * sigma + mu);
}

function lognormalVariance(mu: number, sigma: number): number {
  return (Math.exp(sigma * sigma) - 1) * Math.exp(2 * mu + sigma * sigma);
}

function cauchyPdf(x: number, local: number, scale: number): number {
  if (scale < 0) {
    return 0;
  }
  return scale / (Math.pow(x - local, 2) + Math.pow(scale, 2)) / Math.PI;
}

function cauchyCdf(x: number, local: number, scale: number): number {
  const z = (x - local) / scale;
  if (z < -1) {
    return Math.atan(-1 / z) / Math.PI;
  }
  if (z > 1) {
    return 1 - Math.atan(1 / z) / Math.PI;
  }
  return Math.atan(z) / Math.PI + 0.5;
}

function cauchySf(x: number, local: number, scale: number): number {
  if (!(scale > 0) || Number.isNaN(x) || Number.isNaN(local)) {
    return NaN;
  }
  const diff = x - local;
  const z =
    Number.isFinite(x) && Number.isFinite(local) && !Number.isFinite(diff)
      ? x / scale - local / scale
      : diff / scale;
  if (z > 1) {
    if (!Number.isFinite(z)) {
      if (!Number.isFinite(x)) {
        return 0;
      }
      const invZ = Number.isFinite(diff) ? scale / diff : (scale / (0.5 * x - 0.5 * local)) * 0.5;
      return Math.atan(invZ) / Math.PI;
    }
    return Math.atan(1 / z) / Math.PI;
  }
  if (z < -1) {
    return 1 - Math.atan(-1 / z) / Math.PI;
  }
  return 0.5 - Math.atan(z) / Math.PI;
}

function cauchyLogpdf(x: number, local: number, scale: number): number {
  if (!(scale > 0) || Number.isNaN(x) || Number.isNaN(local)) {
    return NaN;
  }
  const diff = x - local;
  const z =
    Number.isFinite(x) && Number.isFinite(local) && !Number.isFinite(diff)
      ? Math.abs(x / scale - local / scale)
      : Math.abs(diff) / scale;
  if (Number.isNaN(z)) {
    return NaN;
  }
  const logNorm = -Math.log(Math.PI) - Math.log(scale);
  if (!Number.isFinite(z)) {
    if (!Number.isFinite(x)) {
      return -Infinity;
    }
    const logZ = Number.isFinite(diff)
      ? Math.log(Math.abs(diff)) - Math.log(scale)
      : Math.log(Math.abs(0.5 * x - 0.5 * local)) + Math.LN2 - Math.log(scale);
    return logNorm - 2 * logZ;
  }
  if (z > 1e8) {
    const invZ = 1 / z;
    return logNorm - 2 * Math.log(z) - Math.log1p(invZ * invZ);
  }
  return logNorm - Math.log1p(z * z);
}

function cauchyInv(p: number, local: number, scale: number): number {
  if (p === 0.5) {
    return local;
  }
  if (p < 0.25) {
    return local - scale / Math.tan(Math.PI * p);
  }
  if (p > 0.75) {
    return local + scale / Math.tan(Math.PI * (1 - p));
  }
  return local + scale * Math.tan(Math.PI * (p - 0.5));
}

function cauchyMedian(local: number): number {
  return local;
}

function cauchyMode(local: number): number {
  return local;
}

function cauchySample(local: number, scale: number, rng: Rng): number {
  return randn(rng) * Math.sqrt(1 / (2 * randg(0.5, rng))) * scale + local;
}

/**
 * Pure normal continuous distribution
 * (`pdf`, `cdf`, `sf`, `logpdf`, `inv`, `mean`, `median`, `mode`, `sample`, `variance`).
 */
export const normal: NormalDistribution = {
  pdf: normalPdf,
  cdf: normalCdf,
  sf: normalSf,
  logpdf: normalLogpdf,
  inv: normalInv,
  mean: normalMean,
  median: normalMedian,
  mode: normalMode,
  sample: normalSample,
  variance: normalVariance,
};

/**
 * Pure lognormal continuous distribution
 * (`pdf`, `cdf`, `sf`, `logpdf`, `inv`, `mean`, `median`, `mode`, `sample`, `variance`).
 */
export const lognormal: LognormalDistribution = {
  pdf: lognormalPdf,
  cdf: lognormalCdf,
  sf: lognormalSf,
  logpdf: lognormalLogpdf,
  inv: lognormalInv,
  mean: lognormalMean,
  median: lognormalMedian,
  mode: lognormalMode,
  sample: lognormalSample,
  variance: lognormalVariance,
};

/**
 * Pure Cauchy continuous distribution
 * (`pdf`, `cdf`, `sf`, `logpdf`, `inv`, `median`, `mode`, `sample`).
 */
export const cauchy: CauchyDistribution = {
  pdf: cauchyPdf,
  cdf: cauchyCdf,
  sf: cauchySf,
  logpdf: cauchyLogpdf,
  inv: cauchyInv,
  median: cauchyMedian,
  mode: cauchyMode,
  sample: cauchySample,
};
