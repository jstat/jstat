import { gammaln } from '../../special/gamma.ts';
import {
  bd0,
  HALF_LN_2PI,
  klTerm,
  LOG_MIN_SUBNORMAL,
  regGammaTail,
  stirlerr,
} from './noncentralf-beta.ts';
import type { BetaArgs, NoncentralFParams } from './noncentralf-beta.ts';

const HALF_LN_PI = 0.5 * Math.log(Math.PI);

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

const BASE_MESH: readonly number[] = [
  -24, -20, -16, -12, -8, -5, -3, -1.5, 0, 1.5, 3, 5, 8, 12, 16, 20, 24,
];

interface HankelCtx {
  readonly a0: number;
  readonly b: number;
  readonly nu: number;
  readonly lambda: number;
  readonly c: number;
  readonly logW0: number;
}

interface OlverCtx {
  readonly b: number;
  readonly nu: number;
  readonly lambda: number;
  readonly z0: number;
  readonly s0: number;
  readonly sigma0: number;
  readonly logW0: number;
}

/** Evaluates `sqrt(2 * pi * u) * exp(-u) * I_nu(u)` via Hankel's asymptotic series. */
function hankelScaledBessel(nu: number, u: number): number {
  const mu4 = 4 * nu * nu;
  let sum = 1;
  let term = 1;
  for (let k = 1; k <= 20; k += 1) {
    const m = 2 * k - 1;
    const next = term * (-(mu4 - m * m) / (8 * k * u));
    if (Math.abs(next) > Math.abs(term)) {
      break;
    }
    term = next;
    sum += term;
    if (Math.abs(term) <= Math.abs(sum) * 1e-16) {
      break;
    }
  }
  return sum;
}

/** Evaluates `ln(1 + sum_{k=1..4} U_k(p) / nu^k)` from Olver's uniform Bessel expansion. */
function olverLogSeries(nu: number, p: number): number {
  const p2 = p * p;
  const invNu = 1 / nu;
  const u1 = (p * (3 - 5 * p2)) / 24;
  const u2 = (p2 * (81 + p2 * (-462 + 385 * p2))) / 1152;
  const u3 = (p * p2 * (30375 + p2 * (-369603 + p2 * (765765 - 425425 * p2)))) / 414720;
  const u4 =
    (p2 *
      p2 *
      (4465125 + p2 * (-94121676 + p2 * (349922430 + p2 * (-446185740 + 185910725 * p2))))) /
    39813120;
  const corr = invNu * (u1 + invNu * (u2 + invNu * (u3 + invNu * u4)));
  return Math.log1p(corr);
}

/** Evaluates `ln(w^b * exp(-w) / Gamma(b))` without cancellation for all `b > 0`. */
function logGammaKernel(b: number, w: number, logW: number): number {
  if (b >= 15 && w > 0 && Number.isFinite(w)) {
    return 0.5 * Math.log(b) - HALF_LN_2PI - stirlerr(b) - bd0(b, w);
  }
  return b * logW - w - gammaln(b);
}

function evalHankelLogDensityZ(tau: number, ctx: HankelCtx): number {
  const ratio = tau / ctx.c;
  if (ratio <= -1) {
    return -Infinity;
  }
  const u = 2 * ctx.lambda * (1 + ratio);
  const h = hankelScaledBessel(ctx.nu, u);
  if (!(h > 0)) {
    return -Infinity;
  }
  return -HALF_LN_PI - tau * tau + (ctx.a0 - 0.5) * Math.log1p(ratio) + Math.log(h);
}

function evalHankelLogPdfIntegrand(tau: number, ctx: HankelCtx): number {
  const ratio = tau / ctx.c;
  if (ratio <= -1) {
    return -Infinity;
  }
  const logZ = evalHankelLogDensityZ(tau, ctx);
  if (!Number.isFinite(logZ)) {
    return -Infinity;
  }
  const logW = ctx.logW0 + 2 * Math.log1p(ratio);
  const w = logW < LOG_MIN_SUBNORMAL ? 0 : Math.exp(logW);
  return logZ + logGammaKernel(ctx.b, w, logW);
}

function evalOlverLogDensityZ(delta: number, ctx: OlverCtx): number {
  const ratio = delta / ctx.z0;
  if (ratio <= -1) {
    return -Infinity;
  }
  const qRel = 4 * (ctx.lambda / ctx.s0) * (delta / ctx.s0);
  if (qRel <= -1) {
    return -Infinity;
  }
  const sqrt1p = Math.sqrt(1 + qRel);
  const r = ctx.s0 * sqrt1p;
  const d = (4 * (ctx.lambda / ctx.s0) * delta) / (1 + sqrt1p);
  const denom = 2 * ctx.z0 + d;
  const twoDeltaMinusD = 2 * delta - d;
  const s = twoDeltaMinusD / denom;
  const phi = -(d * twoDeltaMinusD) / (2 * denom) - ctx.nu * klTerm(s);
  return phi - 0.5 * Math.log(r) - HALF_LN_2PI + olverLogSeries(ctx.nu, ctx.nu / r);
}

