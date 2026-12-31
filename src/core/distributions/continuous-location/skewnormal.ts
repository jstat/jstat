import type { Rng } from '../../types.ts';
import { erf, erfcinv } from '../../special/erf.ts';
import { randn } from '../../special/samplers.ts';
import { normalCdf, normalInv } from './normal-lognormal-cauchy.ts';
import { logNormalCdf, owensT, skewnormalLowerTail } from './owens-t.ts';

const HALF_LN_2PI = 0.5 * Math.log(2 * Math.PI);
const LN2_MINUS_HALF_LN_2PI = Math.LN2 - HALF_LN_2PI;
const SQRT_2_OVER_PI = Math.sqrt(2 / Math.PI);
const TWO_OVER_SQRT_PI = 2 / Math.sqrt(Math.PI);
const INV_SQRT2 = 1 / Math.SQRT2;
const MIN_NORMAL = 2.2250738585072014e-308;

interface TailInvSpec {
  readonly q: number;
  readonly alpha: number;
  readonly isUpper: boolean;
  readonly lo: number;
  readonly hi: number;
}

interface TailResidual {
  readonly prob: number;
  readonly err: number;
}

/** Pure continuous skew-normal distribution namespace contract. */
export interface SkewnormalDistribution {
  readonly pdf: (x: number, location: number, scale: number, alpha: number) => number;
  readonly cdf: (x: number, location: number, scale: number, alpha: number) => number;
  readonly sf: (x: number, location: number, scale: number, alpha: number) => number;
  readonly logpdf: (x: number, location: number, scale: number, alpha: number) => number;
  readonly inv: (p: number, location: number, scale: number, alpha: number) => number;
  readonly mean: (location: number, scale: number, alpha: number) => number;
  readonly median: (location: number, scale: number, alpha: number) => number;
  readonly mode: (location: number, scale: number, alpha: number) => number;
  readonly sample: (location: number, scale: number, alpha: number, rng: Rng) => number;
  readonly variance: (location: number, scale: number, alpha: number) => number;
}

function isInvalidParams(location: number, scale: number, alpha: number): boolean {
  return (
    !(scale > 0) || !Number.isFinite(scale) || !Number.isFinite(location) || !Number.isFinite(alpha)
  );
}

function standardizedZ(x: number, location: number, scale: number): number {
  const diff = x - location;
  return Number.isFinite(diff) ? diff / scale : x / scale - location / scale;
}

function affineLocationScale(location: number, scale: number, z: number): number {
  const scaled = scale * z;
  if (Number.isFinite(scaled)) {
    return location + scaled;
  }
  if (!Number.isFinite(z)) {
    return scaled;
  }
  const ratio = location / scale;
  if (!Number.isFinite(ratio)) {
    return scaled;
  }
  return scale * (ratio + z);
}

function skewDelta(alpha: number): number {
  return alpha / Math.hypot(1, alpha);
}

function erfPos(u: number): number {
  if (u < 0.5) {
    const negU2 = -(u * u);
    let term = u;
    let sum = u;
    for (let k = 1; k <= 20; k += 1) {
      term = (term * negU2) / k;
      const contrib = term / (2 * k + 1);
      sum += contrib;
      if (Math.abs(contrib) <= Math.abs(sum) * 1e-16) {
        break;
      }
    }
    return TWO_OVER_SQRT_PI * sum;
  }
  return erf(u);
}

function stdLogpdf(z: number, alpha: number): number {
  return LN2_MINUS_HALF_LN_2PI - 0.5 * z * z + logNormalCdf(alpha * z);
}

function stdCdf(z: number, alpha: number): number {
  if (z === -Infinity) {
    return 0;
  }
  if (z === Infinity) {
    return 1;
  }
  if (z <= 0 && alpha > 0) {
    return skewnormalLowerTail(z === 0 ? 0 : -z, alpha);
  }
  if (z >= 0 && alpha < 0) {
    return 1 - skewnormalLowerTail(z === 0 ? 0 : z, -alpha);
  }
  if (z > 0 && alpha > 1) {
    const az = alpha * z;
    const erfTerm = erfPos(z * INV_SQRT2);
    if (!Number.isFinite(az)) {
      return erfTerm;
    }
    const val = erfTerm * normalCdf(az, 0, 1) + 2 * owensT(az, 1 / alpha);
    return val > 1 ? 1 : val;
  }
  const val = normalCdf(z, 0, 1) - 2 * owensT(z, alpha);
  return val < 0 ? 0 : val > 1 ? 1 : val;
}

