import type {
  NumericData,
  PercentileOfScoreKind,
  ReadonlyVector,
  Vector,
} from '../../core/types.ts';
import { histogram, percentileOfScore, quantiles } from '../../core/vector.ts';
import { flattenInstance, scheduleDeferred } from '../helpers.ts';
import type { BaseJStatCallback, JStatInstance } from '../types.ts';
import { getPrimaryVector, mapColumns } from './axis.ts';

function evalHistogramFull(inst: JStatInstance): Vector {
  if (inst.length > 1) {
    return histogram(flattenInstance(inst));
  }
  // Preserve 1.x vector forwarding (`jStat.histogram(this[0], true)` -> 1 bin).
  return histogram(getPrimaryVector(inst), 1);
}

function evalHistogramAxis(inst: JStatInstance, arg?: boolean | number): NumericData {
  if (inst.length > 1) {
    return mapColumns(inst, (col) => histogram(col));
  }
  const binCnt = typeof arg === 'number' ? arg : undefined;
  return histogram(getPrimaryVector(inst), binCnt);
}

/**
 * Prototype wrapper for `histogram`: flattens matrices with default 4 bins on `true` (`ADR-003`),
 * applies column-wise 4-bin histograms on matrices otherwise, and forwards `binCnt` (or 1 bin for
 * `true`, matching 1.x `src/vector.js`) on 1D vectors.
 */
export function histogramProto(this: unknown): NumericData;
export function histogramProto(this: unknown, fullboolOrBinCnt: true): Vector;
export function histogramProto(this: unknown, fullboolOrBinCnt: false | number): NumericData;
export function histogramProto(this: unknown, fullboolOrBinCnt?: boolean | number): NumericData;
export function histogramProto(
  this: unknown,
  cb: BaseJStatCallback<NumericData, JStatInstance>
): JStatInstance;
export function histogramProto(
  this: unknown,
  fullboolOrBinCnt: true,
  cb: BaseJStatCallback<Vector, JStatInstance>
): JStatInstance;
export function histogramProto(
  this: unknown,
  fullboolOrBinCnt: boolean | number,
  cb: BaseJStatCallback<NumericData, JStatInstance>
): JStatInstance;
export function histogramProto(
  this: unknown,
  argOrCb?: boolean | number | BaseJStatCallback<NumericData, JStatInstance>,
  cb?: BaseJStatCallback<Vector, JStatInstance> | BaseJStatCallback<NumericData, JStatInstance>
): NumericData | JStatInstance {
  const self = this as JStatInstance;
  const fullboolOrBinCnt = typeof argOrCb === 'function' ? false : argOrCb;
  const callback = typeof argOrCb === 'function' ? argOrCb : cb;

  if (typeof callback === 'function') {
    if (fullboolOrBinCnt === true) {
      const fullCallback = callback as BaseJStatCallback<Vector, JStatInstance>;
      return scheduleDeferred(self, fullCallback, () => evalHistogramFull(self));
    }
    const axisCallback = callback as BaseJStatCallback<NumericData, JStatInstance>;
    return scheduleDeferred(self, axisCallback, () => evalHistogramAxis(self, fullboolOrBinCnt));
  }

  return fullboolOrBinCnt === true
    ? evalHistogramFull(self)
    : evalHistogramAxis(self, fullboolOrBinCnt);
}

function evalQuantiles(
  inst: JStatInstance,
  quantilesArray: ReadonlyVector,
  alphap?: number,
  betap?: number
): NumericData {
  if (inst.length > 1) {
    return mapColumns(inst, (col) => quantiles(col, quantilesArray, alphap, betap));
  }
  return quantiles(getPrimaryVector(inst), quantilesArray, alphap, betap);
}

/**
 * Prototype wrapper for `quantiles(quantilesArray, alphap?, betap?, cb?)` supporting trailing
 * deferred callbacks across all arities, column-wise matrix execution, and 1D vector execution.
 */
