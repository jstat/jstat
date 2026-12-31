import { betaln, ibeta } from '../../special/beta.ts';
import { erfc, erfcinv } from '../../special/erf.ts';
import { gammaln } from '../../special/gamma.ts';

const HALF_LN_2PI = 0.5 * Math.log(2 * Math.PI);
const HALF_LN_2 = 0.5 * Math.LN2;
const SQRT_PI = Math.sqrt(Math.PI);
const INV_SQRT2 = 1 / Math.SQRT2;
const SERIES_MAX_STEPS = 100000;
const SERIES_LAMBDA_LIMIT = 1e6;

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

interface BetaArgPair {
  readonly y: number;
  readonly oneMinusY: number;
}

interface QuadPeak {
  readonly vStar: number;
  readonly sigma: number;
  readonly tShift: number;
  readonly sStar: number;
  readonly ux0: number;
}

interface QuadCtx {
  readonly sameSign: boolean;
  readonly useShiftedT: boolean;
  readonly signArg: number;
  readonly absX: number;
  readonly logAbsX: number;
  readonly dSigned: number;
  readonly v0: number;
  readonly halfDof: number;
  readonly logPref: number;
  readonly maxLeft: number;
}

interface SeriesBetaCtx {
  readonly isSf: boolean;
  readonly y: number;
  readonly oneMinusY: number;
  readonly halfDof: number;
  readonly u: number;
  readonly dof: number;
}

interface LogBetaCtx {
  readonly dof: number;
  readonly halfDof: number;
  readonly u: number;
  readonly y: number;
  readonly oneMinusY: number;
  readonly logY: number;
  readonly logOmy: number;
}

interface InvBracket {
  readonly exact: number;
  readonly lo: number;
  readonly hi: number;
}

function stirlerr(z: number): number {
  if (z < 15) {
    return gammaln(z) - ((z - 0.5) * Math.log(z) - z + HALF_LN_2PI);
  }
  const inv = 1 / z;
  const inv2 = inv * inv;
  return inv * (1 / 12 - inv2 * (1 / 360 - inv2 * (1 / 1260 - inv2 * (1 / 1680 - inv2 / 1188))));
}

function bd0Exact(u: number, mu: number, diff: number): number {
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
  return u * Math.log(u / mu) - diff;
}

function logPoissonWeight(k: number, lambda: number): number {
  if (k === 0) {
    return -lambda;
  }
  if (k < 15) {
    return -lambda + k * Math.log(lambda) - gammaln(k + 1);
  }
  return -HALF_LN_2PI - 0.5 * Math.log(k) - stirlerr(k) - bd0Exact(k, lambda, k - lambda);
}

function expm1MinusX(t: number): number {
  if (Math.abs(t) < 1e-4) {
    return t * t * (0.5 + t * (1 / 6 + t * (1 / 24 + t * (1 / 120 + t * (1 / 720 + t / 5040)))));
  }
  return t < -50 ? -1 - t : Math.expm1(t) - t;
}

function chi2LogPref(dof: number): number {
  const a = 0.5 * dof;
  return a >= 15
    ? 0.5 * Math.log(dof / Math.PI) - stirlerr(a)
    : Math.LN2 + a * Math.log(a) - a - gammaln(a);
}

function overflowSafeY(absX: number, dof: number): BetaArgPair {
  if (absX > 1e100 || dof > 1e150) {
    const sqrtDof = Math.sqrt(dof);
    const largeX = absX >= sqrtDof;
    const r = largeX ? sqrtDof / absX : absX / sqrtDof;
    const r2 = r * r;
    const denom = 1 + r2;
    return largeX
      ? { y: 1 / denom, oneMinusY: r2 / denom }
      : { y: r2 / denom, oneMinusY: 1 / denom };
  }
  const x2 = absX * absX;
  const denom = x2 + dof;
  return { y: x2 / denom, oneMinusY: dof / denom };
}