function stdSf(z: number, alpha: number): number {
  return stdCdf(-z, -alpha);
}

function evalTailResidual(z: number, q: number, alpha: number, isUpper: boolean): TailResidual {
  if (alpha <= 1 && q >= 0.25 && Math.abs(z) <= 1) {
    const erfSigned = z >= 0 ? erfPos(z * INV_SQRT2) : -erfPos(-z * INV_SQRT2);
    const cdfMinusHalf = 0.5 * erfSigned - 2 * owensT(z, alpha);
    const prob = isUpper ? 0.5 - cdfMinusHalf : 0.5 + cdfMinusHalf;
    const err = isUpper ? q - 0.5 + cdfMinusHalf : 0.5 - q + cdfMinusHalf;
    return { prob, err };
  }
  const prob = isUpper ? stdSf(z, alpha) : stdCdf(z, alpha);
  const err = isUpper ? q - prob : prob - q;
  return { prob, err };
}

function solveBracketedTail(spec: TailInvSpec): number {
  const q = spec.q;
  const alpha = spec.alpha;
  const isUpper = spec.isUpper;
  const logQ = Math.log(q);
  let lo = spec.lo;
  let hi = spec.hi;
  let z = 0.5 * (lo + hi);
  let prevWidth = hi - lo;

  for (let iter = 0; iter < 120; iter += 1) {
    const res = evalTailResidual(z, q, alpha, isUpper);
    const prob = res.prob;
    const err = res.err;
    if (err === 0) {
      return z;
    }
    if (err < 0) {
      lo = z;
    } else {
      hi = z;
    }

    const width = hi - lo;
    const tol = 1e-14 * Math.max(1e-300, Math.abs(z));
    if (width <= tol) {
      return 0.5 * (lo + hi);
    }

    let nextZ = 0.5 * (lo + hi);
    const lp = stdLogpdf(z, alpha);
    if (prob > 0 && Number.isFinite(lp) && (iter <= 4 || width <= 0.75 * prevWidth)) {
      const probMinusQ = isUpper ? -err : err;
      const logDiff =
        Math.abs(probMinusQ) <= 0.5 * q ? Math.log1p(probMinusQ / q) : Math.log(prob) - logQ;
      const step = logDiff * Math.exp(Math.log(prob) - lp);
      const cand = isUpper ? z + step : z - step;
      if (cand > lo && cand < hi) {
        if (Math.abs(cand - z) <= tol && Math.abs(err) <= 1e-13 * q) {
          return cand;
        }
        nextZ = cand;
      }
    }

    prevWidth = width;
    z = nextZ;
  }

  return 0.5 * (lo + hi);
}

function stdInvPosAlpha(q: number, alpha: number, isUpper: boolean): number {
  if (isUpper) {
    let lo = Math.SQRT2 * erfcinv(2 * q);
    let hi = Math.SQRT2 * erfcinv(q);
    if (evalTailResidual(lo, q, alpha, true).err > 0) {
      lo -= 1e-12 * (1 + Math.abs(lo));
    }
    if (evalTailResidual(hi, q, alpha, true).err < 0) {
      hi += 1e-12 * (1 + Math.abs(hi));
    }
    return solveBracketedTail({ q, alpha, isUpper: true, lo, hi });
  }

  const p0 = skewnormalLowerTail(0, alpha);
  const p0Diff = alpha <= 1 && q >= 0.25 ? q - 0.5 + Math.atan(alpha) / Math.PI : q - p0;
  if (p0Diff === 0) {
    return 0;
  }
  if (p0Diff > 0) {
    let hi = q < 1e-6 ? 1.5 * q : Math.SQRT2 * erfcinv(1 - q);
    if (q === 0.5 && alpha < 1 && alpha < hi) {
      hi = alpha;
    }
    if (evalTailResidual(hi, q, alpha, false).err < 0) {
      hi *= 1 + 1e-9;
    }
    return solveBracketedTail({ q, alpha, isUpper: false, lo: 0, hi });
  }

  const logRatio = q > 0.5 * p0 ? -Math.log1p(p0Diff / p0) : Math.log(p0) - Math.log(q);
  let hMax = (Math.sqrt(2 * Math.max(0, logRatio)) / Math.hypot(1, alpha)) * (1 + 1e-12);
  if (hMax === 0) {
    hMax = Number.MIN_VALUE;
  }
  while (evalTailResidual(-hMax, q, alpha, false).err > 0 && Number.isFinite(hMax)) {
    hMax *= 2;
  }
  return solveBracketedTail({ q, alpha, isUpper: false, lo: -hMax, hi: 0 });
}

