import type {
  NumericData,
  PercentileOfScoreKind,
  ReadonlyMatrix,
  ReadonlyVector,
  Vector,
} from '../../core/types.ts';
import type { BaseJStatCallback } from './base.ts';

/** `[Q1, Q2, Q3]` quartile tuple returned by `quartiles()`. */
export type QuartilesTuple = [number | undefined, number | undefined, number | undefined];

/** Single-vector mode value: modal number, tied mode vector, or `undefined` for empty input. */
export type JStatModeValue = number | Vector | undefined;

/** Cumulative prototype vector method (`cumsum`, `cumprod`) preserving row-wise output on `fullbool = true`. */
export interface CumulativeVectorProtoMethod<TInstance> {
  (fullbool?: boolean): NumericData;
  (cb: BaseJStatCallback<NumericData, TInstance>): TInstance;
  (fullbool: boolean, cb: BaseJStatCallback<NumericData, TInstance>): TInstance;
}

/** Prototype vector method returning a scalar on vectors / `fullbool = true`, or a vector of column scalars. */
export interface ScalarVectorProtoMethod<TInstance> {
  (): number | Vector;
  (fullbool: true): number;
  (fullbool: false): number | Vector;
  (fullbool?: boolean): number | Vector;
  (cb: BaseJStatCallback<number | Vector, TInstance>): TInstance;
  (fullbool: true, cb: BaseJStatCallback<number, TInstance>): TInstance;
  (fullbool: boolean, cb: BaseJStatCallback<number | Vector, TInstance>): TInstance;
}

/** Prototype vector method returning `number | undefined` on vectors / `fullbool = true` (`min`, `max`). */
export interface OptionalScalarVectorProtoMethod<TInstance> {
  (): number | undefined | (number | undefined)[];
  (fullbool: true): number | undefined;
  (fullbool: false): number | undefined | (number | undefined)[];
  (fullbool?: boolean): number | undefined | (number | undefined)[];
  (cb: BaseJStatCallback<number | undefined | (number | undefined)[], TInstance>): TInstance;
  (fullbool: true, cb: BaseJStatCallback<number | undefined, TInstance>): TInstance;
  (
    fullbool: boolean,
    cb: BaseJStatCallback<number | undefined | (number | undefined)[], TInstance>
  ): TInstance;
}

/** Prototype vector method accepting a sample flag or `fullbool` (`variance`, `stdev`). */
export interface FlaggedScalarVectorProtoMethod<TInstance> {
  (): number | Vector;
  (flagOrFull: true): number;
  (flagOrFull: false | number): number | Vector;
  (flagOrFull?: boolean | number): number | Vector;
  (cb: BaseJStatCallback<number | Vector, TInstance>): TInstance;
  (flagOrFull: true, cb: BaseJStatCallback<number, TInstance>): TInstance;
  (flagOrFull: boolean | number, cb: BaseJStatCallback<number | Vector, TInstance>): TInstance;
}

/** Prototype vector method returning a vector on vectors / `fullbool = true`, or a matrix of column vectors. */
export interface VectorOutputProtoMethod<TInstance> {
  (): NumericData;
  (fullbool: true): Vector;
  (fullbool: false): NumericData;
  (fullbool?: boolean): NumericData;
  (cb: BaseJStatCallback<NumericData, TInstance>): TInstance;
  (fullbool: true, cb: BaseJStatCallback<Vector, TInstance>): TInstance;
  (fullbool: boolean, cb: BaseJStatCallback<NumericData, TInstance>): TInstance;
}

/** Static descriptive & order vector statistics attached to `jStat` (37 keys). */
export interface JStatVectorStatics {
  sum(arr: ReadonlyVector): number;
  sumsqrd(arr: ReadonlyVector): number;
  sumsqerr(arr: ReadonlyVector): number;
  sumrow(arr: ReadonlyVector): number;
  product(arr: ReadonlyVector): number;
  min(arr: ReadonlyVector): number | undefined;
  max(arr: ReadonlyVector): number | undefined;
  unique<T>(arr: readonly T[]): T[];
  mean(arr: ReadonlyVector): number;
  meansqerr(arr: ReadonlyVector): number;
  geomean(arr: ReadonlyVector): number;
  median(arr: ReadonlyVector): number;
  cumsum(arr: ReadonlyVector): Vector;
  cumprod(arr: ReadonlyVector): Vector;
  diff(arr: ReadonlyVector): Vector;
  rank<T extends number | string>(arr: readonly T[]): Vector;
  mode(arr: ReadonlyVector): JStatModeValue;
  range(arr: ReadonlyVector): number;
  variance(arr: ReadonlyVector, flag?: boolean | number): number;
  pooledvariance(arr: ReadonlyMatrix): number;
  deviation(arr: ReadonlyVector): Vector;
  stdev(arr: ReadonlyVector, flag?: boolean | number): number;
  pooledstdev(arr: ReadonlyMatrix): number;
  meandev(arr: ReadonlyVector): number;
  meddev(arr: ReadonlyVector): number;
  coeffvar(arr: ReadonlyVector): number;
  quartiles(arr: ReadonlyVector): QuartilesTuple;
  quantiles(
    arr: ReadonlyVector,
    quantilesArray: ReadonlyVector,
    alphap?: number,
    betap?: number
  ): Vector;
  percentile(arr: ReadonlyVector, k: number, exclusive?: boolean): number | undefined;
  percentileOfScore(arr: ReadonlyVector, score: number, kind?: PercentileOfScoreKind): number;
  histogram(arr: ReadonlyVector, binCnt?: number): Vector;
  covariance(arr1: ReadonlyVector, arr2: ReadonlyVector): number;
  corrcoeff(arr1: ReadonlyVector, arr2: ReadonlyVector): number;
  spearmancoeff(arr1: ReadonlyVector, arr2: ReadonlyVector): number;
  stanMoment(arr: ReadonlyVector, n: number): number;
  skewness(arr: ReadonlyVector): number;
  kurtosis(arr: ReadonlyVector): number;
}

