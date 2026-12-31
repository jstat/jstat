import { ibeta } from '../../special/beta.ts';
import { combination, combinationln } from '../../special/combinatorics.ts';
import { erfcinv } from '../../special/erf.ts';
import { gammaln } from '../../special/gamma.ts';

const HALF_LN_2PI = 0.5 * Math.log(2 * Math.PI);
const STIRLERR_C0 = 1 / 12;
const STIRLERR_C1 = -1 / 360;
const STIRLERR_C2 = 1 / 1260;
const STIRLERR_C3 = -1 / 1680;
const STIRLERR_C4 = 1 / 1188;
const BINOMIAL_INV_TOL = 1e-12;

/** Pure discrete binomial distribution namespace contract. */
export interface BinomialDistribution {
  readonly pdf: (k: number, n: number, p: number) => number;
  readonly cdf: (x: number, n: number, p: number) => number;
  readonly sf: (x: number, n: number, p: number) => number;
  readonly logpdf: (k: number, n: number, p: number) => number;
  readonly inv: (p: number, n: number, prob: number) => number;
}

/** Pure discrete negative binomial distribution namespace contract. */
export interface NegbinDistribution {
  readonly pdf: (k: number, r: number, p: number) => number | false;
  readonly cdf: (x: number, r: number, p: number) => number;
  readonly sf: (x: number, r: number, p: number) => number;
  readonly logpdf: (k: number, r: number, p: number) => number;
}

