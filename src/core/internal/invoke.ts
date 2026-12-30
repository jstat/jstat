import type { Rng } from '../types.ts';

/**
 * Invokes a caller-supplied deterministic PRNG callback and returns the next sample.
 */
export function invokeRng(rng: Rng): number {
  return rng();
}

/**
 * Invokes a caller-supplied pure unary callback with one argument.
 */
export function invokeUnary<A, R>(fn: (a: A) => R, a: A): R {
  return fn(a);
}

/**
 * Invokes a caller-supplied pure binary callback with two arguments.
 */
export function invokeBinary<A, B, R>(fn: (a: A, b: B) => R, a: A, b: B): R {
  return fn(a, b);
}

/**
 * Invokes a caller-supplied pure ternary callback with three arguments.
 */
export function invokeTernary<A, B, C, R>(fn: (a: A, b: B, c: C) => R, a: A, b: B, c: C): R {
  return fn(a, b, c);
}
