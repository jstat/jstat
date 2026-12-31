import type { Rng } from '../../types.ts';
import { betafn, betaln, ibeta, ibetainv } from '../../special/beta.ts';
import { randg } from '../../special/samplers.ts';

/** Pure-core static namespace interface for the Beta distribution. */
export interface BetaDistribution {
  readonly pdf: (x: number, alpha: number, beta: number) => number;
  readonly cdf: (x: number, alpha: number, beta: number) => number;
  readonly sf: (x: number, alpha: number, beta: number) => number;
  readonly logpdf: (x: number, alpha: number, beta: number) => number;
  readonly inv: (p: number, alpha: number, beta: number) => number;
  readonly mean: (alpha: number, beta: number) => number;
  readonly median: (alpha: number, beta: number) => number;
  readonly mode: (alpha: number, beta: number) => number;
  readonly sample: (alpha: number, beta: number, rng: Rng) => number;
  readonly variance: (alpha: number, beta: number) => number;
}

/** Pure-core static namespace interface for the Kumaraswamy distribution. */
export interface KumaraswamyDistribution {
  readonly pdf: (x: number, alpha: number, beta: number) => number;
  readonly cdf: (x: number, alpha: number, beta: number) => number;
  readonly sf: (x: number, alpha: number, beta: number) => number;
  readonly logpdf: (x: number, alpha: number, beta: number) => number;
  readonly inv: (p: number, alpha: number, beta: number) => number;
  readonly mean: (alpha: number, beta: number) => number;
  readonly median: (alpha: number, beta: number) => number;
  readonly mode: (alpha: number, beta: number) => number | undefined;
  readonly variance: (alpha: number, beta: number) => number;
}

/** Pure-core static namespace interface for the Pareto (Type I) distribution. */
export interface ParetoDistribution {
  readonly pdf: (x: number, scale: number, shape: number) => number;
  readonly cdf: (x: number, scale: number, shape: number) => number;
  readonly sf: (x: number, scale: number, shape: number) => number;
  readonly logpdf: (x: number, scale: number, shape: number) => number;
  readonly inv: (p: number, scale: number, shape: number) => number;
  readonly mean: (scale: number, shape: number) => number | undefined;
  readonly median: (scale: number, shape: number) => number;
  readonly mode: (scale: number, shape?: number) => number;
  readonly variance: (scale: number, shape: number) => number | undefined;
}

function betaPdf(x: number, alpha: number, beta: number): number {
  if (x < 0 || x > 1) {
    return 0;
  }
  if (!(alpha > 0 && beta > 0)) {
    return NaN;
  }
  if (alpha === 1 && beta === 1) {
    return 1;
  }
  if (x === 0) {
    if (alpha === 1) {
      return beta;
    }
    return alpha < 1 ? Infinity : 0;
  }
  if (x === 1) {
    if (beta === 1) {
      return alpha;
    }
    return beta < 1 ? Infinity : 0;
  }
  if (alpha < 512 && beta < 512) {
    const denom = betafn(alpha, beta);
    return denom === undefined ? NaN : (Math.pow(x, alpha - 1) * Math.pow(1 - x, beta - 1)) / denom;
  }
  return Math.exp((alpha - 1) * Math.log(x) + (beta - 1) * Math.log(1 - x) - betaln(alpha, beta));
}

/**
 * Evaluates the Beta cumulative distribution function `I_x(alpha, beta)`.
 * Exported directly for downstream pure-core consumers (`noncentralt.cdf`, `models.ols`).
 */
export function betaCdf(x: number, alpha: number, beta: number): number {
  if (x < 0) {
    return 0;
  }
  if (x > 1) {
    return 1;
  }
  const res = ibeta(x, alpha, beta);
  return res === false ? NaN : res;
}

function betaSf(x: number, alpha: number, beta: number): number {
  if (!(alpha > 0 && beta > 0) || Number.isNaN(x)) {
    return NaN;
  }
  if (x <= 0) {
    return 1;
  }
  if (x >= 1) {
    return 0;
  }
  if (x < (alpha + 1) / (alpha + beta + 2)) {
    const cdf = ibeta(x, alpha, beta);
    return cdf === false ? NaN : Math.max(0, 1 - cdf);
  }
  const res = ibeta(1 - x, beta, alpha);
  return res === false ? NaN : res;
}

