import { combination, combinationln } from '../../special/combinatorics.ts';
import { gammaln } from '../../special/gamma.ts';

/** Pure discrete binomial distribution namespace contract. */
export interface BinomialDistribution {
  readonly pdf: (k: number, n: number, p: number) => number;
  readonly cdf: (x: number, n: number, p: number) => number;
}

/** Pure discrete negative binomial distribution namespace contract. */
export interface NegbinDistribution {
  readonly pdf: (k: number, r: number, p: number) => number | false;
  readonly cdf: (x: number, r: number, p: number) => number;
}

/** Pure discrete hypergeometric distribution namespace contract. */
export interface HypgeomDistribution {
  readonly pdf: (k: number, N: number, m: number, n: number) => number | false;
  readonly cdf: (x: number, N: number, m: number, n: number) => number;
}

function betinc(x: number, a: number, b: number, eps: number): number {
  let a0 = 0;
  let b0 = 1;
  let a1 = 1;
  let b1 = 1;
  let m9 = 0;
  let a2 = 0;

  while (Math.abs((a1 - a2) / a1) > eps) {
    a2 = a1;
    let c9 = (-(a + m9) * (a + b + m9) * x) / (a + 2 * m9) / (a + 2 * m9 + 1);
    a0 = a1 + c9 * a0;
    b0 = b1 + c9 * b0;
    m9 += 1;
    c9 = (m9 * (b - m9) * x) / (a + 2 * m9 - 1) / (a + 2 * m9);
    a1 = a0 + c9 * a1;
    b1 = b0 + c9 * b1;
    a0 /= b1;
    b0 /= b1;
    a1 /= b1;
    b1 = 1;
  }

  return a1 / a;
}

/**
 * Evaluates the binomial PMF `C(n, k) * p^k * (1 - p)^(n - k)`.
 * Supports non-integer `k` and `n` via `combination` (used directly by `centralF.pdf`).
 */
export function binomialPdf(k: number, n: number, p: number): number {
  if (p < 0 || p > 1 || n < 0 || Number.isNaN(k) || Number.isNaN(n) || Number.isNaN(p)) {
    return NaN;
  }
  if (k < 0 || k > n) {
    return 0;
  }
  if (p === 0 || p === 1) {
    return n * p === k ? 1 : 0;
  }
  const coeff = combination(n, k);
  const pk = Math.pow(p, k);
  const qnk = Math.pow(1 - p, n - k);
  if (
    Number.isFinite(coeff) &&
    Number.isFinite(pk) &&
    Number.isFinite(qnk) &&
    pk > 1e-300 &&
    qnk > 1e-300
  ) {
    return coeff * pk * qnk;
  }
  return Math.exp(combinationln(n, k) + k * Math.log(p) + (n - k) * Math.log(1 - p));
}

function binomialCdf(x: number, n: number, p: number): number {
  const eps = 1e-10;
  if (x < 0) {
    return 0;
  }
  if (x >= n) {
    return 1;
  }
  if (p < 0 || p > 1 || n <= 0) {
    return NaN;
  }

  const floored = Math.floor(x);
  const z = p;
  const a = floored + 1;
  const b = n - floored;
  const s = a + b;
  const bt = Math.exp(gammaln(s) - gammaln(b) - gammaln(a) + a * Math.log(z) + b * Math.log(1 - z));
  const betacdf =
    z < (a + 1) / (s + 2) ? bt * betinc(z, a, b, eps) : 1 - bt * betinc(1 - z, b, a, eps);

  return Math.round((1 - betacdf) * (1 / eps)) / (1 / eps);
}