function logBetaTerm(k: number, ctx: LogBetaCtx): number {
  const a = k + 0.5;
  const b = ctx.halfDof;
  const s = a + b;
  if (b < 15) {
    return (
      -0.5 * Math.log(ctx.dof) +
      (k === 0 ? 0 : k * ctx.logY) +
      (b + 0.5) * ctx.logOmy -
      betaln(a, b)
    );
  }
  if (a >= 15 && ctx.y > 0 && ctx.oneMinusY > 0) {
    const diffB = b * ctx.y - a * ctx.oneMinusY;
    return (
      -Math.log(ctx.u) +
      0.5 * (Math.log(Math.min(a, b)) + Math.log(Math.max(a, b) / s)) -
      HALF_LN_2PI -
      bd0Exact(a, s * ctx.y, -diffB) -
      bd0Exact(b, s * ctx.oneMinusY, diffB) +
      stirlerr(s) -
      stirlerr(a) -
      stirlerr(b)
    );
  }
  return (
    -HALF_LN_2 +
    (k === 0 ? 0 : k * (Math.log(s) + ctx.logY)) +
    (b + 0.5) * ctx.logOmy -
    bd0Exact(b, s, -a) +
    stirlerr(s) -
    stirlerr(b) -
    gammaln(a)
  );
}

function erfcHalfScaled(arg: number, logF: number): number {
  if (arg <= -27) {
    return logF < -745 ? 0 : Math.exp(logF);
  }
  if (arg >= 25) {
    const logVal = logF - arg * arg;
    if (logVal < -745) {
      return 0;
    }
    const inv2 = 0.5 / (arg * arg);
    const poly = 1 - inv2 * (1 - inv2 * (3 - inv2 * (15 - inv2 * (105 - 945 * inv2))));
    return (0.5 * poly * Math.exp(logVal)) / (SQRT_PI * arg);
  }
  if (logF < -745) {
    return 0;
  }
  const e = erfc(arg);
  return e === 0 ? 0 : 0.5 * e * Math.exp(logF);
}

function nctPeakQuad(absX: number, dof: number, dSigned: number, extraDof: number): QuadPeak {
  const sqrtDof = Math.sqrt(dof);
  const logAbsX = Math.log(absX);
  if (absX >= sqrtDof) {
    const r = sqrtDof / absX;
    const aT = 1 + r * r;
    const cT = dof + extraDof;
    const disc = Math.hypot(dSigned, 2 * Math.sqrt(aT * cT));
    const tStar = dSigned >= 0 ? (dSigned + disc) / (2 * aT) : (2 * cT) / (disc - dSigned);
    const vStar = Math.log(tStar) - logAbsX;
    let tShift = 0;
    if (dSigned > 0) {
      const qB = (1 + 2 * r * r) * dSigned;
      const rd = r * dSigned;
      const qC = cT - rd * rd;
      const rad = qB * qB + 4 * aT * qC;
      tShift =
        rad >= 0 && Math.abs(qC) < 0.25 * qB * qB
          ? Math.log1p((2 * qC) / ((qB + Math.sqrt(rad)) * dSigned))
          : Math.log(tStar) - Math.log(dSigned);
    }
    return {
      vStar,
      sigma: 1 / Math.sqrt(tStar * tStar * aT + cT),
      tShift,
      sStar: tStar / absX,
      ux0: tStar,
    };
  }
  const r = absX / sqrtDof;
  const aS = 1 + r * r;
  const bS = r * (dSigned / sqrtDof);
  const cS = 1 + extraDof / dof;
  const disc = Math.hypot(bS, 2 * Math.sqrt(aS * cS));
  const sStar = bS >= 0 ? (bS + disc) / (2 * aS) : (2 * cS) / (disc - bS);
  const vStar = Math.log(sStar);
  const ux0 = absX * sStar;
  let tShift = 0;
  if (dSigned > 0) {
    tShift =
      Math.abs(ux0 - dSigned) < 0.5 * dSigned
        ? Math.log1p((ux0 - dSigned) / dSigned)
        : logAbsX + vStar - Math.log(dSigned);
  }
  return { vStar, sigma: 1 / Math.sqrt(dof * (aS * sStar * sStar + cS)), tShift, sStar, ux0 };
}

