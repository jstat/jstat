import { erfc } from './erf.ts';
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
  const maxIter = isLargeShape ? 500 : 1000;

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
    const tol = isLargeShape || m > 100 ? 1e-12 : 3e-7;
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
  const bt =
    x === 0 || x === 1
      ? 0
      : Math.exp(gammaln(a + b) - gammaln(a) - gammaln(b) + a * Math.log(x) + b * Math.log(1 - x));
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

/**
 * Evaluates the inverse of the regularized incomplete beta function `I_x(a, b) = p`.
 * Clamps `p <= 0` to `0` and `p >= 1` to `1`.
 */
export function ibetainv(p: number, a: number, b: number): number {
  if (p <= 0) {
    return 0;
  }
  if (p >= 1) {
    return 1;
  }

  const eps = 1e-8;
  const a1 = a - 1;
  const b1 = b - 1;
  let x: number;

  if (a >= 1 && b >= 1) {
    const pp = p < 0.5 ? p : 1 - p;
    const t = Math.sqrt(-2 * Math.log(pp));
    let approx = (2.30753 + t * 0.27061) / (1 + t * (0.99229 + t * 0.04481)) - t;
    if (p < 0.5) {
      approx = -approx;
    }
    const al = (approx * approx - 3) / 6;
    const h = 2 / (1 / (2 * a - 1) + 1 / (2 * b - 1));
    const w =
      (approx * Math.sqrt(al + h)) / h -
      (1 / (2 * b - 1) - 1 / (2 * a - 1)) * (al + 5 / 6 - 2 / (3 * h));
    x = a / (a + b * Math.exp(2 * w));
  } else {
    const lna = Math.log(a / (a + b));
    const lnb = Math.log(b / (a + b));
    const t = Math.exp(a * lna) / a;
    const u = Math.exp(b * lnb) / b;
    const w = t + u;
    if (p < t / w) {
      x = Math.pow(a * w * p, 1 / a);
    } else {
      x = 1 - Math.pow(b * w * (1 - p), 1 / b);
    }
  }

  const afac = -gammaln(a) - gammaln(b) + gammaln(a + b);
  for (let j = 0; j < 10; j += 1) {
    if (x === 0 || x === 1) {
      return x;
    }
    const cdf = ibeta(x, a, b);
    const err = (cdf === false ? 0 : cdf) - p;
    const t = Math.exp(a1 * Math.log(x) + b1 * Math.log(1 - x) + afac);
    const u = err / t;
    const step = u / (1 - 0.5 * Math.min(1, u * (a1 / x - b1 / (1 - x))));
    x -= step;
    if (x <= 0) {
      x = 0.5 * (x + step);
    }
    if (x >= 1) {
      x = 0.5 * (x + step + 1);
    }
    if (Math.abs(step) < eps * x && j > 0) {
      break;
    }
  }

  return x;
}
