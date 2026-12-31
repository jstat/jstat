import { erfcinv } from './erf.ts';

const LANCZOS_G = 7;
const LANCZOS_P: readonly number[] = [
  0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313,
  -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6,
  1.5056327351493116e-7,
];
const SQRT_2PI = Math.sqrt(2 * Math.PI);

const EXACT_FACTORIALS: readonly number[] = [
  1, 1, 2, 6, 24, 120, 720, 5040, 40320, 362880, 3628800, 39916800, 479001600, 6227020800,
  87178291200, 1307674368000, 20922789888000, 355687428096000, 6402373705728000, 121645100408832000,
  2432902008176640000, 51090942171709440000, 1124000727777607680000,
];

const LOGGAM_A: readonly number[] = [
  8.333333333333333e-2, -2.777777777777778e-3, 7.936507936507937e-4, -5.952380952380952e-4,
  8.417508417508418e-4, -1.917526917526918e-3, 6.41025641025641e-3, -2.955065359477124e-2,
  1.796443723688307e-1, -1.3924322169059,
];

function gammalnLanczos(x: number): number {
  const z = x - 1;
  let ser = LANCZOS_P[0];
  for (let i = 1; i < LANCZOS_P.length; i += 1) {
    ser += LANCZOS_P[i] / (z + i);
  }
  const t = z + LANCZOS_G + 0.5;
  return Math.log(SQRT_2PI * ser) + (z + 0.5) * Math.log(t) - t;
}

/**
 * Evaluates the natural logarithm of the gamma function `ln(Gamma(x))` via the 9-term Lanczos (`g = 7`) approximation.
 */
export function gammaln(x: number): number {
  if (x === 1 || x === 2) {
    return 0;
  }
  if (x < 0.5 && x > 0) {
    return gammalnLanczos(x + 1) - Math.log(x);
  }
  return gammalnLanczos(x);
}

/**
 * Evaluates `ln(Gamma(x))` via the SPECFUN Stirling/Bernoulli asymptotic expansion (used by Poisson sampling).
 */
export function loggam(x: number): number {
  if (x === 1 || x === 2) {
    return 0;
  }

  let x0 = x;
  let n = 0;
  if (x <= 7 && Number.isFinite(x)) {
    n = Math.floor(7 - x);
    x0 = x + n;
  }

  const x2 = 1 / (x0 * x0);
  const xp = 2 * Math.PI;
  let gl0 = LOGGAM_A[9];
  for (let k = 8; k >= 0; k -= 1) {
    gl0 *= x2;
    gl0 += LOGGAM_A[k];
  }

  let gl = gl0 / x0 + 0.5 * Math.log(xp) + (x0 - 0.5) * Math.log(x0) - x0;
  if (x <= 7 && Number.isFinite(x)) {
    for (let k = n - 1; k >= 0; k -= 1) {
      gl -= Math.log(x + k);
    }
  }
  return gl;
}

function gammafnPositive(x: number): number {
  if (x >= 1 && x <= 23 && Number.isInteger(x)) {
    return EXACT_FACTORIALS[x - 1];
  }
  if (x < 0.5) {
    return gammafnPositive(x + 1) / x;
  }

  const z = x - 1;
  let ser = LANCZOS_P[0];
  for (let i = 1; i < LANCZOS_P.length; i += 1) {
    ser += LANCZOS_P[i] / (z + i);
  }
  const t = z + LANCZOS_G + 0.5;
  if (x > 140) {
    const halfPow = Math.pow(t, 0.5 * (z + 0.5));
    return halfPow * Math.exp(-t) * (SQRT_2PI * ser) * halfPow;
  }
  return SQRT_2PI * ser * Math.pow(t, z + 0.5) * Math.exp(-t);
}

/**
 * Evaluates the gamma function `Gamma(x)` using exact factorials on `1..23`, 9-term Lanczos (`g = 7`),
 * and Euler's reflection formula with reduced-angle sine for `x < 0`.
 * Overflows to `Infinity` at and above `171.6243769536076`.
 */
