import type {
  Matrix,
  NumericData,
  ReadonlyNumericData,
  ReadonlyVector,
  Vector,
} from '../../core/types.ts';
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
  outer as coreOuter,
  pow as corePow,
  subtract as coreSubtract,
} from '../../core/linalg/index.ts';
import type { JStatBuilderTarget, JStatInstance } from '../types.ts';
import { toPlainNumericData } from '../helpers.ts';
import { normalizeScalarOrData, toPlainVector } from './helpers.ts';

/**
 * Attaches all 12 static linear-algebra arithmetic functions to `jStat` (`REQ-015`).
 */
export function attachLinalgArithmeticStatics(jStat: JStatBuilderTarget): void {
  function abs(arr: ReadonlyNumericData | JStatInstance): NumericData {
    return coreAbs(toPlainNumericData(arr, jStat));
  }

  function add(
    arr: ReadonlyNumericData | JStatInstance,
    arg: number | ReadonlyNumericData | JStatInstance
  ): NumericData {
    return coreAdd(toPlainNumericData(arr, jStat), normalizeScalarOrData(arg, jStat));
  }

  function angle(
    arr: ReadonlyNumericData | JStatInstance,
    arg: ReadonlyNumericData | JStatInstance
  ): number {
    return coreAngle(toPlainNumericData(arr, jStat), toPlainNumericData(arg, jStat));
  }

  function divide(
    arr: ReadonlyNumericData | JStatInstance,
    arg: number | ReadonlyNumericData | JStatInstance
  ): number | NumericData {
    return coreDivide(toPlainNumericData(arr, jStat), normalizeScalarOrData(arg, jStat));
  }

  function dot(
    arr: ReadonlyNumericData | JStatInstance,
    arg: ReadonlyNumericData | JStatInstance
  ): number | Vector {
    return coreDot(toPlainNumericData(arr, jStat), toPlainNumericData(arg, jStat));
  }

  function exp(arr: ReadonlyNumericData | JStatInstance): NumericData {
    return coreExp(toPlainNumericData(arr, jStat));
  }

  function log(arr: ReadonlyNumericData | JStatInstance): NumericData {
    return coreLog(toPlainNumericData(arr, jStat));
  }

  function multiply(
    arr: number | ReadonlyNumericData | JStatInstance,
    arg: number | ReadonlyNumericData | JStatInstance
  ): number | NumericData {
    return coreMultiply(normalizeScalarOrData(arr, jStat), normalizeScalarOrData(arg, jStat));
  }

  function norm(arr: ReadonlyNumericData | JStatInstance, p?: number): number {
    return coreNorm(toPlainNumericData(arr, jStat), p);
  }

  function outer(a: ReadonlyVector, b: ReadonlyVector): Matrix {
    return coreOuter(toPlainVector(a, jStat), toPlainVector(b, jStat));
  }

  function pow(arr: ReadonlyNumericData | JStatInstance, arg: number): NumericData {
    return corePow(toPlainNumericData(arr, jStat), arg);
  }

  function subtract(
    arr: ReadonlyNumericData | JStatInstance,
    arg: number | ReadonlyNumericData | JStatInstance
  ): NumericData {
    return coreSubtract(toPlainNumericData(arr, jStat), normalizeScalarOrData(arg, jStat));
  }

  jStat.abs = abs;
  jStat.add = add;
  jStat.angle = angle;
  jStat.divide = divide;
  jStat.dot = dot;
  jStat.exp = exp;
  jStat.log = log;
  jStat.multiply = multiply;
  jStat.norm = norm;
  jStat.outer = outer;
  jStat.pow = pow;
  jStat.subtract = subtract;
}