function evalOlverLogPdfIntegrand(delta: number, ctx: OlverCtx): number {
  const ratio = delta / ctx.z0;
  if (ratio <= -1) {
    return -Infinity;
  }
  const logZ = evalOlverLogDensityZ(delta, ctx);
  if (!Number.isFinite(logZ)) {
    return -Infinity;
  }
  const logW = ctx.logW0 + Math.log1p(ratio);
  const w = logW < LOG_MIN_SUBNORMAL ? 0 : Math.exp(logW);
  return logZ + logGammaKernel(ctx.b, w, logW);
}

function buildSortedBreaks(
  loBound: number,
  hiBound: number,
  stepPos: number,
  stepWidth: number
): number[] {
  const pts: number[] = [];
  for (let i = 0; i < BASE_MESH.length; i += 1) {
    const p = BASE_MESH[i];
    if (p > loBound && p < hiBound) {
      pts.push(p);
    }
  }
  pts.push(loBound, hiBound);
  if (Number.isFinite(stepPos) && stepPos > loBound && stepPos < hiBound && stepWidth < 1) {
    const w = Math.max(stepWidth, 1e-12);
    const offsets: readonly number[] = [-6, -3, -1, 0, 1, 3, 6];
    for (let i = 0; i < offsets.length; i += 1) {
      const p = stepPos + offsets[i] * w;
      if (p > loBound && p < hiBound) {
        pts.push(p);
      }
    }
    if (Math.abs(stepPos) > 10) {
      const wingOffsets: readonly number[] = [-2, -1, 1, 2];
      for (let i = 0; i < wingOffsets.length; i += 1) {
        const p = stepPos + wingOffsets[i];
        if (p > loBound && p < hiBound) {
          pts.push(p);
        }
      }
    }
  }
  pts.sort((a, b) => a - b);
  const unique: number[] = [pts[0]];
  for (let i = 1; i < pts.length; i += 1) {
    if (pts[i] - unique[unique.length - 1] > 1e-14) {
      unique.push(pts[i]);
    }
  }
  return unique;
}

function integrateHankelLogpdf(ctx: HankelCtx, args: BetaArgs): number {
  const m = ctx.a0 - 0.5 + 2 * ctx.b;
  const rad = Math.sqrt(ctx.c * ctx.c + (2 * m) / args.y);
  const tauPeak = -ctx.c * args.oneMinusY + m / (ctx.c + rad);
  const tPeak = ctx.c + tauPeak;
  const curv = 2 / args.y + m / (tPeak * tPeak);
  const sigma = curv > 0 && Number.isFinite(curv) ? 1 / Math.sqrt(curv) : 0.7;
  const peakLog = evalHankelLogPdfIntegrand(tauPeak, ctx);
  if (!Number.isFinite(peakLog)) {
    return peakLog;
  }

  let total = 0;
  const panelWidth = 2 * sigma;
  for (let dirIdx = 0; dirIdx < 2; dirIdx += 1) {
    const dir = dirIdx === 0 ? 1 : -1;
    for (let pIdx = 0; pIdx < 20; pIdx += 1) {
      const aEdge = tauPeak + dir * pIdx * panelWidth;
      const bEdge = tauPeak + dir * (pIdx + 1) * panelWidth;
      const lo = Math.max(-ctx.c * (1 - 1e-15), Math.min(aEdge, bEdge));
      const hi = Math.max(aEdge, bEdge);
      if (!(hi > lo)) {
        break;
      }
      const mid = 0.5 * (lo + hi);
      const half = 0.5 * (hi - lo);
      let panel = 0;
      for (let i = 0; i < GL16_X.length; i += 1) {
        const off = half * GL16_X[i];
        const l1 = evalHankelLogPdfIntegrand(mid - off, ctx) - peakLog;
        const l2 = evalHankelLogPdfIntegrand(mid + off, ctx) - peakLog;
        const v1 = l1 < LOG_MIN_SUBNORMAL ? 0 : Math.exp(l1);
        const v2 = l2 < LOG_MIN_SUBNORMAL ? 0 : Math.exp(l2);
        panel += GL16_W[i] * (v1 + v2);
      }
      panel *= half;
      total += panel;
      if (pIdx >= 2 && panel <= total * 1e-16) {
        break;
      }
    }
  }
  return total > 0 ? peakLog + Math.log(total) - Math.log(args.x) : -Infinity;
}