function makeQuadCtx(absX: number, dof: number, dSigned: number, signArg: number): QuadCtx {
  const logAbsX = Math.log(absX);
  const sameSign = dSigned > 0;
  const v0 = sameSign
    ? Math.abs(dSigned - absX) < 0.5 * Math.max(dSigned, absX)
      ? Math.log1p((dSigned - absX) / absX)
      : Math.log(dSigned) - logAbsX
    : 0;
  return {
    sameSign,
    useShiftedT: sameSign && (Math.abs(v0) <= 1e-3 || dSigned * dSigned >= dof),
    signArg,
    absX,
    logAbsX,
    dSigned,
    v0,
    halfDof: 0.5 * dof,
    logPref: chi2LogPref(dof),
    maxLeft: dof < 1 ? 4 / dof : 4,
  };
}

function evalQuadTail(coord: number, ctx: QuadCtx): number {
  let arg: number;
  let vOrig: number;
  if (ctx.sameSign) {
    const t = ctx.useShiftedT ? coord : coord - ctx.v0;
    vOrig = ctx.useShiftedT ? ctx.v0 + coord : coord;
    arg =
      t > 50
        ? ctx.signArg * Infinity
        : t < -50
          ? -ctx.signArg * ctx.dSigned * INV_SQRT2
          : ctx.signArg * ctx.dSigned * Math.expm1(t) * INV_SQRT2;
  } else {
    vOrig = coord;
    const ux =
      ctx.absX > 1e100 || ctx.absX < 1e-100
        ? Math.exp(ctx.logAbsX + vOrig)
        : ctx.absX * Math.exp(vOrig);
    arg = (ux - ctx.dSigned) * INV_SQRT2;
  }
  return erfcHalfScaled(arg, ctx.logPref - ctx.halfDof * expm1MinusX(2 * vOrig));
}

function integrateTailRay(
  ctx: QuadCtx,
  start: number,
  dir: number,
  initStep: number,
  limit: number
): number {
  const hasLimit = Number.isFinite(limit);
  let total = 0;
  let pos = start;
  let step = initStep;
  for (let i = 0; i < 128; i += 1) {
    const vNow = ctx.sameSign && ctx.useShiftedT ? ctx.v0 + pos : pos;
    const maxStep =
      dir > 0 ? (vNow < -1 ? Math.min(ctx.maxLeft, Math.max(1, -0.5 * vNow)) : 1) : ctx.maxLeft;
    if (step > maxStep) {
      step = maxStep;
    }
    let hitLimit = false;
    if (hasLimit) {
      const rem = (limit - pos) * dir;
      if (rem <= 0) {
        break;
      }
      if (step >= rem) {
        step = rem;
        hitLimit = true;
      }
    }
    const nxt = hitLimit ? limit : pos + dir * step;
    const mid = 0.5 * (pos + nxt);
    const half = 0.5 * Math.abs(nxt - pos);
    let sum = 0;
    for (let k = 0; k < 8; k += 1) {
      const dx = half * GL16_X[k];
      sum += GL16_W[k] * (evalQuadTail(mid - dx, ctx) + evalQuadTail(mid + dx, ctx));
    }
    const panelVal = half * sum;
    total += panelVal;
    pos = nxt;
    if (hitLimit || (i >= 3 && total > 0 && panelVal <= total * 1e-16)) {
      break;
    }
    step *= 1.35;
  }
  return total;
}

function integrateTailSegment(
  ctx: QuadCtx,
  left: number,
  right: number,
  stepLeft: number,
  stepRight: number
): number {
  const mid = 0.5 * (left + right);
  const halfSpan = mid - left;
  return halfSpan > 0
    ? integrateTailRay(ctx, left, 1, Math.min(stepLeft, halfSpan), mid) +
        integrateTailRay(ctx, right, -1, Math.min(stepRight, halfSpan), mid)
    : 0;
}

