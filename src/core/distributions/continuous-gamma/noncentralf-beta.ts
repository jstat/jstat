import { ibeta } from '../../special/beta.ts';
import { erfc } from '../../special/erf.ts';
import { gammaln, loggam, lowRegGamma, uppRegGamma } from '../../special/gamma.ts';

export const HALF_LN_2PI = 0.5 * Math.log(2 * Math.PI);
export const MIN_NORMAL = 2.2250738585072014e-308;
export const LOG_MIN_SUBNORMAL = -745.1332191019412;

const SQRT_2PI = Math.sqrt(2 * Math.PI);

const TEMME_C0: readonly number[] = [
  -1 / 3,
  1 / 12,
  -2 / 135,
  1 / 864,
  1 / 2835,
  -139 / 777600,
  3.919263178522438e-5,
  -2.185448510679992e-6,
  -1.885721917556791e-6,
  7.275957614183426e-7,
];
const TEMME_C1: readonly number[] = [
  -1 / 540,
  -1 / 288,
  1 / 378,
  -77 / 77760,
  1 / 4860,
  -1 / 2488320,
  -1.8098550334489977e-5,
  7.64916091608111e-6,
];
const TEMME_C2: readonly number[] = [
  25 / 6048,
  -139 / 51840,
  1 / 1296,
  1 / 497664,
  -6199 / 57736800,
  5531 / 104509440,
];
const TEMME_C3: readonly number[] = [
  101 / 155520,
  571 / 2488320,
  -54179 / 115473600,
  41969 / 156764160,
];

/** `1 / (2k + 1)!` for `k = 0..16`, used by DiDonato-Morris `bgrat`. */
const SINH_COEFFS: readonly number[] = [
  1,
  1 / 6,
  1 / 120,
  1 / 5040,
  1 / 362880,
  1 / 39916800,
  1 / 6227020800,
  1 / 1307674368000,
  1 / 355687428096000,
  1 / 121645100408832000,
  1 / 5.109094217170944e19,
  1 / 2.585201673888498e22,
  1 / 1.5511210043330986e25,
  1 / 1.0888869450418352e28,
  1 / 8.841761993739702e30,
  1 / 8.222838654177922e33,
  1 / 8.683317618811886e36,
];

export interface NoncentralFParams {
  readonly df1: number;
  readonly df2: number;
  readonly ncp: number;
}

export interface BetaArgs {
  readonly x: number;
  readonly df1: number;
  readonly df2: number;
  readonly y: number;
  readonly oneMinusY: number;
  readonly logY: number;
  readonly logOneMinusY: number;
  readonly logRatio: number;
}

interface BetaCfStatus {
  readonly value: number;
  readonly converged: boolean;
}

export function stirlerr(z: number): number {
  if (z < 15) {
    return gammaln(z) - ((z - 0.5) * Math.log(z) - z + HALF_LN_2PI);
  }
  const inv = 1 / z;
  const inv2 = inv * inv;
  return inv * (1 / 12 - inv2 * (1 / 360 - inv2 * (1 / 1260 - inv2 * (1 / 1680 - inv2 / 1188))));
}

/** Evaluates `w - log(1 + w)` without cancellation near `w = 0`. */
export function klTerm(w: number): number {
  if (Math.abs(w) < 1e-4) {
    return w * w * (0.5 - w * (1 / 3 - w * (0.25 - w * (0.2 - w * (1 / 6 - w / 7)))));
  }
  return w - Math.log1p(w);
}

/** Evaluates Loader's Poisson deviance `u * ln(u / mu) - (u - mu)`. */
export function bd0(u: number, mu: number): number {
  const diff = u - mu;
  if (Math.abs(diff) < 0.2 * (0.5 * u + 0.5 * mu)) {
    const s = u + mu;
    const v = diff / s;
    const v2 = v * v;
    let sum = (diff * diff) / s;
    let ej = 2 * u * v;
    for (let j = 1; j <= 30; j += 1) {
      ej *= v2;
      const contrib = ej / (2 * j + 1);
      sum += contrib;
      if (Math.abs(contrib) <= Math.abs(sum) * 1e-16) {
        break;
      }
    }
    return sum;
  }
  return u * (Math.log(u) - Math.log(mu)) - diff;
}