function betaLogpdf(x: number, alpha: number, beta: number): number {
  if (!(alpha > 0 && beta > 0) || Number.isNaN(x)) {
    return NaN;
  }
  if (x < 0 || x > 1) {
    return -Infinity;
  }
  if (alpha === 1 && beta === 1) {
    return 0;
  }
  if (x === 0) {
    return alpha === 1 ? Math.log(beta) : alpha < 1 ? Infinity : -Infinity;
  }
  if (x === 1) {
    return beta === 1 ? Math.log(alpha) : beta < 1 ? Infinity : -Infinity;
  }
  return (alpha - 1) * Math.log(x) + (beta - 1) * Math.log1p(-x) - betaln(alpha, beta);
}

function betaInv(p: number, alpha: number, beta: number): number {
  return ibetainv(p, alpha, beta);
}

function betaMean(alpha: number, beta: number): number {
  return alpha / (alpha + beta);
}

function betaMedian(alpha: number, beta: number): number {
  return ibetainv(0.5, alpha, beta);
}

function betaMode(alpha: number, beta: number): number {
  return (alpha - 1) / (alpha + beta - 2);
}

function betaSample(alpha: number, beta: number, rng: Rng): number {
  const u = randg(alpha, rng);
  return u / (u + randg(beta, rng));
}

function betaVariance(alpha: number, beta: number): number {
  return (alpha * beta) / (Math.pow(alpha + beta, 2) * (alpha + beta + 1));
}

/** Pure-core Beta distribution namespace. */
export const beta: BetaDistribution = {
  pdf: betaPdf,
  cdf: betaCdf,
  sf: betaSf,
  logpdf: betaLogpdf,
  inv: betaInv,
  mean: betaMean,
  median: betaMedian,
  mode: betaMode,
  sample: betaSample,
  variance: betaVariance,
};

function kumaraswamyPdf(x: number, alpha: number, beta: number): number {
  if (x < 0 || x > 1) {
    return 0;
  }
  if (x === 0 && alpha === 1) {
    return beta;
  }
  if (x === 1 && beta === 1) {
    return alpha;
  }
  return Math.exp(
    Math.log(alpha) +
      Math.log(beta) +
      (alpha - 1) * Math.log(x) +
      (beta - 1) * Math.log(1 - Math.pow(x, alpha))
  );
}

function kumaraswamyCdf(x: number, alpha: number, beta: number): number {
  if (x < 0) {
    return 0;
  }
  if (x > 1) {
    return 1;
  }
  return -Math.expm1(beta * Math.log1p(-Math.pow(x, alpha)));
}

function kumaraswamySf(x: number, alpha: number, beta: number): number {
  if (!(alpha > 0 && beta > 0) || Number.isNaN(x)) {
    return NaN;
  }
  if (x <= 0) {
    return 1;
  }
  if (x >= 1) {
    return 0;
  }
  const logx = x > 0.5 ? Math.log1p(x - 1) : Math.log(x);
  const u = alpha * logx;
  const logOneMinusXa = u > -Math.LN2 ? Math.log(-Math.expm1(u)) : Math.log1p(-Math.exp(u));
  return Math.exp(beta * logOneMinusXa);
}

function kumaraswamyLogpdf(x: number, alpha: number, beta: number): number {
  if (!(alpha > 0 && beta > 0) || Number.isNaN(x)) {
    return NaN;
  }
  if (x < 0 || x > 1) {
    return -Infinity;
  }
  if (x === 0) {
    return alpha === 1 ? Math.log(beta) : alpha < 1 ? Infinity : -Infinity;
  }
  if (x === 1) {
    return beta === 1 ? Math.log(alpha) : beta < 1 ? Infinity : -Infinity;
  }
  const logx = x > 0.5 ? Math.log1p(x - 1) : Math.log(x);
  const u = alpha * logx;
  const logOneMinusXa = u > -Math.LN2 ? Math.log(-Math.expm1(u)) : Math.log1p(-Math.exp(u));
  return Math.log(alpha) + Math.log(beta) + (alpha - 1) * logx + (beta - 1) * logOneMinusXa;
}

