import { gammaln } from '../../special/gamma.ts';
import { normalCdf } from '../continuous-location/normal-lognormal-cauchy.ts';

/** Pure-core static namespace interface for the Tukey studentized range distribution. */
export interface TukeyDistribution {
  readonly cdf: (q: number, nmeans: number, df: number) => number;
  readonly sf: (q: number, nmeans: number, df: number) => number;
  readonly inv: (p: number, nmeans: number, df: number) => number;
}

interface TukeySubintervalContext {
  readonly q: number;
  readonly rr: number;
  readonly cc: number;
  readonly ulen: number;
  readonly f2lf: number;
  readonly f21: number;
  readonly ff4: number;
}

const XLEG: readonly number[] = [
  0.9815606342467192, 0.9041172563704749, 0.7699026741943047, 0.5873179542866175,
  0.3678314989981802, 0.1252334085114689,
];

const ALEG: readonly number[] = [
  0.04717533638651183, 0.10693932599531843, 0.16007832854334622, 0.20316742672306592,
  0.2334925365383548, 0.24914704581340277,
];

const XLEGQ: readonly number[] = [
  0.9894009349916499, 0.9445750230732326, 0.8656312023878318, 0.755404408355003, 0.6178762444026438,
  0.45801677765722737, 0.2816035507792589, 0.09501250983763744,
];

const ALEGQ: readonly number[] = [
  0.027152459411754096, 0.062253523938647894, 0.09515851168249279, 0.12462897125553388,
  0.14959598881657674, 0.16915651939500254, 0.18260341504492358, 0.1894506104550685,
];

function tukeyWprob(w: number, rr: number, cc: number): number {
  const nleg = 12;
  const ihalf = 6;
  const c1 = -30;
  const c2 = -50;
  const c3 = 60;
  const bb = 8;
  const wlar = 3;
  const wincr1 = 2;
  const wincr2 = 3;

  const qsqz = w * 0.5;
  if (qsqz >= bb) {
    return 1;
  }

  let prW = 2 * normalCdf(qsqz, 0, 1) - 1;
  if (prW >= Math.exp(c2 / cc)) {
    prW = Math.pow(prW, cc);
  } else {
    prW = 0;
  }

  const wincr = w > wlar ? wincr1 : wincr2;
  let blb = qsqz;
  const binc = (bb - qsqz) / wincr;
  let bub = blb + binc;
  let einsum = 0;
  const cc1 = cc - 1;

  for (let wi = 1; wi <= wincr; wi += 1) {
    let elsum = 0;
    const a = 0.5 * (bub + blb);
    const b = 0.5 * (bub - blb);

    for (let jj = 1; jj <= nleg; jj += 1) {
      let j: number;
      let xx: number;
      if (ihalf < jj) {
        j = nleg - jj + 1;
        xx = XLEG[j - 1];
      } else {
        j = jj;
        xx = -XLEG[j - 1];
      }

      const c = b * xx;
      const ac = a + c;
      const qexpo = ac * ac;
      if (qexpo > c3) {
        break;
      }

      const pplus = 2 * normalCdf(ac, 0, 1);
      const pminus = 2 * normalCdf(ac, w, 1);
      let rinsum = pplus * 0.5 - pminus * 0.5;
      if (rinsum >= Math.exp(c1 / cc1)) {
        rinsum = ALEG[j - 1] * Math.exp(-(0.5 * qexpo)) * Math.pow(rinsum, cc1);
        elsum += rinsum;
      }
    }

    elsum *= (2 * b * cc) / Math.sqrt(2 * Math.PI);
    einsum += elsum;
    blb = bub;
    bub += binc;
  }

  prW += einsum;
  if (prW <= Math.exp(c1 / rr)) {
    return 0;
  }

  prW = Math.pow(prW, rr);
  if (prW >= 1) {
    return 1;
  }
  return prW;
}

function tukeyQinv(p: number, c: number, v: number): number {
  const p0 = 0.322232421088;
  const q0 = 0.099348462606;
  const p1 = -1;
  const q1 = 0.588581570495;
  const p2 = -0.342242088547;
  const q2 = 0.531103462366;
  const p3 = -0.204231210125;
  const q3 = 0.10353775285;
  const p4 = -0.0000453642210148;
  const q4 = 0.0038560700634;
  const c1 = 0.8832;
  const c2 = 0.2368;
  const c3 = 1.214;
  const c4 = 1.208;
  const c5 = 1.4142;
  const vmax = 120;

  const ps = 0.5 - 0.5 * p;
  const yi = Math.sqrt(Math.log(1 / (ps * ps)));
  let t =
    yi +
    ((((yi * p4 + p3) * yi + p2) * yi + p1) * yi + p0) /
      ((((yi * q4 + q3) * yi + q2) * yi + q1) * yi + q0);
  if (v < vmax) {
    t += (t * t * t + t) / v / 4;
  }
  let q = c1 - c2 * t;
  if (v < vmax) {
    q += -c3 / v + (c4 * t) / v;
  }
  return t * (q * Math.log(c - 1) + c5);
}