export function gammafn(x: number): number {
  if (Number.isNaN(x)) {
    return NaN;
  }
  if (x >= 171.6243769536076) {
    return Infinity;
  }
  if (x <= 0) {
    if (x === 0) {
      return 1 / x;
    }
    if (!Number.isFinite(x)) {
      return NaN;
    }
    const k = Math.round(x);
    const r = x - k;
    if (r === 0) {
      return NaN;
    }
    const sign = Math.abs(k) % 2 === 0 ? 1 : -1;
    const denomSin = sign * Math.sin(Math.PI * r);
    const reflected = 1 - x;
    if (reflected >= 171.6243769536076) {
      const factSign = denomSin < 0 ? -1 : 1;
      return factSign * Math.exp(Math.log(Math.PI / Math.abs(denomSin)) - gammaln(reflected));
    }
    const gRef = gammafnPositive(reflected);
    if (!Number.isFinite(gRef)) {
      const factSign = denomSin < 0 ? -1 : 1;
      return factSign * Math.exp(Math.log(Math.PI / Math.abs(denomSin)) - gammaln(reflected));
    }
    return Math.PI / (denomSin * gRef);
  }
  return gammafnPositive(x);
}

function lowGammaSeries(a: number, x: number, aln: number): number {
  const itmax = Math.max(400, Math.ceil(20 * Math.sqrt(a) + 200));
  let ap = a;
  let sum = 1 / a;
  let del = sum;
  for (let i = 1; i <= itmax; i += 1) {
    ap += 1;
    del *= x / ap;
    sum += del;
    if (Math.abs(del) <= Math.abs(sum) * 1e-16) {
      break;
    }
  }
  return sum * Math.exp(-x + a * Math.log(x) - aln);
}

