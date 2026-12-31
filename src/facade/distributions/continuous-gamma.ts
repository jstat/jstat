import {
  centralF,
  chisquare,
  exponential,
  gamma,
  invgamma,
  noncentralF,
  weibull,
} from '../../core/distributions/index.ts';
import type { JStatBuilderTarget } from '../types.ts';
import { bindSampler1, bindSampler2, bindSampler3, createDistribution } from './factory.ts';

function attachGamma(jStat: JStatBuilderTarget): void {
  const { ctor, boundFactory } = createDistribution<'gamma'>(jStat, {
    pdf: gamma.pdf,
    cdf: gamma.cdf,
    sf: gamma.sf,
    logpdf: gamma.logpdf,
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
    sf: invgamma.sf,
    logpdf: invgamma.logpdf,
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
    sf: chisquare.sf,
    logpdf: chisquare.logpdf,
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
    sf: exponential.sf,
    logpdf: exponential.logpdf,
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
    sf: weibull.sf,
    logpdf: weibull.logpdf,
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
    sf: centralF.sf,
    logpdf: centralF.logpdf,
    inv: centralF.inv,
    mean: centralF.mean,
    mode: centralF.mode,
    sample: bindSampler2(jStat, centralF.sample),
    variance: centralF.variance,
  });
  jStat.centralF = ctor;
  jStat.fn.centralF = boundFactory;
}

function attachNoncentralF(jStat: JStatBuilderTarget): void {
  const { ctor, boundFactory } = createDistribution<'noncentralF'>(jStat, {
    pdf: noncentralF.pdf,
    cdf: noncentralF.cdf,
    sf: noncentralF.sf,
    logpdf: noncentralF.logpdf,
    inv: noncentralF.inv,
    mean: noncentralF.mean,
    sample: bindSampler3(jStat, noncentralF.sample),
    variance: noncentralF.variance,
  });
  jStat.noncentralF = ctor;
  jStat.fn.noncentralF = boundFactory;
}

/**
 * Attaches the 7 continuous gamma-family distributions
 * (`gamma`, `invgamma`, `chisquare`, `exponential`, `weibull`, `centralF`, `noncentralF`)
 * onto `jStat` and `jStat.fn`.
 */
export function attachContinuousGammaDistributions(jStat: JStatBuilderTarget): void {
  attachGamma(jStat);
  attachInvgamma(jStat);
  attachChisquare(jStat);
  attachExponential(jStat);
  attachWeibull(jStat);
  attachCentralF(jStat);
  attachNoncentralF(jStat);
}
