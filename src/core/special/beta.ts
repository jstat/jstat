import { erfc, erfcinv } from './erf.ts';
import { gammafn, gammaln } from './gamma.ts';

interface BetaCfResult {
  readonly value: number;
  readonly converged: boolean;
}

function klTerm(w: number): number {
  if (Math.abs(w) < 1e-4) {
    return w * w * (0.5 - w * (1 / 3 - w * (0.25 - w * (0.2 - w / 6))));
  }
  return w - Math.log1p(w);
}

function ibetaAsymptotic(x: number, a: number, b: number): number {
  const ab = a + b;
  const diff = ab * x - a;
  if (diff === 0 && a === b) {
    return 0.5;
  }

  const u = diff / a;
  const v = -diff / b;
  const d = a * klTerm(u) + b * klTerm(v);
  const zeta = (diff < 0 ? -1 : 1) * Math.sqrt(2 * d);
  const effN = (a * b) / ab;
  let corr: number;
  if (Math.abs(zeta) < 1e-4) {
    const r = a / ab;
    const s = b / ab;
    const c1 = (a - b) / (3 * Math.sqrt(a * b * ab));
    const c2 = (1 - r * s) / (12 * effN);
    corr = c1 + c2 * zeta;
  } else {
    corr = Math.sqrt(effN) / diff - 1 / zeta;
  }

  const approx = 0.5 * erfc(-zeta / Math.SQRT2) - (Math.exp(-d) / Math.sqrt(2 * Math.PI)) * corr;
  if (approx <= 0) {
    return 0;
  }
  if (approx >= 1) {
    return 1;
  }
  return approx;
}

function betacfWithStatus(x: number, a: number, b: number): BetaCfResult {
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
  const maxIter = isLargeShape ? 500 : 2000;
  const tol = isLargeShape ? 1e-12 : 1e-14;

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
      return { value: h, converged: true };
    }
  }

  return { value: h, converged: false };
}

/**
 * Evaluates the natural logarithm of the beta function `ln(B(x, y))`.
 */
export function betaln(x: number, y: number): number {
  return gammaln(x) + gammaln(y) - gammaln(x + y);
}

/**
 * Evaluates the Euler beta function `B(x, y)`.
 * Returns `undefined` when `x <= 0 || y <= 0`, and uses the logarithmic branch when `x + y > 170`.
 */
export function betafn(x: number, y: number): number | undefined {
  if (x <= 0 || y <= 0) {
    return undefined;
  }
  return x + y > 170 ? Math.exp(betaln(x, y)) : (gammafn(x) * gammafn(y)) / gammafn(x + y);
}

/**
 * Evaluates the continued fraction for the incomplete beta function via modified Lentz's method.
 */
export function betacf(x: number, a: number, b: number): number {
  return betacfWithStatus(x, a, b).value;
}

/**
 * Evaluates the regularized incomplete beta function `I_x(a, b)`.
 * Returns `false` when `x < 0 || x > 1`, `0` at `0`, `1` at `1`, and uses the symmetry transform
 * above `(a + 1) / (a + b + 2)`, falling back to Temme's uniform asymptotic expansion when the
 * continued fraction exhausts its iteration limit on very large shapes.
 */
export function ibeta(x: number, a: number, b: number): number | false {
  if (x < 0 || x > 1) {
    return false;
  }
  if (Number.isNaN(x) || Number.isNaN(a) || Number.isNaN(b)) {
    return NaN;
  }
  if (x === 0) {
    return 0;
  }
  if (x === 1) {
    return 1;
  }
  if (x === 0.5 && a === b && a > 0 && Number.isFinite(a)) {
    return 0.5;
  }
  const bt = Math.exp(
    gammaln(a + b) - gammaln(a) - gammaln(b) + a * Math.log(x) + b * Math.log1p(-x)
  );
  if (x < (a + 1) / (a + b + 2)) {
    const cf = betacfWithStatus(x, a, b);
    if (!cf.converged && x > 0 && x < 1 && a > 0 && b > 0) {
      return ibetaAsymptotic(x, a, b);
    }
    return (bt * cf.value) / a;
  }
  const cf = betacfWithStatus(1 - x, b, a);
  if (!cf.converged && x > 0 && x < 1 && a > 0 && b > 0) {
    return ibetaAsymptotic(x, a, b);
  }
  return 1 - (bt * cf.value) / b;
}

