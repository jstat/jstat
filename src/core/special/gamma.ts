const GAMMALN_COF: readonly number[] = [
  76.18009172947146, -86.50532032941678, 24.01409824083091, -1.231739572450155,
  0.1208650973866179e-2, -0.5395239384953e-5,
];

const LOGGAM_A: readonly number[] = [
  8.333333333333333e-2, -2.777777777777778e-3, 7.936507936507937e-4, -5.952380952380952e-4,
  8.417508417508418e-4, -1.917526917526918e-3, 6.41025641025641e-3, -2.955065359477124e-2,
  1.796443723688307e-1, -1.3924322169059,
];

const GAMMAFN_P: readonly number[] = [
  -1.716185138865495, 24.76565080557592, -379.80425647094563, 629.3311553128184, 866.9662027904133,
  -31451.272968848367, -36144.413418691176, 66456.14382024054,
];

const GAMMAFN_Q: readonly number[] = [
  -30.8402300119739, 315.35062697960416, -1015.1563674902192, -3107.771671572311, 22538.11842098015,
  4755.846277527881, -134659.9598649693, -115132.2596755535,
];

/**
 * Evaluates the natural logarithm of the gamma function `ln(Gamma(x))` via the 6-term Lanczos approximation.
 */
export function gammaln(x: number): number {
  let y = x;
  let tmp = x + 5.5;
  tmp -= (x + 0.5) * Math.log(tmp);
  let ser = 1.000000000190015;
  for (let j = 0; j < 6; j += 1) {
    y += 1;
    ser += GAMMALN_COF[j] / y;
  }
  return Math.log((2.5066282746310007 * ser) / x) - tmp;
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

/**
 * Evaluates the gamma function `Gamma(x)` using an 8/8 rational Chebyshev approximation with reflection for `x <= 0`.
 * Overflows to `Infinity` at and above `171.6243769536076`.
 */
export function gammafn(x: number): number {
  if (x > 171.6243769536076) {
    return Infinity;
  }

  let fact: number | undefined;
  let n = 0;
  let xden = 0;
  let xnum = 0;
  let y = x;

  if (y <= 0) {
    const frac = y % 1;
    if (Number.isNaN(frac) || frac + 3.6e-16 === 0) {
      return Infinity;
    }
    const rem = frac === 0 ? 3.6e-16 : frac;
    const sign = Math.trunc(y) % 2 === 0 ? 1 : -1;
    fact = (sign * Math.PI) / Math.sin(Math.PI * rem);
    y = 1 - y;
    if (y > 171.6243769536076) {
      const factSign = fact < 0 ? -1 : 1;
      return factSign * Math.exp(Math.log(Math.abs(fact)) - gammaln(y));
    }
  }

  const yi = y;
  let z: number;
  if (y < 1) {
    z = y;
    y += 1;
  } else {
    n = (y | 0) - 1;
    y -= n;
    z = y - 1;
  }

  for (let i = 0; i < 8; i += 1) {
    xnum = (xnum + GAMMAFN_P[i]) * z;
    xden = xden * z + GAMMAFN_Q[i];
  }

  let res = xnum / xden + 1;
  if (yi < y) {
    res /= yi;
  } else if (yi > y) {
    for (let i = 0; i < n; i += 1) {
      res *= y;
      y += 1;
    }
  }

  if (fact !== undefined && fact !== 0 && !Number.isNaN(fact)) {
    if (!Number.isFinite(res)) {
      const factSign = fact < 0 ? -1 : 1;
      return factSign * Math.exp(Math.log(Math.abs(fact)) - gammaln(1 - x));
    }
    res = fact / res;
  }
  return res;
}

/**
 * Evaluates the lower regularized incomplete gamma function `P(a, x)`.
 * Returns `NaN` for `x < 0 || a <= 0`, and `0` at `x === 0` for finite `a > 0`.
 */
export function lowRegGamma(a: number, x: number): number {
  if (x < 0 || a <= 0) {
    return NaN;
  }
  if (x === 0) {
    return Number.isFinite(a) ? 0 : NaN;
  }

  const aln = gammaln(a);
  const itmax = -~(Math.log(a >= 1 ? a : 1 / a) * 8.5 + a * 0.4 + 17);

  if (x < a + 1) {
    let ap = a;
    let sum = 1 / a;
    let del = sum;
    for (let i = 1; i <= itmax; i += 1) {
      ap += 1;
      del *= x / ap;
      sum += del;
    }
    return sum * Math.exp(-x + a * Math.log(x) - aln);
  }

  let b = x + 1 - a;
  let c = 1 / 1e-30;
  let d = 1 / b;
  let h = d;
  for (let i = 1; i <= itmax; i += 1) {
    const an = -i * (i - a);
    b += 2;
    d = an * d + b;
    c = b + an / c;
    d = 1 / d;
    h *= d * c;
  }

  return 1 - h * Math.exp(-x + a * Math.log(x) - aln);
}

/**
 * Evaluates the unregularized lower incomplete gamma function `gamma(a, x) = P(a, x) * Gamma(a)`.
 * Evaluates the unregularized series or log-domain form directly when `Gamma(a)` overflows.
 */
export function gammap(a: number, x: number): number {
  if (x < 0 || a <= 0) {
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
    const itmax = -~(Math.log(a >= 1 ? a : 1 / a) * 8.5 + a * 0.4 + 17);
    let ap = a;
    let sum = 1 / a;
    let del = sum;
    for (let i = 1; i <= itmax; i += 1) {
      ap += 1;
      del *= x / ap;
      sum += del;
      if (del <= sum * 1e-16) {
        break;
      }
    }
    return Math.exp(Math.log(sum) + a * Math.log(x) - x);
  }

  return Math.exp(Math.log(lowRegGamma(a, x)) + gammaln(a));
}

/**
 * Evaluates the inverse of the lower regularized incomplete gamma function `P(a, x) = p`
 * via initial asymptotic estimate followed by up to 12 Halley iterations.
 */
export function gammapinv(p: number, a: number): number {
  if (p >= 1) {
    return Math.max(100, a + 100 * Math.sqrt(a));
  }
  if (p <= 0) {
    return 0;
  }

  const a1 = a - 1;
  const eps = 1e-8;
  const gln = gammaln(a);
  let lna1 = 0;
  let afac = 0;
  let x: number;

  if (a > 1) {
    lna1 = Math.log(a1);
    afac = Math.exp(a1 * (lna1 - 1) - gln);
    const pp = p < 0.5 ? p : 1 - p;
    const t = Math.sqrt(-2 * Math.log(pp));
    x = (2.30753 + t * 0.27061) / (1 + t * (0.99229 + t * 0.04481)) - t;
    if (p < 0.5) {
      x = -x;
    }
    x = Math.max(1e-3, a * Math.pow(1 - 1 / (9 * a) - x / (3 * Math.sqrt(a)), 3));
  } else {
    const t = 1 - a * (0.253 + a * 0.12);
    if (p < t) {
      x = Math.pow(p / t, 1 / a);
    } else {
      x = 1 - Math.log(1 - (p - t) / (1 - t));
    }
  }

  for (let j = 0; j < 12; j += 1) {
    if (x <= 0) {
      return 0;
    }
    const err = lowRegGamma(a, x) - p;
    const t =
      a > 1
        ? afac * Math.exp(-(x - a1) + a1 * (Math.log(x) - lna1))
        : Math.exp(-x + a1 * Math.log(x) - gln);
    const u = err / t;
    const step = u / (1 - 0.5 * Math.min(1, u * ((a - 1) / x - 1)));
    x -= step;
    if (x <= 0) {
      x = 0.5 * (x + step);
    }
    if (Math.abs(step) < eps * x) {
      break;
    }
  }

  return x;
}
