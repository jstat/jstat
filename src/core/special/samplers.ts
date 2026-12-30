import type { Matrix, Rng } from '../types.ts';
import { create } from '../matrix/create.ts';
import { invokeRng } from '../internal/invoke.ts';

function isRng(value: unknown): value is Rng {
  return typeof value === 'function';
}

function randnScalar(rng: Rng): number {
  let u: number;
  let v: number;
  let x: number;
  let y: number;
  let q: number;
  do {
    u = invokeRng(rng);
    v = 1.7156 * (invokeRng(rng) - 0.5);
    x = u - 0.449871;
    y = Math.abs(v) + 0.386595;
    q = x * x + y * (0.196 * y - 0.25472 * x);
  } while (q > 0.27597 && (q > 0.27846 || v * v > -4 * Math.log(u) * u * u));
  return v / u;
}

function randgScalar(shape: number, rng: Rng): number {
  const oalph = shape;
  const alpha = shape < 1 ? shape + 1 : shape;
  const a1 = alpha - 1 / 3;
  const a2 = 1 / Math.sqrt(9 * a1);
  let u: number;
  let v: number;
  let x: number;

  do {
    do {
      x = randnScalar(rng);
      v = 1 + a2 * x;
    } while (v <= 0);
    v = v * v * v;
    u = invokeRng(rng);
  } while (
    u > 1 - 0.331 * Math.pow(x, 4) &&
    Math.log(u) > 0.5 * x * x + a1 * (1 - v + Math.log(v))
  );

  if (alpha === oalph) {
    return a1 * v;
  }

  do {
    u = invokeRng(rng);
  } while (u === 0);
  return Math.pow(u, 1 / oalph) * a1 * v;
}

/**
 * Draws a standard normal deviate `N(0, 1)` or an `n x m` matrix of deviates using Leva's
 * ratio-of-uniforms algorithm and an explicit deterministic PRNG (`REQ-036` / `ADR-006`).
 */
export function randn(rng: Rng): number;
export function randn(n: number, rng: Rng): Matrix;
export function randn(n: number, m: number, rng: Rng): Matrix;
export function randn(nOrRng: number | Rng, mOrRng?: number | Rng, rng?: Rng): number | Matrix {
  if (isRng(nOrRng)) {
    return randnScalar(nOrRng);
  }
  if (isRng(mOrRng)) {
    const sampler = mOrRng;
    return create(nOrRng, nOrRng, () => randnScalar(sampler));
  }
  if (isRng(rng)) {
    const sampler = rng;
    const cols = mOrRng === undefined ? nOrRng : mOrRng;
    return create(nOrRng, cols, () => randnScalar(sampler));
  }
  throw new TypeError('rng must be a function');
}

/**
 * Draws a `Gamma(shape, 1)` deviate or an `n x m` matrix of deviates using Marsaglia-Tsang's
 * method and an explicit deterministic PRNG (`REQ-036` / `ADR-006` / `ADR-004`).
 * Falsy or `undefined` `shape` defaults to `1`.
 */
export function randg(rng: Rng): number;
export function randg(shape: number | undefined, rng: Rng): number;
export function randg(shape: number | undefined, n: number, rng: Rng): Matrix;
export function randg(shape: number | undefined, n: number, m: number, rng: Rng): Matrix;
export function randg(
  shapeOrRng: number | undefined | Rng,
  nOrRng?: number | Rng,
  mOrRng?: number | Rng,
  rng?: Rng
): number | Matrix {
  if (isRng(shapeOrRng)) {
    return randgScalar(1, shapeOrRng);
  }

  const effectiveShape = shapeOrRng || 1;
  if (isRng(nOrRng)) {
    return randgScalar(effectiveShape, nOrRng);
  }
  if (isRng(mOrRng)) {
    if (typeof nOrRng !== 'number') {
      throw new RangeError('Invalid array length');
    }
    const sampler = mOrRng;
    return create(nOrRng, nOrRng, () => randgScalar(effectiveShape, sampler));
  }
  if (isRng(rng)) {
    if (typeof nOrRng !== 'number') {
      throw new RangeError('Invalid array length');
    }
    const sampler = rng;
    const cols = mOrRng === undefined ? nOrRng : mOrRng;
    return create(nOrRng, cols, () => randgScalar(effectiveShape, sampler));
  }
  throw new TypeError('rng must be a function');
}
