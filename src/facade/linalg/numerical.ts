import type { ReadonlyVector, Vector } from '../../core/types.ts';
import type {
  OdeDerivative,
  OptimizeOptions,
  OptimizeResult,
  ScalarIntegrand,
} from '../../core/linalg/index.ts';
import {
  cubic_spline as coreCubicSpline,
  gauss_quadrature as coreGaussQuadrature,
  hermite as coreHermite,
  lagrange as coreLagrange,
  optimize as coreOptimize,
  richardson as coreRichardson,
  romberg as coreRomberg,
  rungekutta as coreRungekutta,
  simpson as coreSimpson,
} from '../../core/linalg/index.ts';
import type { JStatBuilderTarget } from '../types.ts';
import { toPlainVector } from './helpers.ts';

/**
 * Attaches all 9 numerical analysis statics to `jStat`, preserving 1.x's 6-positional-argument
 * `rungekutta(f, h, p, t_j, u_j, order)` signature (`REQ-015`, `ADR-006`, `AC-04`).
 */
export function attachLinalgNumericalStatics(jStat: JStatBuilderTarget): void {
  function cubic_spline(X: ReadonlyVector, F: ReadonlyVector, value: number): number {
    return coreCubicSpline(toPlainVector(X, jStat), toPlainVector(F, jStat), value);
  }

  function gauss_quadrature(f: ScalarIntegrand, a: number, b: number, n: number): number {
    return coreGaussQuadrature(f, a, b, n);
  }

  function hermite(
    X: ReadonlyVector,
    F: ReadonlyVector,
    dF: ReadonlyVector,
    value: number
  ): number {
    return coreHermite(
      toPlainVector(X, jStat),
      toPlainVector(F, jStat),
      toPlainVector(dF, jStat),
      value
    );
  }

  function lagrange(X: ReadonlyVector, F: ReadonlyVector, value: number): number {
    return coreLagrange(toPlainVector(X, jStat), toPlainVector(F, jStat), value);
  }

  function optimize(
    f: ScalarIntegrand,
    lower: number,
    upper: number,
    options?: number | OptimizeOptions
  ): OptimizeResult {
    return coreOptimize(f, lower, upper, options);
  }

  function richardson(X: ReadonlyVector, f: ReadonlyVector, x: number, h: number): Vector {
    return coreRichardson(toPlainVector(X, jStat), toPlainVector(f, jStat), x, h);
  }

  function romberg(f: ScalarIntegrand, a: number, b: number, order: number): Vector {
    return coreRomberg(f, a, b, order);
  }

  function rungekutta(
    f: OdeDerivative,
    h: number,
    p: number,
    t_j: number,
    u_j: number,
    order: 2 | 4
  ): number {
    return coreRungekutta({ f, h, p, t0: t_j, u0: u_j, order });
  }

  function simpson(f: ScalarIntegrand, a: number, b: number, n: number): number {
    return coreSimpson(f, a, b, n);
  }

  jStat.cubic_spline = cubic_spline;
  jStat.gauss_quadrature = gauss_quadrature;
  jStat.hermite = hermite;
  jStat.lagrange = lagrange;
  jStat.optimize = optimize;
  jStat.richardson = richardson;
  jStat.romberg = romberg;
  jStat.rungekutta = rungekutta;
  jStat.simpson = simpson;
}
