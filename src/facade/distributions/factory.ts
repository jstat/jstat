import type { NumericData, Rng } from '../../core/types.ts';
import { alter } from '../../core/matrix.ts';
import { getActiveRandomFn } from '../helpers.ts';
import type {
  JStatBuilderTarget,
  JStatDistributionPrototype,
  JStatDistributionStatics,
  JStatInstance,
  JStatRandomHost,
} from '../types.ts';

/** Union of all 23 distribution names supported on `jStat` and `jStat.fn`. */
export type DistributionName = keyof JStatDistributionStatics<JStatInstance>;

/** Extracts all non-`prototype` static methods from a distribution constructor contract. */
export type DistributionStaticsOf<TCtor> = {
  [K in Exclude<keyof TCtor, 'prototype'>]: TCtor[K];
};

/** Constructor and bound `jStat.fn` factory pair for a single distribution. */
export interface DistributionBinding<K extends DistributionName> {
  readonly ctor: JStatDistributionStatics<JStatInstance>[K];
  readonly boundFactory: JStatDistributionPrototype<JStatInstance>[K];
}

type PointMethodName = 'pdf' | 'logpdf' | 'cdf' | 'sf' | 'inv';
type MomentMethodName = 'mean' | 'median' | 'mode' | 'variance';

interface DistributionParams {
  readonly a: number | undefined;
  readonly b: number | undefined;
  readonly c: number | undefined;
}

interface DistributionInstanceState {
  _a: number | undefined;
  _b: number | undefined;
  _c: number | undefined;
  data?: JStatInstance;
}

interface DistributionStaticBag {
  pdf?: (x: number, a?: number, b?: number, c?: number) => number | false;
  logpdf?: (x: number, a?: number, b?: number, c?: number) => number;
  cdf?: (x: number, a?: number, b?: number, c?: number) => number;
  sf?: (x: number, a?: number, b?: number, c?: number) => number;
  inv?: (p: number, a?: number, b?: number, c?: number) => number;
  sample?: (a?: number, b?: number, c?: number) => number;
  mean?: (a?: number, b?: number, c?: number) => number | undefined;
  median?: (a?: number, b?: number, c?: number) => number;
  mode?: (a?: number, b?: number, c?: number) => number | undefined;
  variance?: (a?: number, b?: number, c?: number) => number | undefined;
}

interface DistributionPrototypeState {
  pdf(this: DistributionInstanceState, x?: unknown): unknown;
  logpdf(this: DistributionInstanceState, x?: unknown): unknown;
  cdf(this: DistributionInstanceState, x?: unknown): unknown;
  sf(this: DistributionInstanceState, x?: unknown): unknown;
  inv(this: DistributionInstanceState, x?: unknown): unknown;
  sample(this: DistributionInstanceState, arr?: NumericData): number | NumericData;
  mean(this: DistributionInstanceState): unknown;
  median(this: DistributionInstanceState): unknown;
  mode(this: DistributionInstanceState): unknown;
  variance(this: DistributionInstanceState): unknown;
}

interface RawDistributionConstructor {
  (a?: number, b?: number, c?: number): DistributionInstanceState;
  new (a?: number, b?: number, c?: number): DistributionInstanceState;
  prototype: DistributionPrototypeState;
}

function callPoint(
  statics: DistributionStaticBag,
  method: PointMethodName,
  x: number,
  params: DistributionParams
): number | false {
  const fn = statics[method];
  if (typeof fn !== 'function') {
    throw new TypeError(`Distribution static method '${method}' is not a function`);
  }
  return fn.call(statics, x, params.a, params.b, params.c);
}

function invokePointMethod(
  jStat: JStatBuilderTarget,
  statics: DistributionStaticBag,
  method: PointMethodName,
  self: DistributionInstanceState,
  x: unknown
): unknown {
  const isM08Point = method === 'logpdf' || method === 'sf';
  if (isM08Point && typeof statics[method] !== 'function') {
    throw new TypeError(`Distribution static method '${method}' is not a function`);
  }
  const params: DistributionParams = { a: self._a, b: self._b, c: self._c };
  let target = x;
  if (!target && (isM08Point ? typeof target !== 'number' : target !== 0)) {
    target = self.data;
  }
  if (typeof target !== 'number') {
    return jStat.fn.map.call(
      target as JStatInstance,
      (v: number): number => callPoint(statics, method, v, params) as number
    );
  }
  return callPoint(statics, method, target, params);
}

function callSample(statics: DistributionStaticBag, params: DistributionParams): number {
  if (typeof statics.sample !== 'function') {
    throw new TypeError("Distribution static method 'sample' is not a function");
  }
  return statics.sample(params.a, params.b, params.c);
}

