import type { Rng } from '../../types.ts';
import { invokeRng } from '../../internal/invoke.ts';
import { factorial } from '../../special/combinatorics.ts';
import { erfc } from '../../special/erf.ts';
import { loggam, lowRegGamma } from '../../special/gamma.ts';
import { sum } from '../../vector/aggregate.ts';

const HALF_LN_2PI = 0.5 * Math.log(2 * Math.PI);
const SQRT_2PI = Math.sqrt(2 * Math.PI);
const STIRLERR_C0 = 1 / 12;
const STIRLERR_C1 = -1 / 360;
const STIRLERR_C2 = 1 / 1260;
const STIRLERR_C3 = -1 / 1680;
const STIRLERR_C4 = 1 / 1188;

const TEMME_C0: readonly number[] = [
  -1 / 3,
  1 / 12,
  -2 / 135,
  1 / 864,
  1 / 2835,
  -139 / 777600,
  3.919263178522438e-5,
  -2.185448510679992e-6,
  -1.885721917556791e-6,
  7.275957614183426e-7,
];
const TEMME_C1: readonly number[] = [
  -1 / 540,
  -1 / 288,
  1 / 378,
  -77 / 77760,
  1 / 4860,
  -1 / 2488320,
  -1.8098550334489977e-5,
  7.64916091608111e-6,
];
const TEMME_C2: readonly number[] = [
  25 / 6048,
  -139 / 51840,
  1 / 1296,
  1 / 497664,
  -6199 / 57736800,
  5531 / 104509440,
];
const TEMME_C3: readonly number[] = [
  101 / 155520,
  571 / 2488320,
  -54179 / 115473600,
  41969 / 156764160,
];

/** Pure discrete Poisson distribution namespace contract. */
export interface PoissonDistribution {
  readonly pdf: (k: number, l: number) => number;
  readonly cdf: (x: number, l: number) => number;
  readonly sf: (x: number, l: number) => number;
  readonly logpdf: (k: number, l: number) => number;
  readonly mean: (l: number) => number;
  readonly variance: (l: number) => number;
  readonly sampleSmall: (l: number, rng: Rng) => number;
  readonly sampleLarge: (l: number, rng: Rng) => number;
  readonly sample: (l: number, rng: Rng) => number;
}

function poissonPdf(k: number, l: number): number {
  if (l < 0 || k % 1 !== 0 || k < 0) {
    return 0;
  }
  const expNegL = Math.exp(-l);
  if (k === 0) {
    return expNegL;
  }
  if (l === 0) {
    return 0;
  }
  const power = Math.pow(l, k);
  const fact = factorial(k);
  if (Number.isFinite(power) && Number.isFinite(fact) && power > 1e-300 && expNegL > 1e-300) {
    return (power * expNegL) / fact;
  }
  return Math.exp(k * Math.log(l) - l - loggam(k + 1));
}

function poissonCdf(x: number, l: number): number {
  if (x < 0) {
    return 0;
  }
  const terms: number[] = [];
  for (let k = 0; k <= x; k += 1) {
    terms.push(poissonPdf(k, l));
  }
  return sum(terms);
}

function poissonMean(l: number): number {
  return l;
}

function poissonVariance(l: number): number {
  return l;
}

function poissonSampleSmall(l: number, rng: Rng): number {
  const limit = Math.exp(-l);
  let p = 1;
  let k = 0;
  do {
    k += 1;
    p *= invokeRng(rng);
  } while (p > limit);
  return k - 1;
}

function poissonSampleLarge(l: number, rng: Rng): number {
  const lam = l;
  const slam = Math.sqrt(lam);
  const loglam = Math.log(lam);
  const b = 0.931 + 2.53 * slam;
  const a = -0.059 + 0.02483 * b;
  const invalpha = 1.1239 + 1.1328 / (b - 3.4);
  const vr = 0.9277 - 3.6224 / (b - 2);

  while (true) {
    const u = invokeRng(rng) - 0.5;
    const v = invokeRng(rng);
    const us = 0.5 - Math.abs(u);
    const k = Math.floor(((2 * a) / us + b) * u + lam + 0.43);
    if (us >= 0.07 && v <= vr) {
      return k;
    }
    if (k < 0 || (us < 0.013 && v > us)) {
      continue;
    }
    if (
      Math.log(v) + Math.log(invalpha) - Math.log(a / (us * us) + b) <=
      -lam + k * loglam - loggam(k + 1)
    ) {
      return k;
    }
  }
}

function poissonSample(l: number, rng: Rng): number {
  return l < 10 ? poissonSampleSmall(l, rng) : poissonSampleLarge(l, rng);
}

function poissonStirlerr(z: number): number {
  const inv = 1 / z;
  const inv2 = inv * inv;
  return (
    inv *
    (STIRLERR_C0 +
      inv2 * (STIRLERR_C1 + inv2 * (STIRLERR_C2 + inv2 * (STIRLERR_C3 + inv2 * STIRLERR_C4))))
  );
}

