import type {
  CumreduceCallback,
  MapCallback,
  NumericData,
  OlsResult,
  ReadonlyMatrix,
  ReadonlyNumericData,
  ReadonlyVector,
  Rng,
  SeqCallback,
  Vector,
} from '../../core/types.ts';

/** Deferred callback invoked with the receiver bound to `this` and the computed result. */
export type BaseJStatCallback<TResult, TContext> = (this: TContext, result: TResult) => void;

/** Merges `TSource` onto `TTarget` with `TSource` keys taking precedence over overwritten keys. */
export type Overwrite<TTarget extends object, TSource extends object> = Omit<
  TTarget,
  keyof TSource
> &
  TSource;

/** Public `jStat.utils` helper namespace (exact 5 keys matching `src/core/utils.ts`). */
export interface JStatUtils {
  calcRdx(n: number, m: number): number;
  isArray(arg: unknown): arg is unknown[];
  isFunction(arg: unknown): arg is (...args: never[]) => unknown;
  isNumber(num: unknown): num is number;
  toVector<T>(arr: readonly (T | readonly T[])[]): T[];
}

/** Public `jStat.models` namespace (exact 1 key matching `src/core/models.ts`). */
export interface JStatModels {
  ols(endog: ReadonlyVector, exog: ReadonlyMatrix): OlsResult;
}

/** Structural contract for hosts exposing dynamic `_random_fn` PRNG state (`AC-06`). */
export interface JStatRandomHost {
  _random_fn: Rng;
}

/** Core array-like & transform methods attached to `jStat.prototype` (exact 9 keys). */
export interface JStatCorePrototype<TInstance> {
  [index: number]: Vector;
  length: number;
  push(...items: Vector[]): number;
  sort(compareFn?: (a: Vector, b: Vector) => number): TInstance;
  splice(start: number, deleteCount?: number, ...items: Vector[]): Vector[];
  slice(start?: number, end?: number): Vector[];
  toArray(): NumericData | undefined;
  map(func: MapCallback<number>, toAlter?: boolean): TInstance;
  cumreduce(func: CumreduceCallback, toAlter?: boolean): TInstance;
  alter(func: MapCallback<number>): TInstance;
}

/** Callable and constructable overloads for `jStat(...)` and `new jStat(...)`. */
export interface JStatConstructorSignature<TInstance> {
  (): TInstance;
  (data: ReadonlyVector, fn?: MapCallback<number>): TInstance;
  (data: ReadonlyMatrix, fn?: MapCallback<number>): TInstance;
  (data: ReadonlyNumericData, fn?: MapCallback<number>): TInstance;
  (min: number, max: number, length: number, fn?: SeqCallback<number>): TInstance;
  (instance: TInstance): TInstance;
  (value: unknown): TInstance;

  new (): TInstance;
  new (data: ReadonlyVector, fn?: MapCallback<number>): TInstance;
  new (data: ReadonlyMatrix, fn?: MapCallback<number>): TInstance;
  new (data: ReadonlyNumericData, fn?: MapCallback<number>): TInstance;
  new (min: number, max: number, length: number, fn?: SeqCallback<number>): TInstance;
  new (instance: TInstance): TInstance;
  new (value: unknown): TInstance;
}

/** Constructable `jStat._init` initializer wired to `jStat.prototype` and `jStat`. */
export interface JStatInitConstructor<TInstance, TStatic> {
  new (args?: ArrayLike<unknown>): TInstance;
  prototype: TInstance;
  constructor: TStatic;
}

/** Typed `jStat.extend` supporting 1-argument self extension and multi-source object extension. */
export interface JStatExtendMethod<TInstance, TStatic extends object> {
  <T extends object>(props: T): JStatConstructorSignature<TInstance> & Overwrite<TStatic, T>;
  <TTarget extends object, TSource extends object>(
    target: TTarget,
    source: TSource
  ): Overwrite<TTarget, TSource>;
  <TTarget extends object, TSource1 extends object, TSource2 extends object>(
    target: TTarget,
    source1: TSource1,
    source2: TSource2
  ): Overwrite<Overwrite<TTarget, TSource1>, TSource2>;
  <TTarget extends object>(
    target: TTarget,
    ...sources: readonly (object | null | undefined)[]
  ): TTarget;
}

/** Base static properties owned by `createBaseJStat()` (exact 7 enumerable keys + `prototype`). */
export interface JStatCoreStatics<TInstance, TStatic extends object, TProto = TInstance> {
  _init: JStatInitConstructor<TInstance, TStatic>;
  _random_fn: Rng;
  setRandom(fn: Rng): void;
  extend: JStatExtendMethod<TInstance, TStatic>;
  fn: TProto;
  prototype: TProto;
  jStat: TStatic;
  utils: JStatUtils;
}
