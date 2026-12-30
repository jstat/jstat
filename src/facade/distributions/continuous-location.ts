import {
  cauchy,
  laplace,
  lognormal,
  noncentralt,
  normal,
  studentt,
} from '../../core/distributions/index.ts';
import type { JStatBuilderTarget } from '../types.ts';
import { bindSampler1, bindSampler2, createDistribution } from './factory.ts';

function attachNormal(jStat: JStatBuilderTarget): void {
  const { ctor, boundFactory } = createDistribution<'normal'>(jStat, {
    pdf: normal.pdf,
    cdf: normal.cdf,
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
  });
  jStat.noncentralt = ctor;
  jStat.fn.noncentralt = boundFactory;
}

/**
 * Attaches the 6 continuous location-scale family distributions
 * (`normal`, `lognormal`, `cauchy`, `laplace`, `studentt`, `noncentralt`) onto `jStat` and `jStat.fn`.
 */
export function attachContinuousLocationDistributions(jStat: JStatBuilderTarget): void {
  attachNormal(jStat);
  attachLognormal(jStat);
  attachCauchy(jStat);
  attachLaplace(jStat);
  attachStudentt(jStat);
  attachNoncentralt(jStat);
}