/** Pure discrete hypergeometric distribution namespace contract. */
export interface HypgeomDistribution {
  readonly pdf: (k: number, N: number, m: number, n: number) => number | false;
  readonly cdf: (x: number, N: number, m: number, n: number) => number;
  readonly sf: (x: number, N: number, m: number, n: number) => number;
  readonly logpdf: (k: number, N: number, m: number, n: number) => number;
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

function stirlerr(z: number): number {
  if (z >= 15) {
    const inv = 1 / z;
    const inv2 = inv * inv;
    return (
      inv *
      (STIRLERR_C0 +
        inv2 * (STIRLERR_C1 + inv2 * (STIRLERR_C2 + inv2 * (STIRLERR_C3 + inv2 * STIRLERR_C4))))
    );
  }
  return gammaln(z) - ((z - 0.5) * Math.log(z) - z + HALF_LN_2PI);
}

function bd0Exact(u: number, mu: number, diff: number): number {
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

function logGamma1p(b: number): number {
  if (b <= 0.01) {
    return (
      b *
      (-0.5772156649015329 +
        b *
          (0.8224670334241132 +
            b *
              (-0.4006856343865314 +
                b *
                  (0.2705808084277845 +
                    b *
                      (-0.20738555102867398 +
                        b *
                          (0.1695571769974082 +
                            b * (-0.1440498967688461 + b * 0.12550966952474304)))))))
    );
  }
  return gammaln(1 + b);
}

function logGammaRatioSmallB(a: number, b: number, scale: number): number {
  let shift = 0;
  let shiftedA = a;
  while (shiftedA < 15) {
    shift -= Math.log1p(b / shiftedA);
    shiftedA += 1;
  }
  const w = b / shiftedA;
  const u = Math.log1p(w);
  let term = -w * w;
  let log1pMinusW = term * 0.5;
  for (let k = 3; k <= 16; k += 1) {
    term *= -w;
    const next = log1pMinusW + term / k;
    if (next === log1pMinusW) {
      break;
    }
    log1pMinusW = next;
  }
  const inv = 1 / shiftedA;
  const inv2 = inv * inv;
  const dDelta =
    -inv *
    (STIRLERR_C0 * -Math.expm1(-u) +
      inv2 *
        (STIRLERR_C1 * -Math.expm1(-3 * u) +
          inv2 *
            (STIRLERR_C2 * -Math.expm1(-5 * u) +
              inv2 *
                (STIRLERR_C3 * -Math.expm1(-7 * u) + inv2 * STIRLERR_C4 * -Math.expm1(-9 * u)))));
  const scaled = shiftedA * scale;
  const logScaled =
    scaled > 1e-300 && Number.isFinite(scaled)
      ? Math.log(scaled)
      : Math.log(shiftedA) + (scale > 0.5 ? Math.log1p(scale - 1) : Math.log(scale));
  return shift + b * logScaled + shiftedA * log1pMinusW + (b - 0.5) * u + dDelta;
}

function logBinomMass(k: number, M: number, p: number, q: number, diff: number): number {
  if (M === 0) {
    return 0;
  }
  if (k === 0) {
    return M * (p <= 0.5 ? Math.log1p(-p) : Math.log(q));
  }
  if (k === M) {
    return M * (q <= 0.5 ? Math.log1p(-q) : Math.log(p));
  }
  const lo = Math.min(k, M - k);
  const hi = Math.max(k, M - k);
  return (
    -0.5 * (Math.log(lo) + Math.log(hi / M)) -
    HALF_LN_2PI +
    stirlerr(M) -
    stirlerr(k) -
    stirlerr(M - k) -
    bd0Exact(k, M * p, diff) -
    bd0Exact(M - k, M * q, -diff)
  );
}

function hypgeomLogMass(k: number, N: number, m: number, n: number): number {
  let kk = k;
  let mm = m;
  let nn = n;
  if (mm > N - mm) {
    kk = nn - kk;
    mm = N - mm;
  }
  if (nn > N - nn) {
    kk = mm - kk;
    nn = N - nn;
  }
  if (mm > nn) {
    const tmp = mm;
    mm = nn;
    nn = tmp;
  }
  if (N === 0 || mm === 0 || nn === 0) {
    return 0;
  }
  if (mm <= 16 && (kk === 0 || kk === mm)) {
    let total = 0;
    for (let j = 0; j < mm; j += 1) {
      total += kk === 0 ? Math.log1p(-nn / (N - j)) : Math.log((nn - j) / (N - j));
    }
    return total;
  }
  const p = nn / N;
  const q = (N - nn) / N;
  const diff = kk - mm * p;
  return Math.min(
    0,
    logBinomMass(kk, mm, p, q, diff) +
      logBinomMass(nn - kk, N - mm, p, q, -diff) -
      logBinomMass(nn, N, p, q, 0)
  );
}

function exactBetaCf(x: number, a: number, b: number): number {
  const fpmin = 1e-30;
  const qab = a + b;
  const qap = a + 1;
  const qam = a - 1;
  let c = 1;
  let d = 1 - (qab * x) / qap;

  if (Math.abs(d) < fpmin) {
    d = fpmin;
  }
  d = 1 / d;
  let h = d;

  const isLargeShape = a >= 5000 && b >= 5000;
  const maxIter = isLargeShape ? 1000 : 2000;
  const tol = isLargeShape ? 1e-13 : 1e-14;

  for (let m = 1; m <= maxIter; m += 1) {
    const m2 = 2 * m;
    let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < fpmin) {
      d = fpmin;
    }
    c = 1 + aa / c;
    if (Math.abs(c) < fpmin) {
      c = fpmin;
    }
    d = 1 / d;
    h *= d * c;

    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < fpmin) {
      d = fpmin;
    }
    c = 1 + aa / c;
    if (Math.abs(c) < fpmin) {
      c = fpmin;
    }
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < tol) {
      return h;
    }
  }

  return NaN;
}

function exactIbetaSmallBComplement(y: number, a: number, b: number): number {
  let term = 1;
  let sum = 0;
  for (let k = 1; k <= 64; k += 1) {
    term *= ((k - a) / k) * y;
    const add = term / (b + k);
    sum += add;
    if (term === 0 || Math.abs(add) <= Math.abs(sum) * 1e-16) {
      break;
    }
  }
  const logIy = logGammaRatioSmallB(a, b, y) - logGamma1p(b) + Math.log1p(b * sum);
  return Math.max(0, Math.min(1, -Math.expm1(logIy)));
}