function negbinPdf(k: number, r: number, p: number): number | false {
  if (k !== k >>> 0) {
    return false;
  }
  const coeff = combination(k + r - 1, r - 1);
  const qk = Math.pow(1 - p, k);
  const pr = Math.pow(p, r);
  if (
    Number.isFinite(coeff) &&
    Number.isFinite(qk) &&
    Number.isFinite(pr) &&
    (p === 1 || qk > 1e-300) &&
    (p === 0 || pr > 1e-300)
  ) {
    return coeff * qk * pr;
  }
  if (p < 0 || p > 1 || r < 1 || !Number.isFinite(r)) {
    return coeff * qk * pr;
  }
  if (p === 0 || p === 1) {
    return 0;
  }
  return Math.exp(combinationln(k + r - 1, r - 1) + k * Math.log(1 - p) + r * Math.log(p));
}

function negbinCdf(x: number, r: number, p: number): number {
  if (x < 0) {
    return 0;
  }
  let total = 0;
  for (let k = 0; k <= x; k += 1) {
    const term = negbinPdf(k, r, p);
    if (term !== false) {
      total += term;
    }
  }
  return total;
}

function hypgeomPdf(k: number, N: number, m: number, n: number): number | false {
  if (Number.isNaN(k)) {
    return false;
  }
  if (k < 0 || k < m - (N - n) || k > n || k > m) {
    return 0;
  }
  if (m * 2 > N) {
    if (n * 2 > N) {
      return hypgeomPdf(N - m - n + k, N, N - m, N - n);
    }
    return hypgeomPdf(n - k, N, N - m, n);
  }
  if (n * 2 > N) {
    return hypgeomPdf(m - k, N, m, N - n);
  }
  if (m < n) {
    return hypgeomPdf(k, N, n, m);
  }

  let scaledPdf = 1;
  let samplesDone = 0;
  for (let i = 0; i < k; i += 1) {
    while (scaledPdf > 1 && samplesDone < n) {
      scaledPdf *= 1 - m / (N - samplesDone);
      samplesDone += 1;
    }
    scaledPdf *= ((n - i) * (m - i)) / ((i + 1) * (N - m - n + i + 1));
  }
  for (; samplesDone < n; samplesDone += 1) {
    scaledPdf *= 1 - m / (N - samplesDone);
  }

  return Math.min(1, Math.max(0, scaledPdf));
}

function hypgeomCdf(x: number, N: number, m: number, n: number): number {
  const floored = Math.floor(x);
  if (floored < 0 || floored < m - (N - n)) {
    return 0;
  }
  if (floored >= n || floored >= m) {
    return 1;
  }
  if (m * 2 > N) {
    if (n * 2 > N) {
      return hypgeomCdf(N - m - n + floored, N, N - m, N - n);
    }
    return 1 - hypgeomCdf(n - floored - 1, N, N - m, n);
  }
  if (n * 2 > N) {
    return 1 - hypgeomCdf(m - floored - 1, N, m, N - n);
  }
  if (m < n) {
    return hypgeomCdf(floored, N, n, m);
  }

  let scaledCdf = 1;
  let scaledPdf = 1;
  let samplesDone = 0;
  for (let i = 0; i < floored; i += 1) {
    while (scaledCdf > 1 && samplesDone < n) {
      const factor = 1 - m / (N - samplesDone);
      scaledPdf *= factor;
      scaledCdf *= factor;
      samplesDone += 1;
    }
    scaledPdf *= ((n - i) * (m - i)) / ((i + 1) * (N - m - n + i + 1));
    scaledCdf += scaledPdf;
  }
  for (; samplesDone < n; samplesDone += 1) {
    scaledCdf *= 1 - m / (N - samplesDone);
  }

  return Math.min(1, Math.max(0, scaledCdf));
}

/** Pure binomial discrete distribution (`pdf`, `cdf`). */
export const binomial: BinomialDistribution = {
  pdf: binomialPdf,
  cdf: binomialCdf,
};

/** Pure negative binomial discrete distribution (`pdf`, `cdf`). */
export const negbin: NegbinDistribution = {
  pdf: negbinPdf,
  cdf: negbinCdf,
};

/** Pure hypergeometric discrete distribution (`pdf`, `cdf`). */
export const hypgeom: HypgeomDistribution = {
  pdf: hypgeomPdf,
  cdf: hypgeomCdf,
};
