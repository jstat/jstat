import {
  coeffvar,
  corrcoeff,
  covariance,
  cumprod,
  cumsum,
  deviation,
  diff,
  geomean,
  histogram,
  kurtosis,
  max,
  mean,
  meandev,
  meansqerr,
  meddev,
  median,
  min,
  mode,
  percentile,
  percentileOfScore,
  pooledstdev,
  pooledvariance,
  product,
  quantiles,
  quartiles,
  range,
  rank,
  skewness,
  spearmancoeff,
  stanMoment,
  stdev,
  sum,
  sumrow,
  sumsqerr,
  sumsqrd,
  unique,
  variance,
} from '../../core/vector.ts';
import type { JStatBuilderTarget } from '../types.ts';

/**
 * Attaches all 37 pure vector statistics directly onto `jStat` with explicit static delegation.
 */
export function attachVectorStatics(jStat: JStatBuilderTarget): void {
  jStat.sum = sum;
  jStat.sumsqrd = sumsqrd;
  jStat.sumsqerr = sumsqerr;
  jStat.sumrow = sumrow;
  jStat.product = product;
  jStat.min = min;
  jStat.max = max;
  jStat.unique = unique;
  jStat.mean = mean;
  jStat.meansqerr = meansqerr;
  jStat.geomean = geomean;
  jStat.median = median;
  jStat.cumsum = cumsum;
  jStat.cumprod = cumprod;
  jStat.diff = diff;
  jStat.rank = rank;
  jStat.mode = mode;
  jStat.range = range;
  jStat.variance = variance;
  jStat.pooledvariance = pooledvariance;
  jStat.deviation = deviation;
  jStat.stdev = stdev;
  jStat.pooledstdev = pooledstdev;
  jStat.meandev = meandev;
  jStat.meddev = meddev;
  jStat.coeffvar = coeffvar;
  jStat.quartiles = quartiles;
  jStat.quantiles = quantiles;
  jStat.percentile = percentile;
  jStat.percentileOfScore = percentileOfScore;
  jStat.histogram = histogram;
  jStat.covariance = covariance;
  jStat.corrcoeff = corrcoeff;
  jStat.spearmancoeff = spearmancoeff;
  jStat.stanMoment = stanMoment;
  jStat.skewness = skewness;
  jStat.kurtosis = kurtosis;
}