function exactIbetaPair(x: number, y: number, a: number, b: number): number {
  if (x <= 0 || y <= 0) {
    return x <= 0 ? 0 : 1;
  }
  if (!Number.isFinite(a) || !Number.isFinite(b) || a <= 0 || b <= 0) {
    return NaN;
  }
  const s = a + b;
  if (!Number.isFinite(s)) {
    return NaN;
  }
  if (x === 0.5 && y === 0.5 && a === b) {
    return 0.5;
  }

  const useLower = y <= 0.5 ? y > (b + 1) / (s + 2) : x < (a + 1) / (s + 2);
  if (!useLower && b < 1 && a >= 1) {
    return exactIbetaSmallBComplement(y, a, b);
  }
  if (a < 15 && b < 15) {
    const raw = useLower ? ibeta(x, a, b) : ibeta(y, b, a);
    if (raw === false) {
      return NaN;
    }
    return useLower ? raw : Math.max(0, Math.min(1, 1 - raw));
  }

  const diffA = y <= 0.5 ? s * y - b : a - s * x;
  const muA = y <= 0.5 ? a - diffA : s * x;
  const muB = y <= 0.5 ? s * y : b + diffA;
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  const logBt =
    0.5 * (Math.log(lo) + Math.log(hi / s)) -
    HALF_LN_2PI -
    bd0Exact(a, muA, diffA) -
    bd0Exact(b, muB, -diffA) +
    stirlerr(s) -
    stirlerr(a) -
    stirlerr(b);

  const cf = useLower ? exactBetaCf(x, a, b) : exactBetaCf(y, b, a);
  if (Number.isNaN(cf)) {
    const raw = useLower ? ibeta(x, a, b) : ibeta(y, b, a);
    if (raw === false) {
      return NaN;
    }
    return useLower ? raw : Math.max(0, Math.min(1, 1 - raw));
  }

  const denom = useLower ? a : b;
  const term =
    logBt < -700 || logBt > 700
      ? Math.exp(logBt + Math.log(cf / denom))
      : (Math.exp(logBt) * cf) / denom;
  return Math.max(0, Math.min(1, useLower ? term : 1 - term));
}

function exactBinomialCdf(k: number, n: number, prob: number): number {
  if (k < 0 || k >= n) {
    return k < 0 ? 0 : 1;
  }
  if (prob === 0 || prob === 1) {
    return prob === 0 ? 1 : 0;
  }
  if (k === 0) {
    return prob < 0.5 ? Math.exp(n * Math.log1p(-prob)) : Math.pow(1 - prob, n);
  }
  return exactIbetaPair(1 - prob, prob, n - k, k + 1);
}

function exactBinomialSf(k: number, n: number, prob: number): number {
  if (k < 0 || k >= n) {
    return k < 0 ? 1 : 0;
  }
  if (prob === 0 || prob === 1) {
    return prob === 0 ? 0 : 1;
  }
  if (k === n - 1) {
    if (n === 1) {
      return prob;
    }
    return prob > 0.5 ? Math.exp(n * Math.log1p(prob - 1)) : Math.pow(prob, n);
  }
  if (k === 0) {
    return -Math.expm1(n * Math.log1p(-prob));
  }
  return exactIbetaPair(prob, 1 - prob, k + 1, n - k);
}

function binomialInvMeetsTarget(
  k: number,
  n: number,
  prob: number,
  useUpper: boolean,
  target: number
): boolean {
  return useUpper ? exactBinomialSf(k, n, prob) <= target : exactBinomialCdf(k, n, prob) >= target;
}

function binomialSf(x: number, n: number, p: number): number {
  if (p < 0 || p > 1 || n <= 0 || !Number.isFinite(n) || Number.isNaN(x) || Number.isNaN(p)) {
    return NaN;
  }
  return exactBinomialSf(Math.floor(x), n, p);
}

