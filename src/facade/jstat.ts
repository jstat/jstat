import type {
  CumreduceCallback,
  MapCallback,
  Matrix,
  NumericData,
  ReadonlyMatrix,
  ReadonlyVector,
  Rng,
  SeqCallback,
  Vector,
} from '../core/types.ts';
import { alter, cumreduce, map, seq } from '../core/matrix.ts';
import { calcRdx, isArray, isFunction, isNumber, toVector } from '../core/utils.ts';
import type {
  JStatBuilderTarget,
  JStatCorePrototype,
  JStatExtendMethod,
  JStatInitConstructor,
  JStatInstance,
  JStatPrototypeTarget,
} from './types.ts';
import { isJStatInstance, toRowMatrix } from './helpers.ts';

function assertRandomFn(fn: unknown): Rng {
  if (typeof fn !== 'function') {
    throw new TypeError('fn is not a function');
  }
  return fn as Rng;
}

function copyOwnProperties(target: Record<string, unknown>, source: unknown): void {
  if (source === null || (typeof source !== 'object' && typeof source !== 'function')) {
    return;
  }
  const srcRecord = source as Record<string, unknown>;
  for (const key in srcRecord) {
    if (Object.prototype.hasOwnProperty.call(srcRecord, key)) {
      if (key === '__proto__') {
        Object.defineProperty(target, key, {
          value: srcRecord[key],
          writable: true,
          enumerable: true,
          configurable: true,
        });
      } else {
        target[key] = srcRecord[key];
      }
    }
  }
}

function extractTargetData(target: JStatInstance | NumericData): NumericData {
  return Array.isArray(target) ? target : toRowMatrix(target);
}

function assignMappedMatrix(target: JStatInstance, mapped: NumericData): void {
  if (mapped.length > 0 && isArray(mapped[0])) {
    const rows = mapped as Matrix;
    for (let i = 0; i < rows.length; i += 1) {
      target[i] = rows[i];
    }
    target.length = rows.length;
    return;
  }
  target[0] = mapped as Vector;
  target.length = 1;
}

/**
 * Creates a fresh, isolated callable & constructable `jStat` facade foundation with `_init`,
 * core array-like prototype methods, `utils`, dynamic `_random_fn` / `setRandom`, and
 * own-property-only ES2020 `extend` (`REQ-009`, `REQ-010`, `REQ-011`, `REQ-027`, `REQ-038`).
 */
export function createBaseJStat(): JStatBuilderTarget {
  function jStat(...args: unknown[]): JStatInstance {
    return new base._init(args);
  }

  const base = jStat as unknown as JStatBuilderTarget;

  function _init(this: JStatInstance, args?: ArrayLike<unknown>): JStatInstance {
    const argCount = args ? args.length : 0;
    const first = argCount > 0 && args ? args[0] : undefined;
    const second = argCount > 1 && args ? args[1] : undefined;

    if (isArray(first)) {
      if (first.length > 0 && isArray(first[0])) {
        if (isFunction(second)) {
          const mapped = map(first as ReadonlyMatrix, second as MapCallback<number>);
          assignMappedMatrix(this, mapped);
        } else {
          const rows = first as Matrix;
          for (let i = 0; i < rows.length; i += 1) {
            this[i] = rows[i];
          }
          this.length = rows.length;
        }
      } else {
        this[0] = isFunction(second)
          ? (map(first as ReadonlyVector, second as MapCallback<number>) as Vector)
          : (first as Vector);
        this.length = 1;
      }
    } else if (isNumber(first)) {
      const max = argCount > 1 && args ? (args[1] as number) : NaN;
      const length = argCount > 2 && args ? (args[2] as number) : NaN;
      const fourth = argCount > 3 && args ? args[3] : undefined;
      this[0] = isFunction(fourth)
        ? seq(first, max, length, fourth as SeqCallback<number>)
        : seq(first, max, length);
      this.length = 1;
    } else if (isJStatInstance(first, base)) {
      return base(first.toArray());
    } else {
      this[0] = [];
      this.length = 1;
    }

    return this;
  }

  const proto = jStat.prototype as JStatPrototypeTarget;
  proto.length = 0;
  proto.push = Array.prototype.push;
  proto.sort = Array.prototype.sort as unknown as JStatCorePrototype<JStatInstance>['sort'];
  proto.splice = Array.prototype.splice;
  proto.slice = Array.prototype.slice;

  proto.toArray = function toArray(this: JStatInstance): NumericData | undefined {
    const rows = Array.prototype.slice.call(this) as Matrix;
    return this.length > 1 ? rows : rows[0];
  };

  proto.map = function mapInstance(
    this: JStatInstance,
    func: MapCallback<number>,
    toAlter?: boolean
  ): JStatInstance {
    const data = extractTargetData(this);
    const result = toAlter ? map(data, func, true) : map(data, func, false);
    return base(result);
  };

  proto.cumreduce = function cumreduceInstance(
    this: JStatInstance,
    func: CumreduceCallback,
    toAlter?: boolean
  ): JStatInstance {
    const data = extractTargetData(this);
    const result = toAlter ? cumreduce(data, func, true) : cumreduce(data, func, false);
    return base(result);
  };

  proto.alter = function alterInstance(
    this: JStatInstance,
    func: MapCallback<number>
  ): JStatInstance {
    alter(extractTargetData(this), func);
    return this;
  };

  const initCtor = _init as unknown as JStatInitConstructor<JStatInstance, JStatBuilderTarget>;
  initCtor.prototype = proto as JStatInstance;
  initCtor.constructor = base;

  base._init = initCtor;
  base.fn = proto;
  base.jStat = base;
  base.utils = {
    calcRdx,
    isArray,
    isFunction,
    isNumber,
    toVector,
  };
  base._random_fn = Math.random;
  base.setRandom = function setRandom(fn: Rng): void {
    base._random_fn = assertRandomFn(fn);
  };
  base.extend = function extend(this: JStatBuilderTarget, ...args: unknown[]): unknown {
    if (args.length === 0) {
      return undefined;
    }
    if (args.length === 1) {
      copyOwnProperties(base as unknown as Record<string, unknown>, args[0]);
      return this;
    }
    const target = args[0] as Record<string, unknown>;
    for (let i = 1; i < args.length; i += 1) {
      copyOwnProperties(target, args[i]);
    }
    return target;
  } as unknown as JStatExtendMethod<JStatInstance, JStatBuilderTarget>;

  return base;
}
