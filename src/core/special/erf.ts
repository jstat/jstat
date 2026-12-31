const ERF_COF: readonly number[] = [
  -1.3026537197817094, 6.419697923564902e-1, 1.9476473204185836e-2, -9.561514786808631e-3,
  -9.46595344482036e-4, 3.66839497852761e-4, 4.2523324806907e-5, -2.0278578112534e-5,
  -1.624290004647e-6, 1.30365583558e-6, 1.5626441722e-8, -8.5238095915e-8, 6.529054439e-9,
  5.059343495e-9, -9.91364156e-10, -2.27365122e-10, 9.6467911e-11, 2.394038e-12, -6.886027e-12,
  8.94487e-13, 3.13092e-13, -1.12708e-13, 3.81e-16, 7.106e-15, -1.523e-15, -9.4e-17, 1.21e-16,
  -2.8e-17,
];

const TWO_OVER_SQRT_PI = 2 / Math.sqrt(Math.PI);
const HALF_LN_PI = 0.5 * Math.log(Math.PI);

function logErfcxPositive(absX: number): number {
  if (absX === 0) {
    return 0;
  }
  if (!Number.isFinite(absX)) {
    return -Infinity;
  }

  const t = 2 / (2 + absX);
  const ty = 4 * t - 2;
  let d = 0;
  let dd = 0;

  for (let j = ERF_COF.length - 1; j > 0; j -= 1) {
    const tmp = d;
    d = ty * d - dd + ERF_COF[j];
    dd = tmp;
  }

  return Math.log(t) + 0.5 * (ERF_COF[0] + ty * d) - dd;
}

function erfcPositive(absX: number): number {
  if (absX === 0) {
    return 1;
  }
  if (!Number.isFinite(absX)) {
    return 0;
  }

  const t = 2 / (2 + absX);
  const ty = 4 * t - 2;
  let d = 0;
  let dd = 0;

  for (let j = ERF_COF.length - 1; j > 0; j -= 1) {
    const tmp = d;
    d = ty * d - dd + ERF_COF[j];
    dd = tmp;
  }

  return t * Math.exp(-absX * absX + 0.5 * (ERF_COF[0] + ty * d) - dd);
}

/**
 * Evaluates the Gauss error function `erf(x)` via a 28-term Chebyshev rational approximation.
 */
export function erf(x: number): number {
  if (Number.isNaN(x)) {
    return NaN;
  }
  if (x === 0) {
    return 0;
  }
  const isneg = x < 0;
  const res = erfcPositive(isneg ? -x : x);
  return isneg ? res - 1 : 1 - res;
}

/**
 * Evaluates the complementary error function `erfc(x) = 1 - erf(x)` directly in the right tail
 * to avoid catastrophic cancellation when `x > 0`.
 */
export function erfc(x: number): number {
  if (Number.isNaN(x)) {
    return NaN;
  }
  if (x === 0) {
    return 1;
  }
  return x > 0 ? erfcPositive(x) : 2 - erfcPositive(-x);
}

/**
 * Evaluates the inverse complementary error function `erfc(x) = p`.
 * Clamps `p <= 0` to `100` and `p >= 2` to `-100`.
 */
export function erfcinv(p: number): number {
  if (Number.isNaN(p)) {
    return NaN;
  }
  if (p >= 2) {
    return -100;
  }
  if (p <= 0) {
    return 100;
  }
  if (p === 1) {
    return 0;
  }

  const pp = p < 1 ? p : 2 - p;
  let x: number;

  if (pp >= 1e-6) {
    const t = Math.sqrt(-2 * Math.log(pp / 2));
    x = -0.7071067811865475 * ((2.30753 + t * 0.27061) / (1 + t * (0.99229 + t * 0.04481)) - t);
    for (let j = 0; j < 16; j += 1) {
      const err = erfcPositive(x) - pp;
      const step = err / (TWO_OVER_SQRT_PI * Math.exp(-x * x) - x * err);
      x += step;
      if (Math.abs(step) <= 1e-15 * Math.max(1, Math.abs(x))) {
        break;
      }
    }
  } else {
    const logPp = Math.log(pp);
    const s = -logPp - HALF_LN_PI;
    x = Math.sqrt(Math.max(1e-12, s - 0.5 * Math.log(Math.max(1, s))));
    for (let j = 0; j < 16; j += 1) {
      const lex = logErfcxPositive(x);
      const ex = Math.exp(lex);
      const g = -x * x + lex - logPp;
      const gp = -TWO_OVER_SQRT_PI / ex;
      const u = g / gp;
      const step = u / (1 + 0.5 * u * (2 * x + gp));
      x -= step;
      if (Math.abs(step) <= 1e-15 * Math.max(1, Math.abs(x))) {
        break;
      }
    }
  }

  return p < 1 ? x : -x;
}
