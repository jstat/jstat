import {
  centralF,
  chisquare,
  exponential,
  gamma,
  invgamma,
  weibull,
} from '../../core/distributions/index.ts';
import type { JStatBuilderTarget } from '../types.ts';
import { bindSampler1, bindSampler2, createDistribution } from './factory.ts';

function attachGamma(jStat: JStatBuilderTarget): void {
  const { ctor, boundFactory } = createDistribution<'gamma'>(jStat, {
    pdf: gamma.pdf,
    cdf: gamma.cdf,
    inv: gamma.inv,
    mean: gamma.mean,
    mode: gamma.mode,
    sample: bindSampler2(jStat, gamma.sample),
    variance: gamma.variance,
  });
  jStat.gamma = ctor;
  jStat.fn.gamma = boundFactory;
}

function attachInvgamma(jStat: JStatBuilderTarget): void {
  const { ctor, boundFactory } = createDistribution<'invgamma'>(jStat, {
    pdf: invgamma.pdf,
    cdf: invgamma.cdf,
    inv: invgamma.inv,
    mean: invgamma.mean,
    mode: invgamma.mode,
    sample: bindSampler2(jStat, invgamma.sample),
    variance: invgamma.variance,
  });
  jStat.invgamma = ctor;
  jStat.fn.invgamma = boundFactory;
}

function attachChisquare(jStat: JStatBuilderTarget): void {
  const { ctor, boundFactory } = createDistribution<'chisquare'>(jStat, {
    pdf: chisquare.pdf,
    cdf: chisquare.cdf,
    inv: chisquare.inv,
    mean: chisquare.mean,
    median: chisquare.median,
    mode: chisquare.mode,
    sample: bindSampler1(jStat, chisquare.sample),
    variance: chisquare.variance,
  });
  jStat.chisquare = ctor;
  jStat.fn.chisquare = boundFactory;
}

function attachExponential(jStat: JStatBuilderTarget): void {
  const { ctor, boundFactory } = createDistribution<'exponential'>(jStat, {
    pdf: exponential.pdf,
    cdf: exponential.cdf,
    inv: exponential.inv,
    mean: exponential.mean,
    median: exponential.median,
    mode: exponential.mode,
    sample: bindSampler1(jStat, exponential.sample),
    variance: exponential.variance,
  });
  jStat.exponential = ctor;
  jStat.fn.exponential = boundFactory;
}

function attachWeibull(jStat: JStatBuilderTarget): void {
  const { ctor, boundFactory } = createDistribution<'weibull'>(jStat, {
    pdf: weibull.pdf,
    cdf: weibull.cdf,
    inv: weibull.inv,
    mean: weibull.mean,
    median: weibull.median,
    mode: weibull.mode,
    sample: bindSampler2(jStat, weibull.sample),
    variance: weibull.variance,
  });
  jStat.weibull = ctor;
  jStat.fn.weibull = boundFactory;
}

function attachCentralF(jStat: JStatBuilderTarget): void {
  const { ctor, boundFactory } = createDistribution<'centralF'>(jStat, {
    pdf: centralF.pdf,
    cdf: centralF.cdf,
    inv: centralF.inv,
    mean: centralF.mean,
    mode: centralF.mode,
    sample: bindSampler2(jStat, centralF.sample),
    variance: centralF.variance,
  });
  jStat.centralF = ctor;
  jStat.fn.centralF = boundFactory;
}

/**
 * Attaches the 6 continuous gamma-family distributions
 * (`gamma`, `invgamma`, `chisquare`, `exponential`, `weibull`, `centralF`) onto `jStat` and `jStat.fn`.
 */
export function attachContinuousGammaDistributions(jStat: JStatBuilderTarget): void {
  attachGamma(jStat);
  attachInvgamma(jStat);
  attachChisquare(jStat);
  attachExponential(jStat);
  attachWeibull(jStat);
  attachCentralF(jStat);
}
