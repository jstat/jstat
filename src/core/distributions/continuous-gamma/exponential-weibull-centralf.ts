import type { Rng } from '../../types.ts';
import { invokeRng } from '../../internal/invoke.ts';
import { betafn, ibeta, ibetainv } from '../../special/beta.ts';
import { gammafn } from '../../special/gamma.ts';
import { randg } from '../../special/samplers.ts';
import { binomialPdf } from '../discrete/binomial-negbin-hypgeom.ts';

/** Pure continuous exponential distribution namespace contract. */
export interface ExponentialDistribution {
  readonly pdf: (x: number, rate: number) => number;
  readonly cdf: (x: number, rate: number) => number;
  readonly inv: (p: number, rate: number) => number;
  readonly mean: (rate: number) => number;
  readonly median: (rate: number) => number;
  readonly mode: (rate?: number) => number;
  readonly sample: (rate: number, rng: Rng) => number;
  readonly variance: (rate: number) => number;
}

/** Pure continuous Weibull distribution namespace contract (scale-first parameter order). */
export interface WeibullDistribution {
  readonly pdf: (x: number, scale: number, shape: number) => number;
  readonly cdf: (x: number, scale: number, shape: number) => number;
  readonly inv: (p: number, scale: number, shape: number) => number;
  readonly mean: (scale: number, shape: number) => number;
  readonly median: (scale: number, shape: number) => number;
  readonly mode: (scale: number, shape: number) => number;
  readonly sample: (scale: number, shape: number, rng: Rng) => number;
  readonly variance: (scale: number, shape: number) => number;
}

/** Pure continuous central F distribution namespace contract. */
export interface CentralFDistribution {
  readonly pdf: (x: number, df1: number, df2: number) => number;
  readonly cdf: (x: number, df1: number, df2: number) => number;
  readonly inv: (p: number, df1: number, df2: number) => number;
  readonly mean: (df1: number, df2: number) => number | undefined;
  readonly mode: (df1: number, df2: number) => number | undefined;
  readonly sample: (df1: number, df2: number, rng: Rng) => number;
  readonly variance: (df1: number, df2: number) => number | undefined;
}

function exponentialPdf(x: number, rate: number): number {
  return x < 0 ? 0 : rate * Math.exp(-rate * x);
}

function exponentialCdf(x: number, rate: number): number {
  return x < 0 ? 0 : -Math.expm1(-rate * x);
}

function exponentialInv(p: number, rate: number): number {
  return p === 0 ? 0 : -Math.log1p(-p) / rate;
}

function exponentialMean(rate: number): number {
  return 1 / rate;
}

function exponentialMedian(rate: number): number {
  return (1 / rate) * Math.log(2);
}

function exponentialMode(): number {
  return 0;
}

function exponentialSample(rate: number, rng: Rng): number {
  return (-1 / rate) * Math.log(invokeRng(rng));
}

function exponentialVariance(rate: number): number {
  return Math.pow(rate, -2);
}

function weibullPdf(x: number, scale: number, shape: number): number {
  if (x < 0 || scale < 0 || shape < 0) {
    return 0;
  }
  return (shape / scale) * Math.pow(x / scale, shape - 1) * Math.exp(-Math.pow(x / scale, shape));
}

function weibullCdf(x: number, scale: number, shape: number): number {
  return x < 0 ? 0 : -Math.expm1(-Math.pow(x / scale, shape));
}

function weibullInv(p: number, scale: number, shape: number): number {
  return p === 0 ? 0 : scale * Math.pow(-Math.log1p(-p), 1 / shape);
}

function weibullMean(scale: number, shape: number): number {
  return scale * gammafn(1 + 1 / shape);
}

function weibullMedian(scale: number, shape: number): number {
  return scale * Math.pow(Math.log(2), 1 / shape);
}

function weibullMode(scale: number, shape: number): number {
  if (shape <= 1) {
    return 0;
  }
  return scale * Math.pow((shape - 1) / shape, 1 / shape);
}

function weibullSample(scale: number, shape: number, rng: Rng): number {
  return scale * Math.pow(-Math.log(invokeRng(rng)), 1 / shape);
}

