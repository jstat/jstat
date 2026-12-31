import type {
  CreateCallback,
  CumreduceCallback,
  Dimensions,
  MapCallback,
  Matrix,
  MatrixSliceSpec,
  NumericData,
  ReadonlyMatrix,
  ReadonlyNumericData,
  ReadonlyVector,
  SeqCallback,
  SliceBounds,
  Vector,
} from '../../core/types.ts';
import type { BaseJStatCallback } from './base.ts';

/** Static matrix and sequence operations attached to `jStat` (26 keys). */
export interface JStatMatrixStatics<TInstance> {
  alter(arr: NumericData | TInstance, func: MapCallback<number>): NumericData;
  antidiag(arr: ReadonlyMatrix | TInstance): Matrix;
  arange(start: number, end?: number, step?: number): Vector;
  clear(arr: NumericData | TInstance): NumericData;
  col(arr: ReadonlyMatrix | TInstance, index: number | ReadonlyVector): Matrix;
  cola(arr: ReadonlyMatrix | TInstance, i: number): Vector;
  cols(arr: ReadonlyNumericData | TInstance): number;
  copy(arr: ReadonlyNumericData | TInstance): NumericData;
  create<T = number>(rows: number, func: CreateCallback<T>): T[][];
  create<T = number>(rows: number, cols: number, func: CreateCallback<T>): T[][];
  cumreduce(
    arr: ReadonlyNumericData | TInstance,
    func: CumreduceCallback,
    toAlter?: false
  ): NumericData;
  cumreduce(arr: NumericData | TInstance, func: CumreduceCallback, toAlter: true): NumericData;
  cumreduce(arr: NumericData | TInstance, func: CumreduceCallback, toAlter?: boolean): NumericData;
  diag(arr: ReadonlyMatrix | TInstance): Matrix;
  diagonal(diagArray: ReadonlyVector): Matrix;
  dimensions(arr: ReadonlyNumericData | TInstance): Dimensions;
  identity(rows: number, cols?: number): Matrix;
  map<T = number>(
    arr: ReadonlyNumericData | TInstance,
    func: MapCallback<T>,
    toAlter?: false
  ): T[] | T[][];
  map(arr: NumericData | TInstance, func: MapCallback<number>, toAlter: true): NumericData;
  map(arr: NumericData | TInstance, func: MapCallback<number>, toAlter?: boolean): NumericData;
  ones(rows: number, cols?: number): Matrix;
  rand(rows: number, cols?: number): Matrix;
  row(arr: ReadonlyMatrix | TInstance, index: number): Vector;
  row(arr: ReadonlyMatrix | TInstance, index: ReadonlyVector): Matrix;
  row(arr: ReadonlyMatrix | TInstance, index: number | ReadonlyVector): Vector | Matrix;
  rowa(arr: ReadonlyMatrix | TInstance, i: number): Vector;
  rows(arr: ReadonlyNumericData | TInstance): number;
  seq(min: number, max: number, length: number): Vector;
  seq<T>(min: number, max: number, length: number, func: SeqCallback<T>): T[];
  seq<T = number>(min: number, max: number, length: number, func?: SeqCallback<T>): T[] | Vector;
  slice<TSpec extends MatrixSliceSpec | undefined = undefined>(
    list: ReadonlyMatrix | TInstance,
    rcSlice?: TSpec
  ): TSpec extends { readonly row: number; readonly col: number }
    ? number
    : TSpec extends { readonly row: number; readonly col?: SliceBounds }
      ? Vector
      : TSpec extends { readonly col: number; readonly row?: SliceBounds }
        ? Vector
        : TSpec extends { readonly row?: SliceBounds; readonly col?: SliceBounds } | undefined
          ? Matrix
          : number | Vector | Matrix;
  sliceAssign<TSpec extends MatrixSliceSpec>(
    A: Matrix | TInstance,
    rcSlice: TSpec,
    B: TSpec extends { readonly row: number; readonly col: number }
      ? number
      : TSpec extends { readonly row: number; readonly col?: SliceBounds }
        ? ReadonlyVector
        : TSpec extends { readonly col: number; readonly row?: SliceBounds }
          ? ReadonlyVector
          : TSpec extends { readonly row?: SliceBounds; readonly col?: SliceBounds }
            ? ReadonlyNumericData
            : number | ReadonlyNumericData
  ): TSpec extends { readonly row: number; readonly col: number }
    ? number
    : TSpec extends { readonly row: number; readonly col?: SliceBounds }
      ? Matrix
      : TSpec extends { readonly col: number; readonly row?: SliceBounds }
        ? Matrix
        : TSpec extends { readonly row?: SliceBounds; readonly col?: SliceBounds }
          ? Matrix
          : number | Matrix;
  symmetric(arr: ReadonlyMatrix | TInstance): boolean;
  transpose(arr: ReadonlyNumericData | TInstance): NumericData;
  zeros(rows: number, cols?: number): Matrix;
}

