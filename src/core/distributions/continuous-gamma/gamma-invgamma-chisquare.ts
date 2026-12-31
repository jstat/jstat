import type { Rng } from '../../types.ts';
import { gammaln, gammapinv, lowRegGamma, uppRegGamma } from '../../special/gamma.ts';
import { randg } from '../../special/samplers.ts';

/** Pure continuous gamma distribution namespace contract. */
export interface GammaDistribution {
  readonly pdf: (x: number, shape: number, scale: number) => number;
  readonly cdf: (x: number, shape: number, scale: number) => number;
  readonly inv: (p: number, shape: number, scale: number) => number;
  readonly mean: (shape: number, scale: number) => number;
  readonly mode: (shape: number, scale: number) => number | undefined;
  readonly sample: (shape: number, scale: number, rng: Rng) => number;
  readonly variance: (shape: number, scale: number) => number;
}

/** Pure continuous inverse-gamma distribution namespace contract. */
export interface InvgammaDistribution {
  readonly pdf: (x: number, shape: number, scale: number) => number;
  readonly cdf: (x: number, shape: number, scale: number) => number;
  readonly inv: (p: number, shape: number, scale: number) => number;
  readonly mean: (shape: number, scale: number) => number | undefined;
  readonly mode: (shape: number, scale: number) => number;
  readonly sample: (shape: number, scale: number, rng: Rng) => number;
  readonly variance: (shape: number, scale: number) => number | undefined;
}

/** Pure continuous chi-square distribution namespace contract. */
export interface ChisquareDistribution {
  readonly pdf: (x: number, dof: number) => number;
  readonly cdf: (x: number, dof: number) => number;
  readonly inv: (p: number, dof: number) => number;
  readonly mean: (dof: number) => number;
  readonly median: (dof: number) => number;
  readonly mode: (dof: number) => number;
  readonly sample: (dof: number, rng: Rng) => number;
  readonly variance: (dof: number) => number;
}

function gammaPdf(x: number, shape: number, scale: number): number {
  if (x < 0) {
    return 0;
  }
  return x === 0 && shape === 1
    ? 1 / scale
    : Math.exp((shape - 1) * Math.log(x) - x / scale - gammaln(shape) - shape * Math.log(scale));
}

function gammaCdf(x: number, shape: number, scale: number): number {
  if (x < 0) {
    return 0;
  }
  return lowRegGamma(shape, x / scale);
}

function gammaInv(p: number, shape: number, scale: number): number {
  return gammapinv(p, shape) * scale;
}

function gammaMean(shape: number, scale: number): number {
  return shape * scale;
}

function gammaMode(shape: number, scale: number): number | undefined {
  return shape > 1 ? (shape - 1) * scale : undefined;
}

function gammaSample(shape: number, scale: number, rng: Rng): number {
  return randg(shape, rng) * scale;
}

function gammaVariance(shape: number, scale: number): number {
  return shape * scale * scale;
}

function invgammaPdf(x: number, shape: number, scale: number): number {
  if (x <= 0) {
    return 0;
  }
  return Math.exp(
    -(shape + 1) * Math.log(x) - scale / x - gammaln(shape) + shape * Math.log(scale)
  );
}

function invgammaCdf(x: number, shape: number, scale: number): number {
  if (x <= 0) {
    return 0;
  }
  return uppRegGamma(shape, scale / x);
}

function invgammaInv(p: number, shape: number, scale: number): number {
  return scale / gammapinv(1 - p, shape);
}

function invgammaMean(shape: number, scale: number): number | undefined {
  return shape > 1 ? scale / (shape - 1) : undefined;
}

function invgammaMode(shape: number, scale: number): number {
  return scale / (shape + 1);
}

function invgammaSample(shape: number, scale: number, rng: Rng): number {
  return scale / randg(shape, rng);
}

function invgammaVariance(shape: number, scale: number): number | undefined {
  if (shape <= 2) {
    return undefined;
  }
  return (scale * scale) / ((shape - 1) * (shape - 1) * (shape - 2));
}

function chisquarePdf(x: number, dof: number): number {
  if (x < 0) {
    return 0;
  }
  return x === 0 && dof === 2
    ? 0.5
    : Math.exp((dof / 2 - 1) * Math.log(x) - x / 2 - (dof / 2) * Math.log(2) - gammaln(dof / 2));
}

function chisquareCdf(x: number, dof: number): number {
  if (x < 0) {
    return 0;
  }
  return lowRegGamma(dof / 2, x / 2);
}

function chisquareInv(p: number, dof: number): number {
  return 2 * gammapinv(p, 0.5 * dof);
}

function chisquareMean(dof: number): number {
  return dof;
}

function chisquareMedian(dof: number): number {
  return dof * Math.pow(1 - 2 / (9 * dof), 3);
}

function chisquareMode(dof: number): number {
  return dof - 2 > 0 ? dof - 2 : 0;
}

function chisquareSample(dof: number, rng: Rng): number {
  return randg(dof / 2, rng) * 2;
}

function chisquareVariance(dof: number): number {
  return 2 * dof;
}

/** Pure gamma continuous distribution (`pdf`, `cdf`, `inv`, `mean`, `mode`, `sample`, `variance`). */
export const gamma: GammaDistribution = {
  pdf: gammaPdf,
  cdf: gammaCdf,
  inv: gammaInv,
  mean: gammaMean,
  mode: gammaMode,
  sample: gammaSample,
  variance: gammaVariance,
};

/**
 * Pure inverse-gamma continuous distribution
 * (`pdf`, `cdf`, `inv`, `mean`, `mode`, `sample`, `variance`).
 */
export const invgamma: InvgammaDistribution = {
  pdf: invgammaPdf,
  cdf: invgammaCdf,
  inv: invgammaInv,
  mean: invgammaMean,
  mode: invgammaMode,
  sample: invgammaSample,
  variance: invgammaVariance,
};

/**
 * Pure chi-square continuous distribution
 * (`pdf`, `cdf`, `inv`, `mean`, `median`, `mode`, `sample`, `variance`).
 */
export const chisquare: ChisquareDistribution = {
  pdf: chisquarePdf,
  cdf: chisquareCdf,
  inv: chisquareInv,
  mean: chisquareMean,
  median: chisquareMedian,
  mode: chisquareMode,
  sample: chisquareSample,
  variance: chisquareVariance,
};
