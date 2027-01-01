import type { Rng } from '../../types.ts';
import { invokeRng } from '../../internal/invoke.ts';
import { betafn, betaln, ibeta, ibetainv } from '../../special/beta.ts';
import { erfc } from '../../special/erf.ts';
import { randg, randn } from '../../special/samplers.ts';
import {
  noncentraltCdfCore,
  noncentraltInvCore,
  noncentraltLogpdfCore,
  noncentraltSfCore,
} from './noncentralt-helpers.ts';

const HALF_LN_2PI = 0.5 * Math.log(2 * Math.PI);
const SQRT_2PI = Math.sqrt(2 * Math.PI);

/** Pure continuous Laplace distribution namespace contract. */
export interface LaplaceDistribution {
  readonly pdf: (x: number, mu: number, b: number) => number;
  readonly cdf: (x: number, mu: number, b: number) => number;
  readonly sf: (x: number, mu: number, b: number) => number;
  readonly logpdf: (x: number, mu: number, b: number) => number;
  readonly inv: (p: number, mu: number, b: number) => number;
  readonly mean: (mu: number, b?: number) => number;
  readonly median: (mu: number, b?: number) => number;
  readonly mode: (mu: number, b?: number) => number;
  readonly sample: (mu: number, b: number, rng: Rng) => number;
  readonly variance: (mu: number, b: number) => number;
}

/** Pure continuous Student's t distribution namespace contract. */
export interface StudenttDistribution {
  readonly pdf: (x: number, dof: number) => number;
  readonly cdf: (x: number, dof: number) => number;
  readonly sf: (x: number, dof: number) => number;
  readonly logpdf: (x: number, dof: number) => number;
  readonly inv: (p: number, dof: number) => number;
  readonly mean: (dof: number) => number | undefined;
  readonly median: (dof?: number) => number;
  readonly mode: (dof?: number) => number;
  readonly sample: (dof: number, rng: Rng) => number;
  readonly variance: (dof: number) => number | undefined;
}

/** Pure continuous noncentral t distribution namespace contract. */
export interface NoncentraltDistribution {
  readonly pdf: (x: number, dof: number, ncp: number) => number;
  readonly cdf: (x: number, dof: number, ncp: number) => number;
  readonly sf: (x: number, dof: number, ncp: number) => number;
  readonly logpdf: (x: number, dof: number, ncp: number) => number;
  readonly inv: (p: number, dof: number, ncp: number) => number;
}

function laplaceSign(x: number): number {
  return x / Math.abs(x);
}

function laplacePdf(x: number, mu: number, b: number): number {
  return b <= 0 ? 0 : Math.exp(-Math.abs(x - mu) / b) / (2 * b);
}

function laplaceCdf(x: number, mu: number, b: number): number {
  if (b <= 0) {
    return 0;
  }
  return x < mu ? 0.5 * Math.exp((x - mu) / b) : 1 - 0.5 * Math.exp(-(x - mu) / b);
}

function laplaceSf(x: number, mu: number, b: number): number {
  if (Number.isNaN(x) || Number.isNaN(mu) || Number.isNaN(b)) {
    return NaN;
  }
  if (b <= 0) {
    return 0;
  }
  const diff = x - mu;
  const z =
    Number.isFinite(x) && Number.isFinite(mu) && !Number.isFinite(diff) ? x / b - mu / b : diff / b;
  return x > mu ? 0.5 * Math.exp(-z) : 1 - 0.5 * Math.exp(z);
}

function laplaceLogpdf(x: number, mu: number, b: number): number {
  if (Number.isNaN(x) || Number.isNaN(mu) || Number.isNaN(b)) {
    return NaN;
  }
  if (b <= 0) {
    return -Infinity;
  }
  const diff = x - mu;
  const absZ =
    Number.isFinite(x) && Number.isFinite(mu) && !Number.isFinite(diff)
      ? Math.abs(x / b - mu / b)
      : Math.abs(diff) / b;
  return -Math.LN2 - Math.log(b) - absZ;
}

function laplaceInv(p: number, mu: number, b: number): number {
  if (
    !(b > 0) ||
    !Number.isFinite(mu) ||
    !Number.isFinite(b) ||
    Number.isNaN(p) ||
    p < 0 ||
    p > 1
  ) {
    return NaN;
  }
  if (p === 0) {
    return -Infinity;
  }
  if (p === 1) {
    return Infinity;
  }
  if (p === 0.5) {
    return mu;
  }
  const z = p < 0.5 ? Math.log(2 * p) : -Math.log(2 * (1 - p));
  const delta = b * z;
  return Number.isFinite(delta) ? mu + delta : b * (mu / b + z);
}

function laplaceMean(mu: number): number {
  return mu;
}

function laplaceMedian(mu: number): number {
  return mu;
}

function laplaceMode(mu: number): number {
  return mu;
}

