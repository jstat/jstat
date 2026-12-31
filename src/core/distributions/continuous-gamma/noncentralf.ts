import type { Rng } from '../../types.ts';
import { randg, randn } from '../../special/samplers.ts';
import { centralFCdf } from './exponential-weibull-centralf.ts';
import {
  computeBetaArgs,
  evalBetaCdf,
  findSeriesPeak,
  LOG_MIN_SUBNORMAL,
  logBetaDensityTerm,
  logPoissonWeight,
} from './noncentralf-beta.ts';
import type { NoncentralFParams } from './noncentralf-beta.ts';
import {
  centralFInvDirect,
  centralFLogpdfDirect,
  centralFPdfDirect,
  centralFSampleDirect,
  centralFSfDirect,
  poissonSampleDirect,
} from './noncentralf-helpers.ts';
import { noncentralFCdfSfQuad, noncentralFLogpdfQuad } from './noncentralf-quad.ts';

const SERIES_MAX_STEPS = 100000;
const QUAD_PEAK_THRESHOLD = 1e6;

interface TailResidual {
  readonly prob: number;
  readonly err: number;
}

interface InvBracket {
  readonly exact: number;
  readonly lo: number;
  readonly hi: number;
}

/** Pure continuous non-central F distribution namespace contract. */
export interface NoncentralFDistribution {
  readonly pdf: (x: number, df1: number, df2: number, ncp: number) => number;
  readonly cdf: (x: number, df1: number, df2: number, ncp: number) => number;
  readonly sf: (x: number, df1: number, df2: number, ncp: number) => number;
  readonly logpdf: (x: number, df1: number, df2: number, ncp: number) => number;
  readonly inv: (p: number, df1: number, df2: number, ncp: number) => number;
  readonly mean: (df1: number, df2: number, ncp: number) => number | undefined;
  readonly sample: (df1: number, df2: number, ncp: number, rng: Rng) => number;
  readonly variance: (df1: number, df2: number, ncp: number) => number | undefined;
}

function isInvalidParams(df1: number, df2: number, ncp: number): boolean {
  return (
    !(df1 > 0 && df2 > 0 && ncp >= 0) ||
    !Number.isFinite(df1) ||
    !Number.isFinite(df2) ||
    !Number.isFinite(ncp)
  );
}

function safeMidpoint(lo: number, hi: number): number {
  if (lo > 0 && hi > 10 * lo) {
    return Math.sqrt(lo) * Math.sqrt(hi);
  }
  return lo + 0.5 * (hi - lo);
}

function noncentralFLogpdfPositive(x: number, params: NoncentralFParams): number {
  const args = computeBetaArgs(x, params.df1, params.df2);
  const lambda = 0.5 * params.ncp;
  const a0 = 0.5 * params.df1;
  const b = 0.5 * params.df2;
  const lamY = lambda === 0 ? 0 : Math.exp(Math.log(lambda) + args.logY);
  const jStar = findSeriesPeak(a0, b, lamY);
  if (jStar >= QUAD_PEAK_THRESHOLD) {
    return noncentralFLogpdfQuad(params, args);
  }

  const lStar = logPoissonWeight(jStar, lambda) + logBetaDensityTerm(a0 + jStar, b, args);
  if (lamY === 0 || !Number.isFinite(lStar)) {
    return lStar;
  }

  let sum = 1;
  let sUp = 1;
  let upConverged = false;
  for (let step = 0; step < SERIES_MAX_STEPS; step += 1) {
    const j = jStar + step;
    const r = (lamY / (j + 1)) * (1 + b / (a0 + j));
    sUp *= r;
    sum += sUp;
    if (sUp === 0 || (r < 1 && sUp <= sum * 1e-16 * (1 - r))) {
      upConverged = true;
      break;
    }
  }

  let sDown = 1;
  let downConverged = jStar === 0;
  const downLimit = Math.min(jStar, SERIES_MAX_STEPS);
  for (let step = 1; step <= downLimit; step += 1) {
    const j = jStar - step;
    const r = (j + 1) / lamY / (1 + b / (a0 + j));
    sDown *= r;
    sum += sDown;
    if (sDown === 0 || (r < 1 && sDown <= sum * 1e-16 * (1 - r))) {
      downConverged = true;
      break;
    }
    if (j === 0) {
      downConverged = true;
    }
  }

  if (!upConverged || !downConverged) {
    return noncentralFLogpdfQuad(params, args);
  }
  return lStar + Math.log(sum);
}

