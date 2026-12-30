import type { ReadonlyNumericData } from '../../core/types.ts';
import {
  abs as coreAbs,
  add as coreAdd,
  angle as coreAngle,
  divide as coreDivide,
  dot as coreDot,
  exp as coreExp,
  log as coreLog,
  multiply as coreMultiply,
  norm as coreNorm,
  pow as corePow,
  subtract as coreSubtract,
} from '../../core/linalg/index.ts';
import type { BaseJStatCallback, JStatBuilderTarget, JStatInstance } from '../types.ts';
import { scheduleDeferred, toPlainNumericData, toRowMatrix } from '../helpers.ts';
import { normalizeScalarOrData, wrapScalarOrData } from './helpers.ts';

const DELAY_MS = 15;

function attachWrappedProtoOps(jStat: JStatBuilderTarget): void {
  const proto = jStat.prototype;

  function add(
    this: JStatInstance,
    arg: number | ReadonlyNumericData | JStatInstance,
    cb?: BaseJStatCallback<JStatInstance, JStatInstance>
  ): JStatInstance {
    if (typeof cb === 'function') {
      return scheduleDeferred(
        this,
        cb,
        () => jStat(coreAdd(toRowMatrix(this), normalizeScalarOrData(arg, jStat))),
        DELAY_MS
      );
    }
    return jStat(coreAdd(toRowMatrix(this), normalizeScalarOrData(arg, jStat)));
  }

  function subtract(
    this: JStatInstance,
    arg: number | ReadonlyNumericData | JStatInstance,
    cb?: BaseJStatCallback<JStatInstance, JStatInstance>
  ): JStatInstance {
    if (typeof cb === 'function') {
      return scheduleDeferred(
        this,
        cb,
        () => jStat(coreSubtract(toRowMatrix(this), normalizeScalarOrData(arg, jStat))),
        DELAY_MS
      );
    }
    return jStat(coreSubtract(toRowMatrix(this), normalizeScalarOrData(arg, jStat)));
  }

  function pow(
    this: JStatInstance,
    arg: number,
    cb?: BaseJStatCallback<JStatInstance, JStatInstance>
  ): JStatInstance {
    if (typeof cb === 'function') {
      return scheduleDeferred(this, cb, () => jStat(corePow(toRowMatrix(this), arg)), DELAY_MS);
    }
    return jStat(corePow(toRowMatrix(this), arg));
  }

  function exp(
    this: JStatInstance,
    _arg?: undefined,
    cb?: BaseJStatCallback<JStatInstance, JStatInstance>
  ): JStatInstance {
    void _arg;
    if (typeof cb === 'function') {
      return scheduleDeferred(this, cb, () => jStat(coreExp(toRowMatrix(this))), DELAY_MS);
    }
    return jStat(coreExp(toRowMatrix(this)));
  }

  function log(
    this: JStatInstance,
    _arg?: undefined,
    cb?: BaseJStatCallback<JStatInstance, JStatInstance>
  ): JStatInstance {
    void _arg;
    if (typeof cb === 'function') {
      return scheduleDeferred(this, cb, () => jStat(coreLog(toRowMatrix(this))), DELAY_MS);
    }
    return jStat(coreLog(toRowMatrix(this)));
  }

  function abs(
    this: JStatInstance,
    _arg?: undefined,
    cb?: BaseJStatCallback<JStatInstance, JStatInstance>
  ): JStatInstance {
    void _arg;
    if (typeof cb === 'function') {
      return scheduleDeferred(this, cb, () => jStat(coreAbs(toRowMatrix(this))), DELAY_MS);
    }
    return jStat(coreAbs(toRowMatrix(this)));
  }

  proto.add = add;
  proto.subtract = subtract;
  proto.pow = pow;
  proto.exp = exp;
  proto.log = log;
  proto.abs = abs;
}