function ibetainvInitialGuess(p: number, a: number, b: number, lnbeta: number): number {
  const mean = a / (a + b);
  const logXpow = (Math.log(p) + Math.log(a) + lnbeta) / a;
  const xPow = logXpow < -745 ? 0 : Math.exp(logXpow);

  if (a >= 1 && b >= 1) {
    const approx = -Math.SQRT2 * erfcinv(2 * p);
    const al = (approx * approx - 3) / 6;
    const h = 2 / (1 / (2 * a - 1) + 1 / (2 * b - 1));
    const w =
      (approx * Math.sqrt(al + h)) / h -
      (1 / (2 * b - 1) - 1 / (2 * a - 1)) * (al + 5 / 6 - 2 / (3 * h));
    const xNorm = a / (a + b * Math.exp(2 * w));
    if (xPow > 0 && xPow < 0.05 * mean) {
      return xPow;
    }
    if (Number.isFinite(xNorm) && xNorm > 0 && xNorm < 1) {
      return xNorm;
    }
    return xPow > 0 && xPow < 1 ? xPow : 0.5 * mean;
  }

  if (xPow === 0 && (b <= 1 || logXpow + Math.log(b) < -745)) {
    return 0;
  }
  if (xPow > 0 && xPow < 0.25 * mean && xPow < 0.5) {
    return xPow;
  }

  const lna = Math.log(mean);
  const lnb = Math.log(b / (a + b));
  const t = Math.exp(a * lna) / a;
  const u = Math.exp(b * lnb) / b;
  const w = t + u;
  const xSmall = p < t / w ? Math.pow(a * w * p, 1 / a) : 1 - Math.pow(b * w * (1 - p), 1 / b);
  if (Number.isFinite(xSmall) && xSmall > 0 && xSmall < 1) {
    return xSmall;
  }
  return xPow > 0 && xPow < 1 ? xPow : 0.5 * mean;
}

function ibetainvLower(p: number, a: number, b: number): number {
  if (a === 1 && b === 1) {
    return p;
  }
  if (a === 1) {
    return -Math.expm1(Math.log1p(-p) / b);
  }
  if (b === 1) {
    return Math.pow(p, 1 / a);
  }
  if (p === 0.5 && a === b) {
    return 0.5;
  }

  const lnbeta = betaln(a, b);
  const a1 = a - 1;
  const b1 = b - 1;
  let x = ibetainvInitialGuess(p, a, b, lnbeta);
  if (x <= 0) {
    return 0;
  }
  if (x >= 1) {
    x = 0.5;
  }

  let lo = 0;
  let hi = 1;
  for (let j = 0; j < 64; j += 1) {
    const cdf = ibeta(x, a, b);
    const err = (cdf === false ? 0 : cdf) - p;
    if (err === 0) {
      return x;
    }
    if (err < 0) {
      lo = Math.max(lo, x);
    } else {
      hi = Math.min(hi, x);
    }

    const logPdf = a1 * Math.log(x) + b1 * Math.log1p(-x) - lnbeta;
    const u = (err > 0 ? 1 : -1) * Math.exp(Math.log(Math.abs(err)) - logPdf);
    let step = NaN;
    if (Number.isFinite(u)) {
      const h = u * (a1 / x - b1 / (1 - x));
      const denom = 1 - 0.5 * Math.min(1, Math.max(-1, h));
      step = u / denom;
    }

    let nextX = x - step;
    if (!Number.isFinite(nextX) || nextX <= lo || nextX >= hi) {
      nextX = lo > 0 && hi / lo > 10 ? Math.sqrt(lo * hi) : 0.5 * (lo + hi);
    }

    const diff = Math.abs(nextX - x);
    x = nextX;
    if (x <= 0 || x >= 1) {
      return x;
    }
    if (diff <= 1e-14 * x || hi - lo <= 1e-14 * x) {
      break;
    }
  }

  return x;
}

/**
 * Evaluates the inverse of the regularized incomplete beta function `I_x(a, b) = p`.
 * Clamps `p <= 0` to `0` and `p >= 1` to `1`.
 */
export function ibetainv(p: number, a: number, b: number): number {
  if (Number.isNaN(p) || Number.isNaN(a) || Number.isNaN(b) || a <= 0 || b <= 0) {
    return NaN;
  }
  if (p <= 0) {
    return 0;
  }
  if (p >= 1) {
    return 1;
  }
  if (!Number.isFinite(a) || !Number.isFinite(b)) {
    return NaN;
  }
  return p <= 0.5 ? ibetainvLower(p, a, b) : 1 - ibetainvLower(1 - p, b, a);
}