export function logPoissonWeight(k: number, lambda: number): number {
  if (k === 0) {
    return -lambda;
  }
  if (k < 15) {
    return -lambda + k * Math.log(lambda) - loggam(k + 1);
  }
  return -HALF_LN_2PI - 0.5 * Math.log(k) - stirlerr(k) - bd0(k, lambda);
}

export function computeBetaArgs(x: number, df1: number, df2: number): BetaArgs {
  const logRatio = Math.log(df1) + Math.log(x) - Math.log(df2);
  let logY: number;
  let logOneMinusY: number;
  if (logRatio >= 0) {
    const t = Math.log1p(Math.exp(-logRatio));
    logY = -t;
    logOneMinusY = -logRatio - t;
  } else {
    const t = Math.log1p(Math.exp(logRatio));
    logY = logRatio - t;
    logOneMinusY = -t;
  }

  const prod = df1 * x;
  const sum = prod + df2;
  let y: number;
  let oneMinusY: number;
  if (prod > 0 && Number.isFinite(sum)) {
    y = prod / sum;
    oneMinusY = df2 / sum;
  } else {
    const ratio = df2 / df1;
    const denom = x + ratio;
    if (ratio > 0 && Number.isFinite(denom)) {
      y = x / denom;
      oneMinusY = ratio / denom;
    } else if (logRatio <= 0) {
      const u = Math.exp(logRatio);
      y = u / (1 + u);
      oneMinusY = 1 / (1 + u);
    } else {
      const v = Math.exp(-logRatio);
      oneMinusY = v / (1 + v);
      y = 1 / (1 + v);
    }
  }

  return { x, df1, df2, y, oneMinusY, logY, logOneMinusY, logRatio };
}

export function findSeriesPeak(a0: number, b: number, lamY: number): number {
  if (!(lamY > 0)) {
    return 0;
  }
  const cNeg = lamY * (a0 + b) - a0;
  if (!(cNeg > 0)) {
    return 0;
  }
  const bq = a0 + 1 - lamY;
  const disc = Math.hypot(a0 - 1 + lamY, 2 * Math.sqrt(lamY) * Math.sqrt(b));
  const jRoot = bq <= 0 ? 0.5 * (-bq + disc) : (2 * cNeg) / (bq + disc);
  return Number.isFinite(jRoot) ? Math.ceil(jRoot) : 0;
}

function logGamma1pSmall(u: number): number {
  return u <= 1e-4
    ? u * (-0.5772156649015329 + u * (0.8224670334241132 - u * 0.4006856343865314))
    : gammaln(u + 1);
}

/** Evaluates `ln(Gamma(v + u)) - ln(Gamma(v))` for `v >= 15, u > 0` without cancellation. */
function deltaGammalnLarge(v: number, u: number): number {
  if (u === 1) {
    return Math.log(v);
  }
  const r = u / v;
  const stirlDiff = stirlerr(v + u) - stirlerr(v);
  return u * Math.log(v) + (u - 0.5) * Math.log1p(r) - v * klTerm(r) + stirlDiff;
}

/** Evaluates `ln(B(p, q))` without cancellation for arbitrarily unequal positive shapes. */
export function stableBetaln(p: number, q: number): number {
  const u = Math.min(p, q);
  const v = Math.max(p, q);
  if (u === 1) {
    return -Math.log(v);
  }
  if (v < 15) {
    return gammaln(u) + gammaln(v) - gammaln(u + v);
  }
  if (u >= 15) {
    const s = u + v;
    return (
      HALF_LN_2PI +
      0.5 * (Math.log(u) + Math.log(v / s)) +
      stirlerr(u) +
      stirlerr(v) -
      stirlerr(s) +
      u * Math.log(u / s) -
      v * Math.log1p(u / v)
    );
  }
  return gammaln(u) - deltaGammalnLarge(v, u);
}