/** Prototype descriptive & order vector methods attached to `jStat.prototype` (30 keys). */
export interface JStatVectorPrototype<TInstance> {
  cumsum: CumulativeVectorProtoMethod<TInstance>;
  cumprod: CumulativeVectorProtoMethod<TInstance>;
  sum: ScalarVectorProtoMethod<TInstance>;
  sumsqrd: ScalarVectorProtoMethod<TInstance>;
  sumsqerr: ScalarVectorProtoMethod<TInstance>;
  sumrow: ScalarVectorProtoMethod<TInstance>;
  product: ScalarVectorProtoMethod<TInstance>;
  mean: ScalarVectorProtoMethod<TInstance>;
  meansqerr: ScalarVectorProtoMethod<TInstance>;
  geomean: ScalarVectorProtoMethod<TInstance>;
  median: ScalarVectorProtoMethod<TInstance>;
  range: ScalarVectorProtoMethod<TInstance>;
  meandev: ScalarVectorProtoMethod<TInstance>;
  meddev: ScalarVectorProtoMethod<TInstance>;
  coeffvar: ScalarVectorProtoMethod<TInstance>;
  skewness: ScalarVectorProtoMethod<TInstance>;
  kurtosis: ScalarVectorProtoMethod<TInstance>;
  min: OptionalScalarVectorProtoMethod<TInstance>;
  max: OptionalScalarVectorProtoMethod<TInstance>;
  variance: FlaggedScalarVectorProtoMethod<TInstance>;
  stdev: FlaggedScalarVectorProtoMethod<TInstance>;
  diff: VectorOutputProtoMethod<TInstance>;
  rank: VectorOutputProtoMethod<TInstance>;
  deviation: VectorOutputProtoMethod<TInstance>;
  unique: VectorOutputProtoMethod<TInstance>;
  mode(): JStatModeValue | JStatModeValue[];
  mode(fullbool: true): JStatModeValue;
  mode(fullbool: false): JStatModeValue | JStatModeValue[];
  mode(fullbool?: boolean): JStatModeValue | JStatModeValue[];
  mode(cb: BaseJStatCallback<JStatModeValue | JStatModeValue[], TInstance>): TInstance;
  mode(fullbool: true, cb: BaseJStatCallback<JStatModeValue, TInstance>): TInstance;
  mode(
    fullbool: boolean,
    cb: BaseJStatCallback<JStatModeValue | JStatModeValue[], TInstance>
  ): TInstance;
  quartiles(): QuartilesTuple | QuartilesTuple[];
  quartiles(fullbool: true): QuartilesTuple;
  quartiles(fullbool: false): QuartilesTuple | QuartilesTuple[];
  quartiles(fullbool?: boolean): QuartilesTuple | QuartilesTuple[];
  quartiles(cb: BaseJStatCallback<QuartilesTuple | QuartilesTuple[], TInstance>): TInstance;
  quartiles(fullbool: true, cb: BaseJStatCallback<QuartilesTuple, TInstance>): TInstance;
  quartiles(
    fullbool: boolean,
    cb: BaseJStatCallback<QuartilesTuple | QuartilesTuple[], TInstance>
  ): TInstance;
  histogram(): NumericData;
  histogram(fullboolOrBinCnt: true): Vector;
  histogram(fullboolOrBinCnt: false | number): NumericData;
  histogram(fullboolOrBinCnt?: boolean | number): NumericData;
  histogram(cb: BaseJStatCallback<NumericData, TInstance>): TInstance;
  histogram(fullboolOrBinCnt: true, cb: BaseJStatCallback<Vector, TInstance>): TInstance;
  histogram(
    fullboolOrBinCnt: boolean | number,
    cb: BaseJStatCallback<NumericData, TInstance>
  ): TInstance;
  quantiles(quantilesArray: ReadonlyVector, alphap?: number, betap?: number): NumericData;
  quantiles(
    quantilesArray: ReadonlyVector,
    cb: BaseJStatCallback<NumericData, TInstance>
  ): TInstance;
  quantiles(
    quantilesArray: ReadonlyVector,
    alphap: number,
    cb: BaseJStatCallback<NumericData, TInstance>
  ): TInstance;
  quantiles(
    quantilesArray: ReadonlyVector,
    alphap: number,
    betap: number,
    cb: BaseJStatCallback<NumericData, TInstance>
  ): TInstance;
  percentileOfScore(score: number, kind?: PercentileOfScoreKind): number | Vector;
  percentileOfScore(score: number, cb: BaseJStatCallback<number | Vector, TInstance>): TInstance;
  percentileOfScore(
    score: number,
    kind: PercentileOfScoreKind,
    cb: BaseJStatCallback<number | Vector, TInstance>
  ): TInstance;
}
