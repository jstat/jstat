import type { Vector } from '../../core/types.ts';
import {
  coeffvar,
  cumprod,
  cumsum,
  deviation,
  diff,
  geomean,
  kurtosis,
  max,
  mean,
  meandev,
  meansqerr,
  meddev,
  median,
  min,
  mode,
  product,
  quartiles,
  range,
  rank,
  skewness,
  stdev,
  sum,
  sumrow,
  sumsqerr,
  sumsqrd,
  unique,
  variance,
} from '../../core/vector.ts';
import type { JStatPrototypeTarget } from '../types.ts';
import {
  createArgFreeVectorMethod,
  createCumulativeMethod,
  createFlaggedScalarVectorMethod,
} from './factories.ts';
import { histogramProto, percentileOfScoreProto, quantilesProto } from './special-wrappers.ts';

/**
 * Attaches all 30 vector prototype wrappers (exact 1.x surface + `ADR-003` full-matrix flattening)
 * onto `jStat.prototype` using explicit static delegation.
 */
export function attachVectorPrototype(proto: JStatPrototypeTarget): void {
  // Cumulative pair (2): row-wise on `fullbool === true`, never flattened.
  proto.cumsum = createCumulativeMethod(cumsum);
  proto.cumprod = createCumulativeMethod(cumprod);

  // Generic argument-free vector stats (23): flatten on `fullbool === true`, column-wise
  // otherwise (except `sumrow`, which iterates rows when `fullbool !== true`).
  proto.sum = createArgFreeVectorMethod(sum);
  proto.sumsqrd = createArgFreeVectorMethod(sumsqrd);
  proto.sumsqerr = createArgFreeVectorMethod(sumsqerr);
  proto.sumrow = createArgFreeVectorMethod(sumrow, true);
  proto.product = createArgFreeVectorMethod(product);
  proto.min = createArgFreeVectorMethod(min);
  proto.max = createArgFreeVectorMethod(max);
  proto.unique = createArgFreeVectorMethod<Vector>(unique);
  proto.mean = createArgFreeVectorMethod(mean);
  proto.meansqerr = createArgFreeVectorMethod(meansqerr);
  proto.geomean = createArgFreeVectorMethod(geomean);
  proto.median = createArgFreeVectorMethod(median);
  proto.diff = createArgFreeVectorMethod(diff);
  proto.rank = createArgFreeVectorMethod<Vector>(rank);
  proto.mode = createArgFreeVectorMethod(mode);
  proto.range = createArgFreeVectorMethod(range);
  proto.deviation = createArgFreeVectorMethod(deviation);
  proto.meandev = createArgFreeVectorMethod(meandev);
  proto.meddev = createArgFreeVectorMethod(meddev);
  proto.coeffvar = createArgFreeVectorMethod(coeffvar);
  proto.quartiles = createArgFreeVectorMethod(quartiles);
  proto.skewness = createArgFreeVectorMethod(skewness);
  proto.kurtosis = createArgFreeVectorMethod(kurtosis);

  // Flagged scalar stats (2): honor sample flag on 1D vectors; flatten population on matrices.
  proto.variance = createFlaggedScalarVectorMethod(variance);
  proto.stdev = createFlaggedScalarVectorMethod(stdev);

  // Specialized parameter/argument-taking stats (3).
  proto.histogram = histogramProto;
  proto.quantiles = quantilesProto;
  proto.percentileOfScore = percentileOfScoreProto;
}