function uppGammaCf(a: number, x: number, aln: number): number {
  const itmax = Math.max(400, Math.ceil(20 * Math.sqrt(a) + 200));
  const fpmin = 1e-300;
  let b = x + 1 - a;
  let c = 1 / fpmin;
  let d = 1 / (Math.abs(b) >= fpmin ? b : fpmin);
  let h = d;
  for (let i = 1; i <= itmax; i += 1) {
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
  return h * Math.exp(-x + a * Math.log(x) - aln);
}

/**
 * Evaluates the lower regularized incomplete gamma function `P(a, x)`.
 * Returns `NaN` for `x < 0 || a <= 0`, and `0` at `x === 0` for finite `a > 0`.
 */
export function lowRegGamma(a: number, x: number): number {
  if (Number.isNaN(a) || Number.isNaN(x) || x < 0 || a <= 0) {
    return NaN;
  }
  if (x === 0) {
    return Number.isFinite(a) ? 0 : NaN;
  }
  if (!Number.isFinite(a)) {
    return NaN;
  }
  if (!Number.isFinite(x)) {
    return 1;
  }

  const aln = gammaln(a);
  return x < a + 1 ? lowGammaSeries(a, x, aln) : 1 - uppGammaCf(a, x, aln);
}

/**
 * Internal helper evaluating the upper regularized incomplete gamma function `Q(a, x) = 1 - P(a, x)`
 * directly via continued fraction when `x >= a + 1` to avoid upper-tail cancellation.
 */
export function uppRegGamma(a: number, x: number): number {
  if (Number.isNaN(a) || Number.isNaN(x) || x < 0 || a <= 0) {
    return NaN;
  }
  if (x === 0) {
    return Number.isFinite(a) ? 1 : NaN;
  }
  if (!Number.isFinite(a)) {
    return NaN;
  }
  if (!Number.isFinite(x)) {
    return 0;
  }

  const aln = gammaln(a);
  return x < a + 1 ? 1 - lowGammaSeries(a, x, aln) : uppGammaCf(a, x, aln);
}

/**
 * Evaluates the unregularized lower incomplete gamma function `gamma(a, x) = P(a, x) * Gamma(a)`.
 * Evaluates the unregularized series or log-domain form directly when `Gamma(a)` overflows.
 */
export function gammap(a: number, x: number): number {
  if (Number.isNaN(a) || Number.isNaN(x) || x < 0 || a <= 0) {
    return NaN;
  }
  if (x === 0) {
    return Number.isFinite(a) ? 0 : NaN;
  }

  const gammaA = gammafn(a);
  if (Number.isFinite(gammaA)) {
    return lowRegGamma(a, x) * gammaA;
  }
  if (!Number.isFinite(a)) {
    return NaN;
  }

  if (x < a + 1) {
    const itmax = Math.max(400, Math.ceil(20 * Math.sqrt(a) + 200));
    let ap = a;
    let sum = 1 / a;
    let del = sum;
    for (let i = 1; i <= itmax; i += 1) {
      ap += 1;
      del *= x / ap;
      sum += del;
      if (Math.abs(del) <= Math.abs(sum) * 1e-16) {
        break;
      }
    }
    return Math.exp(Math.log(sum) + a * Math.log(x) - x);
  }

  return Math.exp(Math.log(lowRegGamma(a, x)) + gammaln(a));
}

function gammapinvInitialGuess(p: number, a: number, gln: number, useUpper: boolean): number {
  const a1 = a - 1;
  const q = 1 - p;

  if (!useUpper) {
    const logXpow = (Math.log(p) + gammaln(a + 1)) / a;
    if (logXpow < -745) {
      return 0;
    }
    const xPow = Math.exp(logXpow);
    if (a > 1) {
      const z = -Math.SQRT2 * erfcinv(2 * p);
      const wh = 1 - 1 / (9 * a) + z / (3 * Math.sqrt(a));
      if (wh > 0.25) {
        return a * wh * wh * wh;
      }
      return xPow < 0.5 * (a + 1) ? xPow * (1 + xPow / (a + 1)) : xPow;
    }
    const t = 1 - a * (0.253 + a * 0.12);
    if (p < t && xPow < 0.5 * (a + 1)) {
      return xPow * (1 + xPow / (a + 1));
    }
    if (p < t) {
      return Math.pow(p / t, 1 / a);
    }
    return 1 - Math.log(1 - (p - t) / (1 - t));
  }

  if (a > 1) {
    const z = Math.SQRT2 * erfcinv(2 * q);
    const wh = 1 - 1 / (9 * a) + z / (3 * Math.sqrt(a));
    return wh > 0.25 ? a * wh * wh * wh : Math.max(a, -Math.log(q));
  }
  const lq = -Math.log(q);
  return Math.max(1e-6, lq - gln + a1 * Math.log(Math.max(1, lq)));
}

/**
 * Evaluates the inverse of the lower regularized incomplete gamma function `P(a, x) = p`
 * via tail-aware initial estimate followed by safeguarded bracketed Halley iterations.
 */
export function gammapinv(p: number, a: number): number {
  if (Number.isNaN(p) || Number.isNaN(a) || a <= 0 || !Number.isFinite(a)) {
    return NaN;
  }
  if (p >= 1) {
    return Math.max(100, a + 100 * Math.sqrt(a));
  }
  if (p <= 0) {
    return 0;
  }
  if (a === 1) {
    return -Math.log1p(-p);
  }

  const gln = gammaln(a);
  const a1 = a - 1;
  const useUpper = p > 0.5;
  const q = 1 - p;

  let x = gammapinvInitialGuess(p, a, gln, useUpper);
  if (x === 0) {
    return 0;
  }
  if (!Number.isFinite(x) || x < 0) {
    x = Math.max(1e-300, a * 0.5);
  }

  let lo = 0;
  let hi = Infinity;
  for (let j = 0; j < 64; j += 1) {
    const err = useUpper ? q - uppRegGamma(a, x) : lowRegGamma(a, x) - p;
    if (err === 0) {
      return x;
    }
    if (err < 0) {
      lo = Math.max(lo, x);
    } else {
      hi = Math.min(hi, x);
    }

    const logPdf = -x + a1 * Math.log(x) - gln;
    const u = (err > 0 ? 1 : -1) * Math.exp(Math.log(Math.abs(err)) - logPdf);
    let step = NaN;
    if (Number.isFinite(u)) {
      const h = u * (a1 / x - 1);
      const denom = 1 - 0.5 * Math.min(1, Math.max(-1, h));
      step = u / denom;
    }

    let nextX = x - step;
    if (!Number.isFinite(nextX) || nextX <= lo || nextX >= hi) {
      if (Number.isFinite(hi)) {
        nextX = lo > 0 && hi / lo > 10 ? Math.sqrt(lo * hi) : 0.5 * (lo + hi);
      } else {
        nextX = err < 0 ? x * 2 : 0.5 * x;
      }
    }

    const diff = Math.abs(nextX - x);
    x = nextX;
    if (x <= 0) {
      return 0;
    }
    if (diff <= 1e-14 * x || (Number.isFinite(hi) && hi - lo <= 1e-14 * x)) {
      break;
    }
  }

  return x;
}
