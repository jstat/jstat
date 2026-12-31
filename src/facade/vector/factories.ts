import type { NumericData, ReadonlyVector, Vector } from '../../core/types.ts';
import { flattenInstance, scheduleDeferred } from '../helpers.ts';
import type {
  BaseJStatCallback,
  CumulativeVectorProtoMethod,
  FlaggedScalarVectorProtoMethod,
  JStatInstance,
} from '../types.ts';
import {
  evalAxisArgFree,
  evalCumulative,
  evalFullArgFree,
  getPrimaryVector,
  mapColumns,
} from './axis.ts';

type ArgFreeCallback<TResult> =
  BaseJStatCallback<TResult, JStatInstance> | BaseJStatCallback<TResult | TResult[], JStatInstance>;

type FlaggedCallback =
  BaseJStatCallback<number, JStatInstance> | BaseJStatCallback<number | Vector, JStatInstance>;

/**
 * Generic 7-overload contract shared by all 23 argument-free vector prototype methods
 * (`ScalarVectorProtoMethod`, `OptionalScalarVectorProtoMethod`, `VectorOutputProtoMethod`,
 * `mode`, and `quartiles`).
 */
export interface ArgFreeVectorProtoMethod<TResult, TInstance> {
  (): TResult | TResult[];
  (fullbool: true): TResult;
  (fullbool: false): TResult | TResult[];
  (fullbool?: boolean): TResult | TResult[];
  (cb: BaseJStatCallback<TResult | TResult[], TInstance>): TInstance;
  (fullbool: true, cb: BaseJStatCallback<TResult, TInstance>): TInstance;
  (fullbool: boolean, cb: BaseJStatCallback<TResult | TResult[], TInstance>): TInstance;
}

/**
 * Creates a strictly typed prototype wrapper for any of the 23 argument-free vector statistics
 * supporting `(fullbool?, cb?)`, `(cb)`, full-matrix flattening on `fullbool === true` (`ADR-003`),
 * and optional row-wise dispatch (`sumrow`).
 */
export function createArgFreeVectorMethod<TResult>(
  statFn: (arr: ReadonlyVector) => TResult,
  rowWise = false
): ArgFreeVectorProtoMethod<TResult, JStatInstance> {
  function argFreeMethod(this: unknown): TResult | TResult[];
  function argFreeMethod(this: unknown, fullbool: true): TResult;
  function argFreeMethod(this: unknown, fullbool: false): TResult | TResult[];
  function argFreeMethod(this: unknown, fullbool?: boolean): TResult | TResult[];
  function argFreeMethod(
    this: unknown,
    cb: BaseJStatCallback<TResult | TResult[], JStatInstance>
  ): JStatInstance;
  function argFreeMethod(
    this: unknown,
    fullbool: true,
    cb: BaseJStatCallback<TResult, JStatInstance>
  ): JStatInstance;
  function argFreeMethod(
    this: unknown,
    fullbool: boolean,
    cb: BaseJStatCallback<TResult | TResult[], JStatInstance>
  ): JStatInstance;
  function argFreeMethod(
    this: unknown,
    fullboolOrCb?: boolean | BaseJStatCallback<TResult | TResult[], JStatInstance>,
    cb?: ArgFreeCallback<TResult>
  ): TResult | TResult[] | JStatInstance {
    const self = this as JStatInstance;
    const fullbool = typeof fullboolOrCb === 'function' ? false : fullboolOrCb;
    const callback = typeof fullboolOrCb === 'function' ? fullboolOrCb : cb;

    if (typeof callback === 'function') {
      if (fullbool === true) {
        const fullCallback = callback as BaseJStatCallback<TResult, JStatInstance>;
        return scheduleDeferred(self, fullCallback, () => evalFullArgFree(self, statFn));
      }
      const axisCallback = callback as BaseJStatCallback<TResult | TResult[], JStatInstance>;
      return scheduleDeferred(self, axisCallback, () => evalAxisArgFree(self, statFn, rowWise));
    }

    return fullbool === true
      ? evalFullArgFree(self, statFn)
      : evalAxisArgFree(self, statFn, rowWise);
  }

  return argFreeMethod;
}

/**
 * Creates a strictly typed prototype wrapper for cumulative vector statistics (`cumsum`, `cumprod`)
 * keeping row-wise behavior on matrices when `fullbool === true` (`ADR-003` / `AC-03`).
 */