function invokeSampleMethod(
  statics: DistributionStaticBag,
  self: DistributionInstanceState,
  arr?: NumericData
): number | NumericData {
  const params: DistributionParams = { a: self._a, b: self._b, c: self._c };
  if (arr) {
    alter(arr, (): number => callSample(statics, params));
    return arr;
  }
  return callSample(statics, params);
}

function invokeMomentMethod(
  statics: DistributionStaticBag,
  method: MomentMethodName,
  self: DistributionInstanceState
): unknown {
  const fn = statics[method];
  if (typeof fn !== 'function') {
    throw new TypeError(`Distribution static method '${method}' is not a function`);
  }
  return fn.call(statics, self._a, self._b, self._c);
}

/**
 * Wraps a 1-parameter pure-core distribution sampler with dynamic call-time RNG lookup (`AC-06`).
 */
export function bindSampler1(
  jStat: JStatRandomHost,
  sampler: (a: number, rng: Rng) => number
): (a: number) => number {
  return function sample(a: number): number {
    return sampler(a, getActiveRandomFn(jStat));
  };
}

/**
 * Wraps a 2-parameter pure-core distribution sampler with dynamic call-time RNG lookup (`AC-06`).
 */
export function bindSampler2(
  jStat: JStatRandomHost,
  sampler: (a: number, b: number, rng: Rng) => number
): (a: number, b: number) => number {
  return function sample(a: number, b: number): number {
    return sampler(a, b, getActiveRandomFn(jStat));
  };
}

/**
 * Wraps a 3-parameter pure-core distribution sampler with dynamic call-time RNG lookup (`AC-06`).
 */
export function bindSampler3(
  jStat: JStatRandomHost,
  sampler: (a: number, b: number, c: number, rng: Rng) => number
): (a: number, b: number, c: number) => number {
  return function sample(a: number, b: number, c: number): number {
    return sampler(a, b, c, getActiveRandomFn(jStat));
  };
}

/**
 * Builds an isolated callable & constructable distribution constructor, its exact 10 prototype
 * methods, and its `jStat.fn` data-binding factory with compile-time static surface checking.
 */
export function createDistribution<K extends DistributionName>(
  jStat: JStatBuilderTarget,
  statics: DistributionStaticsOf<JStatDistributionStatics<JStatInstance>[K]>
): DistributionBinding<K> {
  function DistributionCtor(
    this: DistributionInstanceState,
    a?: number,
    b?: number,
    c?: number
  ): DistributionInstanceState {
    if (!(this instanceof DistributionCtor)) {
      return new rawCtor(a, b, c);
    }
    this._a = a;
    this._b = b;
    this._c = c;
    return this;
  }

  const rawCtor = DistributionCtor as unknown as RawDistributionConstructor;
  const ctorStatics = DistributionCtor as unknown as DistributionStaticBag;

  Object.assign(DistributionCtor, statics);

  const proto = rawCtor.prototype;
  proto.pdf = function pdf(this: DistributionInstanceState, x?: unknown): unknown {
    return invokePointMethod(jStat, ctorStatics, 'pdf', this, x);
  };
  proto.logpdf = function logpdf(this: DistributionInstanceState, x?: unknown): unknown {
    return invokePointMethod(jStat, ctorStatics, 'logpdf', this, x);
  };
  proto.cdf = function cdf(this: DistributionInstanceState, x?: unknown): unknown {
    return invokePointMethod(jStat, ctorStatics, 'cdf', this, x);
  };
  proto.sf = function sf(this: DistributionInstanceState, x?: unknown): unknown {
    return invokePointMethod(jStat, ctorStatics, 'sf', this, x);
  };
  proto.inv = function inv(this: DistributionInstanceState, x?: unknown): unknown {
    return invokePointMethod(jStat, ctorStatics, 'inv', this, x);
  };
  proto.sample = function sample(
    this: DistributionInstanceState,
    arr?: NumericData
  ): number | NumericData {
    return invokeSampleMethod(ctorStatics, this, arr);
  };
  proto.mean = function mean(this: DistributionInstanceState): unknown {
    return invokeMomentMethod(ctorStatics, 'mean', this);
  };
  proto.median = function median(this: DistributionInstanceState): unknown {
    return invokeMomentMethod(ctorStatics, 'median', this);
  };
  proto.mode = function mode(this: DistributionInstanceState): unknown {
    return invokeMomentMethod(ctorStatics, 'mode', this);
  };
  proto.variance = function variance(this: DistributionInstanceState): unknown {
    return invokeMomentMethod(ctorStatics, 'variance', this);
  };

  function boundFactory(
    this: JStatInstance,
    a?: number,
    b?: number,
    c?: number
  ): DistributionInstanceState {
    const instance = rawCtor(a, b, c);
    instance.data = this;
    return instance;
  }

  return {
    ctor: DistributionCtor as unknown as JStatDistributionStatics<JStatInstance>[K],
    boundFactory: boundFactory as unknown as JStatDistributionPrototype<JStatInstance>[K],
  };
}