function noncentralFCdfSfPositive(x: number, params: NoncentralFParams, isSf: boolean): number {
  const args = computeBetaArgs(x, params.df1, params.df2);
  const lambda = 0.5 * params.ncp;
  const a0 = 0.5 * params.df1;
  const b = 0.5 * params.df2;
  if (lambda === 0) {
    return evalBetaCdf(args, a0, b, isSf);
  }
  if (lambda >= QUAD_PEAK_THRESHOLD) {
    return noncentralFCdfSfQuad(params, args, isSf);
  }

  const lamY = Math.exp(Math.log(lambda) + args.logY);
  const j0 = Math.floor(lambda);
  const jStar = findSeriesPeak(a0, b, lamY);
  let jStart = isSf ? Math.max(j0, jStar) : Math.min(j0, jStar);
  let logW0 = logPoissonWeight(jStart, lambda);
  if (logW0 < LOG_MIN_SUBNORMAL && jStart !== j0) {
    jStart = j0;
    logW0 = logPoissonWeight(jStart, lambda);
  }
  const beta0 = evalBetaCdf(args, a0 + jStart, b, isSf);
  if (!Number.isFinite(beta0)) {
    return NaN;
  }
  if (!isSf && jStart === 0 && beta0 === 0) {
    return 0;
  }
  const useLogW = logW0 < -700;
  const w0 = logW0 < LOG_MIN_SUBNORMAL ? 0 : Math.exp(logW0);
  const t0 = beta0 === 0 ? 0 : useLogW ? Math.exp(logW0 + Math.log(beta0)) : w0 * beta0;
  let sum = t0;
  let converged = true;

  for (let dirIdx = 0; dirIdx < 2; dirIdx += 1) {
    const dir = dirIdx === 0 ? 1 : -1;
    if ((!isSf && dir > 0 && beta0 === 0) || (isSf && dir < 0 && beta0 === 0)) {
      continue;
    }
    let w = w0;
    let prev = t0;
    let dirDone = false;
    for (let step = 1; step <= SERIES_MAX_STEPS; step += 1) {
      const j = jStart + dir * step;
      if (j < 0) {
        dirDone = true;
        break;
      }
      const lw = useLogW ? logPoissonWeight(j, lambda) : 0;
      if (useLogW) {
        w = lw < LOG_MIN_SUBNORMAL ? 0 : Math.exp(lw);
      } else {
        w *= dir > 0 ? lambda / j : (j + 1) / lambda;
      }
      const movingTowardMode = (dir > 0 && j < j0) || (dir < 0 && j > j0);
      if (w === 0 && !movingTowardMode) {
        dirDone = true;
        break;
      }
      const betaVal = w === 0 ? 0 : evalBetaCdf(args, a0 + j, b, isSf);
      if (!Number.isFinite(betaVal)) {
        return NaN;
      }
      if (w > 0 && ((!isSf && dir > 0 && betaVal === 0) || (isSf && dir < 0 && betaVal === 0))) {
        dirDone = true;
        break;
      }
      let term = 0;
      if (w > 0 && betaVal > 0) {
        term = useLogW ? Math.exp(lw + Math.log(betaVal)) : w * betaVal;
      }
      sum += term;
      if (
        !movingTowardMode &&
        step >= 4 &&
        term <= prev &&
        (term === 0 || (sum > 0 && term <= sum * 1e-16 * (1 - term / prev)))
      ) {
        dirDone = true;
        break;
      }
      prev = term;
    }
    if (!dirDone) {
      converged = false;
    }
  }

  if (!converged) {
    return noncentralFCdfSfQuad(params, args, isSf);
  }
  return sum > 1 ? 1 : sum;
}

function evalInvResidual(x: number, p: number, params: NoncentralFParams): TailResidual {
  const useUpper = p > 0.5;
  const prob = noncentralFCdfSfPositive(x, params, useUpper);
  const err = useUpper ? 1 - p - prob : prob - p;
  return { prob, err };
}

