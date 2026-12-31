import type { Rng } from '../../types.ts';
import { invokeRng } from '../../internal/invoke.ts';
import { betafn, betaln, ibeta, ibetainv } from '../../special/beta.ts';
import { gammaln, loggam, lowRegGamma } from '../../special/gamma.ts';
import { randg } from '../../special/samplers.ts';
import { binomialPdf } from '../discrete/binomial-negbin-hypgeom.ts';

/**
 * Direct pure-core central F PDF matching `centralF.pdf` for Setsumei-analyzable
 * monomorphic delegation when `ncp === 0`.
 */
export function centralFPdfDirect(x: number, df1: number, df2: number): number {
  if (x < 0) {
    return 0;
  }

  if (df1 <= 2) {
    if (x === 0 && df1 < 2) {
      return Infinity;
    }
    if (x === 0 && df1 === 2) {
      return 1;
    }
    const betaVal = betafn(df1 / 2, df2 / 2);
    if (betaVal === undefined) {
      return NaN;
    }
    return (
      (1 / betaVal) *
      Math.pow(df1 / df2, df1 / 2) *
      Math.pow(x, df1 / 2 - 1) *
      Math.pow(1 + (df1 / df2) * x, -(df1 + df2) / 2)
    );
  }

  const p = (df1 * x) / (df2 + x * df1);
  const q = df2 / (df2 + x * df1);
  const f = (df1 * q) / 2;
  return f * binomialPdf((df1 - 2) / 2, (df1 + df2 - 2) / 2, p);
}

/**
 * Direct pure-core central F log-PDF matching `centralF.logpdf` for `ncp === 0`.
 */
export function centralFLogpdfDirect(x: number, df1: number, df2: number): number {
  if (!(df1 > 0 && df2 > 0) || Number.isNaN(x)) {
    return NaN;
  }
  if (x < 0 || x === Infinity) {
    return -Infinity;
  }
  if (x === 0) {
    return df1 < 2 ? Infinity : df1 === 2 ? 0 : -Infinity;
  }
  const a = df1 / 2;
  const b = df2 / 2;
  const logDf1 = Math.log(df1);
  const logDf2 = Math.log(df2);
  const logX = Math.log(x);
  const logRatio = logDf1 + logX - logDf2;
  if (logRatio >= 0) {
    const t = Math.log1p(Math.exp(-logRatio));
    return b * (logDf2 - logDf1) - (b + 1) * logX - (a + b) * t - betaln(a, b);
  }
  const t = Math.log1p(Math.exp(logRatio));
  return a * (logDf1 - logDf2) + (a - 1) * logX - (a + b) * t - betaln(a, b);
}

/**
 * Direct pure-core central F survival function matching `centralF.sf` for `ncp === 0`.
 */