function binomialLogpdf(k: number, n: number, p: number): number {
  if (p < 0 || p > 1 || n < 0 || Number.isNaN(k) || Number.isNaN(n) || Number.isNaN(p)) {
    return NaN;
  }
  if (!Number.isInteger(k) || !Number.isInteger(n) || k < 0 || k > n) {
    return -Infinity;
  }
  if (p === 0 || p === 1) {
    return (p === 0 ? k === 0 : k === n) ? 0 : -Infinity;
  }
  if (k === 0) {
    return n === 0 ? 0 : n * Math.log1p(-p);
  }
  if (k === n) {
    return n * (p > 0.5 ? Math.log1p(p - 1) : Math.log(p));
  }
  if (p <= 0.5) {
    return Math.min(0, logBinomMass(k, n, p, 1 - p, k - n * p));
  }
  const q = 1 - p;
  return Math.min(0, logBinomMass(n - k, n, q, p, n - k - n * q));
}

function binomialInv(p: number, n: number, prob: number): number {
  if (
    Number.isNaN(p) ||
    Number.isNaN(n) ||
    Number.isNaN(prob) ||
    p < 0 ||
    p > 1 ||
    prob < 0 ||
    prob > 1 ||
    !Number.isInteger(n) ||
    n < 0
  ) {
    return NaN;
  }
  if (p === 0 || prob === 0 || n === 0) {
    return 0;
  }
  if (prob === 1 || p === 1) {
    return n;
  }

  const useUpper = p > 0.5;
  const target = useUpper ? (1 - p) * (1 + BINOMIAL_INV_TOL) : p * (1 - BINOMIAL_INV_TOL);
  const z = useUpper ? Math.SQRT2 * erfcinv(2 * (1 - p)) : -Math.SQRT2 * erfcinv(2 * p);
  const mu = n * prob;
  const sigma = Math.sqrt(n * prob * (1 - prob));
  const gamma = (1 - 2 * prob) / sigma;
  const cfRaw = mu + sigma * (z + ((z * z - 1) * gamma) / 6);
  const rawGuess = Number.isFinite(cfRaw) ? Math.round(cfRaw) : Math.round(mu);
  const guess = Math.max(0, Math.min(n, rawGuess));

  let lo = 0;
  let hi = n;
  if (binomialInvMeetsTarget(guess, n, prob, useUpper, target)) {
    hi = guess;
  } else {
    lo = guess + 1;
  }

  while (lo < hi) {
    const mid = lo + Math.floor((hi - lo) / 2);
    if (binomialInvMeetsTarget(mid, n, prob, useUpper, target)) {
      if (mid >= hi) {
        return binomialInvMeetsTarget(lo, n, prob, useUpper, target) ? lo : hi;
      }
      hi = mid;
    } else {
      const nextLo = mid + 1;
      if (nextLo <= lo) {
        return hi;
      }
      lo = nextLo;
    }
  }

  return lo;
}

function negbinSf(x: number, r: number, p: number): number {
  if (p < 0 || p > 1 || r <= 0 || !Number.isFinite(r) || Number.isNaN(x) || Number.isNaN(p)) {
    return NaN;
  }
  if (x < 0 || x === Infinity) {
    return x < 0 ? 1 : 0;
  }
  if (p === 0 || p === 1) {
    return p === 0 ? 1 : 0;
  }
  const floored = Math.floor(x);
  if (floored === 0) {
    const logP = p > 0.5 ? Math.log1p(p - 1) : Math.log(p);
    return -Math.expm1(r * logP);
  }
  if (r === 1) {
    return p < 0.5 ? Math.exp((floored + 1) * Math.log1p(-p)) : Math.pow(1 - p, floored + 1);
  }
  return exactIbetaPair(1 - p, p, floored + 1, r);
}