function bracketQuantile(x0: number, p: number, params: NoncentralFParams): InvBracket {
  const r0 = evalInvResidual(x0, p, params);
  if (Number.isNaN(r0.err)) {
    return { exact: NaN, lo: NaN, hi: NaN };
  }
  if (r0.err === 0) {
    return { exact: x0, lo: x0, hi: x0 };
  }
  if (r0.err < 0) {
    let lo = x0;
    let hi = x0;
    for (let i = 0; i < 600; i += 1) {
      const nextHi = hi * (hi > 1e30 ? 16 : hi > 1e6 ? 4 : 2);
      if (!Number.isFinite(nextHi)) {
        const rMax = evalInvResidual(Number.MAX_VALUE, p, params);
        if (Number.isNaN(rMax.err)) {
          return { exact: NaN, lo: NaN, hi: NaN };
        }
        if (rMax.err === 0) {
          return { exact: Number.MAX_VALUE, lo: Number.MAX_VALUE, hi: Number.MAX_VALUE };
        }
        if (rMax.err < 0) {
          return { exact: Infinity, lo: NaN, hi: NaN };
        }
        return { exact: NaN, lo, hi: Number.MAX_VALUE };
      }
      hi = nextHi;
      const r = evalInvResidual(hi, p, params);
      if (Number.isNaN(r.err)) {
        return { exact: NaN, lo: NaN, hi: NaN };
      }
      if (r.err === 0) {
        return { exact: hi, lo: hi, hi };
      }
      if (r.err > 0) {
        return { exact: NaN, lo, hi };
      }
      lo = hi;
    }
    return { exact: NaN, lo: NaN, hi: NaN };
  }

  let hi = x0;
  let lo = x0;
  for (let i = 0; i < 600; i += 1) {
    const nextLo = lo / (lo < 1e-30 ? 16 : lo < 1e-6 ? 4 : 2);
    if (nextLo === 0) {
      return { exact: NaN, lo: 0, hi };
    }
    lo = nextLo;
    const r = evalInvResidual(lo, p, params);
    if (Number.isNaN(r.err)) {
      return { exact: NaN, lo: NaN, hi: NaN };
    }
    if (r.err === 0) {
      return { exact: lo, lo, hi: lo };
    }
    if (r.err < 0) {
      return { exact: NaN, lo, hi };
    }
    hi = lo;
  }
  return { exact: NaN, lo: 0, hi };
}

function noncentralFInvPositive(p: number, params: NoncentralFParams): number {
  const df1 = params.df1;
  const df2 = params.df2;
  const ncp = params.ncp;
  const s = df1 + ncp;
  const denom = df1 + 2 * ncp;
  const df1Star = Number.isFinite(denom) ? s * (s / denom) : 0.5 * ncp;
  const c = 1 + ncp / df1;
  let x0 = c * centralFInvDirect(p, df1Star, df2);
  if (!(x0 > 0) || !Number.isFinite(x0)) {
    const fallback = df2 > 2 ? (df2 / (df2 - 2)) * c : c;
    x0 = fallback > 0 && Number.isFinite(fallback) ? fallback : 1;
  }

  const bracket = bracketQuantile(x0, p, params);
  if (!Number.isNaN(bracket.exact)) {
    return bracket.exact;
  }
  if (Number.isNaN(bracket.lo) || Number.isNaN(bracket.hi)) {
    return NaN;
  }

  const useUpper = p > 0.5;
  const target = useUpper ? 1 - p : p;
  const logTarget = Math.log(target);
  let lo = bracket.lo;
  let hi = bracket.hi;
  let x = safeMidpoint(lo, hi);
  let prevWidth = hi - lo;

  for (let iter = 0; iter < 100; iter += 1) {
    const res = evalInvResidual(x, p, params);
    if (Number.isNaN(res.err)) {
      return NaN;
    }
    if (res.err === 0) {
      return x;
    }
    if (res.err < 0) {
      lo = x;
    } else {
      hi = x;
    }
    const width = hi - lo;
    const tol = 1e-13 * Math.max(1e-300, x);
    if (width <= tol) {
      return lo + 0.5 * width;
    }

    let nextX = safeMidpoint(lo, hi);
    const lp = noncentralFLogpdfPositive(x, params);
    if (res.prob > 0 && Number.isFinite(lp) && (iter <= 4 || width <= 0.75 * prevWidth)) {
      const probMinusTarget = useUpper ? -res.err : res.err;
      const logDiff =
        Math.abs(probMinusTarget) <= 0.5 * target
          ? Math.log1p(probMinusTarget / target)
          : Math.log(res.prob) - logTarget;
      const absLogDiff = Math.abs(logDiff);
      if (absLogDiff > 0) {
        const logStep = Math.log(absLogDiff) + Math.log(res.prob) - lp;
        const stepMag = logStep > 709 ? Infinity : Math.exp(logStep);
        const step = logDiff < 0 ? -stepMag : stepMag;
        const cand = useUpper ? x + step : x - step;
        if (Number.isFinite(cand) && cand > lo && cand < hi) {
          if (Math.abs(cand - x) <= tol && Math.abs(res.err) <= 1e-13 * target) {
            return cand;
          }
          nextX = cand;
        }
      }
    }

    prevWidth = width;
    x = nextX;
  }

  return lo + 0.5 * (hi - lo);
}

