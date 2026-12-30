import type { Rng } from '../../types.ts';
import { invokeRng } from '../../internal/invoke.ts';
import { betafn, ibeta, ibetainv } from '../../special/beta.ts';
import { gammaln, loggam } from '../../special/gamma.ts';
import { randg, randn } from '../../special/samplers.ts';
import { betaCdf } from '../continuous-bounded/beta-kumaraswamy-pareto.ts';
import { normalCdf } from './normal-lognormal-cauchy.ts';

/** Pure continuous Laplace distribution namespace contract. */
export interface LaplaceDistribution {
  readonly pdf: (x: number, mu: number, b: number) => number;
  readonly cdf: (x: number, mu: number, b: number) => number;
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
 * Evaluates the Student's t cumulative distribution function `P(T_dof <= x)`.
 * Exported directly for downstream pure-core callers (`noncentralt`, `hypothesis`, `models`).
 */
export function studenttCdf(x: number, dof: number): number {
  const dof2 = dof / 2;
  const res = ibeta((x + Math.sqrt(x * x + dof)) / (2 * Math.sqrt(x * x + dof)), dof2, dof2);
  return res === false ? NaN : res;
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

function noncentraltCdfLarge(y: number, halfDof: number, effNcp: number): number {
  const lambda = (effNcp * effNcp) / 2;
  if (!Number.isFinite(lambda) || !Number.isFinite(y) || !(halfDof > 0)) {
    return NaN;
  }
  if (effNcp < 0) {
    return 1;
  }
  if (y === 0) {
    return normalCdf(-effNcp, 0, 1);
  }
  const j0 = Math.floor(lambda);
  if (j0 >= Number.MAX_SAFE_INTEGER) {
    return NaN;
  }

  const logLambda = Math.log(lambda);
  const p0 = Math.exp(-lambda + j0 * logLambda - loggam(j0 + 1));
  const q0 = Math.exp(-lambda + (j0 + 0.5) * logLambda - loggam(j0 + 1.5));
  const termTol = 1e-16;

  let sum = p0 * betaCdf(y, j0 + 0.5, halfDof) + q0 * betaCdf(y, j0 + 1, halfDof);
  if (!Number.isFinite(sum)) {
    return NaN;
  }

  let pUp = p0;
  let qUp = q0;
  for (let j = j0 + 1; ; j += 1) {
    pUp *= lambda / j;
    qUp *= lambda / (j + 0.5);
    const term = pUp * betaCdf(y, j + 0.5, halfDof) + qUp * betaCdf(y, j + 1, halfDof);
    if (!Number.isFinite(term)) {
      return NaN;
    }
    sum += term;
    const weight = pUp + qUp;
    if (weight === 0 || (term <= termTol && weight <= termTol * (1 - lambda / (j + 1)))) {
      break;
    }
  }

  let pDn = p0;
  let qDn = q0;
  for (let j = j0 - 1; j >= 0; j -= 1) {
    pDn *= (j + 1) / lambda;
    qDn *= (j + 1.5) / lambda;
    const term = pDn * betaCdf(y, j + 0.5, halfDof) + qDn * betaCdf(y, j + 1, halfDof);
    if (!Number.isFinite(term)) {
      return NaN;
    }
    sum += term;
    const weight = pDn + qDn;
    if (
      weight === 0 ||
      (j < lambda - 1.5 && term <= termTol && weight <= termTol * (1 - (j + 1.5) / lambda))
    ) {
      break;
    }
  }

  const prob = normalCdf(-effNcp, 0, 1) + 0.5 * sum;
  return prob > 1 ? 1 : prob;
}

function noncentraltCdf(x: number, dof: number, ncp: number): number {
  const tol = 1e-14;
  const minIterations = 200;

  if (Math.abs(ncp) < tol) {
    return studenttCdf(x, dof);
  }

  const flip = x < 0;
  const effNcp = flip ? -ncp : ncp;
  const lambda = (effNcp * effNcp) / 2;
  const y = (x * x) / (x * x + dof);

  if (!(lambda <= 50)) {
    const prob = noncentraltCdfLarge(y, dof / 2, effNcp);
    return flip ? 1 - prob : prob;
  }

  let prob = normalCdf(-effNcp, 0, 1);
  let value = tol + 1;
  let lastvalue = value;
  let j = 0;
  let p = Math.exp(-lambda);
  let q = Math.exp(-lambda - 0.5 * Math.log(2) - gammaln(3 / 2)) * effNcp;

  while (j < minIterations || lastvalue > tol || value > tol) {
    lastvalue = value;
    if (j > 0) {
      p *= (effNcp * effNcp) / (2 * j);
      q *= (effNcp * effNcp) / (2 * (j + 0.5));
    }
    value = p * betaCdf(y, j + 0.5, dof / 2) + q * betaCdf(y, j + 1, dof / 2);
    prob += 0.5 * value;
    j += 1;
  }

  return flip ? 1 - prob : prob;
}

function noncentraltPdf(x: number, dof: number, ncp: number): number {
  const tol = 1e-14;
  if (Math.abs(ncp) < tol) {
    return studenttPdf(x, dof);
  }

  if (Math.abs(x) < tol) {
    return Math.exp(
      gammaln((dof + 1) / 2) - (ncp * ncp) / 2 - 0.5 * Math.log(Math.PI * dof) - gammaln(dof / 2)
    );
  }

  return (
    (dof / x) *
    (noncentraltCdf(x * Math.sqrt(1 + 2 / dof), dof + 2, ncp) - noncentraltCdf(x, dof, ncp))
  );
}

/**
 * Pure Laplace continuous distribution
 * (`pdf`, `cdf`, `mean`, `median`, `mode`, `sample`, `variance`).
 */
export const laplace: LaplaceDistribution = {
  pdf: laplacePdf,
  cdf: laplaceCdf,
  mean: laplaceMean,
  median: laplaceMedian,
  mode: laplaceMode,
  sample: laplaceSample,
  variance: laplaceVariance,
};

/**
 * Pure Student's t continuous distribution
 * (`pdf`, `cdf`, `inv`, `mean`, `median`, `mode`, `sample`, `variance`).
 */
export const studentt: StudenttDistribution = {
  pdf: studenttPdf,
  cdf: studenttCdf,
  inv: studenttInv,
  mean: studenttMean,
  median: studenttMedian,
  mode: studenttMode,
  sample: studenttSample,
  variance: studenttVariance,
};

/**
 * Pure noncentral t continuous distribution (`pdf`, `cdf`).
 */
export const noncentralt: NoncentraltDistribution = {
  pdf: noncentraltPdf,
  cdf: noncentraltCdf,
};