export function centralFSfDirect(x: number, df1: number, df2: number): number {
  if (!(df1 > 0 && df2 > 0) || Number.isNaN(x)) {
    return NaN;
  }
  if (x <= 0) {
    return 1;
  }
  if (x === Infinity) {
    return 0;
  }
  const a = df1 / 2;
  const b = df2 / 2;
  const prod = df1 * x;
  const sum = prod + df2;
  let w: number;
  let z: number;
  if (prod > 0 && Number.isFinite(sum)) {
    w = prod / sum;
    z = df2 / sum;
  } else {
    const r = df2 / df1;
    const denom = x + r;
    if (r > 0 && Number.isFinite(denom)) {
      w = x / denom;
      z = r / denom;
    } else {
      const logRatio = Math.log(df1) + Math.log(x) - Math.log(df2);
      if (logRatio <= 0) {
        const u = Math.exp(logRatio);
        w = u / (1 + u);
        z = 1 / (1 + u);
      } else {
        const v = Math.exp(-logRatio);
        z = v / (1 + v);
        w = 1 / (1 + v);
      }
    }
  }
  if (z < 2.2250738585072014e-308 && Number.isFinite(df1) && Number.isFinite(df2)) {
    if (b >= 300) {
      return 0;
    }
    const logGammaB1 =
      b <= 1e-4
        ? b * (-0.5772156649015329 + b * (0.8224670334241132 - b * 0.4006856343865314))
        : gammaln(b + 1);
    if (a >= 1e20) {
      const logY = Math.log(b) - Math.log(x);
      if (logY >= -708.3964) {
        return Math.min(1, lowRegGamma(b, Math.exp(logY)));
      }
      return Math.min(1, Math.exp(b * logY - logGammaB1));
    }
    const logZ = Math.log(df2) - Math.log(df1) - Math.log(x);
    const deltaGamma =
      a >= 1e4 && b < 1e-4 * a
        ? b * Math.log(a) + (b * (b - 1)) / (2 * a) - (b * (2 * b * b - 3 * b + 1)) / (12 * a * a)
        : a === 1
          ? logGammaB1
          : gammaln(a + b) - gammaln(a);
    return Math.min(1, Math.exp(b * logZ + deltaGamma - logGammaB1));
  }
  const abSum = a + b + 2;
  const thresh = Number.isFinite(abSum) ? (a + 1) / abSum : 0;
  if (w < thresh) {
    const cdf = ibeta(w, a, b);
    return cdf === false ? NaN : Math.max(0, 1 - cdf);
  }
  const sf = ibeta(z, b, a);
  return sf === false ? NaN : sf;
}

/**
 * Direct pure-core central F quantile matching `centralF.inv` for `ncp === 0` and Patnaik seeding.
 */
export function centralFInvDirect(p: number, df1: number, df2: number): number {
  if (p <= 0.5) {
    const x = ibetainv(p, df1 / 2, df2 / 2);
    return (df2 * x) / (df1 * (1 - x));
  }
  const y = ibetainv(1 - p, df2 / 2, df1 / 2);
  return (df2 * (1 - y)) / (df1 * y);
}

/**
 * Direct pure-core central F sampler matching `centralF.sample` draw-for-draw when `ncp === 0`.
 */
export function centralFSampleDirect(df1: number, df2: number, rng: Rng): number {
  const x1 = randg(df1 / 2, rng) * 2;
  const x2 = randg(df2 / 2, rng) * 2;
  return x1 / df1 / (x2 / df2);
}

function poissonSampleSmallDirect(l: number, rng: Rng): number {
  const limit = Math.exp(-l);
  let p = 1;
  let k = 0;
  do {
    k += 1;
    p *= invokeRng(rng);
  } while (p > limit);
  return k - 1;
}

function poissonSampleLargeDirect(l: number, rng: Rng): number {
  const lam = l;
  const slam = Math.sqrt(lam);
  const loglam = Math.log(lam);
  const b = 0.931 + 2.53 * slam;
  const a = -0.059 + 0.02483 * b;
  const invalpha = 1.1239 + 1.1328 / (b - 3.4);
  const vr = 0.9277 - 3.6224 / (b - 2);

  while (true) {
    const u = invokeRng(rng) - 0.5;
    const v = invokeRng(rng);
    const us = 0.5 - Math.abs(u);
    const k = Math.floor(((2 * a) / us + b) * u + lam + 0.43);
    if (us >= 0.07 && v <= vr) {
      return k;
    }
    if (k < 0 || (us < 0.013 && v > us)) {
      continue;
    }
    if (
      Math.log(v) + Math.log(invalpha) - Math.log(a / (us * us) + b) <=
      -lam + k * loglam - loggam(k + 1)
    ) {
      return k;
    }
  }
}

/**
 * Direct pure-core Poisson sampler matching `poisson.sample` draw-for-draw for `df1 <= 1`.
 */
export function poissonSampleDirect(l: number, rng: Rng): number {
  return l < 10 ? poissonSampleSmallDirect(l, rng) : poissonSampleLargeDirect(l, rng);
}