export function quantilesProto(
  this: unknown,
  quantilesArray: ReadonlyVector,
  alphap?: number,
  betap?: number
): NumericData;
export function quantilesProto(
  this: unknown,
  quantilesArray: ReadonlyVector,
  cb: BaseJStatCallback<NumericData, JStatInstance>
): JStatInstance;
export function quantilesProto(
  this: unknown,
  quantilesArray: ReadonlyVector,
  alphap: number,
  cb: BaseJStatCallback<NumericData, JStatInstance>
): JStatInstance;
export function quantilesProto(
  this: unknown,
  quantilesArray: ReadonlyVector,
  alphap: number,
  betap: number,
  cb: BaseJStatCallback<NumericData, JStatInstance>
): JStatInstance;
export function quantilesProto(
  this: unknown,
  quantilesArray: ReadonlyVector,
  alphapOrCb?: number | BaseJStatCallback<NumericData, JStatInstance>,
  betapOrCb?: number | BaseJStatCallback<NumericData, JStatInstance>,
  cb?: BaseJStatCallback<NumericData, JStatInstance>
): NumericData | JStatInstance {
  const self = this as JStatInstance;

  if (typeof cb === 'function') {
    const alphap = typeof alphapOrCb === 'number' ? alphapOrCb : undefined;
    const betap = typeof betapOrCb === 'number' ? betapOrCb : undefined;
    return scheduleDeferred(self, cb, () => evalQuantiles(self, quantilesArray, alphap, betap));
  }

  if (typeof betapOrCb === 'function') {
    const alphap = typeof alphapOrCb === 'number' ? alphapOrCb : undefined;
    return scheduleDeferred(self, betapOrCb, () =>
      evalQuantiles(self, quantilesArray, alphap, undefined)
    );
  }

  if (typeof alphapOrCb === 'function') {
    return scheduleDeferred(self, alphapOrCb, () =>
      evalQuantiles(self, quantilesArray, undefined, undefined)
    );
  }

  return evalQuantiles(self, quantilesArray, alphapOrCb, betapOrCb);
}

function evalPercentileOfScore(
  inst: JStatInstance,
  score: number,
  kind?: PercentileOfScoreKind
): number | Vector {
  if (inst.length > 1) {
    return mapColumns(inst, (col) => percentileOfScore(col, score, kind));
  }
  return percentileOfScore(getPrimaryVector(inst), score, kind);
}

/**
 * Prototype wrapper for `percentileOfScore(score, kind?, cb?)` supporting trailing deferred
 * callbacks across all arities, column-wise matrix execution, and 1D vector execution.
 */
export function percentileOfScoreProto(
  this: unknown,
  score: number,
  kind?: PercentileOfScoreKind
): number | Vector;
export function percentileOfScoreProto(
  this: unknown,
  score: number,
  cb: BaseJStatCallback<number | Vector, JStatInstance>
): JStatInstance;
export function percentileOfScoreProto(
  this: unknown,
  score: number,
  kind: PercentileOfScoreKind,
  cb: BaseJStatCallback<number | Vector, JStatInstance>
): JStatInstance;
export function percentileOfScoreProto(
  this: unknown,
  score: number,
  kindOrCb?: PercentileOfScoreKind | BaseJStatCallback<number | Vector, JStatInstance>,
  cb?: BaseJStatCallback<number | Vector, JStatInstance>
): number | Vector | JStatInstance {
  const self = this as JStatInstance;

  if (typeof cb === 'function') {
    const kind = typeof kindOrCb === 'string' ? kindOrCb : undefined;
    return scheduleDeferred(self, cb, () => evalPercentileOfScore(self, score, kind));
  }

  if (typeof kindOrCb === 'function') {
    return scheduleDeferred(self, kindOrCb, () => evalPercentileOfScore(self, score, undefined));
  }

  return evalPercentileOfScore(self, score, kindOrCb);
}