function nctQuadTail(x: number, dof: number, ncp: number): number {
  const absX = Math.abs(x);
  const d = Math.abs(ncp);
  const ctx = makeQuadCtx(absX, dof, -d, 1);
  const peak = nctPeakQuad(absX, dof, -d, 0);
  const total =
    integrateTailRay(ctx, peak.vStar, -1, 1.5 * peak.sigma, -Infinity) +
    integrateTailRay(ctx, peak.vStar, 1, 1.5 * peak.sigma, Infinity);
  return total > 1 ? 1 : total;
}

function nctQuadSameSignSplit(u: number, dof: number, d: number, isSf: boolean): number {
  const ctx = makeQuadCtx(u, dof, d, isSf ? 1 : -1);
  const sigmaChi2 = 1 / Math.sqrt(2 * dof);
  const stepV0 = Math.min(1 / Math.max(1, d), sigmaChi2);
  const peak = nctPeakQuad(u, dof, d, 0);

  const pV0 = ctx.useShiftedT ? 0 : ctx.v0;
  const pZero = ctx.useShiftedT ? -ctx.v0 : 0;
  const leftIsV0 = pV0 <= pZero;
  const p0 = leftIsV0 ? pV0 : pZero;
  const rawS0 = leftIsV0 ? stepV0 : sigmaChi2;
  const p2 = leftIsV0 ? pZero : pV0;
  const rawS2 = leftIsV0 ? sigmaChi2 : stepV0;
  const p1 = Math.min(p2, Math.max(p0, ctx.useShiftedT ? peak.tShift : peak.vStar));
  const rawS1 = Math.min(peak.sigma, 1);

  const s0 = Math.min(rawS0, rawS1 + (p1 - p0), rawS2 + (p2 - p0));
  const s1 = Math.min(rawS1, rawS0 + (p1 - p0), rawS2 + (p2 - p1));
  const s2 = Math.min(rawS2, rawS1 + (p2 - p1), rawS0 + (p2 - p0));

  let total = integrateTailRay(ctx, p0, -1, s0, -Infinity);
  if (p1 > p0) {
    total += integrateTailSegment(ctx, p0, p1, s0, s1);
  }
  if (p2 > p1) {
    total += integrateTailSegment(ctx, p1, p2, s1, s2);
  }
  total += integrateTailRay(ctx, p2, 1, s2, Infinity);
  return total > 1 ? 1 : total;
}

function evalBetaPair(j: number, pW: number, qW: number, ctx: SeriesBetaCtx): number {
  if (ctx.isSf) {
    if (ctx.u > 1e100 && ctx.oneMinusY < 1e-300) {
      const logBase =
        ctx.halfDof * (Math.log(ctx.dof) - 2 * Math.log(ctx.u)) - Math.log(ctx.halfDof);
      return (
        pW * Math.exp(logBase - betaln(ctx.halfDof, j + 0.5)) +
        qW * Math.exp(logBase - betaln(ctx.halfDof, j + 1))
      );
    }
    const bP = ibeta(ctx.oneMinusY, ctx.halfDof, j + 0.5);
    const bQ = ibeta(ctx.oneMinusY, ctx.halfDof, j + 1);
    return bP === false || bQ === false ? NaN : pW * bP + qW * bQ;
  }
  const bP = ibeta(ctx.y, j + 0.5, ctx.halfDof);
  const bQ = ibeta(ctx.y, j + 1, ctx.halfDof);
  return bP === false || bQ === false ? NaN : pW * bP + qW * bQ;
}