function laplaceSample(mu: number, b: number, rng: Rng): number {
  const u = invokeRng(rng) - 0.5;
  return mu - b * laplaceSign(u) * Math.log(1 - 2 * Math.abs(u));
}

function laplaceVariance(mu: number, b: number): number {
  return 2 * b * b;
}

/**
 * Evaluates the Student's t probability density function `f(x; dof)`.
 * Exported directly for downstream pure-core callers (`noncentralt`, `hypothesis`, `models`).
 */
export function studenttPdf(x: number, dof: number): number {
  const effDof = dof > 1e100 ? 1e100 : dof;
  if (effDof > 1000) {
    const invDof = 1 / effDof;
    const invDof2 = invDof * invDof;
    const logNorm =
      -0.5 * Math.log(2 * Math.PI) - invDof * (0.25 - invDof2 * (1 / 24 - invDof2 / 20));
    return Math.exp(logNorm - 0.5 * (effDof + 1) * Math.log1p((x * x) / effDof));
  }
  const b = betafn(0.5, effDof / 2);
  if (b === undefined) {
    return NaN;
  }
  return (1 / (Math.sqrt(effDof) * b)) * Math.pow(1 + (x * x) / effDof, -((effDof + 1) / 2));
}

/**
 * Evaluates the cancellation-free Student's t survival function `P(T_dof > x)`.
 * Exported directly as a leaf helper for downstream pure-core callers (`hypothesis`).
 */
export function studenttSf(x: number, dof: number): number {
  if (!(dof > 0) || Number.isNaN(x)) {
    return NaN;
  }
  if (x === Infinity) {
    return 0;
  }
  if (x === -Infinity) {
    return 1;
  }
  const absX = Math.abs(x);
  let halfTail: number;
  if (!Number.isFinite(dof)) {
    halfTail = 0.5 * erfc(absX / Math.SQRT2);
  } else if (dof >= 1e10 && absX < 1e3 && absX * absX < 1e-4 * dof) {
    const x2 = absX * absX;
    const phi = Math.exp(-0.5 * x2) / SQRT_2PI;
    const c1 = (absX * (x2 + 1)) / (4 * dof);
    const c2 = (absX * (((3 * x2 - 7) * x2 - 5) * x2 - 3)) / (96 * dof * dof);
    halfTail = 0.5 * erfc(absX / Math.SQRT2) + phi * (c1 + c2);
  } else if (absX < 0.5 && absX * absX < dof) {
    const x2 = absX * absX;
    const res = ibeta(x2 / (x2 + dof), 0.5, dof / 2);
    halfTail = res === false ? NaN : 0.5 - 0.5 * res;
  } else {
    const t = absX > 1e100 ? dof / absX / (absX + dof / absX) : dof / (absX * absX + dof);
    if (absX > 1e100 && t < 1e-300) {
      const a = 0.5 * dof;
      halfTail = Math.exp(
        a * (Math.log(dof) - 2 * Math.log(absX)) - betaln(a, 0.5) - Math.log(2 * a)
      );
    } else {
      const res = ibeta(t, dof / 2, 0.5);
      halfTail = res === false ? NaN : 0.5 * res;
    }
  }
  return x >= 0 ? halfTail : 1 - halfTail;
}

/**
 * Evaluates the Student's t cumulative distribution function `P(T_dof <= x)`.
 * Preserves legacy `NaN` for non-finite `x` and shares cancellation-free `studenttSf` for all finite `x`.
 * Exported directly for downstream pure-core callers (`noncentralt`, `hypothesis`, `models`).
 */
export function studenttCdf(x: number, dof: number): number {
  if (!(dof > 0) || !Number.isFinite(x)) {
    return NaN;
  }
  return x < 0 ? studenttSf(-x, dof) : 1 - studenttSf(x, dof);
}

function studenttLogpdf(x: number, dof: number): number {
  if (!(dof > 0) || Number.isNaN(x)) {
    return NaN;
  }
  if (!Number.isFinite(x)) {
    return -Infinity;
  }
  const effDof = dof > 1e100 ? 1e100 : dof;
  let logNorm: number;
  if (effDof > 1000) {
    const invDof = 1 / effDof;
    const invDof2 = invDof * invDof;
    logNorm = -HALF_LN_2PI - invDof * (0.25 - invDof2 * (1 / 24 - invDof2 / 20));
  } else {
    logNorm = -0.5 * Math.log(effDof) - betaln(0.5, effDof / 2);
  }
  const absX = Math.abs(x);
  const sqrtDof = Math.sqrt(effDof);
  const u = absX / sqrtDof;
  const log1pTerm =
    u > 1e8
      ? 2 * Math.log(absX) - Math.log(effDof) + Math.log1p((sqrtDof / absX) * (sqrtDof / absX))
      : Math.log1p(u * u);
  return logNorm - 0.5 * (effDof + 1) * log1pTerm;
}