function weibullVariance(scale: number, shape: number): number {
  return scale * scale * gammafn(1 + 2 / shape) - Math.pow(weibullMean(scale, shape), 2);
}

function centralFPdf(x: number, df1: number, df2: number): number {
  if (x < 0) {
    return 0;
  }

  if (df1 <= 2) {
    if (x === 0 && df1 < 2) {
      return Infinity;
    }
    if (x === 0 && df1 === 2) {
      return 1;
    }
    const betaVal = betafn(df1 / 2, df2 / 2);
    if (betaVal === undefined) {
      return NaN;
    }
    return (
      (1 / betaVal) *
      Math.pow(df1 / df2, df1 / 2) *
      Math.pow(x, df1 / 2 - 1) *
      Math.pow(1 + (df1 / df2) * x, -(df1 + df2) / 2)
    );
  }

  const p = (df1 * x) / (df2 + x * df1);
  const q = df2 / (df2 + x * df1);
  const f = (df1 * q) / 2;
  return f * binomialPdf((df1 - 2) / 2, (df1 + df2 - 2) / 2, p);
}

/**
 * Evaluates the central F cumulative distribution function `P(F_{df1, df2} <= x)`.
 * Exported directly as a leaf helper for downstream hypothesis testing (`ftest`, `anovaftest`).
 */
export function centralFCdf(x: number, df1: number, df2: number): number {
  if (x < 0) {
    return 0;
  }
  if (x === Infinity && df1 > 0 && df2 > 0 && Number.isFinite(df1) && Number.isFinite(df2)) {
    return 1;
  }
  const res = ibeta((df1 * x) / (df1 * x + df2), df1 / 2, df2 / 2);
  return res === false ? NaN : res;
}

function centralFInv(p: number, df1: number, df2: number): number {
  if (p <= 0.5) {
    const x = ibetainv(p, df1 / 2, df2 / 2);
    return (df2 * x) / (df1 * (1 - x));
  }
  const y = ibetainv(1 - p, df2 / 2, df1 / 2);
  return (df2 * (1 - y)) / (df1 * y);
}

function centralFMean(df1: number, df2: number): number | undefined {
  return df2 > 2 ? df2 / (df2 - 2) : undefined;
}

function centralFMode(df1: number, df2: number): number | undefined {
  return df1 > 2 ? (df2 * (df1 - 2)) / (df1 * (df2 + 2)) : undefined;
}

function centralFSample(df1: number, df2: number, rng: Rng): number {
  const x1 = randg(df1 / 2, rng) * 2;
  const x2 = randg(df2 / 2, rng) * 2;
  return x1 / df1 / (x2 / df2);
}

function centralFVariance(df1: number, df2: number): number | undefined {
  if (df2 <= 4) {
    return undefined;
  }
  return (2 * df2 * df2 * (df1 + df2 - 2)) / (df1 * (df2 - 2) * (df2 - 2) * (df2 - 4));
}

/**
 * Pure exponential continuous distribution
 * (`pdf`, `cdf`, `inv`, `mean`, `median`, `mode`, `sample`, `variance`).
 */
export const exponential: ExponentialDistribution = {
  pdf: exponentialPdf,
  cdf: exponentialCdf,
  inv: exponentialInv,
  mean: exponentialMean,
  median: exponentialMedian,
  mode: exponentialMode,
  sample: exponentialSample,
  variance: exponentialVariance,
};

/**
 * Pure Weibull continuous distribution (scale-first `(scale, shape)`)
 * (`pdf`, `cdf`, `inv`, `mean`, `median`, `mode`, `sample`, `variance`).
 */
export const weibull: WeibullDistribution = {
  pdf: weibullPdf,
  cdf: weibullCdf,
  inv: weibullInv,
  mean: weibullMean,
  median: weibullMedian,
  mode: weibullMode,
  sample: weibullSample,
  variance: weibullVariance,
};

/**
 * Pure central F continuous distribution
 * (`pdf`, `cdf`, `inv`, `mean`, `mode`, `sample`, `variance`).
 */
export const centralF: CentralFDistribution = {
  pdf: centralFPdf,
  cdf: centralFCdf,
  inv: centralFInv,
  mean: centralFMean,
  mode: centralFMode,
  sample: centralFSample,
  variance: centralFVariance,
};
