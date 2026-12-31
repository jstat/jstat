import {
  arcsine,
  beta,
  kumaraswamy,
  pareto,
  triangular,
  tukey,
  uniform,
} from '../../core/distributions/index.ts';
import type { JStatBuilderTarget } from '../types.ts';
import { bindSampler2, bindSampler3, createDistribution } from './factory.ts';

function attachBeta(jStat: JStatBuilderTarget): void {
  const { ctor, boundFactory } = createDistribution<'beta'>(jStat, {
    pdf: beta.pdf,
    cdf: beta.cdf,
    sf: beta.sf,
    logpdf: beta.logpdf,
    inv: beta.inv,
    mean: beta.mean,
    median: beta.median,
    mode: beta.mode,
    sample: bindSampler2(jStat, beta.sample),
    variance: beta.variance,
  });
  jStat.beta = ctor;
  jStat.fn.beta = boundFactory;
}

function attachKumaraswamy(jStat: JStatBuilderTarget): void {
  const { ctor, boundFactory } = createDistribution<'kumaraswamy'>(jStat, {
    pdf: kumaraswamy.pdf,
    cdf: kumaraswamy.cdf,
    sf: kumaraswamy.sf,
    logpdf: kumaraswamy.logpdf,
    inv: kumaraswamy.inv,
    mean: kumaraswamy.mean,
    median: kumaraswamy.median,
    mode: kumaraswamy.mode,
    variance: kumaraswamy.variance,
  });
  jStat.kumaraswamy = ctor;
  jStat.fn.kumaraswamy = boundFactory;
}

function attachPareto(jStat: JStatBuilderTarget): void {
  const { ctor, boundFactory } = createDistribution<'pareto'>(jStat, {
    pdf: pareto.pdf,
    cdf: pareto.cdf,
    sf: pareto.sf,
    logpdf: pareto.logpdf,
    inv: pareto.inv,
    mean: pareto.mean,
    median: pareto.median,
    mode: pareto.mode,
    variance: pareto.variance,
  });
  jStat.pareto = ctor;
  jStat.fn.pareto = boundFactory;
}

function attachUniform(jStat: JStatBuilderTarget): void {
  const { ctor, boundFactory } = createDistribution<'uniform'>(jStat, {
    pdf: uniform.pdf,
    cdf: uniform.cdf,
    sf: uniform.sf,
    logpdf: uniform.logpdf,
    inv: uniform.inv,
    mean: uniform.mean,
    median: uniform.median,
    mode: uniform.mode,
    sample: bindSampler2(jStat, uniform.sample),
    variance: uniform.variance,
  });
  jStat.uniform = ctor;
  jStat.fn.uniform = boundFactory;
}

function attachTriangular(jStat: JStatBuilderTarget): void {
  const { ctor, boundFactory } = createDistribution<'triangular'>(jStat, {
    pdf: triangular.pdf,
    cdf: triangular.cdf,
    sf: triangular.sf,
    logpdf: triangular.logpdf,
    inv: triangular.inv,
    mean: triangular.mean,
    median: triangular.median,
    mode: triangular.mode,
    sample: bindSampler3(jStat, triangular.sample),
    variance: triangular.variance,
  });
  jStat.triangular = ctor;
  jStat.fn.triangular = boundFactory;
}

function attachArcsine(jStat: JStatBuilderTarget): void {
  const { ctor, boundFactory } = createDistribution<'arcsine'>(jStat, {
    pdf: arcsine.pdf,
    cdf: arcsine.cdf,
    sf: arcsine.sf,
    logpdf: arcsine.logpdf,
    inv: arcsine.inv,
    mean: arcsine.mean,
    median: arcsine.median,
    mode: arcsine.mode,
    sample: bindSampler2(jStat, arcsine.sample),
    variance: arcsine.variance,
  });
  jStat.arcsine = ctor;
  jStat.fn.arcsine = boundFactory;
}

function attachTukey(jStat: JStatBuilderTarget): void {
  const { ctor, boundFactory } = createDistribution<'tukey'>(jStat, {
    cdf: tukey.cdf,
    sf: tukey.sf,
    inv: tukey.inv,
  });
  jStat.tukey = ctor;
  jStat.fn.tukey = boundFactory;
}

/**
 * Attaches the 7 continuous bounded & studentized-range distributions
 * (`beta`, `kumaraswamy`, `pareto`, `uniform`, `triangular`, `arcsine`, `tukey`)
 * onto `jStat` and `jStat.fn`.
 */
export function attachContinuousBoundedDistributions(jStat: JStatBuilderTarget): void {
  attachBeta(jStat);
  attachKumaraswamy(jStat);
  attachPareto(jStat);
  attachUniform(jStat);
  attachTriangular(jStat);
  attachArcsine(jStat);
  attachTukey(jStat);
}