function runBetaSeries(jStart: number, lambda: number, ctx: SeriesBetaCtx): number {
  const p0 = Math.exp(logPoissonWeight(jStart, lambda));
  const q0 = Math.exp(logPoissonWeight(jStart + 0.5, lambda));
  const term0 = evalBetaPair(jStart, p0, q0, ctx);
  if (!Number.isFinite(term0)) {
    return NaN;
  }
  let sum = term0;
  for (let dirIdx = 0; dirIdx < 2; dirIdx += 1) {
    const dir = dirIdx === 0 ? 1 : -1;
    let pCur = p0;
    let qCur = q0;
    let prev = term0;
    for (let step = 1; step <= SERIES_MAX_STEPS; step += 1) {
      const j = jStart + dir * step;
      if (j < 0) {
        break;
      }
      pCur *= dir > 0 ? lambda / j : (j + 1) / lambda;
      qCur *= dir > 0 ? lambda / (j + 0.5) : (j + 1.5) / lambda;
      if (pCur === 0 && qCur === 0) {
        break;
      }
      const term = evalBetaPair(j, pCur, qCur, ctx);
      if (!Number.isFinite(term)) {
        return NaN;
      }
      sum += term;
      if (
        step >= 4 &&
        term <= prev &&
        (term === 0 || (sum > 0 && term <= sum * 1e-16 * (1 - term / prev)))
      ) {
        break;
      }
      prev = term;
    }
  }
  return sum;
}

function nctSameSignDirect(u: number, dof: number, d: number, isSf: boolean): number {
  const lambda = 0.5 * d * d;
  const { y, oneMinusY } = overflowSafeY(u, dof);
  if (lambda > SERIES_LAMBDA_LIMIT || dof >= 1e4 || (!isSf && oneMinusY < 0.01)) {
    return nctQuadSameSignSplit(u, dof, d, isSf);
  }
  const halfDof = 0.5 * dof;
  const j0 = Math.floor(lambda);
  const lamY = lambda * y;
  const jPeak = Math.floor(0.5 * (lamY + Math.hypot(lamY, Math.sqrt(4 * lamY * halfDof))));
  const jStart = isSf ? (u > d ? Math.max(j0, jPeak) : j0) : Math.min(j0, jPeak);
  const sum = runBetaSeries(jStart, lambda, { isSf, y, oneMinusY, halfDof, u, dof });
  if (!Number.isFinite(sum)) {
    return NaN;
  }
  const prob = isSf ? 0.5 * sum : 0.5 * erfc(d * INV_SQRT2) + 0.5 * sum;
  return prob > 1 ? 1 : prob;
}

function logpdfZero(dof: number, ncp: number): number {
  const halfNcp2 = 0.5 * ncp * ncp;
  if (dof > 1000) {
    const invDof = 1 / dof;
    const invDof2 = invDof * invDof;
    return -HALF_LN_2PI - invDof * (0.25 - invDof2 * (1 / 24 - invDof2 / 20)) - halfNcp2;
  }
  return gammaln(0.5 * (dof + 1)) - halfNcp2 - 0.5 * Math.log(Math.PI * dof) - gammaln(0.5 * dof);
}