/** Static special mathematical functions and 1.x-signature samplers attached to `jStat` (22 keys). */
export interface JStatSpecialStatics {
  betacf(x: number, a: number, b: number): number;
  betafn(x: number, y: number): number | undefined;
  betaln(x: number, y: number): number;
  combination(n: number, m: number): number;
  combinationln(n: number, m: number): number;
  erf(x: number): number;
  erfc(x: number): number;
  erfcinv(p: number): number;
  factorial(n: number): number;
  factorialln(n: number): number;
  gammafn(x: number): number;
  gammaln(x: number): number;
  gammap(a: number, x: number): number;
  gammapinv(p: number, a: number): number;
  ibeta(x: number, a: number, b: number): number | false;
  ibetainv(p: number, a: number, b: number): number;
  loggam(x: number): number;
  lowRegGamma(a: number, x: number): number;
  permutation(n: number, m: number): number;
  randg(shape?: number): number;
  randg(shape: number | undefined, n: number, m?: number): Matrix;
  randn(): number;
  randn(n: number, m?: number): Matrix;
  uppRegGamma(a: number, x: number): number;
}

/** Prototype matrix operations and factory shortcuts attached to `jStat.prototype` (15 keys). */
export interface JStatMatrixPrototype<TInstance> {
  transpose(): TInstance;
  transpose(cb: BaseJStatCallback<TInstance, TInstance>): TInstance;
  clear(): TInstance;
  clear(cb: BaseJStatCallback<TInstance, TInstance>): TInstance;
  symmetric(): boolean;
  symmetric(cb: BaseJStatCallback<boolean, TInstance>): TInstance;
  rows(): number;
  rows(cb: BaseJStatCallback<number, TInstance>): TInstance;
  cols(): number;
  cols(cb: BaseJStatCallback<number, TInstance>): TInstance;
  dimensions(): Dimensions;
  dimensions(cb: BaseJStatCallback<Dimensions, TInstance>): TInstance;
  diag(): TInstance;
  diag(cb: BaseJStatCallback<TInstance, TInstance>): TInstance;
  antidiag(): TInstance;
  antidiag(cb: BaseJStatCallback<TInstance, TInstance>): TInstance;
  row(index: number | ReadonlyVector): TInstance;
  row(index: number | ReadonlyVector, cb: BaseJStatCallback<TInstance, TInstance>): TInstance;
  col(index: number | ReadonlyVector): TInstance;
  col(index: number | ReadonlyVector, cb: BaseJStatCallback<TInstance, TInstance>): TInstance;
  create(rows: number, func: CreateCallback<number>): TInstance;
  create(rows: number, cols: number, func: CreateCallback<number>): TInstance;
  zeros(rows: number, cols?: number): TInstance;
  ones(rows: number, cols?: number): TInstance;
  rand(rows: number, cols?: number): TInstance;
  identity(rows: number, cols?: number): TInstance;
}

/** Prototype special function wrappers attached to `jStat.prototype` (5 keys). */
export interface JStatSpecialPrototype<TInstance> {
  gammaln(): TInstance;
  gammafn(): TInstance;
  factorial(): TInstance;
  factorialln(): TInstance;
  randn(n?: number, m?: number): TInstance;
}
