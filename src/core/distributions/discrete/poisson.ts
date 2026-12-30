import type { Rng } from '../../types.ts';
import { invokeRng } from '../../internal/invoke.ts';
import { factorial } from '../../special/combinatorics.ts';
import { loggam } from '../../special/gamma.ts';
import { sum } from '../../vector/aggregate.ts';

/** Pure discrete Poisson distribution namespace contract. */
export interface PoissonDistribution {
  readonly pdf: (k: number, l: number) => number;
  readonly cdf: (x: number, l: number) => number;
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

/**
 * Pure Poisson discrete distribution
 * (`pdf`, `cdf`, `mean`, `variance`, `sampleSmall`, `sampleLarge`, `sample`).
 */
export const poisson: PoissonDistribution = {
  pdf: poissonPdf,
  cdf: poissonCdf,
  mean: poissonMean,
  variance: poissonVariance,
  sampleSmall: poissonSampleSmall,
  sampleLarge: poissonSampleLarge,
  sample: poissonSample,
};