function logpdfQuad(x: number, dof: number, ncp: number): number {
  const absX = Math.abs(x);
  const dSigned = x >= 0 ? ncp : -ncp;
  const peak = nctPeakQuad(absX, dof, dSigned, 1);
  const halfDof = 0.5 * dof;
  const diff0 =
    dSigned > 0 && Math.abs(peak.tShift) < 0.5
      ? dSigned * Math.expm1(peak.tShift)
      : peak.ux0 - dSigned;
  const gMax =
    chi2LogPref(dof) -
    HALF_LN_2PI +
    peak.vStar -
    0.5 * diff0 * diff0 -
    halfDof * expm1MinusX(2 * peak.vStar);
  if (!Number.isFinite(gMax)) {
    return gMax;
  }
  const uxDiff = peak.ux0 * diff0;
  const aS2 = halfDof * peak.sStar * peak.sStar;
  const maxLeft = dof < 1 ? 4 / dof : 4;

  let total = 0;
  for (let dirIdx = 0; dirIdx < 2; dirIdx += 1) {
    const dir = dirIdx === 0 ? -1 : 1;
    const maxStep = dir > 0 ? 1 : maxLeft;
    let wingTotal = 0;
    let pos = 0;
    let step = Math.min(1.5 * peak.sigma, maxStep);
    for (let i = 0; i < 128; i += 1) {
      const nxt = pos + dir * step;
      const mid = 0.5 * (pos + nxt);
      const half = 0.5 * Math.abs(nxt - pos);
      let s = 0;
      for (let k = 0; k < 8; k += 1) {
        const dx = half * GL16_X[k];
        const dvL = mid - dx;
        const dvR = mid + dx;
        const uL = peak.ux0 * Math.expm1(dvL);
        const uR = peak.ux0 * Math.expm1(dvR);
        const dL = -uxDiff * expm1MinusX(dvL) - 0.5 * uL * uL - aS2 * expm1MinusX(2 * dvL);
        const dR = -uxDiff * expm1MinusX(dvR) - 0.5 * uR * uR - aS2 * expm1MinusX(2 * dvR);
        s += GL16_W[k] * ((dL < -745 ? 0 : Math.exp(dL)) + (dR < -745 ? 0 : Math.exp(dR)));
      }
      const pv = half * s;
      wingTotal += pv;
      pos = nxt;
      if (i >= 3 && wingTotal > 0 && pv <= wingTotal * 1e-16) {
        break;
      }
      step = Math.min(step * 1.35, maxStep);
    }
    total += wingTotal;
  }
  return gMax + Math.log(total);
}

function logpdfSeriesSameSign(u: number, dof: number, d: number): number {
  const lambda = 0.5 * d * d;
  if (lambda > SERIES_LAMBDA_LIMIT) {
    return logpdfQuad(u, dof, d);
  }
  const { y, oneMinusY } = overflowSafeY(u, dof);
  const halfDof = 0.5 * dof;
  const lamY = lambda * y;
  const j0 = Math.floor(0.5 * (lamY + Math.hypot(lamY, Math.sqrt(4 * lamY * halfDof))));
  if (!Number.isFinite(j0) || j0 > SERIES_LAMBDA_LIMIT) {
    return logpdfQuad(u, dof, d);
  }

  const sqrtDof = Math.sqrt(dof);
  const r = u / sqrtDof;
  let logY: number;
  let logOmy: number;
  if (r < 1e-8) {
    const r2 = r * r;
    logY = 2 * Math.log(u) - Math.log(dof) - Math.log1p(r2);
    logOmy = -Math.log1p(r2);
  } else if (r > 1e8) {
    const invR = sqrtDof / u;
    const invR2 = invR * invR;
    logY = -Math.log1p(invR2);
    logOmy = Math.log(dof) - 2 * Math.log(u) - Math.log1p(invR2);
  } else {
    logY = oneMinusY < 0.5 ? Math.log1p(-oneMinusY) : Math.log(y);
    logOmy = y < 0.5 ? Math.log1p(-y) : Math.log(oneMinusY);
  }

  const ctx: LogBetaCtx = { dof, halfDof, u, y, oneMinusY, logY, logOmy };
  const lp0 = logPoissonWeight(j0, lambda) + logBetaTerm(j0, ctx);
  const lq0 = logPoissonWeight(j0 + 0.5, lambda) + logBetaTerm(j0 + 0.5, ctx);
  const logMax = Math.max(lp0, lq0);
  if (!Number.isFinite(logMax)) {
    return logMax;
  }

  const term0 = Math.exp(lp0 - logMax) + Math.exp(lq0 - logMax);
  let sum = term0;
  for (let dirIdx = 0; dirIdx < 2; dirIdx += 1) {
    const dir = dirIdx === 0 ? 1 : -1;
    let prev = term0;
    for (let step = 1; step <= SERIES_MAX_STEPS; step += 1) {
      const j = j0 + dir * step;
      if (j < 0) {
        break;
      }
      const lp = logPoissonWeight(j, lambda) + logBetaTerm(j, ctx) - logMax;
      const lq = logPoissonWeight(j + 0.5, lambda) + logBetaTerm(j + 0.5, ctx) - logMax;
      const term = (lp < -745 ? 0 : Math.exp(lp)) + (lq < -745 ? 0 : Math.exp(lq));
      sum += term;
      if (step >= 4 && term <= prev && (term === 0 || term <= sum * 1e-16 * (1 - term / prev))) {
        break;
      }
      prev = term;
    }
  }
  return logMax + Math.log(sum);
}

