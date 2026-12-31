import { binomial, hypgeom, negbin, poisson } from '../../core/distributions/index.ts';
import type { JStatBuilderTarget } from '../types.ts';
import { bindSampler1, createDistribution } from './factory.ts';

function attachBinomial(jStat: JStatBuilderTarget): void {
  const { ctor, boundFactory } = createDistribution<'binomial'>(jStat, {
    pdf: binomial.pdf,
    cdf: binomial.cdf,
    sf: binomial.sf,
    logpdf: binomial.logpdf,
    inv: binomial.inv,
  });
  jStat.binomial = ctor;
  jStat.fn.binomial = boundFactory;
}

function attachNegbin(jStat: JStatBuilderTarget): void {
  const { ctor, boundFactory } = createDistribution<'negbin'>(jStat, {
    pdf: negbin.pdf,
    cdf: negbin.cdf,
    sf: negbin.sf,
    logpdf: negbin.logpdf,
  });
  jStat.negbin = ctor;
  jStat.fn.negbin = boundFactory;
}

function attachHypgeom(jStat: JStatBuilderTarget): void {
  const { ctor, boundFactory } = createDistribution<'hypgeom'>(jStat, {
    pdf: hypgeom.pdf,
    cdf: hypgeom.cdf,
    sf: hypgeom.sf,
    logpdf: hypgeom.logpdf,
  });
  jStat.hypgeom = ctor;
  jStat.fn.hypgeom = boundFactory;
}

function attachPoisson(jStat: JStatBuilderTarget): void {
  const { ctor, boundFactory } = createDistribution<'poisson'>(jStat, {
    pdf: poisson.pdf,
    cdf: poisson.cdf,
    sf: poisson.sf,
    logpdf: poisson.logpdf,
    mean: poisson.mean,
    sample: bindSampler1(jStat, poisson.sample),
    sampleLarge: bindSampler1(jStat, poisson.sampleLarge),
    sampleSmall: bindSampler1(jStat, poisson.sampleSmall),
    variance: poisson.variance,
  });
  jStat.poisson = ctor;
  jStat.fn.poisson = boundFactory;
}

/**
 * Attaches the 4 discrete distributions (`binomial`, `negbin`, `hypgeom`, `poisson`)
 * onto `jStat` and `jStat.fn`.
 */
export function attachDiscreteDistributions(jStat: JStatBuilderTarget): void {
  attachBinomial(jStat);
  attachNegbin(jStat);
  attachHypgeom(jStat);
  attachPoisson(jStat);
}
