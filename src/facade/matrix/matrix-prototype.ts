import type {
  CreateCallback,
  Dimensions,
  Matrix,
  NumericData,
  ReadonlyNumericData,
  ReadonlyVector,
} from '../../core/types.ts';
import {
  antidiag as coreAntidiag,
  clear as coreClear,
  col as coreCol,
  cols as coreCols,
  create as coreCreate,
  diag as coreDiag,
  dimensions as coreDimensions,
  identity as coreIdentity,
  ones as coreOnes,
  row as coreRow,
  rows as coreRows,
  symmetric as coreSymmetric,
  transpose as coreTranspose,
  zeros as coreZeros,
} from '../../core/matrix.ts';
import type { BaseJStatCallback, JStatBuilderTarget, JStatInstance } from '../types.ts';
import { scheduleDeferred, toPlainNumericData } from '../helpers.ts';
import { sampleRandMatrix } from './create-transform-statics.ts';

type NoArgInstanceMethod = {
  (this: JStatInstance): JStatInstance;
  (this: JStatInstance, cb: BaseJStatCallback<JStatInstance, JStatInstance>): JStatInstance;
};

type NoArgScalarMethod<TResult> = {
  (this: JStatInstance): TResult;
  (this: JStatInstance, cb: BaseJStatCallback<TResult, JStatInstance>): JStatInstance;
};

type IndexedInstanceMethod = {
  (this: JStatInstance, index: number | ReadonlyVector): JStatInstance;
  (
    this: JStatInstance,
    index: number | ReadonlyVector,
    cb: BaseJStatCallback<JStatInstance, JStatInstance>
  ): JStatInstance;
};

function createDeferredInstanceMethod(
  jStat: JStatBuilderTarget,
  op: (data: Matrix) => NumericData
): NoArgInstanceMethod {
  function method(this: JStatInstance): JStatInstance;
  function method(
    this: JStatInstance,
    cb: BaseJStatCallback<JStatInstance, JStatInstance>
  ): JStatInstance;
  function method(
    this: JStatInstance,
    cb?: BaseJStatCallback<JStatInstance, JStatInstance>
  ): JStatInstance {
    if (typeof cb === 'function') {
      return scheduleDeferred(this, cb, () => jStat(op(toPlainNumericData(this, jStat))));
    }
    return jStat(op(toPlainNumericData(this, jStat)));
  }
  return method;
}

function createDeferredScalarMethod<TResult>(
  jStat: JStatBuilderTarget,
  op: (data: Matrix) => TResult
): NoArgScalarMethod<TResult> {
  function method(this: JStatInstance): TResult;
  function method(
    this: JStatInstance,
    cb: BaseJStatCallback<TResult, JStatInstance>
  ): JStatInstance;
  function method(
    this: JStatInstance,
    cb?: BaseJStatCallback<TResult, JStatInstance>
  ): TResult | JStatInstance {
    if (typeof cb === 'function') {
      return scheduleDeferred(this, cb, () => op(toPlainNumericData(this, jStat)));
    }
    return op(toPlainNumericData(this, jStat));
  }
  return method;
}

function createIndexedInstanceMethod(
  jStat: JStatBuilderTarget,
  op: (data: Matrix, index: number | ReadonlyVector) => ReadonlyNumericData
): IndexedInstanceMethod {
  function method(this: JStatInstance, index: number | ReadonlyVector): JStatInstance;
  function method(
    this: JStatInstance,
    index: number | ReadonlyVector,
    cb: BaseJStatCallback<JStatInstance, JStatInstance>
  ): JStatInstance;
  function method(
    this: JStatInstance,
    index: number | ReadonlyVector,
    cb?: BaseJStatCallback<JStatInstance, JStatInstance>
  ): JStatInstance {
    if (typeof cb === 'function') {
      return scheduleDeferred(this, cb, () => jStat(op(toPlainNumericData(this, jStat), index)));
    }
    return jStat(op(toPlainNumericData(this, jStat), index));
  }
  return method;
}

/**
 * Attaches all 15 matrix prototype methods (10 deferred-capable operations + 5 factory shortcuts)
 * onto `jStat.prototype` (`jStat.fn`).
 */
export function attachMatrixPrototype(jStat: JStatBuilderTarget): void {
  const proto = jStat.prototype;

  proto.transpose = createDeferredInstanceMethod(jStat, coreTranspose);
  proto.clear = createDeferredInstanceMethod(jStat, coreClear);
  proto.diag = createDeferredInstanceMethod(jStat, coreDiag);
  proto.antidiag = createDeferredInstanceMethod(jStat, coreAntidiag);

  proto.symmetric = createDeferredScalarMethod<boolean>(jStat, coreSymmetric);
  proto.rows = createDeferredScalarMethod<number>(jStat, coreRows);
  proto.cols = createDeferredScalarMethod<number>(jStat, coreCols);
  proto.dimensions = createDeferredScalarMethod<Dimensions>(jStat, coreDimensions);

  proto.row = createIndexedInstanceMethod(jStat, coreRow);
  proto.col = createIndexedInstanceMethod(jStat, coreCol);

  function createProto(rows: number, func: CreateCallback<number>): JStatInstance;
  function createProto(rows: number, cols: number, func: CreateCallback<number>): JStatInstance;
  function createProto(
    rows: number,
    colsOrFunc: number | CreateCallback<number>,
    func?: CreateCallback<number>
  ): JStatInstance {
    return jStat(coreCreate(rows, colsOrFunc, func));
  }
  proto.create = createProto;

  proto.zeros = function zeros(rows: number, cols?: number): JStatInstance {
    return jStat(coreZeros(rows, cols));
  };

  proto.ones = function ones(rows: number, cols?: number): JStatInstance {
    return jStat(coreOnes(rows, cols));
  };

  proto.rand = function rand(rows: number, cols?: number): JStatInstance {
    return jStat(sampleRandMatrix(jStat, rows, cols));
  };

  proto.identity = function identity(rows: number, cols?: number): JStatInstance {
    return jStat(coreIdentity(rows, cols));
  };
}