/** Evaluates `p * logZ + q * logCompZ - ln(B(p, q))` without cancellation across all regimes. */
function logBetaPrefix(
  z: number,
  compZ: number,
  logZ: number,
  logCompZ: number,
  p: number,
  q: number
): number {
  const s = p + q;
  if (p >= 15 && q >= 15) {
    const sz = s * z;
    const scomp = s * compZ;
    if (
      z >= MIN_NORMAL &&
      compZ >= MIN_NORMAL &&
      Number.isFinite(sz) &&
      Number.isFinite(scomp) &&
      sz > 0 &&
      scomp > 0
    ) {
      return (
        0.5 * (Math.log(Math.min(p, q)) + Math.log(Math.max(p, q) / s)) -
        HALF_LN_2PI +
        stirlerr(s) -
        stirlerr(p) -
        stirlerr(q) -
        bd0(p, sz) -
        bd0(q, scomp)
      );
    }
  }
  if (p < 15 && q >= 15) {
    const qz = z >= MIN_NORMAL ? q * z : 0;
    const logQZ = qz > 0 && Number.isFinite(qz) ? Math.log(qz) : Math.log(q) + logZ;
    const r = p / q;
    return (
      p * logQZ +
      q * logCompZ +
      (p - 0.5) * Math.log1p(r) -
      q * klTerm(r) +
      stirlerr(q + p) -
      stirlerr(q) -
      gammaln(p)
    );
  }
  if (q < 15 && p >= 15) {
    const pComp = compZ >= MIN_NORMAL ? p * compZ : 0;
    const hasPComp = pComp > 0 && Number.isFinite(pComp);
    const logPComp = hasPComp ? Math.log(pComp) : Math.log(p) + logCompZ;
    const r = q / p;
    return (
      q * logPComp +
      p * logZ +
      (q - 0.5) * Math.log1p(r) -
      p * klTerm(r) +
      stirlerr(p + q) -
      stirlerr(p) -
      gammaln(q)
    );
  }
  return p * logZ + q * logCompZ - stableBetaln(p, q);
}

export function logBetaDensityTerm(a: number, b: number, args: BetaArgs): number {
  return (
    logBetaPrefix(args.y, args.oneMinusY, args.logY, args.logOneMinusY, a, b) - Math.log(args.x)
  );
}

function evalPoly(coeffs: readonly number[], x: number): number {
  let acc = coeffs[coeffs.length - 1];
  for (let i = coeffs.length - 2; i >= 0; i -= 1) {
    acc = acc * x + coeffs[i];
  }
  return acc;
}

/**
 * Evaluates regularized incomplete gamma `Q(a, w)` (`!isSf`) or `P(a, w)` (`isSf`)
 * without cancellation or slow iteration counts across all `a > 0` and `w >= 0`.
 */