function attachScalarOrDataProtoOps(jStat: JStatBuilderTarget): void {
  const proto = jStat.prototype;

  function divide(
    this: JStatInstance,
    arg: number | ReadonlyNumericData | JStatInstance
  ): number | JStatInstance;
  function divide(
    this: JStatInstance,
    arg: number | ReadonlyNumericData | JStatInstance,
    cb: BaseJStatCallback<number | JStatInstance, JStatInstance>
  ): JStatInstance;
  function divide(
    this: JStatInstance,
    arg: number | ReadonlyNumericData | JStatInstance,
    cb?: BaseJStatCallback<number | JStatInstance, JStatInstance>
  ): number | JStatInstance {
    if (typeof cb === 'function') {
      return scheduleDeferred(
        this,
        cb,
        () =>
          wrapScalarOrData(coreDivide(toRowMatrix(this), normalizeScalarOrData(arg, jStat)), jStat),
        DELAY_MS
      );
    }
    return wrapScalarOrData(
      coreDivide(toRowMatrix(this), normalizeScalarOrData(arg, jStat)),
      jStat
    );
  }

  function multiply(
    this: JStatInstance,
    arg: number | ReadonlyNumericData | JStatInstance
  ): number | JStatInstance;
  function multiply(
    this: JStatInstance,
    arg: number | ReadonlyNumericData | JStatInstance,
    cb: BaseJStatCallback<number | JStatInstance, JStatInstance>
  ): JStatInstance;
  function multiply(
    this: JStatInstance,
    arg: number | ReadonlyNumericData | JStatInstance,
    cb?: BaseJStatCallback<number | JStatInstance, JStatInstance>
  ): number | JStatInstance {
    if (typeof cb === 'function') {
      return scheduleDeferred(
        this,
        cb,
        () =>
          wrapScalarOrData(
            coreMultiply(toRowMatrix(this), normalizeScalarOrData(arg, jStat)),
            jStat
          ),
        DELAY_MS
      );
    }
    return wrapScalarOrData(
      coreMultiply(toRowMatrix(this), normalizeScalarOrData(arg, jStat)),
      jStat
    );
  }

  function dot(
    this: JStatInstance,
    arg: ReadonlyNumericData | JStatInstance
  ): number | JStatInstance;
  function dot(
    this: JStatInstance,
    arg: ReadonlyNumericData | JStatInstance,
    cb: BaseJStatCallback<number | JStatInstance, JStatInstance>
  ): JStatInstance;
  function dot(
    this: JStatInstance,
    arg: ReadonlyNumericData | JStatInstance,
    cb?: BaseJStatCallback<number | JStatInstance, JStatInstance>
  ): number | JStatInstance {
    if (typeof cb === 'function') {
      return scheduleDeferred(
        this,
        cb,
        () => wrapScalarOrData(coreDot(toRowMatrix(this), toPlainNumericData(arg, jStat)), jStat),
        DELAY_MS
      );
    }
    return wrapScalarOrData(coreDot(toRowMatrix(this), toPlainNumericData(arg, jStat)), jStat);
  }

  function norm(this: JStatInstance, p?: number): number;
  function norm(
    this: JStatInstance,
    p: number | undefined,
    cb: BaseJStatCallback<number, JStatInstance>
  ): JStatInstance;
  function norm(
    this: JStatInstance,
    p?: number,
    cb?: BaseJStatCallback<number, JStatInstance>
  ): number | JStatInstance {
    if (typeof cb === 'function') {
      return scheduleDeferred(this, cb, () => coreNorm(toRowMatrix(this), p), DELAY_MS);
    }
    return coreNorm(toRowMatrix(this), p);
  }

  function angle(this: JStatInstance, arg: ReadonlyNumericData | JStatInstance): number;
  function angle(
    this: JStatInstance,
    arg: ReadonlyNumericData | JStatInstance,
    cb: BaseJStatCallback<number, JStatInstance>
  ): JStatInstance;
  function angle(
    this: JStatInstance,
    arg: ReadonlyNumericData | JStatInstance,
    cb?: BaseJStatCallback<number, JStatInstance>
  ): number | JStatInstance {
    if (typeof cb === 'function') {
      return scheduleDeferred(
        this,
        cb,
        () => coreAngle(toRowMatrix(this), toPlainNumericData(arg, jStat)),
        DELAY_MS
      );
    }
    return coreAngle(toRowMatrix(this), toPlainNumericData(arg, jStat));
  }

  proto.divide = divide;
  proto.multiply = multiply;
  proto.dot = dot;
  proto.norm = norm;
  proto.angle = angle;
}

/**
 * Attaches all 11 linear-algebra arithmetic prototype methods to `jStat.prototype` (`REQ-015`).
 * Each method accepts an optional 2nd-argument callback scheduled via 15 ms `setTimeout`
 * returning `this`, and returns scalars directly while wrapping array/matrix outputs in `jStat`.
 */
export function attachLinalgPrototypeMethods(jStat: JStatBuilderTarget): void {
  attachWrappedProtoOps(jStat);
  attachScalarOrDataProtoOps(jStat);
}
