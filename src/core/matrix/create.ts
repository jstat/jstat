import type { CreateCallback, Matrix, ReadonlyVector, Rng, SeqCallback, Vector } from '../types.ts';
import { calcRdx, isFunction, isNumber } from '../utils.ts';
import { invokeBinary, invokeRng } from '../internal/invoke.ts';

function assertValidArrayLength(len: number): void {
  if (!Number.isInteger(len) || len < 0 || len > 0xffffffff) {
    throw new RangeError('Invalid array length');
  }
}

function retZero(): number {
  return 0;
}

function retOne(): number {
  return 1;
}

function retIdent(row: number, col: number): number {
  return row === col ? 1 : 0;
}

/**
 * Generates a `rows x cols` matrix by invoking `func(row, col)` in row-major order.
 * Defaults to a square `rows x rows` matrix when the second argument is the generator callback.
 */
export function create<T = number>(
  rows: number,
  colsOrFunc: number | CreateCallback<T>,
  func?: CreateCallback<T>
): T[][] {
  assertValidArrayLength(rows);

  const isSquare = isFunction(colsOrFunc);
  const cols = isSquare ? rows : colsOrFunc;
  const callback = isSquare ? colsOrFunc : func;

  if (!isFunction(callback)) {
    throw new TypeError('func must be a function');
  }

  if (rows === 0) {
    return [];
  }

  assertValidArrayLength(cols);

  const res: T[][] = [];
  for (let i = 0; i < rows; i += 1) {
    const row: T[] = [];
    for (let j = 0; j < cols; j += 1) {
      row.push(invokeBinary(callback, i, j));
    }
    res.push(row);
  }
  return res;
}

/**
 * Generates a `rows x cols` matrix filled with `0`.
 * Defaults to a square `rows x rows` matrix when `cols` is omitted or non-finite.
 */
export function zeros(rows: number, cols?: number): Matrix {
  const effectiveCols = isNumber(cols) ? cols : rows;
  return create(rows, effectiveCols, retZero);
}

/**
 * Generates a `rows x cols` matrix filled with `1`.
 * Defaults to a square `rows x rows` matrix when `cols` is omitted or non-finite.
 */
export function ones(rows: number, cols?: number): Matrix {
  const effectiveCols = isNumber(cols) ? cols : rows;
  return create(rows, effectiveCols, retOne);
}

/**
 * Generates a `rows x cols` matrix of uniform random values drawn from an explicit PRNG
 * in exact row-major order matching 1.x `create(rows, cols, rng)`.
 * Defaults to a square `rows x rows` matrix when the second argument is `rng` or non-finite.
 */
export function rand(rows: number, colsOrRng: number | Rng, rng?: Rng): Matrix {
  const isSquare = isFunction(colsOrRng);
  const effectiveCols = isSquare ? rows : isNumber(colsOrRng) ? colsOrRng : rows;
  const sampler = isSquare ? colsOrRng : rng;

  if (!isFunction(sampler)) {
    throw new TypeError('rng must be a function');
  }

  return create(rows, effectiveCols, () => invokeRng(sampler));
}

/**
 * Generates a `rows x cols` identity matrix (`1` on the main diagonal, `0` elsewhere).
 * Defaults to a square `rows x rows` matrix when `cols` is omitted or non-finite.
 */
export function identity(rows: number, cols?: number): Matrix {
  const effectiveCols = isNumber(cols) ? cols : rows;
  return create(rows, effectiveCols, retIdent);
}

/**
 * Constructs a square diagonal matrix with entries from `diagArray` along the main diagonal.
 */
export function diagonal(diagArray: ReadonlyVector): Matrix {
  const size = diagArray.length;
  return create(size, size, (row, col) => (row === col ? diagArray[row] : 0));
}

/**
 * Generates an evenly spaced sequence of `length` values across `[min, max]` using
 * `calcRdx` IEEE-754 compensation, optionally transformed by `func(value, index)`.
 */
export function seq<TRest extends [] | [SeqCallback<unknown> | undefined]>(
  min: number,
  max: number,
  length: number,
  ...rest: TRest
): TRest extends [infer TFunc]
  ? TFunc extends SeqCallback<infer TResult>
    ? TResult[]
    : Vector
  : Vector {
  const func = rest[0];
  const hival = calcRdx(min, max);
  const step = (max * hival - min * hival) / ((length - 1) * hival);
  let current = min;

  if (isFunction(func)) {
    const mapped: unknown[] = [];
    for (let cnt = 0; current <= max && cnt < length; cnt += 1) {
      mapped.push(invokeBinary(func, current, cnt));
      current = (min * hival + step * hival * (cnt + 1)) / hival;
    }
    return mapped as TRest extends [infer TFunc]
      ? TFunc extends SeqCallback<infer TResult>
        ? TResult[]
        : Vector
      : Vector;
  }

  const raw: Vector = [];
  for (let cnt = 0; current <= max && cnt < length; cnt += 1) {
    raw.push(current);
    current = (min * hival + step * hival * (cnt + 1)) / hival;
  }
  return raw as TRest extends [infer TFunc]
    ? TFunc extends SeqCallback<infer TResult>
      ? TResult[]
      : Vector
    : Vector;
}

/**
 * Generates an arithmetic progression over `[0, start)` (1-arg) or `[start, end)` (2/3-arg).
 * Falsy or omitted `step` (including `0` and `NaN`) defaults to `1`, matching 1.x behavior.
 */
export function arange(start: number, end?: number, step?: number): Vector {
  const effectiveStep = step || 1;
  const from = end === undefined ? 0 : start;
  const to = end === undefined ? start : end;

  if (from === to) {
    return [];
  }
  if (from < to && effectiveStep < 0) {
    return [];
  }
  if (from > to && effectiveStep > 0) {
    return [];
  }

  const res: Vector = [];
  if (effectiveStep > 0) {
    let current = from;
    while (current < to) {
      const next = current + effectiveStep;
      if (next <= current) {
        throw new RangeError('arange step does not advance range');
      }
      res.push(current);
      current = next;
    }
  } else {
    let current = from;
    while (current > to) {
      const next = current + effectiveStep;
      if (next >= current) {
        throw new RangeError('arange step does not advance range');
      }
      res.push(current);
      current = next;
    }
  }
  return res;
}
