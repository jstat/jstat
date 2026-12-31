import { erfc } from '../../special/erf.ts';
import { normalCdf } from './normal-lognormal-cauchy.ts';

const TWO_PI = 2 * Math.PI;
const INV_2PI = 1 / TWO_PI;
const INV_PI = 1 / Math.PI;
const HALF_LN_2PI = 0.5 * Math.log(TWO_PI);
const LOG_PI = Math.log(Math.PI);

/** Positive half-abscissae of 16-point Gauss-Legendre quadrature on `[-1, 1]`. */
const GL16_X: readonly number[] = [
  0.09501250983763744, 0.2816035507792589, 0.4580167776572274, 0.6178762444026438,
  0.755404408355003, 0.8656312023878318, 0.9445750230732326, 0.9894009349916499,
];

/** Matching half-weights of 16-point Gauss-Legendre quadrature on `[-1, 1]`. */
const GL16_W: readonly number[] = [
  0.1894506104550685, 0.1826034150449236, 0.16915651939500254, 0.14959598881657674,
  0.12462897125553388, 0.09515851168249279, 0.06225352393864789, 0.027152459411754096,
];

interface TailQuadCtx {
  readonly hs: number;
  readonly ha: number;
  readonly b: number;
  readonly r2: number;
}

function gl16Unit(lo: number, hi: number, h: number): number {
  const half = 0.5 * (hi - lo);
  const mid = 0.5 * (lo + hi);
  const halfH2 = 0.5 * h * h;
  let sum = 0;

  for (let i = 0; i < 8; i += 1) {
    const dx = half * GL16_X[i];
    const t1 = mid - dx;
    const t2 = mid + dx;
    const t1Sq = t1 * t1;
    const t2Sq = t2 * t2;
    sum +=
      GL16_W[i] * (Math.exp(-halfH2 * t1Sq) / (1 + t1Sq) + Math.exp(-halfH2 * t2Sq) / (1 + t2Sq));
  }

  return half * sum;
}

function owensTUnit(h: number, a: number): number {
  const b = Math.min(a, 9.5 / h);
  const mid = 0.5 * b;
  const integral = gl16Unit(0, mid, h) + gl16Unit(mid, b, h);
  if (integral <= 0) {
    return 0;
  }
  const halfH2 = 0.5 * h * h;
  if (halfH2 > 650) {
    return Math.exp(-halfH2 + Math.log(integral * INV_2PI));
  }
  return Math.exp(-halfH2) * integral * INV_2PI;
}

function gl16TailScaled(lo: number, hi: number, ctx: TailQuadCtx): number {
  const half = 0.5 * (hi - lo);
  const mid = 0.5 * (lo + hi);
  let sum = 0;

  for (let i = 0; i < 8; i += 1) {
    const dx = half * GL16_X[i];
    const u1 = mid - dx;
    const u2 = mid + dx;
    const w1 = ctx.hs * u1;
    const w2 = ctx.hs * u2;
    const d1 = ctx.b + u1;
    const d2 = ctx.b + u2;
    const v1 = Math.exp(-0.5 * w1 * (2 * ctx.ha + w1)) / (ctx.r2 + d1 * d1);
    const v2 = Math.exp(-0.5 * w2 * (2 * ctx.ha + w2)) / (ctx.r2 + d2 * d2);
    sum += GL16_W[i] * (v1 + v2);
  }

  return half * sum;
}

function quad4TailScaled(uMax: number, ctx: TailQuadCtx): number {
  const p1 = 0.08 * uMax;
  const p2 = 0.25 * uMax;
  const p3 = 0.55 * uMax;
  return (
    gl16TailScaled(0, p1, ctx) +
    gl16TailScaled(p1, p2, ctx) +
    gl16TailScaled(p2, p3, ctx) +
    gl16TailScaled(p3, uMax, ctx)
  );
}

function gl16TailPhi(lo: number, hi: number, h: number): number {
  const half = 0.5 * (hi - lo);
  const mid = 0.5 * (lo + hi);
  let sum = 0;

  for (let i = 0; i < 8; i += 1) {
    const dx = half * GL16_X[i];
    const z1 = h / Math.sin(mid - dx);
    const z2 = h / Math.sin(mid + dx);
    sum += GL16_W[i] * (Math.exp(-0.5 * z1 * z1) + Math.exp(-0.5 * z2 * z2));
  }

  return half * sum;
}

function integrateTailPhi(h: number, a: number, rad: number): number {
  const phiMax = Math.atan(1 / a);
  const phiMin = Math.atan(h / rad);
  if (phiMin <= 0) {
    return a > 1 ? phiMax / Math.PI : 0.5 - Math.atan(a) / Math.PI;
  }
  if (phiMin >= phiMax) {
    return 0;
  }

  const phiFlat = h < 1e-8 ? Math.min(phiMax, h * 1e8) : phiMax;
  let lo = phiMin;
  let total = 0;

  for (let iter = 0; iter < 32 && lo < phiFlat; iter += 1) {
    const next = lo * 2.5;
    const hi = iter < 31 && next > lo && next < phiFlat ? next : phiFlat;
    total += gl16TailPhi(lo, hi, h);
    lo = hi;
  }

  return (total + (phiMax - phiFlat)) * INV_PI;
}