function azzaliniM0(a: number): number {
  const delta = skewDelta(a);
  const muZ = SQRT_2_OVER_PI * delta;
  const sigmaZ = Math.sqrt(1 - muZ * muZ);
  const ratio = muZ / sigmaZ;
  const gamma1 = ((4 - Math.PI) / 2) * ratio * ratio * ratio;
  return muZ - (gamma1 * sigmaZ) / 2 - 0.5 * Math.exp((-2 * Math.PI) / a);
}

function evalModeLogEq(u: number, twoLnA: number): number {
  return Math.log(u) + logNormalCdf(u) + HALF_LN_2PI + 0.5 * u * u - twoLnA;
}

function evalModeLogDeriv(u: number): number {
  const millsInv = Math.exp(-HALF_LN_2PI - 0.5 * u * u - logNormalCdf(u));
  return 1 / u + millsInv + u;
}

function skewnormalModeZ(alpha: number): number {
  const sign = alpha < 0 ? -1 : 1;
  const a = Math.abs(alpha);
  if (a <= 1e-8) {
    return sign * SQRT_2_OVER_PI * a;
  }

  const twoLnA = 2 * Math.log(a);
  let uLo = 0;
  let uHi = a > 1e8 ? Math.sqrt(2 * twoLnA) : a;
  const m0 = azzaliniM0(a);
  let u = a * m0;
  if (!(u > uLo && u < uHi)) {
    const s = 2 * twoLnA;
    const asym = s > 1 ? Math.sqrt(Math.max(1e-12, s - Math.log(2 * Math.PI * s))) : 0.5 * uHi;
    u = asym > uLo && asym < uHi ? asym : 0.5 * uHi;
  }

  let prevWidth = uHi - uLo;
  for (let iter = 0; iter < 80; iter += 1) {
    const val = evalModeLogEq(u, twoLnA);
    if (val === 0) {
      return sign * (u / a);
    }
    if (val < 0) {
      uLo = u;
    } else {
      uHi = u;
    }

    const width = uHi - uLo;
    const tol = 1e-14 * Math.max(1e-300, u);
    if (width <= tol) {
      return sign * ((0.5 * (uLo + uHi)) / a);
    }

    let nextU = 0.5 * (uLo + uHi);
    if (iter <= 4 || width <= 0.75 * prevWidth) {
      const deriv = evalModeLogDeriv(u);
      const cand = u - val / deriv;
      if (cand > uLo && cand < uHi) {
        if (Math.abs(cand - u) <= tol && Math.abs(val) <= 1e-13) {
          return sign * (cand / a);
        }
        nextU = cand;
      }
    }

    prevWidth = width;
    u = nextU;
  }

  return sign * ((0.5 * (uLo + uHi)) / a);
}

function skewnormalLogpdf(x: number, location: number, scale: number, alpha: number): number {
  if (isInvalidParams(location, scale, alpha) || Number.isNaN(x)) {
    return NaN;
  }
  if (!Number.isFinite(x)) {
    return -Infinity;
  }
  const z = standardizedZ(x, location, scale);
  if (!Number.isFinite(z)) {
    return -Infinity;
  }
  if (alpha === 0) {
    return -HALF_LN_2PI - Math.log(scale) - 0.5 * z * z;
  }
  return stdLogpdf(z, alpha) - Math.log(scale);
}

function skewnormalPdf(x: number, location: number, scale: number, alpha: number): number {
  return Math.exp(skewnormalLogpdf(x, location, scale, alpha));
}