function poissonBd0(u: number, mu: number): number {
  const diff = u - mu;
  const halfSum = 0.5 * u + 0.5 * mu;
  if (Math.abs(diff) < 0.2 * halfSum) {
    const v = (0.5 * diff) / halfSum;
    let s = diff * v;
    let ej = 2 * u * v;
    const v2 = v * v;
    for (let j = 1; j <= 100; j += 1) {
      ej *= v2;
      const s1 = s + ej / (2 * j + 1);
      if (s1 === s) {
        return s1;
      }
      s = s1;
    }
    return s;
  }
  const ratio = u / mu;
  const logRatio =
    Number.isFinite(ratio) && ratio > 0 ? Math.log(ratio) : Math.log(u) - Math.log(mu);
  return u * logRatio - diff;
}

function evalPoly(coeffs: readonly number[], x: number): number {
  let acc = coeffs[coeffs.length - 1];
  for (let i = coeffs.length - 2; i >= 0; i -= 1) {
    acc = acc * x + coeffs[i];
  }
  return acc;
}

function lowRegGammaTemme(a: number, x: number): number {
  const d = poissonBd0(a, x);
  const eta = (x < a ? -1 : 1) * Math.sqrt((2 * d) / a);
  const z = -eta * Math.sqrt(a * 0.5);
  const invA = 1 / a;
  const series =
    evalPoly(TEMME_C0, eta) +
    invA *
      (evalPoly(TEMME_C1, eta) + invA * (evalPoly(TEMME_C2, eta) + invA * evalPoly(TEMME_C3, eta)));
  const ra = (Math.exp(-d) / (SQRT_2PI * Math.sqrt(a))) * series;
  return Math.max(0, Math.min(1, 0.5 * erfc(z) - ra));
}

function lowRegGammaLargeStable(a: number, x: number): number {
  const ratio = x / a;
  if (ratio >= 0.75 && ratio <= 1.25) {
    return lowRegGammaTemme(a, x);
  }
  const logPref = 0.5 * Math.log(a / (2 * Math.PI)) - poissonStirlerr(a) - poissonBd0(a, x);
  if (x < a) {
    let ap = a;
    let total = 1 / a;
    let del = total;
    for (let i = 1; i <= 500; i += 1) {
      ap += 1;
      del *= x / ap;
      total += del;
      if (Math.abs(del) <= Math.abs(total) * 1e-16) {
        break;
      }
    }
    return Math.max(0, Math.min(1, Math.exp(logPref + Math.log(total))));
  }
  const fpmin = 1e-300;
  let b = x + 1 - a;
  let c = 1 / fpmin;
  let d = 1 / (Math.abs(b) >= fpmin ? b : fpmin);
  let h = d;
  for (let i = 1; i <= 500; i += 1) {
    const an = -i * (i - a);
    b += 2;
    d = an * d + b;
    if (Math.abs(d) < fpmin) {
      d = fpmin;
    }
    c = b + an / c;
    if (Math.abs(c) < fpmin) {
      c = fpmin;
    }
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) <= 1e-15) {
      break;
    }
  }
  return Math.max(0, Math.min(1, 1 - Math.exp(logPref + Math.log(h))));
}

function poissonSf(x: number, l: number): number {
  if (l < 0 || Number.isNaN(x) || Number.isNaN(l)) {
    return NaN;
  }
  if (x < 0) {
    return 1;
  }
  if (x === Infinity) {
    return 0;
  }
  if (l === 0) {
    return 0;
  }
  if (l === Infinity) {
    return 1;
  }
  const floored = Math.floor(x);
  if (floored === 0) {
    return -Math.expm1(-l);
  }
  const a = floored + 1;
  return a >= 500 ? lowRegGammaLargeStable(a, l) : lowRegGamma(a, l);
}

function poissonLogpdf(k: number, l: number): number {
  if (l < 0 || Number.isNaN(k) || Number.isNaN(l)) {
    return NaN;
  }
  if (!Number.isInteger(k) || k < 0) {
    return -Infinity;
  }
  if (l === 0) {
    return k === 0 ? 0 : -Infinity;
  }
  if (l === Infinity) {
    return -Infinity;
  }
  if (k === 0) {
    return -l;
  }
  if (k < 15) {
    return k * Math.log(l) - l - loggam(k + 1);
  }
  return -HALF_LN_2PI - 0.5 * Math.log(k) - poissonStirlerr(k) - poissonBd0(k, l);
}

/**
 * Pure Poisson discrete distribution
 * (`pdf`, `cdf`, `sf`, `logpdf`, `mean`, `variance`, `sampleSmall`, `sampleLarge`, `sample`).
 */
export const poisson: PoissonDistribution = {
  pdf: poissonPdf,
  cdf: poissonCdf,
  sf: poissonSf,
  logpdf: poissonLogpdf,
  mean: poissonMean,
  variance: poissonVariance,
  sampleSmall: poissonSampleSmall,
  sampleLarge: poissonSampleLarge,
  sample: poissonSample,
};