export function regGammaTail(a: number, w: number, logW: number, isSf: boolean): number {
  if (w === Infinity || logW === Infinity) {
    return isSf ? 1 : 0;
  }
  if (logW < -700) {
    const logGammaA1 = logGamma1pSmall(a);
    const logP = a * logW - logGammaA1;
    const pVal = logP < LOG_MIN_SUBNORMAL ? 0 : Math.min(1, Math.exp(logP));
    return isSf ? pVal : Math.max(0, 1 - pVal);
  }
  if (a === 1) {
    return isSf ? -Math.expm1(-w) : Math.exp(-w);
  }
  if (a < 500) {
    return isSf ? lowRegGamma(a, w) : uppRegGamma(a, w);
  }
  const ratio = w / a;
  if (ratio >= 0.75 && ratio <= 1.25) {
    const d = bd0(a, w);
    const eta = (w < a ? -1 : 1) * Math.sqrt((2 * d) / a);
    const invA = 1 / a;
    const series =
      evalPoly(TEMME_C0, eta) +
      invA *
        (evalPoly(TEMME_C1, eta) +
          invA * (evalPoly(TEMME_C2, eta) + invA * evalPoly(TEMME_C3, eta)));
    const ra = (Math.exp(-d) / (SQRT_2PI * Math.sqrt(a))) * series;
    const z = eta * Math.sqrt(0.5 * a);
    const val = isSf ? 0.5 * erfc(-z) - ra : 0.5 * erfc(z) + ra;
    return val < 0 ? 0 : val > 1 ? 1 : val;
  }
  const logPref = 0.5 * Math.log(a / (2 * Math.PI)) - stirlerr(a) - bd0(a, w);
  if (w < a) {
    let ap = a;
    let total = 1 / a;
    let del = total;
    for (let i = 1; i <= 500; i += 1) {
      ap += 1;
      del *= w / ap;
      total += del;
      if (Math.abs(del) <= Math.abs(total) * 1e-16) {
        break;
      }
    }
    const pVal = Math.min(1, Math.exp(logPref + Math.log(total)));
    return isSf ? pVal : Math.max(0, 1 - pVal);
  }
  const fpmin = 1e-300;
  let b = w + 1 - a;
  let c = 1 / fpmin;
  let d = 1 / (Math.abs(b) >= fpmin ? b : fpmin);
  let h = d;
  for (let i = 1; i <= 500; i += 1) {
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
  const qVal = Math.min(1, Math.exp(logPref + Math.log(h)));
  return isSf ? Math.max(0, 1 - qVal) : qVal;
}

/** DiDonato-Morris `bgrat` expansion of `I_z(p, q)` for large `p >> q` and `z` near `1`. */
function betaBgrat(logZ: number, p: number, q: number): number {
  const t = p + 0.5 * (q - 1);
  const twoT = 2 * t;
  const u = -t * logZ;
  if (!(u > 0) || !Number.isFinite(u)) {
    return NaN;
  }
  const r = q / p;
  const logL =
    (q - 0.5) * Math.log1p(r) -
    p * klTerm(r) -
    q * Math.log1p((q - 1) / (2 * p)) +
    stirlerr(p + q) -
    stirlerr(p);
  const logGammaQ1 = logGamma1pSmall(q);
  const logU = Math.log(u);
  let qScaled = regGammaTail(q, u, logU, false);
  const logE0 = q * logU - u - logGammaQ1;
  let eScaled = logE0 < LOG_MIN_SUBNORMAL ? 0 : Math.exp(logE0);
  if (qScaled === 0 && eScaled === 0) {
    return 0;
  }

  const coeffs: number[] = [1];
  let sum = qScaled;
  for (let n = 1; n <= 16; n += 1) {
    let cn = 0;
    for (let k = 1; k <= n; k += 1) {
      cn += (k * q - n) * SINH_COEFFS[k] * coeffs[n - k];
    }
    cn /= n;
    coeffs.push(cn);

    const a = q + 2 * (n - 1);
    const q1 = qScaled + eScaled;
    const e1 = eScaled * (u / (a + 1));
    const q2 = q1 + e1;
    const e2 = e1 * (u / (a + 2));
    const fac = (a / twoT) * ((a + 1) / twoT);
    qScaled = q2 * fac;
    eScaled = e2 * fac;

    const term = cn * qScaled;
    sum += term;
    if (Math.abs(term) <= Math.abs(sum) * 1e-16) {
      const val = Math.exp(logL) * sum;
      return val < 0 ? 0 : val > 1 ? 1 : val;
    }
  }
  return NaN;
}

function stableBetacf(z: number, compZ: number, p: number, q: number): BetaCfStatus {
  const fpmin = 1e-30;
  const qab = p + q;
  const qap = p + 1;
  const qam = p - 1;
  let c = 1;
  let d = z > 0.5 ? (1 - q + qab * compZ) / qap : 1 - (qab * z) / qap;
  if (Math.abs(d) < fpmin) {
    d = fpmin;
  }
  d = 1 / d;
  let h = d;

  const isLarge = p >= 5000 && q >= 5000;
  const maxIter = isLarge ? 500 : 2000;
  const tol = isLarge ? 1e-12 : 1e-14;
  for (let m = 1; m <= maxIter; m += 1) {
    const m2 = 2 * m;
    let aa = (m * (q - m) * z) / ((qam + m2) * (p + m2));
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

    aa = (-(p + m) * (qab + m) * z) / ((p + m2) * (qap + m2));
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

function betaSmallTail(logZ: number, p: number, q: number): number {
  const logGammaP1 = logGamma1pSmall(p);
  if (q >= 1e20) {
    const logU = Math.log(q) + logZ;
    return regGammaTail(p, logU >= -708.3964 ? Math.exp(logU) : 0, logU, true);
  }
  if (p >= 300) {
    return 0;
  }
  const deltaGamma =
    p === 1
      ? Math.log(q)
      : q >= 15
        ? deltaGammalnLarge(q, p)
        : q === 1
          ? logGammaP1
          : gammaln(p + q) - gammaln(q);
  return Math.min(1, Math.exp(p * logZ + deltaGamma - logGammaP1));
}

function stableIbetaLower(
  z: number,
  compZ: number,
  logZ: number,
  logCompZ: number,
  p: number,
  q: number
): number {
  if (q === 1) {
    const lp = p * logZ;
    return lp < LOG_MIN_SUBNORMAL ? 0 : Math.min(1, Math.exp(lp));
  }
  if (p === 1) {
    const lc = q * logCompZ;
    return lc < LOG_MIN_SUBNORMAL ? 1 : Math.min(1, -Math.expm1(lc));
  }
  if (z < MIN_NORMAL) {
    return betaSmallTail(logZ, p, q);
  }
  if (p >= 15 && p >= 20 * q && q <= 100 && -logZ < 0.5) {
    const t = p + 0.5 * (q - 1);
    const u = -t * logZ;
    if (q + u < 0.7 * t) {
      const bgratVal = betaBgrat(logZ, p, q);
      if (!Number.isNaN(bgratVal)) {
        return bgratVal;
      }
    }
  }
  if (!Number.isFinite(p + q)) {
    const logU = Math.log(q) + logZ;
    return regGammaTail(p, logU >= -708.3964 ? Math.exp(logU) : 0, logU, true);
  }
  const cf = stableBetacf(z, compZ, p, q);
  if (cf.converged && cf.value > 0 && Number.isFinite(cf.value)) {
    const prefix = logBetaPrefix(z, compZ, logZ, logCompZ, p, q);
    const logVal = prefix + Math.log(cf.value) - Math.log(p);
    return logVal < LOG_MIN_SUBNORMAL ? 0 : Math.min(1, Math.exp(logVal));
  }
  const fallback = ibeta(z, p, q);
  return fallback === false ? NaN : fallback;
}

export function evalBetaCdf(args: BetaArgs, a: number, b: number, isSf: boolean): number {
  const z = isSf ? args.oneMinusY : args.y;
  const compZ = isSf ? args.y : args.oneMinusY;
  const logZ = isSf ? args.logOneMinusY : args.logY;
  const logCompZ = isSf ? args.logY : args.logOneMinusY;
  const p = isSf ? b : a;
  const q = isSf ? a : b;
  const pqSum = p + q + 2;
  const thresh = Number.isFinite(pqSum) ? (p + 1) / pqSum : 0;
  if (z < thresh) {
    return stableIbetaLower(z, compZ, logZ, logCompZ, p, q);
  }
  const comp = stableIbetaLower(compZ, z, logCompZ, logZ, q, p);
  return Number.isNaN(comp) ? NaN : Math.max(0, 1 - comp);
}