export function createCumulativeMethod(
  statFn: (arr: ReadonlyVector) => Vector
): CumulativeVectorProtoMethod<JStatInstance> {
  function cumulativeMethod(this: unknown, fullbool?: boolean): NumericData;
  function cumulativeMethod(
    this: unknown,
    cb: BaseJStatCallback<NumericData, JStatInstance>
  ): JStatInstance;
  function cumulativeMethod(
    this: unknown,
    fullbool: boolean,
    cb: BaseJStatCallback<NumericData, JStatInstance>
  ): JStatInstance;
  function cumulativeMethod(
    this: unknown,
    fullboolOrCb?: boolean | BaseJStatCallback<NumericData, JStatInstance>,
    cb?: BaseJStatCallback<NumericData, JStatInstance>
  ): NumericData | JStatInstance {
    const self = this as JStatInstance;
    const fullbool = typeof fullboolOrCb === 'function' ? false : fullboolOrCb;
    const callback = typeof fullboolOrCb === 'function' ? fullboolOrCb : cb;

    if (typeof callback === 'function') {
      return scheduleDeferred(self, callback, () => evalCumulative(self, statFn, fullbool));
    }

    return evalCumulative(self, statFn, fullbool);
  }

  return cumulativeMethod;
}

function evalFlaggedFull(
  inst: JStatInstance,
  statFn: (arr: ReadonlyVector, flag?: boolean | number) => number
): number {
  if (inst.length > 1) {
    return statFn(flattenInstance(inst));
  }
  return statFn(getPrimaryVector(inst), true);
}

function evalFlaggedAxis(
  inst: JStatInstance,
  statFn: (arr: ReadonlyVector, flag?: boolean | number) => number,
  flag?: boolean | number
): number | Vector {
  if (inst.length > 1) {
    return mapColumns(inst, (col) => statFn(col));
  }
  return statFn(getPrimaryVector(inst), flag);
}

/**
 * Creates a strictly typed prototype wrapper for sample-flag vector statistics (`variance`, `stdev`):
 * flattens matrices to compute population statistics on `true` (`ADR-003`), computes column-wise
 * population statistics otherwise, and forwards `flag` (`boolean | number`) on 1D vectors.
 */
export function createFlaggedScalarVectorMethod(
  statFn: (arr: ReadonlyVector, flag?: boolean | number) => number
): FlaggedScalarVectorProtoMethod<JStatInstance> {
  function flaggedMethod(this: unknown): number | Vector;
  function flaggedMethod(this: unknown, flagOrFull: true): number;
  function flaggedMethod(this: unknown, flagOrFull: false | number): number | Vector;
  function flaggedMethod(this: unknown, flagOrFull?: boolean | number): number | Vector;
  function flaggedMethod(
    this: unknown,
    cb: BaseJStatCallback<number | Vector, JStatInstance>
  ): JStatInstance;
  function flaggedMethod(
    this: unknown,
    flagOrFull: true,
    cb: BaseJStatCallback<number, JStatInstance>
  ): JStatInstance;
  function flaggedMethod(
    this: unknown,
    flagOrFull: boolean | number,
    cb: BaseJStatCallback<number | Vector, JStatInstance>
  ): JStatInstance;
  function flaggedMethod(
    this: unknown,
    flagOrCb?: boolean | number | BaseJStatCallback<number | Vector, JStatInstance>,
    cb?: FlaggedCallback
  ): number | Vector | JStatInstance {
    const self = this as JStatInstance;
    const flagOrFull = typeof flagOrCb === 'function' ? false : flagOrCb;
    const callback = typeof flagOrCb === 'function' ? flagOrCb : cb;

    if (typeof callback === 'function') {
      if (flagOrFull === true) {
        const fullCallback = callback as BaseJStatCallback<number, JStatInstance>;
        return scheduleDeferred(self, fullCallback, () => evalFlaggedFull(self, statFn));
      }
      const axisCallback = callback as BaseJStatCallback<number | Vector, JStatInstance>;
      return scheduleDeferred(self, axisCallback, () => evalFlaggedAxis(self, statFn, flagOrFull));
    }

    return flagOrFull === true
      ? evalFlaggedFull(self, statFn)
      : evalFlaggedAxis(self, statFn, flagOrFull);
  }

  return flaggedMethod;
}