function integrateOlverLogpdf(ctx: OlverCtx, args: BetaArgs): number {
  const b1 = (ctx.lambda * (1 + args.y) + ctx.nu) * args.oneMinusY - 2 * ctx.b * args.y;
  const b1Rel = b1 / ctx.z0;
  const p1Rel = 1 + b1Rel;
  const bRel = ctx.b / ctx.z0;
  const lamRel = ctx.lambda / ctx.z0;
  const nuRel = ctx.nu / ctx.z0;
  const q1Rel = b1Rel + bRel * (nuRel + bRel) * args.y * args.y;
  const discRel =
    args.y * Math.hypot(lamRel * args.y + nuRel, 2 * Math.sqrt(bRel) * Math.sqrt(lamRel * args.y));
  const deltaPeak =
    p1Rel >= 0 ? ((-2 * q1Rel) / (p1Rel + discRel)) * ctx.z0 : 0.5 * (-p1Rel + discRel) * ctx.z0;
  const zPeak = ctx.z0 + deltaPeak;
  const qRelPeak = 4 * (ctx.lambda / ctx.s0) * (deltaPeak / ctx.s0);
  const rPeak = ctx.s0 * Math.sqrt(Math.max(1e-300, 1 + qRelPeak));
  const sqrtR = Math.sqrt(rPeak);
  const sigma = (2 * zPeak) / Math.hypot(sqrtR + ctx.nu / sqrtR, 2 * Math.sqrt(ctx.b));
  const peakLog = evalOlverLogPdfIntegrand(deltaPeak, ctx);
  if (!Number.isFinite(peakLog)) {
    return peakLog;
  }

  let total = 0;
  const panelWidth = 2 * sigma;
  for (let dirIdx = 0; dirIdx < 2; dirIdx += 1) {
    const dir = dirIdx === 0 ? 1 : -1;
    for (let pIdx = 0; pIdx < 20; pIdx += 1) {
      const aEdge = deltaPeak + dir * pIdx * panelWidth;
      const bEdge = deltaPeak + dir * (pIdx + 1) * panelWidth;
      const lo = Math.max(-ctx.z0 * (1 - 1e-15), Math.min(aEdge, bEdge));
      const hi = Math.max(aEdge, bEdge);
      if (!(hi > lo)) {
        break;
      }
      const mid = 0.5 * (lo + hi);
      const half = 0.5 * (hi - lo);
      let panel = 0;
      for (let i = 0; i < GL16_X.length; i += 1) {
        const off = half * GL16_X[i];
        const l1 = evalOlverLogPdfIntegrand(mid - off, ctx) - peakLog;
        const l2 = evalOlverLogPdfIntegrand(mid + off, ctx) - peakLog;
        const v1 = l1 < LOG_MIN_SUBNORMAL ? 0 : Math.exp(l1);
        const v2 = l2 < LOG_MIN_SUBNORMAL ? 0 : Math.exp(l2);
        panel += GL16_W[i] * (v1 + v2);
      }
      panel *= half;
      total += panel;
      if (pIdx >= 2 && panel <= total * 1e-16) {
        break;
      }
    }
  }
  return total > 0 ? peakLog + Math.log(total) - Math.log(args.x) : -Infinity;
}

function evalHankelTailIntegrand(tau: number, ctx: HankelCtx, isSf: boolean): number {
  const ratio = tau / ctx.c;
  if (ratio <= -1) {
    return 0;
  }
  const logZ = evalHankelLogDensityZ(tau, ctx);
  if (logZ < LOG_MIN_SUBNORMAL) {
    return 0;
  }
  const logW = ctx.logW0 + 2 * Math.log1p(ratio);
  const w = logW < LOG_MIN_SUBNORMAL ? 0 : Math.exp(logW);
  const tail = regGammaTail(ctx.b, w, logW, isSf);
  return tail > 0 ? Math.exp(logZ) * tail : 0;
}

function integrateHankelCdfSf(ctx: HankelCtx, isSf: boolean): number {
  const loBound = Math.max(-28, -ctx.c * (1 - 1e-12));
  const hiBound = 28;
  const halfLogStep = 0.5 * (Math.log(ctx.b) - ctx.logW0);
  const stepPos = Math.abs(halfLogStep) < 50 ? ctx.c * Math.expm1(halfLogStep) : NaN;
  const stepWidth = ctx.b > 1 ? ctx.c / (2 * Math.sqrt(ctx.b)) : Infinity;
  const breaks = buildSortedBreaks(loBound, hiBound, stepPos, stepWidth);

  let total = 0;
  for (let pIdx = 0; pIdx < breaks.length - 1; pIdx += 1) {
    const lo = breaks[pIdx];
    const hi = breaks[pIdx + 1];
    const mid = 0.5 * (lo + hi);
    const half = 0.5 * (hi - lo);
    let panel = 0;
    for (let i = 0; i < GL16_X.length; i += 1) {
      const off = half * GL16_X[i];
      panel +=
        GL16_W[i] *
        (evalHankelTailIntegrand(mid - off, ctx, isSf) +
          evalHankelTailIntegrand(mid + off, ctx, isSf));
    }
    total += panel * half;
  }
  return total < 0 ? 0 : total > 1 ? 1 : total;
}