function skewnormalCdf(x: number, location: number, scale: number, alpha: number): number {
  if (isInvalidParams(location, scale, alpha) || Number.isNaN(x)) {
    return NaN;
  }
  if (x === -Infinity) {
    return 0;
  }
  if (x === Infinity) {
    return 1;
  }
  if (alpha === 0) {
    const twoScaleSq = 2 * scale * scale;
    if (twoScaleSq >= MIN_NORMAL && Number.isFinite(twoScaleSq)) {
      return normalCdf(x, location, scale);
    }
    return normalCdf(standardizedZ(x, location, scale), 0, 1);
  }
  return stdCdf(standardizedZ(x, location, scale), alpha);
}

function skewnormalSf(x: number, location: number, scale: number, alpha: number): number {
  return skewnormalCdf(-x, -location, scale, -alpha);
}

function skewnormalInv(p: number, location: number, scale: number, alpha: number): number {
  if (isInvalidParams(location, scale, alpha) || Number.isNaN(p) || p < 0 || p > 1) {
    return NaN;
  }
  if (p === 0) {
    return -Infinity;
  }
  if (p === 1) {
    return Infinity;
  }
  if (alpha === 0) {
    return normalInv(p, location, scale);
  }
  if (p === 0.5) {
    const z = alpha > 0 ? stdInvPosAlpha(0.5, alpha, false) : -stdInvPosAlpha(0.5, -alpha, false);
    return affineLocationScale(location, scale, z);
  }
  const isUpperOrig = p > 0.5;
  const q = isUpperOrig ? 1 - p : p;
  const z =
    alpha > 0 ? stdInvPosAlpha(q, alpha, isUpperOrig) : -stdInvPosAlpha(q, -alpha, !isUpperOrig);
  return affineLocationScale(location, scale, z);
}

function skewnormalMean(location: number, scale: number, alpha: number): number {
  if (isInvalidParams(location, scale, alpha)) {
    return NaN;
  }
  if (alpha === 0) {
    return location;
  }
  return affineLocationScale(location, scale, skewDelta(alpha) * SQRT_2_OVER_PI);
}

function skewnormalVariance(location: number, scale: number, alpha: number): number {
  if (isInvalidParams(location, scale, alpha)) {
    return NaN;
  }
  const delta = skewDelta(alpha);
  const factor = 1 - (2 * delta * delta) / Math.PI;
  return scale * factor * scale;
}

function skewnormalMedian(location: number, scale: number, alpha: number): number {
  if (isInvalidParams(location, scale, alpha)) {
    return NaN;
  }
  if (alpha === 0) {
    return location;
  }
  return skewnormalInv(0.5, location, scale, alpha);
}

function skewnormalMode(location: number, scale: number, alpha: number): number {
  if (isInvalidParams(location, scale, alpha)) {
    return NaN;
  }
  if (alpha === 0) {
    return location;
  }
  return affineLocationScale(location, scale, skewnormalModeZ(alpha));
}

function skewnormalSample(location: number, scale: number, alpha: number, rng: Rng): number {
  if (typeof rng !== 'function') {
    throw new TypeError('rng must be a function');
  }
  if (isInvalidParams(location, scale, alpha)) {
    return NaN;
  }
  const u0 = randn(rng);
  const v = randn(rng);
  const norm = Math.hypot(1, alpha);
  const delta = alpha / norm;
  const sqrtOneMinusDelta2 = 1 / norm;
  const u1 = delta * u0 + sqrtOneMinusDelta2 * v;
  const z = u0 >= 0 ? u1 : -u1;
  return affineLocationScale(location, scale, z);
}

/**
 * Pure skew-normal continuous distribution
 * (`pdf`, `cdf`, `sf`, `logpdf`, `inv`, `mean`, `median`, `mode`, `sample`, `variance`).
 */
export const skewnormal: SkewnormalDistribution = {
  pdf: skewnormalPdf,
  cdf: skewnormalCdf,
  sf: skewnormalSf,
  logpdf: skewnormalLogpdf,
  inv: skewnormalInv,
  mean: skewnormalMean,
  median: skewnormalMedian,
  mode: skewnormalMode,
  sample: skewnormalSample,
  variance: skewnormalVariance,
};
