import type { Rng } from '../../types.ts';
import { invokeRng } from '../../internal/invoke.ts';
import { betafn, betaln, ibeta, ibetainv } from '../../special/beta.ts';
import { gammafn, gammaln, lowRegGamma } from '../../special/gamma.ts';
import { randg } from '../../special/samplers.ts';
import { binomialPdf } from '../discrete/binomial-negbin-hypgeom.ts';

/** Pure continuous exponential distribution namespace contract. */
export interface ExponentialDistribution {
  readonly pdf: (x: number, rate: number) => number;
  readonly cdf: (x: number, rate: number) => number;
  readonly sf: (x: number, rate: number) => number;
  readonly logpdf: (x: number, rate: number) => number;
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
  readonly sf: (x: number, scale: number, shape: number) => number;
  readonly logpdf: (x: number, scale: number, shape: number) => number;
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
  readonly sf: (x: number, df1: number, df2: number) => number;
  readonly logpdf: (x: number, df1: number, df2: number) => number;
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

function exponentialSf(x: number, rate: number): number {
  if (!(rate > 0) || Number.isNaN(x)) {
    return NaN;
  }
  return x < 0 ? 1 : Math.exp(-rate * x);
}

function exponentialLogpdf(x: number, rate: number): number {
  if (!(rate > 0) || Number.isNaN(x)) {
    return NaN;
  }
  if (x < 0 || x === Infinity) {
    return -Infinity;
  }
  return Math.log(rate) - rate * x;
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

function weibullSf(x: number, scale: number, shape: number): number {
  if (!(scale > 0 && shape > 0) || Number.isNaN(x)) {
    return NaN;
  }
  if (x < 0) {
    return 1;
  }
  const ratio = x / scale;
  const z =
    x > 0 &&
    Number.isFinite(x) &&
    Number.isFinite(scale) &&
    Number.isFinite(shape) &&
    (ratio < 2.2250738585072014e-308 || !Number.isFinite(ratio))
      ? Math.exp(shape * (Math.log(x) - Math.log(scale)))
      : Math.pow(ratio, shape);
  return Math.exp(-z);
}

function weibullLogpdf(x: number, scale: number, shape: number): number {
  if (!(scale > 0 && shape > 0) || Number.isNaN(x)) {
    return NaN;
  }
  if (x < 0 || x === Infinity) {
    return -Infinity;
  }
  if (x === 0) {
    return shape === 1 ? 0 - Math.log(scale) : shape < 1 ? Infinity : -Infinity;
  }
  const logRatio = Math.log(x) - Math.log(scale);
  const ratio = x / scale;
  const powTerm =
    Number.isFinite(scale) &&
    Number.isFinite(shape) &&
    (ratio < 2.2250738585072014e-308 || !Number.isFinite(ratio))
      ? Math.exp(shape * logRatio)
      : Math.pow(ratio, shape);
  return Math.log(shape) - Math.log(scale) + (shape - 1) * logRatio - powTerm;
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

function centralFSf(x: number, df1: number, df2: number): number {
  if (!(df1 > 0 && df2 > 0) || Number.isNaN(x)) {
    return NaN;
  }
  if (x <= 0) {
    return 1;
  }
  if (x === Infinity) {
    return 0;
  }
  const a = df1 / 2;
  const b = df2 / 2;
  const prod = df1 * x;
  const sum = prod + df2;
  let w: number;
  let z: number;
  if (prod > 0 && Number.isFinite(sum)) {
    w = prod / sum;
    z = df2 / sum;
  } else {
    const r = df2 / df1;
    const denom = x + r;
    if (r > 0 && Number.isFinite(denom)) {
      w = x / denom;
      z = r / denom;
    } else {
      const logRatio = Math.log(df1) + Math.log(x) - Math.log(df2);
      if (logRatio <= 0) {
        const u = Math.exp(logRatio);
        w = u / (1 + u);
        z = 1 / (1 + u);
      } else {
        const v = Math.exp(-logRatio);
        z = v / (1 + v);
        w = 1 / (1 + v);
      }
    }
  }
  if (z < 2.2250738585072014e-308 && Number.isFinite(df1) && Number.isFinite(df2)) {
    if (b >= 300) {
      return 0;
    }
    const logGammaB1 =
      b <= 1e-4
        ? b * (-0.5772156649015329 + b * (0.8224670334241132 - b * 0.4006856343865314))
        : gammaln(b + 1);
    if (a >= 1e20) {
      const logY = Math.log(b) - Math.log(x);
      if (logY >= -708.3964) {
        return Math.min(1, lowRegGamma(b, Math.exp(logY)));
      }
      return Math.min(1, Math.exp(b * logY - logGammaB1));
    }
    const logZ = Math.log(df2) - Math.log(df1) - Math.log(x);
    const deltaGamma =
      a >= 1e4 && b < 1e-4 * a
        ? b * Math.log(a) + (b * (b - 1)) / (2 * a) - (b * (2 * b * b - 3 * b + 1)) / (12 * a * a)
        : a === 1
          ? logGammaB1
          : gammaln(a + b) - gammaln(a);
    return Math.min(1, Math.exp(b * logZ + deltaGamma - logGammaB1));
  }
  const abSum = a + b + 2;
  const thresh = Number.isFinite(abSum) ? (a + 1) / abSum : 0;
  if (w < thresh) {
    const cdf = ibeta(w, a, b);
    return cdf === false ? NaN : Math.max(0, 1 - cdf);
  }
  const sf = ibeta(z, b, a);
  return sf === false ? NaN : sf;
}

function centralFLogpdf(x: number, df1: number, df2: number): number {
  if (!(df1 > 0 && df2 > 0) || Number.isNaN(x)) {
    return NaN;
  }
  if (x < 0 || x === Infinity) {
    return -Infinity;
  }
  if (x === 0) {
    return df1 < 2 ? Infinity : df1 === 2 ? 0 : -Infinity;
  }
  const a = df1 / 2;
  const b = df2 / 2;
  const logDf1 = Math.log(df1);
  const logDf2 = Math.log(df2);
  const logX = Math.log(x);
  const logRatio = logDf1 + logX - logDf2;
  if (logRatio >= 0) {
    const t = Math.log1p(Math.exp(-logRatio));
    return b * (logDf2 - logDf1) - (b + 1) * logX - (a + b) * t - betaln(a, b);
  }
  const t = Math.log1p(Math.exp(logRatio));
  return a * (logDf1 - logDf2) + (a - 1) * logX - (a + b) * t - betaln(a, b);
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
 * (`pdf`, `cdf`, `sf`, `logpdf`, `inv`, `mean`, `median`, `mode`, `sample`, `variance`).
 */
export const exponential: ExponentialDistribution = {
  pdf: exponentialPdf,
  cdf: exponentialCdf,
  sf: exponentialSf,
  logpdf: exponentialLogpdf,
  inv: exponentialInv,
  mean: exponentialMean,
  median: exponentialMedian,
  mode: exponentialMode,
  sample: exponentialSample,
  variance: exponentialVariance,
};

/**
 * Pure Weibull continuous distribution (scale-first `(scale, shape)`)
 * (`pdf`, `cdf`, `sf`, `logpdf`, `inv`, `mean`, `median`, `mode`, `sample`, `variance`).
 */
export const weibull: WeibullDistribution = {
  pdf: weibullPdf,
  cdf: weibullCdf,
  sf: weibullSf,
  logpdf: weibullLogpdf,
  inv: weibullInv,
  mean: weibullMean,
  median: weibullMedian,
  mode: weibullMode,
  sample: weibullSample,
  variance: weibullVariance,
};

/**
 * Pure central F continuous distribution
 * (`pdf`, `cdf`, `sf`, `logpdf`, `inv`, `mean`, `mode`, `sample`, `variance`).
 */
export const centralF: CentralFDistribution = {
  pdf: centralFPdf,
  cdf: centralFCdf,
  sf: centralFSf,
  logpdf: centralFLogpdf,
  inv: centralFInv,
  mean: centralFMean,
  mode: centralFMode,
  sample: centralFSample,
  variance: centralFVariance,
};