function evalOlverTailIntegrand(s: number, ctx: OlverCtx, isSf: boolean): number {
  const delta = s * ctx.sigma0;
  const ratio = delta / ctx.z0;
  if (ratio <= -1) {
    return 0;
  }
  const logZ = evalOlverLogDensityZ(delta, ctx) + Math.log(ctx.sigma0);
  if (logZ < LOG_MIN_SUBNORMAL) {
    return 0;
  }
  const logW = ctx.logW0 + Math.log1p(ratio);
  const w = logW < LOG_MIN_SUBNORMAL ? 0 : Math.exp(logW);
  const tail = regGammaTail(ctx.b, w, logW, isSf);
  return tail > 0 ? Math.exp(logZ) * tail : 0;
}

function integrateOlverCdfSf(ctx: OlverCtx, isSf: boolean): number {
  const loBound = Math.max(-28, (-ctx.z0 / ctx.sigma0) * (1 - 1e-12));
  const hiBound = 28;
  const logStep = Math.log(ctx.b) - ctx.logW0;
  const stepPos = Math.abs(logStep) < 50 ? (ctx.z0 / ctx.sigma0) * Math.expm1(logStep) : NaN;
  const stepWidth =
    ctx.b > 1 && Math.abs(logStep) < 50
      ? (ctx.z0 / ctx.sigma0) * Math.exp(logStep - 0.5 * Math.log(ctx.b))
      : Infinity;
  const breaks = buildSortedBreaks(loBound, hiBound, stepPos, stepWidth);

  let total = 0;
  for (let pIdx = 0; pIdx < breaks.length - 1; pIdx += 1) {
    const lo = breaks[pIdx];
    const hi = breaks[pIdx + 1];
    const mid = 0.5 * (lo + hi);
    const half = 0.5 * (hi - lo);
    let panel = 0;
    for (let i = 0; i < GL16_X.length; i += 1) {
      const off = half * GL16_X[i];
      panel +=
        GL16_W[i] *
        (evalOlverTailIntegrand(mid - off, ctx, isSf) +
          evalOlverTailIntegrand(mid + off, ctx, isSf));
    }
    total += panel * half;
  }
  return total < 0 ? 0 : total > 1 ? 1 : total;
}

/** Converged 1D quadrature evaluator for large-parameter non-central F log-density. */
export function noncentralFLogpdfQuad(params: NoncentralFParams, args: BetaArgs): number {
  const a0 = 0.5 * params.df1;
  const b = 0.5 * params.df2;
  const lambda = 0.5 * params.ncp;
  const nu = a0 - 1;
  if (nu < 100) {
    const ctx: HankelCtx = {
      a0,
      b,
      nu,
      lambda,
      c: Math.sqrt(lambda),
      logW0: Math.log(lambda) - args.logRatio,
    };
    return integrateHankelLogpdf(ctx, args);
  }
  const z0 = lambda + nu;
  const s0 = 2 * lambda + nu;
  const ctx: OlverCtx = {
    b,
    nu,
    lambda,
    z0,
    s0,
    sigma0: Math.sqrt(s0),
    logW0: Math.log(z0) - args.logRatio,
  };
  return integrateOlverLogpdf(ctx, args);
}

/** Converged 1D quadrature evaluator for large-parameter non-central F CDF and SF. */
export function noncentralFCdfSfQuad(
  params: NoncentralFParams,
  args: BetaArgs,
  isSf: boolean
): number {
  const a0 = 0.5 * params.df1;
  const b = 0.5 * params.df2;
  const lambda = 0.5 * params.ncp;
  const nu = a0 - 1;
  if (nu < 100) {
    const ctx: HankelCtx = {
      a0,
      b,
      nu,
      lambda,
      c: Math.sqrt(lambda),
      logW0: Math.log(lambda) - args.logRatio,
    };
    return integrateHankelCdfSf(ctx, isSf);
  }
  const z0 = lambda + nu;
  const s0 = 2 * lambda + nu;
  const ctx: OlverCtx = {
    b,
    nu,
    lambda,
    z0,
    s0,
    sigma0: Math.sqrt(s0),
    logW0: Math.log(z0) - args.logRatio,
  };
  return integrateOlverCdfSf(ctx, isSf);
}