/**
 * Evaluates the Student's t quantile function `F^{-1}(p; dof)`.
 * Exported directly for downstream pure-core callers (`hypothesis`, `models`).
 */
export function studenttInv(p: number, dof: number): number {
  let x = ibetainv(2 * Math.min(p, 1 - p), 0.5 * dof, 0.5);
  x = Math.sqrt((dof * (1 - x)) / x);
  return p > 0.5 ? x : -x;
}

function studenttMean(dof: number): number | undefined {
  return dof > 1 ? 0 : undefined;
}

function studenttMedian(): number {
  return 0;
}

function studenttMode(): number {
  return 0;
}

function studenttSample(dof: number, rng: Rng): number {
  return randn(rng) * Math.sqrt(dof / (2 * randg(dof / 2, rng)));
}

function studenttVariance(dof: number): number | undefined {
  return dof > 2 ? dof / (dof - 2) : dof > 1 ? Infinity : undefined;
}

function noncentraltCdf(x: number, dof: number, ncp: number): number {
  if (!(dof > 0) || !Number.isFinite(dof) || !Number.isFinite(ncp) || !Number.isFinite(x)) {
    return NaN;
  }
  if (Math.abs(ncp) < 1e-14) {
    return studenttCdf(x, dof);
  }
  return noncentraltCdfCore(x, dof, ncp);
}

function noncentraltSf(x: number, dof: number, ncp: number): number {
  if (!(dof > 0) || !Number.isFinite(dof) || !Number.isFinite(ncp) || Number.isNaN(x)) {
    return NaN;
  }
  if (x === Infinity) {
    return 0;
  }
  if (x === -Infinity) {
    return 1;
  }
  if (Math.abs(ncp) < 1e-14) {
    return studenttSf(x, dof);
  }
  return noncentraltSfCore(x, dof, ncp);
}

function noncentraltLogpdf(x: number, dof: number, ncp: number): number {
  if (!(dof > 0) || !Number.isFinite(dof) || !Number.isFinite(ncp) || Number.isNaN(x)) {
    return NaN;
  }
  if (!Number.isFinite(x)) {
    return -Infinity;
  }
  if (Math.abs(ncp) < 1e-14) {
    return studenttLogpdf(x, dof);
  }
  return noncentraltLogpdfCore(x, dof, ncp);
}

function noncentraltPdf(x: number, dof: number, ncp: number): number {
  if (!(dof > 0) || !Number.isFinite(dof) || !Number.isFinite(ncp) || Number.isNaN(x)) {
    return NaN;
  }
  if (!Number.isFinite(x)) {
    return 0;
  }
  if (Math.abs(ncp) < 1e-14) {
    return studenttPdf(x, dof);
  }
  return Math.exp(noncentraltLogpdfCore(x, dof, ncp));
}

function noncentraltInv(p: number, dof: number, ncp: number): number {
  if (
    !(dof > 0) ||
    !Number.isFinite(dof) ||
    !Number.isFinite(ncp) ||
    Number.isNaN(p) ||
    p < 0 ||
    p > 1
  ) {
    return NaN;
  }
  if (p === 0) {
    return -Infinity;
  }
  if (p === 1) {
    return Infinity;
  }
  if (Math.abs(ncp) < 1e-14) {
    return studenttInv(p, dof);
  }
  return noncentraltInvCore(p, dof, ncp);
}

/**
 * Pure Laplace continuous distribution
 * (`pdf`, `cdf`, `sf`, `logpdf`, `inv`, `mean`, `median`, `mode`, `sample`, `variance`).
 */
export const laplace: LaplaceDistribution = {
  pdf: laplacePdf,
  cdf: laplaceCdf,
  sf: laplaceSf,
  logpdf: laplaceLogpdf,
  inv: laplaceInv,
  mean: laplaceMean,
  median: laplaceMedian,
  mode: laplaceMode,
  sample: laplaceSample,
  variance: laplaceVariance,
};

/**
 * Pure Student's t continuous distribution
 * (`pdf`, `cdf`, `sf`, `logpdf`, `inv`, `mean`, `median`, `mode`, `sample`, `variance`).
 */
export const studentt: StudenttDistribution = {
  pdf: studenttPdf,
  cdf: studenttCdf,
  sf: studenttSf,
  logpdf: studenttLogpdf,
  inv: studenttInv,
  mean: studenttMean,
  median: studenttMedian,
  mode: studenttMode,
  sample: studenttSample,
  variance: studenttVariance,
};

/**
 * Pure noncentral t continuous distribution (`pdf`, `cdf`, `sf`, `logpdf`, `inv`).
 */
export const noncentralt: NoncentraltDistribution = {
  pdf: noncentraltPdf,
  cdf: noncentraltCdf,
  sf: noncentraltSf,
  logpdf: noncentraltLogpdf,
  inv: noncentraltInv,
};