function tukeySubintervalIntegral(ctx: TukeySubintervalContext, twa1: number): number {
  const nlegq = 16;
  const ihalfq = 8;
  const eps1 = -30;
  let otsum = 0;

  for (let jj = 1; jj <= nlegq; jj += 1) {
    let j: number;
    let t1: number;
    if (ihalfq < jj) {
      j = jj - ihalfq - 1;
      t1 =
        ctx.f2lf +
        ctx.f21 * Math.log(twa1 + XLEGQ[j] * ctx.ulen) -
        (XLEGQ[j] * ctx.ulen + twa1) * ctx.ff4;
    } else {
      j = jj - 1;
      t1 =
        ctx.f2lf +
        ctx.f21 * Math.log(twa1 - XLEGQ[j] * ctx.ulen) +
        (XLEGQ[j] * ctx.ulen - twa1) * ctx.ff4;
    }

    if (t1 >= eps1) {
      const qsqz =
        ihalfq < jj
          ? ctx.q * Math.sqrt((XLEGQ[j] * ctx.ulen + twa1) * 0.5)
          : ctx.q * Math.sqrt((-(XLEGQ[j] * ctx.ulen) + twa1) * 0.5);

      const wprb = tukeyWprob(qsqz, ctx.rr, ctx.cc);
      const rotsum = wprb * ALEGQ[j] * Math.exp(t1);
      otsum += rotsum;
    }
  }

  return otsum;
}

/**
 * Evaluates the Tukey studentized range cumulative distribution function `P(Q <= q)`
 * using the R `ptukey` algorithm. Exported directly for downstream pure-core callers (`hypothesis`).
 */
export function tukeyCdf(q: number, nmeans: number, df: number): number {
  const rr = 1;
  const cc = nmeans;
  const eps2 = 1e-14;
  const dhaf = 100;
  const dquar = 800;
  const deigh = 5000;
  const dlarg = 25000;
  const ulen1 = 1;
  const ulen2 = 0.5;
  const ulen3 = 0.25;
  const ulen4 = 0.125;

  if (q <= 0) {
    return 0;
  }

  if (df < 2 || cc < 2) {
    return NaN;
  }

  if (!Number.isFinite(q)) {
    return 1;
  }

  if (df > dlarg) {
    return tukeyWprob(q, rr, cc);
  }

  const f2 = df * 0.5;
  let f2lf = f2 * Math.log(df) - df * Math.log(2) - gammaln(f2);
  const f21 = f2 - 1;
  const ff4 = df * 0.25;

  let ulen: number;
  if (df <= dhaf) {
    ulen = ulen1;
  } else if (df <= dquar) {
    ulen = ulen2;
  } else if (df <= deigh) {
    ulen = ulen3;
  } else {
    ulen = ulen4;
  }

  f2lf += Math.log(ulen);

  const ctx: TukeySubintervalContext = { q, rr, cc, ulen, f2lf, f21, ff4 };
  let ans = 0;
  let otsum = 0;

  for (let i = 1; i <= 50; i += 1) {
    const twa1 = (2 * i - 1) * ulen;
    otsum = tukeySubintervalIntegral(ctx, twa1);

    if (i * ulen >= 1 && otsum <= eps2) {
      break;
    }

    ans += otsum;
  }

  if (otsum > eps2) {
    throw new Error('tukey.cdf failed to converge');
  }
  if (ans > 1) {
    ans = 1;
  }
  return ans;
}

/**
 * Evaluates the Tukey studentized range quantile function `Q_p`
 * using the R `qtukey` secant iteration over `tukeyCdf`.
 */
export function tukeyInv(p: number, nmeans: number, df: number): number {
  const cc = nmeans;
  const eps = 0.0001;
  const maxiter = 50;

  if (df < 2 || cc < 2) {
    return NaN;
  }

  if (p < 0 || p > 1) {
    return NaN;
  }
  if (p === 0) {
    return 0;
  }
  if (p === 1) {
    return Infinity;
  }

  let x0 = tukeyQinv(p, cc, df);
  let valx0 = tukeyCdf(x0, nmeans, df) - p;

  let x1 = valx0 > 0 ? Math.max(0, x0 - 1) : x0 + 1;
  let valx1 = tukeyCdf(x1, nmeans, df) - p;

  for (let iter = 1; iter < maxiter; iter += 1) {
    let ans = x1 - (valx1 * (x1 - x0)) / (valx1 - valx0);
    valx0 = valx1;
    x0 = x1;

    if (ans < 0) {
      ans = 0;
      valx1 = -p;
    } else {
      valx1 = tukeyCdf(ans, nmeans, df) - p;
    }
    x1 = ans;

    const xabs = Math.abs(x1 - x0);
    if (xabs < eps) {
      return ans;
    }
  }

  throw new Error('tukey.inv failed to converge');
}

function tukeySf(q: number, nmeans: number, df: number): number {
  return 1 - tukeyCdf(q, nmeans, df);
}

/** Pure-core Tukey studentized range distribution namespace. */
export const tukey: TukeyDistribution = {
  cdf: tukeyCdf,
  sf: tukeySf,
  inv: tukeyInv,
};