/**
 * Evaluates the cancellation-free noncentral t CDF `P(T_{dof, ncp} <= x)` for finite non-zero `ncp`.
 */
export function noncentraltCdfCore(x: number, dof: number, ncp: number): number {
  if (x === 0) {
    return 0.5 * erfc(ncp * INV_SQRT2);
  }
  const lambda = 0.5 * ncp * ncp;
  if (!Number.isFinite(lambda) || Math.floor(lambda) >= Number.MAX_SAFE_INTEGER) {
    return NaN;
  }
  if (x < 0 && ncp > 0) {
    return nctQuadTail(x, dof, ncp);
  }
  if (x > 0 && ncp < 0) {
    return Math.max(0, 1 - nctQuadTail(-x, dof, -ncp));
  }
  if (x < 0 && ncp < 0) {
    const u = -x;
    const d = -ncp;
    const { oneMinusY } = overflowSafeY(u, dof);
    if (oneMinusY >= 1e-12 && (u <= d || (u < 0.5 && u * u < dof))) {
      return Math.max(0, 1 - nctSameSignDirect(u, dof, d, false));
    }
    return nctSameSignDirect(u, dof, d, true);
  }
  if (x > ncp && !(x < 0.5 && x * x < dof)) {
    const sf = nctSameSignDirect(x, dof, ncp, true);
    if (sf <= 0.5) {
      return Math.max(0, 1 - sf);
    }
  }
  return nctSameSignDirect(x, dof, ncp, false);
}

/**
 * Evaluates the cancellation-free noncentral t survival function `P(T_{dof, ncp} > x)`
 * with exact sign-flip symmetry `noncentraltSfCore(x, dof, ncp) === noncentraltCdfCore(-x, dof, -ncp)`.
 */
export function noncentraltSfCore(x: number, dof: number, ncp: number): number {
  return noncentraltCdfCore(-x, dof, -ncp);
}

/**
 * Evaluates the direct log-space noncentral t density `ln f(x; dof, ncp)` for finite non-zero `ncp`.
 */
export function noncentraltLogpdfCore(x: number, dof: number, ncp: number): number {
  if (x === 0 || (Math.abs(x) < 1e-14 && Math.abs(x * ncp) < 1e-13)) {
    return logpdfZero(dof, ncp);
  }
  const lambda = 0.5 * ncp * ncp;
  if (!Number.isFinite(lambda) || Math.floor(lambda) >= Number.MAX_SAFE_INTEGER) {
    return NaN;
  }
  return x * ncp > 0
    ? logpdfSeriesSameSign(Math.abs(x), dof, Math.abs(ncp))
    : logpdfQuad(x, dof, ncp);
}

function nctInvResidual(x: number, p: number, qTail: number, dof: number, ncp: number): number {
  return p > 0.5 ? qTail - noncentraltSfCore(x, dof, ncp) : noncentraltCdfCore(x, dof, ncp) - p;
}

function nctInvInitialGuess(z: number, dof: number, ncp: number): number {
  if (dof > 1) {
    const aJw = 1 - (z * z) / (2 * dof);
    const rad = 1 + (ncp * ncp - z * z) / (2 * dof);
    if (aJw > 0.1 && rad >= 0) {
      return (ncp + z * Math.sqrt(rad)) / aJw;
    }
  }
  const logS = 0.5 * Math.log(2 / dof) + (Math.log(0.5) + gammaln(0.5 * dof + 1)) / dof;
  const raw = (ncp + z) * (logS > 345 ? 1e150 : Math.exp(logS));
  return Number.isFinite(raw) ? raw : ncp + z;
}

