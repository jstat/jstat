import {
  cauchy,
  laplace,
  lognormal,
  noncentralt,
  normal,
  skewnormal,
  studentt,
} from '../../core/distributions/index.ts';
import type { JStatBuilderTarget } from '../types.ts';
import { bindSampler1, bindSampler2, bindSampler3, createDistribution } from './factory.ts';

function attachNormal(jStat: JStatBuilderTarget): void {
  const { ctor, boundFactory } = createDistribution<'normal'>(jStat, {
    pdf: normal.pdf,
    cdf: normal.cdf,
    sf: normal.sf,
    logpdf: normal.logpdf,
    inv: normal.inv,
    mean: normal.mean,
    median: normal.median,
    mode: normal.mode,
    sample: bindSampler2(jStat, normal.sample),
    variance: normal.variance,
  });
  jStat.normal = ctor;
  jStat.fn.normal = boundFactory;
}

function attachLognormal(jStat: JStatBuilderTarget): void {
  const { ctor, boundFactory } = createDistribution<'lognormal'>(jStat, {
    pdf: lognormal.pdf,
    cdf: lognormal.cdf,
    sf: lognormal.sf,
    logpdf: lognormal.logpdf,
    inv: lognormal.inv,
    mean: lognormal.mean,
    median: lognormal.median,
    mode: lognormal.mode,
    sample: bindSampler2(jStat, lognormal.sample),
    variance: lognormal.variance,
  });
  jStat.lognormal = ctor;
  jStat.fn.lognormal = boundFactory;
}

function attachCauchy(jStat: JStatBuilderTarget): void {
  const { ctor, boundFactory } = createDistribution<'cauchy'>(jStat, {
    pdf: cauchy.pdf,
    cdf: cauchy.cdf,
    sf: cauchy.sf,
    logpdf: cauchy.logpdf,
    inv: cauchy.inv,
    median: cauchy.median,
    mode: cauchy.mode,
    sample: bindSampler2(jStat, cauchy.sample),
  });
  jStat.cauchy = ctor;
  jStat.fn.cauchy = boundFactory;
}

function attachLaplace(jStat: JStatBuilderTarget): void {
  const { ctor, boundFactory } = createDistribution<'laplace'>(jStat, {
    pdf: laplace.pdf,
    cdf: laplace.cdf,
    sf: laplace.sf,
    logpdf: laplace.logpdf,
    inv: laplace.inv,
    mean: laplace.mean,
    median: laplace.median,
    mode: laplace.mode,
    sample: bindSampler2(jStat, laplace.sample),
    variance: laplace.variance,
  });
  jStat.laplace = ctor;
  jStat.fn.laplace = boundFactory;
}

function attachStudentt(jStat: JStatBuilderTarget): void {
  const { ctor, boundFactory } = createDistribution<'studentt'>(jStat, {
    pdf: studentt.pdf,
    cdf: studentt.cdf,
    sf: studentt.sf,
    logpdf: studentt.logpdf,
    inv: studentt.inv,
    mean: studentt.mean,
    median: studentt.median,
    mode: studentt.mode,
    sample: bindSampler1(jStat, studentt.sample),
    variance: studentt.variance,
  });
  jStat.studentt = ctor;
  jStat.fn.studentt = boundFactory;
}

function attachNoncentralt(jStat: JStatBuilderTarget): void {
  const { ctor, boundFactory } = createDistribution<'noncentralt'>(jStat, {
    pdf: noncentralt.pdf,
    cdf: noncentralt.cdf,
    sf: noncentralt.sf,
    logpdf: noncentralt.logpdf,
    inv: noncentralt.inv,
  });
  jStat.noncentralt = ctor;
  jStat.fn.noncentralt = boundFactory;
}

function attachSkewnormal(jStat: JStatBuilderTarget): void {
  const { ctor, boundFactory } = createDistribution<'skewnormal'>(jStat, {
    pdf: skewnormal.pdf,
    cdf: skewnormal.cdf,
    sf: skewnormal.sf,
    logpdf: skewnormal.logpdf,
    inv: skewnormal.inv,
    mean: skewnormal.mean,
    median: skewnormal.median,
    mode: skewnormal.mode,
    sample: bindSampler3(jStat, skewnormal.sample),
    variance: skewnormal.variance,
  });
  jStat.skewnormal = ctor;
  jStat.fn.skewnormal = boundFactory;
}

/**
 * Attaches the 7 continuous location-scale family distributions
 * (`normal`, `lognormal`, `cauchy`, `laplace`, `studentt`, `noncentralt`, `skewnormal`)
 * onto `jStat` and `jStat.fn`.
 */
export function attachContinuousLocationDistributions(jStat: JStatBuilderTarget): void {
  attachNormal(jStat);
  attachLognormal(jStat);
  attachCauchy(jStat);
  attachLaplace(jStat);
  attachStudentt(jStat);
  attachNoncentralt(jStat);
  attachSkewnormal(jStat);
}