function noncentralFPdf(x: number, df1: number, df2: number, ncp: number): number {
  if (isInvalidParams(df1, df2, ncp) || Number.isNaN(x)) {
    return NaN;
  }
  if (x < 0 || x === Infinity) {
    return 0;
  }
  if (x === 0) {
    return df1 < 2 ? Infinity : df1 === 2 ? Math.exp(-0.5 * ncp) : 0;
  }
  if (ncp === 0) {
    return centralFPdfDirect(x, df1, df2);
  }
  return Math.exp(noncentralFLogpdfPositive(x, { df1, df2, ncp }));
}

function noncentralFLogpdf(x: number, df1: number, df2: number, ncp: number): number {
  if (isInvalidParams(df1, df2, ncp) || Number.isNaN(x)) {
    return NaN;
  }
  if (x < 0 || x === Infinity) {
    return -Infinity;
  }
  if (x === 0) {
    return df1 < 2 ? Infinity : df1 === 2 ? (ncp === 0 ? 0 : -0.5 * ncp) : -Infinity;
  }
  if (ncp === 0) {
    return centralFLogpdfDirect(x, df1, df2);
  }
  return noncentralFLogpdfPositive(x, { df1, df2, ncp });
}

function noncentralFCdf(x: number, df1: number, df2: number, ncp: number): number {
  if (isInvalidParams(df1, df2, ncp) || Number.isNaN(x)) {
    return NaN;
  }
  if (x <= 0) {
    return 0;
  }
  if (x === Infinity) {
    return 1;
  }
  if (ncp === 0) {
    return centralFCdf(x, df1, df2);
  }
  return noncentralFCdfSfPositive(x, { df1, df2, ncp }, false);
}

function noncentralFSf(x: number, df1: number, df2: number, ncp: number): number {
  if (isInvalidParams(df1, df2, ncp) || Number.isNaN(x)) {
    return NaN;
  }
  if (x <= 0) {
    return 1;
  }
  if (x === Infinity) {
    return 0;
  }
  if (ncp === 0) {
    return centralFSfDirect(x, df1, df2);
  }
  return noncentralFCdfSfPositive(x, { df1, df2, ncp }, true);
}

function noncentralFInv(p: number, df1: number, df2: number, ncp: number): number {
  if (isInvalidParams(df1, df2, ncp) || Number.isNaN(p) || p < 0 || p > 1) {
    return NaN;
  }
  if (p === 0) {
    return 0;
  }
  if (p === 1) {
    return Infinity;
  }
  if (ncp === 0 || 0.5 * ncp === 0) {
    return centralFInvDirect(p, df1, df2);
  }
  return noncentralFInvPositive(p, { df1, df2, ncp });
}

function noncentralFMean(df1: number, df2: number, ncp: number): number | undefined {
  if (isInvalidParams(df1, df2, ncp)) {
    return NaN;
  }
  return df2 > 2 ? (df2 / (df2 - 2)) * (1 + ncp / df1) : undefined;
}

function noncentralFVariance(df1: number, df2: number, ncp: number): number | undefined {
  if (isInvalidParams(df1, df2, ncp)) {
    return NaN;
  }
  if (df2 <= 4) {
    return undefined;
  }
  const dm2 = df2 - 2;
  const dm4 = df2 - 4;
  const r = df2 / dm2;
  const m = 1 + ncp / df1;
  return 2 * r * r * ((m * m) / dm4 + ((1 + (2 * ncp) / df1) * (dm2 / dm4)) / df1);
}

function noncentralFSample(df1: number, df2: number, ncp: number, rng: Rng): number {
  if (typeof rng !== 'function') {
    throw new TypeError('rng must be a function');
  }
  if (isInvalidParams(df1, df2, ncp)) {
    return NaN;
  }
  if (ncp === 0 || 0.5 * ncp === 0) {
    return centralFSampleDirect(df1, df2, rng);
  }
  const den = (2 * randg(0.5 * df2, rng)) / df2;
  if (df1 > 1) {
    const z = randn(rng) + Math.sqrt(ncp);
    const num = (z * z + 2 * randg(0.5 * (df1 - 1), rng)) / df1;
    return num / den;
  }
  const k = poissonSampleDirect(0.5 * ncp, rng);
  const shape1 = 0.5 * df1 + k;
  const num = shape1 > 0 ? (2 * randg(shape1, rng)) / df1 : 0;
  return num / den;
}

/**
 * Pure non-central F continuous distribution
 * (`pdf`, `cdf`, `sf`, `logpdf`, `inv`, `mean`, `sample`, `variance`).
 */
export const noncentralF: NoncentralFDistribution = {
  pdf: noncentralFPdf,
  cdf: noncentralFCdf,
  sf: noncentralFSf,
  logpdf: noncentralFLogpdf,
  inv: noncentralFInv,
  mean: noncentralFMean,
  sample: noncentralFSample,
  variance: noncentralFVariance,
};