function nctInvBracket(x0: number, p: number, qTail: number, dof: number, ncp: number): InvBracket {
  const r0 = nctInvResidual(x0, p, qTail, dof, ncp);
  if (Number.isNaN(r0)) {
    return { exact: NaN, lo: NaN, hi: NaN };
  }
  if (r0 === 0) {
    return { exact: x0, lo: x0, hi: x0 };
  }
  const dir = r0 < 0 ? 1 : -1;
  let prevX = x0;
  let step = Math.max(1, Math.abs(x0) * 0.25);
  for (let i = 0; i < 600; i += 1) {
    const nextX = prevX + dir * step;
    if (!Number.isFinite(nextX)) {
      return { exact: dir > 0 ? Infinity : -Infinity, lo: NaN, hi: NaN };
    }
    const r = nctInvResidual(nextX, p, qTail, dof, ncp);
    if (Number.isNaN(r)) {
      return { exact: NaN, lo: NaN, hi: NaN };
    }
    if (r === 0) {
      return { exact: nextX, lo: nextX, hi: nextX };
    }
    if ((dir > 0 && r > 0) || (dir < 0 && r < 0)) {
      return dir > 0 ? { exact: NaN, lo: prevX, hi: nextX } : { exact: NaN, lo: nextX, hi: prevX };
    }
    prevX = nextX;
    step *= Math.abs(nextX) > 1e6 ? 4 : 2;
  }
  return { exact: NaN, lo: NaN, hi: NaN };
}

/**
 * Evaluates the continuous noncentral t quantile `F^{-1}(p; dof, ncp)` for `0 < p < 1`
 * and finite non-zero `ncp` using upper-tail-safe residuals and safeguarded log-Newton/bisection.
 */
export function noncentraltInvCore(p: number, dof: number, ncp: number): number {
  const lambda = 0.5 * ncp * ncp;
  if (!Number.isFinite(lambda) || Math.floor(lambda) >= Number.MAX_SAFE_INTEGER) {
    return NaN;
  }
  const qTail = 1 - p;
  const z = p <= 0.5 ? -Math.SQRT2 * erfcinv(2 * p) : Math.SQRT2 * erfcinv(2 * qTail);
  const bracket = nctInvBracket(nctInvInitialGuess(z, dof, ncp), p, qTail, dof, ncp);
  if (!Number.isNaN(bracket.exact)) {
    return bracket.exact;
  }
  if (Number.isNaN(bracket.lo) || Number.isNaN(bracket.hi)) {
    return NaN;
  }

  let lo = bracket.lo;
  let hi = bracket.hi;
  let x = 0.5 * (lo + hi);
  let prevWidth = hi - lo;
  for (let iter = 0; iter < 100; iter += 1) {
    const err = nctInvResidual(x, p, qTail, dof, ncp);
    if (Number.isNaN(err)) {
      return NaN;
    }
    if (err === 0) {
      return x;
    }
    if (err < 0) {
      lo = x;
    } else {
      hi = x;
    }
    const width = hi - lo;
    const tol = 1e-13 * Math.max(1, Math.abs(x));
    if (width <= tol) {
      return 0.5 * (lo + hi);
    }
    const logPdf = noncentraltLogpdfCore(x, dof, ncp);
    const step = Number.isFinite(logPdf)
      ? (err > 0 ? 1 : -1) * Math.exp(Math.log(Math.abs(err)) - logPdf)
      : NaN;
    const cand = x - step;
    const useNewton =
      Number.isFinite(cand) && cand > lo && cand < hi && (iter <= 4 || width <= 0.75 * prevWidth);
    const nextX = useNewton
      ? cand
      : lo > 0 && hi / lo > 10
        ? Math.sqrt(lo * hi)
        : hi < 0 && lo / hi > 10
          ? -Math.sqrt(lo * hi)
          : 0.5 * (lo + hi);
    if (Math.abs(nextX - x) <= tol) {
      return nextX;
    }
    prevWidth = width;
    x = nextX;
  }
  return 0.5 * (lo + hi);
}
