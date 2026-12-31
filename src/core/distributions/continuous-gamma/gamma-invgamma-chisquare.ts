import type { Rng } from '../../types.ts';
import { gammaln, gammapinv, lowRegGamma, uppRegGamma } from '../../special/gamma.ts';
import { randg } from '../../special/samplers.ts';

/** Pure continuous gamma distribution namespace contract. */
export interface GammaDistribution {
  readonly pdf: (x: number, shape: number, scale: number) => number;
  readonly cdf: (x: number, shape: number, scale: number) => number;
  readonly sf: (x: number, shape: number, scale: number) => number;
  readonly logpdf: (x: number, shape: number, scale: number) => number;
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
  readonly sf: (x: number, shape: number, scale: number) => number;
  readonly logpdf: (x: number, shape: number, scale: number) => number;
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
  readonly sf: (x: number, dof: number) => number;
  readonly logpdf: (x: number, dof: number) => number;
  readonly inv: (p: number, dof: number) => number;
  readonly mean: (dof: number) => number;
  readonly median: (dof: number) => number;
  readonly mode: (dof: number) => number;
  readonly sample: (dof: number, rng: Rng) => number;
  readonly variance: (dof: number) => number;
}

// Exact Taylor coefficients (-1)^k * zeta(k) / k (k = 1..16, with c_1 = -gamma)
// for ln(Gamma(1 + a)) = sum_{k=1..16} c_k * a^k on 0 < a <= 0.1 (truncation < 1e-18).
const GAMMA_LN1P_COEFFS: readonly number[] = [
  -0.5772156649015329, 0.8224670334241132, -0.40068563438653143, 0.27058080842778454,
  -0.20738555102867398, 0.1695571769974082, -0.1440498967688461, 0.12550966952474304,
  -0.11133426586956469, 0.1000994575127818, -0.09095401714582904, 0.083353840546109,
  -0.0769325164113522, 0.07143294629536133, -0.06666870588242046, 0.06250095514121304,
];

function uppRegGammaTail(a: number, x: number): number {
  if (a > 0.1 || !(x > 0) || x >= a + 1) {
    return uppRegGamma(a, x);
  }
  let lnG1p = GAMMA_LN1P_COEFFS[GAMMA_LN1P_COEFFS.length - 1];
  for (let i = GAMMA_LN1P_COEFFS.length - 2; i >= 0; i -= 1) {
    lnG1p = lnG1p * a + GAMMA_LN1P_COEFFS[i];
  }
  lnG1p *= a;
  const logXaOverG1p = a * Math.log(x) - lnG1p;
  const termA = -Math.expm1(logXaOverG1p);
  let fac = x;
  let sum = fac / (a + 1);
  for (let n = 2; n <= 60; n += 1) {
    fac = (-fac * x) / n;
    const term = fac / (a + n);
    sum += term;
    if (Math.abs(term) <= Math.abs(sum) * 1e-16) {
      break;
    }
  }
  const res = termA + a * Math.exp(logXaOverG1p) * sum;
  return res < 0 ? 0 : res > 1 ? 1 : res;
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

function gammaSf(x: number, shape: number, scale: number): number {
  if (!(shape > 0 && scale > 0) || Number.isNaN(x)) {
    return NaN;
  }
  return x < 0 ? 1 : uppRegGammaTail(shape, x / scale);
}

function gammaLogpdf(x: number, shape: number, scale: number): number {
  if (!(shape > 0 && scale > 0) || Number.isNaN(x)) {
    return NaN;
  }
  if (x < 0 || x === Infinity) {
    return -Infinity;
  }
  if (x === 0) {
    return shape === 1 ? 0 - Math.log(scale) : shape < 1 ? Infinity : -Infinity;
  }
  return (shape - 1) * Math.log(x) - x / scale - gammaln(shape) - shape * Math.log(scale);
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

function invgammaSf(x: number, shape: number, scale: number): number {
  if (!(shape > 0 && scale > 0) || Number.isNaN(x)) {
    return NaN;
  }
  if (x <= 0) {
    return 1;
  }
  const z = scale / x;
  if (Number.isFinite(x) && Number.isFinite(shape) && Number.isFinite(scale)) {
    if (z < 2.2250738585072014e-308) {
      return Math.min(1, Math.exp(shape * (Math.log(scale) - Math.log(x)) - gammaln(shape + 1)));
    }
    if (shape <= 0.1 && z < shape + 1) {
      const q = uppRegGammaTail(shape, z);
      if (q < 0.5) {
        return 1 - q;
      }
    }
  }
  return lowRegGamma(shape, z);
}

function invgammaLogpdf(x: number, shape: number, scale: number): number {
  if (!(shape > 0 && scale > 0) || Number.isNaN(x)) {
    return NaN;
  }
  if (x <= 0 || x === Infinity) {
    return -Infinity;
  }
  return -(shape + 1) * Math.log(x) - scale / x - gammaln(shape) + shape * Math.log(scale);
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

function chisquareSf(x: number, dof: number): number {
  if (!(dof > 0) || Number.isNaN(x)) {
    return NaN;
  }
  return x < 0 ? 1 : uppRegGammaTail(dof / 2, x / 2);
}

function chisquareLogpdf(x: number, dof: number): number {
  if (!(dof > 0) || Number.isNaN(x)) {
    return NaN;
  }
  if (x < 0 || x === Infinity) {
    return -Infinity;
  }
  if (x === 0) {
    return dof === 2 ? -Math.LN2 : dof < 2 ? Infinity : -Infinity;
  }
  const halfDof = dof / 2;
  return (halfDof - 1) * Math.log(x) - x / 2 - halfDof * Math.LN2 - gammaln(halfDof);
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

/** Pure gamma continuous distribution (`pdf`, `cdf`, `sf`, `logpdf`, `inv`, `mean`, `mode`, `sample`, `variance`). */
export const gamma: GammaDistribution = {
  pdf: gammaPdf,
  cdf: gammaCdf,
  sf: gammaSf,
  logpdf: gammaLogpdf,
  inv: gammaInv,
  mean: gammaMean,
  mode: gammaMode,
  sample: gammaSample,
  variance: gammaVariance,
};

/**
 * Pure inverse-gamma continuous distribution
 * (`pdf`, `cdf`, `sf`, `logpdf`, `inv`, `mean`, `mode`, `sample`, `variance`).
 */
export const invgamma: InvgammaDistribution = {
  pdf: invgammaPdf,
  cdf: invgammaCdf,
  sf: invgammaSf,
  logpdf: invgammaLogpdf,
  inv: invgammaInv,
  mean: invgammaMean,
  mode: invgammaMode,
  sample: invgammaSample,
  variance: invgammaVariance,
};

/**
 * Pure chi-square continuous distribution
 * (`pdf`, `cdf`, `sf`, `logpdf`, `inv`, `mean`, `median`, `mode`, `sample`, `variance`).
 */
export const chisquare: ChisquareDistribution = {
  pdf: chisquarePdf,
  cdf: chisquareCdf,
  sf: chisquareSf,
  logpdf: chisquareLogpdf,
  inv: chisquareInv,
  mean: chisquareMean,
  median: chisquareMedian,
  mode: chisquareMode,
  sample: chisquareSample,
  variance: chisquareVariance,
};
