import type {
  CumreduceCallback,
  MapCallback,
  Matrix,
  NumericData,
  ReadonlyMatrix,
  ReadonlyNumericData,
} from '../../core/types.ts';
import {
  alter as coreAlter,
  arange as coreArange,
  clear as coreClear,
  copy as coreCopy,
  create as coreCreate,
  cumreduce as coreCumreduce,
  diagonal as coreDiagonal,
  identity as coreIdentity,
  map as coreMap,
  ones as coreOnes,
  rand as coreRand,
  seq as coreSeq,
  symmetric as coreSymmetric,
  transpose as coreTranspose,
  zeros as coreZeros,
} from '../../core/matrix.ts';
import { isNumber } from '../../core/utils.ts';
import type { JStatBuilderTarget, JStatInstance } from '../types.ts';
import { getActiveRandomFn, toPlainNumericData } from '../helpers.ts';

/**
 * Generates a `rows x cols` matrix of uniform random draws using `jStat._random_fn`
 * read dynamically at call time (`AC-06` / `ADR-006`).
 */
export function sampleRandMatrix(jStat: JStatBuilderTarget, rows: number, cols?: number): Matrix {
  const rng = getActiveRandomFn(jStat);
  return isNumber(cols) ? coreRand(rows, cols, rng) : coreRand(rows, rng);
}

/**
 * Attaches the 15 matrix creation, sequence, and transform statics onto `jStat`.
 */
export function attachMatrixCreateTransformStatics(jStat: JStatBuilderTarget): void {
  jStat.create = coreCreate;
  jStat.zeros = coreZeros;
  jStat.ones = coreOnes;
  jStat.identity = coreIdentity;
  jStat.diagonal = coreDiagonal;
  jStat.arange = coreArange;
  jStat.seq = coreSeq;

  jStat.rand = function rand(rows: number, cols?: number): Matrix {
    return sampleRandMatrix(jStat, rows, cols);
  };

  jStat.transpose = function transpose(arr: ReadonlyNumericData | JStatInstance): NumericData {
    return coreTranspose(toPlainNumericData(arr, jStat));
  };

  function mapStatic<T = number>(
    arr: ReadonlyNumericData | JStatInstance,
    func: MapCallback<T>,
    toAlter?: false
  ): T[] | T[][];
  function mapStatic(
    arr: NumericData | JStatInstance,
    func: MapCallback<number>,
    toAlter: true
  ): NumericData;
  function mapStatic(
    arr: NumericData | JStatInstance,
    func: MapCallback<number>,
    toAlter?: boolean
  ): NumericData;
  function mapStatic<T = number>(
    arr: ReadonlyNumericData | JStatInstance,
    func: MapCallback<T>,
    toAlter?: boolean
  ): T[] | T[][] | NumericData {
    if (toAlter) {
      const mutable = toPlainNumericData(arr as NumericData | JStatInstance, jStat);
      return coreMap(mutable, func as MapCallback<number>, true);
    }
    return coreMap(toPlainNumericData(arr, jStat), func, false);
  }
  jStat.map = mapStatic;

  function cumreduceStatic(
    arr: ReadonlyNumericData | JStatInstance,
    func: CumreduceCallback,
    toAlter?: false
  ): NumericData;
  function cumreduceStatic(
    arr: NumericData | JStatInstance,
    func: CumreduceCallback,
    toAlter: true
  ): NumericData;
  function cumreduceStatic(
    arr: NumericData | JStatInstance,
    func: CumreduceCallback,
    toAlter?: boolean
  ): NumericData;
  function cumreduceStatic(
    arr: ReadonlyNumericData | JStatInstance,
    func: CumreduceCallback,
    toAlter?: boolean
  ): NumericData {
    if (toAlter) {
      const mutable = toPlainNumericData(arr as NumericData | JStatInstance, jStat);
      return coreCumreduce(mutable, func, true);
    }
    return coreCumreduce(toPlainNumericData(arr, jStat), func, false);
  }
  jStat.cumreduce = cumreduceStatic;

  jStat.alter = function alter(
    arr: NumericData | JStatInstance,
    func: MapCallback<number>
  ): NumericData {
    return coreAlter(toPlainNumericData(arr, jStat), func);
  };

  jStat.copy = function copy(arr: ReadonlyNumericData | JStatInstance): NumericData {
    return coreCopy(toPlainNumericData(arr, jStat));
  };

  jStat.symmetric = function symmetric(arr: ReadonlyMatrix | JStatInstance): boolean {
    return coreSymmetric(toPlainNumericData(arr, jStat));
  };

  jStat.clear = function clear(arr: NumericData | JStatInstance): NumericData {
    return coreClear(toPlainNumericData(arr, jStat));
  };
}