function negbinLogpdf(k: number, r: number, p: number): number {
  if (p < 0 || p > 1 || r <= 0 || !Number.isFinite(r) || Number.isNaN(k) || Number.isNaN(p)) {
    return NaN;
  }
  if (!Number.isInteger(k) || k < 0) {
    return -Infinity;
  }
  if (p === 0 || p === 1) {
    return p === 1 && k === 0 ? 0 : -Infinity;
  }
  const logP = p > 0.5 ? Math.log1p(p - 1) : Math.log(p);
  if (k === 0) {
    return r * logP;
  }
  if (r < 1) {
    return Math.min(
      0,
      logGammaRatioSmallB(k, r, 1) -
        Math.log(k) +
        Math.log(r) -
        logGamma1p(r) +
        k * Math.log1p(-p) +
        r * logP
    );
  }
  const s = k + r;
  const q = 1 - p;
  const logRScale = k <= r ? -Math.log1p(k / r) : Math.log(r / s);
  return Math.min(
    0,
    p > 0.5
      ? logRScale + logBinomMass(k, s, q, p, k - s * q)
      : logRScale + logBinomMass(r, s, p, q, r - s * p)
  );
}

function isInvalidHypgeomParams(N: number, m: number, n: number): boolean {
  return (
    Number.isNaN(N) ||
    Number.isNaN(m) ||
    Number.isNaN(n) ||
    N < 0 ||
    m < 0 ||
    n < 0 ||
    m > N ||
    n > N ||
    !Number.isInteger(N) ||
    !Number.isInteger(m) ||
    !Number.isInteger(n)
  );
}

function hypgeomSf(x: number, N: number, m: number, n: number): number {
  if (Number.isNaN(x) || isInvalidHypgeomParams(N, m, n)) {
    return NaN;
  }
  if (x < 0) {
    return 1;
  }
  const k = Math.floor(x);
  const lo = Math.max(0, m - (N - n));
  const hi = Math.min(m, n);
  if (k < lo || k >= hi) {
    return k < lo ? 1 : 0;
  }

  const mode = Math.floor(((m + 1) / (N + 2)) * (n + 1));
  if (k >= mode) {
    const startK = k + 1;
    let term = 1;
    let relSum = 1;
    for (let j = startK; j < hi; j += 1) {
      const ratio = ((m - j) / (j + 1)) * ((n - j) / (N - m - (n - j) + 1));
      term *= ratio;
      relSum += term;
      if (term === 0 || (ratio < 1 && term <= relSum * (1 - ratio) * 1e-16)) {
        break;
      }
    }
    return Math.min(1, Math.exp(hypgeomLogMass(startK, N, m, n) + Math.log(relSum)));
  }

  let term = 1;
  let relSum = 1;
  for (let j = k; j > lo; j -= 1) {
    const ratio = (j / (m - j + 1)) * ((N - m - (n - j)) / (n - j + 1));
    term *= ratio;
    relSum += term;
    if (term === 0 || (ratio < 1 && term <= relSum * (1 - ratio) * 1e-16)) {
      break;
    }
  }
  const lower = Math.min(1, Math.exp(hypgeomLogMass(k, N, m, n) + Math.log(relSum)));
  return Math.max(0, 1 - lower);
}

function hypgeomLogpdf(k: number, N: number, m: number, n: number): number {
  if (Number.isNaN(k) || isInvalidHypgeomParams(N, m, n)) {
    return NaN;
  }
  if (!Number.isInteger(k) || k < 0 || k < m - (N - n) || k > n || k > m) {
    return -Infinity;
  }
  return hypgeomLogMass(k, N, m, n);
}

/** Pure binomial discrete distribution (`pdf`, `cdf`, `sf`, `logpdf`, `inv`). */
export const binomial: BinomialDistribution = {
  pdf: binomialPdf,
  cdf: binomialCdf,
  sf: binomialSf,
  logpdf: binomialLogpdf,
  inv: binomialInv,
};

/** Pure negative binomial discrete distribution (`pdf`, `cdf`, `sf`, `logpdf`). */
export const negbin: NegbinDistribution = {
  pdf: negbinPdf,
  cdf: negbinCdf,
  sf: negbinSf,
  logpdf: negbinLogpdf,
};

/** Pure hypergeometric discrete distribution (`pdf`, `cdf`, `sf`, `logpdf`). */
export const hypgeom: HypgeomDistribution = {
  pdf: hypgeomPdf,
  cdf: hypgeomCdf,
  sf: hypgeomSf,
  logpdf: hypgeomLogpdf,
};