/**
 * Evaluates Owen's T function `T(h, a) = (1 / (2*pi)) * integral_0^a exp(-0.5*h^2*(1+t^2)) / (1+t^2) dt`
 * to `<= 1e-14` absolute accuracy across the entire `(h, a)` plane.
 */
export function owensT(h: number, a: number): number {
  if (Number.isNaN(h) || Number.isNaN(a)) {
    return NaN;
  }
  if (a === 0 || !Number.isFinite(h)) {
    return 0;
  }
  if (!Number.isFinite(a)) {
    const lim = 0.25 * erfc(Math.abs(h) / Math.SQRT2);
    return a < 0 ? (lim === 0 ? 0 : -lim) : lim;
  }
  if (h === 0) {
    return Math.atan(a) / TWO_PI;
  }

  const absH = Math.abs(h);
  const absA = Math.abs(a);
  const sign = a < 0 ? -1 : 1;

  if (absH >= 40) {
    return 0;
  }

  if (absA === 1) {
    const q = 0.5 * erfc(absH / Math.SQRT2);
    const val = 0.5 * q * (1 - q);
    return val === 0 ? 0 : sign * val;
  }

  if (absA > 1) {
    const ah = absA * absH;
    const q1 = 0.5 * erfc(absH / Math.SQRT2);
    const q2 = !Number.isFinite(ah) ? 0 : 0.5 * erfc(ah / Math.SQRT2);
    const p1 = normalCdf(absH, 0, 1);
    const p2 = !Number.isFinite(ah) ? 1 : normalCdf(ah, 0, 1);
    const base = 0.5 * q1 * p2 + 0.5 * q2 * p1;
    const sub = !Number.isFinite(ah) || ah >= 40 ? 0 : owensTUnit(ah, 1 / absA);
    const val = base - sub;
    return val <= 0 ? 0 : sign * val;
  }

  const val = owensTUnit(absH, absA);
  return val === 0 ? 0 : sign * val;
}

/**
 * Evaluates the cancellation-free opposite-skew tail `Phi(-h) - 2 * T(h, a)` for `h >= 0, a >= 0`
 * directly via strictly positive quadrature over `[a, Infinity)`.
 */
export function skewnormalLowerTail(h: number, a: number): number {
  if (Number.isNaN(h) || Number.isNaN(a) || h < 0 || a < 0) {
    return NaN;
  }
  if (!Number.isFinite(h) || !Number.isFinite(a)) {
    return 0;
  }
  if (a === 0) {
    return 0.5 * erfc(h / Math.SQRT2);
  }
  if (h === 0) {
    return a > 1 ? Math.atan(1 / a) / Math.PI : 0.5 - Math.atan(a) / Math.PI;
  }

  const q = 0.5 * erfc(h / Math.SQRT2);
  const atOne = q * q;
  if (a === 1) {
    return atOne;
  }

  const ha = h * a;
  if (h >= 39 || ha >= 39) {
    return 0;
  }
  const e0 = 0.5 * (h * h + ha * ha);
  if (e0 > 746) {
    return 0;
  }

  const rad = Math.sqrt(ha * ha + 90);
  if (a < 1) {
    const xMax = Math.min(1 - a, 90 / (h * (rad + ha)));
    const integral = quad4TailScaled(xMax, { hs: h, ha, b: a, r2: 1 });
    const delta =
      integral <= 0
        ? 0
        : e0 > 650
          ? Math.exp(-e0 - LOG_PI + Math.log(integral))
          : Math.exp(-e0) * integral * INV_PI;
    const val = atOne + delta;
    return val > q ? q : val;
  }

  const hs = h + ha;
  const uMax = hs > 0 ? 90 / (hs * (rad + ha)) : Infinity;
  let val: number;

  if (uMax <= 4) {
    const s = 1 + a;
    const r = 1 / s;
    const integral = quad4TailScaled(uMax, { hs, ha, b: a / s, r2: r * r });
    if (integral <= 0) {
      return 0;
    }
    val =
      e0 > 650 || s > 1e100
        ? Math.exp(-e0 - LOG_PI - Math.log(s) + Math.log(integral))
        : (Math.exp(-e0) * integral * INV_PI) / s;
  } else {
    val = integrateTailPhi(h, a, rad);
  }

  return val > atOne ? atOne : val;
}

/**
 * Evaluates `ln(Phi(u))` accurately across all real `u` without floating-point underflow in deep
 * lower tails (`u << -38`) or cancellation near `Phi(u) -> 1`.
 */
export function logNormalCdf(u: number): number {
  if (Number.isNaN(u)) {
    return NaN;
  }
  if (u === Infinity) {
    return 0;
  }
  if (u === -Infinity) {
    return -Infinity;
  }
  if (u > 0) {
    const q = 0.5 * erfc(u / Math.SQRT2);
    return q === 0 ? 0 : Math.log1p(-q);
  }
  if (u >= -5) {
    return Math.log(0.5 * erfc(-u / Math.SQRT2));
  }

  const x = -u;
  const halfX2 = 0.5 * x * x;
  if (!Number.isFinite(halfX2)) {
    return -Infinity;
  }

  let f = x;
  let c = x;
  let d = 0;

  for (let k = 1; k <= 200; k += 1) {
    d = 1 / (x + k * d);
    c = x + k / c;
    const delta = c * d;
    f *= delta;
    if (Math.abs(delta - 1) <= 1e-16) {
      break;
    }
  }

  return -halfX2 - HALF_LN_2PI - Math.log(f);
}