function kumaraswamyInv(p: number, alpha: number, beta: number): number {
  return Math.pow(-Math.expm1(Math.log1p(-p) / beta), 1 / alpha);
}

function kumaraswamyMean(alpha: number, beta: number): number {
  const b = betafn(1 + 1 / alpha, beta);
  return b === undefined ? NaN : beta * b;
}

function kumaraswamyMedian(alpha: number, beta: number): number {
  return Math.pow(1 - Math.pow(2, -1 / beta), 1 / alpha);
}

function kumaraswamyMode(alpha: number, beta: number): number | undefined {
  if (!(alpha > 1 && beta > 1)) {
    return undefined;
  }
  return Math.pow((alpha - 1) / (alpha * beta - 1), 1 / alpha);
}

function kumaraswamyVariance(alpha: number, beta: number): number {
  if (alpha <= 0 || beta <= 0) {
    return NaN;
  }
  const m1 = kumaraswamyMean(alpha, beta);
  const m2Beta = betafn(1 + 2 / alpha, beta);
  return m2Beta === undefined ? NaN : beta * m2Beta - m1 * m1;
}

/** Pure-core Kumaraswamy distribution namespace. */
export const kumaraswamy: KumaraswamyDistribution = {
  pdf: kumaraswamyPdf,
  cdf: kumaraswamyCdf,
  sf: kumaraswamySf,
  logpdf: kumaraswamyLogpdf,
  inv: kumaraswamyInv,
  mean: kumaraswamyMean,
  median: kumaraswamyMedian,
  mode: kumaraswamyMode,
  variance: kumaraswamyVariance,
};

function paretoPdf(x: number, scale: number, shape: number): number {
  if (x < scale) {
    return 0;
  }
  return (shape / x) * Math.pow(scale / x, shape);
}

function paretoCdf(x: number, scale: number, shape: number): number {
  if (x < scale) {
    return 0;
  }
  return 1 - Math.pow(scale / x, shape);
}

function paretoSf(x: number, scale: number, shape: number): number {
  if (!(scale > 0 && shape > 0) || Number.isNaN(x)) {
    return NaN;
  }
  if (x < scale) {
    return 1;
  }
  const ratio = scale / x;
  if (ratio >= 2.2250738585072014e-308) {
    return Math.pow(ratio, shape);
  }
  return Math.exp(shape * (Math.log(scale) - Math.log(x)));
}

function paretoLogpdf(x: number, scale: number, shape: number): number {
  if (!(scale > 0 && shape > 0) || Number.isNaN(x)) {
    return NaN;
  }
  if (x < scale) {
    return -Infinity;
  }
  const logRatio = x < 2 * scale ? Math.log1p((x - scale) / scale) : Math.log(x) - Math.log(scale);
  return Math.log(shape) - Math.log(x) - shape * logRatio;
}

function paretoInv(p: number, scale: number, shape: number): number {
  return scale / Math.pow(1 - p, 1 / shape);
}

function paretoMean(scale: number, shape: number): number | undefined {
  if (shape <= 1) {
    return undefined;
  }
  return (shape * scale) / (shape - 1);
}

function paretoMedian(scale: number, shape: number): number {
  return scale * Math.pow(2, 1 / shape);
}

function paretoMode(scale: number): number {
  return scale;
}

function paretoVariance(scale: number, shape: number): number | undefined {
  if (shape <= 2) {
    return undefined;
  }
  return (scale * scale * shape) / (Math.pow(shape - 1, 2) * (shape - 2));
}

/** Pure-core Pareto (Type I) distribution namespace. */
export const pareto: ParetoDistribution = {
  pdf: paretoPdf,
  cdf: paretoCdf,
  sf: paretoSf,
  logpdf: paretoLogpdf,
  inv: paretoInv,
  mean: paretoMean,
  median: paretoMedian,
  mode: paretoMode,
  variance: paretoVariance,
};
