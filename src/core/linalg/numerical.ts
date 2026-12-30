import type { ReadonlyVector, Vector } from '../types.ts';
import { invokeBinary, invokeUnary } from '../internal/invoke.ts';

/** Pure unary scalar integrand `f(x)` used by quadrature routines. */
export type ScalarIntegrand = (x: number) => number;

/** Pure binary ODE derivative `f(t, u) = du/dt` used by `rungekutta()`. */
export type OdeDerivative = (t: number, u: number) => number;

/** Options object accepted by pure-core `rungekutta()` (ADR-006). */
export interface RungeKuttaOptions {
  readonly f: OdeDerivative;
  readonly h: number;
  readonly p: number;
  readonly t0: number;
  readonly u0: number;
  readonly order: 2 | 4;
}

interface LegendreEvaluation {
  readonly p: number;
  readonly dp: number;
}

function richardsonExtrapolate(initial: ReadonlyVector): Vector {
  if (initial.length === 0) {
    return [];
  }
  if (initial.length === 1) {
    return [initial[0]];
  }

  let current: ReadonlyVector = initial;
  let m = 1;
  while (current.length > 1) {
    const factor = Math.pow(4, m);
    const denom = factor - 1;
    const next: Vector = [];
    for (let j = 0; j < current.length - 1; j += 1) {
      next.push((factor * current[j + 1] - current[j]) / denom);
    }
    current = next;
    m += 1;
  }

  return [current[0]];
}

function findGridIndex(grid: ReadonlyVector, target: number, tol: number): number {
  let found = -1;
  for (let i = 0; i < grid.length; i += 1) {
    if (Math.abs(grid[i] - target) <= tol) {
      found = i;
    }
  }
  return found;
}

function evalLegendre(n: number, z: number): LegendreEvaluation {
  let p1 = 1;
  let p2 = 0;
  for (let j = 1; j <= n; j += 1) {
    const p3 = p2;
    p2 = p1;
    p1 = ((2 * j - 1) * z * p2 - (j - 1) * p3) / j;
  }
  const dp = (n * (z * p1 - p2)) / (z * z - 1);
  return { p: p1, dp };
}

/**
 * Solves the initial-value ODE `u'(t) = f(t, u)` starting at `(t0, u0)` with step `h`
 * using 2nd-order (Heun/RK2) or 4th-order (classical RK4) Runge-Kutta stepping while `t <= p`
 * (ADR-006). Throws `RangeError` if `h` is not finite and positive or cannot advance `t`.
 */
export function rungekutta(options: RungeKuttaOptions): number {
  const { f, h, p, t0, u0, order } = options;
  if (!Number.isFinite(h) || h <= 0) {
    throw new RangeError('rungekutta requires a finite positive step size h > 0');
  }

  let t = t0;
  let u = u0;

  if (order === 2) {
    if (t <= p && !Number.isFinite(p)) {
      throw new RangeError('rungekutta requires a finite upper bound p when stepping');
    }
    while (t <= p) {
      const nextT = t + h;
      if (!(nextT > t)) {
        throw new RangeError('rungekutta step size h does not advance t');
      }
      const k1 = h * invokeBinary(f, t, u);
      const k2 = h * invokeBinary(f, nextT, u + k1);
      u = u + (k1 + k2) / 2;
      t = nextT;
    }
  } else if (order === 4) {
    if (t <= p && !Number.isFinite(p)) {
      throw new RangeError('rungekutta requires a finite upper bound p when stepping');
    }
    const halfH = h / 2;
    while (t <= p) {
      const nextT = t + h;
      if (!(nextT > t)) {
        throw new RangeError('rungekutta step size h does not advance t');
      }
      const k1 = h * invokeBinary(f, t, u);
      const k2 = h * invokeBinary(f, t + halfH, u + k1 / 2);
      const k3 = h * invokeBinary(f, t + halfH, u + k2 / 2);
      const k4 = h * invokeBinary(f, nextT, u + k3);
      u = u + (k1 + 2 * k2 + 2 * k3 + k4) / 6;
      t = nextT;
    }
  }

  return u;
}

/**
 * Integrates `f(x)` over `[a, b]` using composite Simpson's rule with an even integer `n >= 2`
 * subintervals (returns `NaN` for non-integer, `< 2`, or odd `n`).
 */
export function simpson(f: ScalarIntegrand, a: number, b: number, n: number): number {
  if (!Number.isInteger(n) || n < 2 || n % 2 !== 0) {
    return NaN;
  }

  const h = (b - a) / n;
  let integral = invokeUnary(f, a);
  for (let i = 1; i < n; i += 1) {
    const weight = i % 2 !== 0 ? 4 : 2;
    integral += weight * invokeUnary(f, a + i * h);
  }
  return (h / 3) * (integral + invokeUnary(f, b));
}

/**
 * Integrates `f(x)` over `[a, b]` via Simpson-based Romberg Richardson extrapolation,
 * returning a 1-element `[estimate]` vector (or `[]` when `order` is non-positive or non-finite).
 */
export function romberg(f: ScalarIntegrand, a: number, b: number, order: number): Vector {
  if (!Number.isFinite(order) || order <= 0) {
    return [];
  }

  const estimates: Vector = [];
  const limit = order / 2;
  let intervals = 2;
  for (let i = 0; i < limit; i += 1) {
    estimates.push(simpson(f, a, b, intervals));
    intervals *= 2;
  }
  return richardsonExtrapolate(estimates);
}

/**
 * Approximates the second derivative `f''(x)` from tabulated `(X, f)` samples via
 * central-difference Richardson extrapolation starting at step `h`, returning `[estimate]`.
 */
export function richardson(X: ReadonlyVector, f: ReadonlyVector, x: number, h: number): Vector {
  const centerIdx = findGridIndex(X, x, 0);
  if (centerIdx < 0 || centerIdx + 1 >= X.length) {
    return [];
  }

  const hMin = Math.abs(x - X[centerIdx + 1]);
  if (!Number.isFinite(hMin) || !Number.isFinite(h) || h <= 0) {
    return [];
  }

  const scale = Math.max(Math.abs(x), Math.abs(X[centerIdx + 1]), hMin);
  const stepTol = Math.min(hMin * 1e-6, scale * 1e-12);
  const minStep = hMin - stepTol;

  const estimates: Vector = [];
  let step = h;
  while (step >= minStep) {
    const coordScale = Math.max(Math.abs(x), step, hMin);
    const lookupTol = Math.min(hMin * 1e-6, coordScale * 1e-12);
    const rightIdx = findGridIndex(X, x + step, lookupTol);
    const leftIdx = findGridIndex(X, x - step, lookupTol);
    if (rightIdx < 0 || leftIdx < 0) {
      estimates.push(NaN);
    } else {
      estimates.push((f[rightIdx] - 2 * f[centerIdx] + f[leftIdx]) / (step * step));
    }
    step /= 2;
  }

  return richardsonExtrapolate(estimates);
}

/**
 * Integrates `f(x)` over `[a, b]` using `n`-point Gauss-Legendre numerical quadrature
 * (exact for polynomials of degree `<= 2n - 1`; REQ-029 / AC-04).
 * Throws `RangeError` if `n` is not an integer `>= 1`.
 */
export function gauss_quadrature(f: ScalarIntegrand, a: number, b: number, n: number): number {
  if (!Number.isInteger(n) || n < 1) {
    throw new RangeError('gauss_quadrature requires an integer order n >= 1');
  }
  if (a === b) {
    return 0;
  }

  const mid = 0.5 * (a + b);
  const half = 0.5 * (b - a);
  const halfCount = Math.floor(n / 2);
  let total = 0;

  for (let k = 1; k <= halfCount; k += 1) {
    let root = Math.cos((Math.PI * (k - 0.25)) / (n + 0.5));
    let pp = 1;

    for (let iter = 0; iter < 64; iter += 1) {
      const evalResult = evalLegendre(n, root);
      pp = evalResult.dp;
      const delta = evalResult.p / pp;
      root -= delta;
      if (Math.abs(delta) <= 1e-15) {
        if (delta !== 0) {
          pp = evalLegendre(n, root).dp;
        }
        break;
      }
    }

    const weight = 2 / ((1 - root * root) * pp * pp);
    const dx = half * root;
    total += weight * (invokeUnary(f, mid - dx) + invokeUnary(f, mid + dx));
  }

  if (n % 2 === 1) {
    const centerDp = evalLegendre(n, 0).dp;
    const centerWeight = 2 / (centerDp * centerDp);
    total += centerWeight * invokeUnary(f, mid);
  }

  return half * total;
}

/**
 * Evaluates the Hermite interpolating polynomial matching `(X[i], F[i])` and derivatives `dF[i]`
 * at `value` without mutating inputs.
 */
export function hermite(
  X: ReadonlyVector,
  F: ReadonlyVector,
  dF: ReadonlyVector,
  value: number
): number {
  const n = X.length;
  let result = 0;

  for (let i = 0; i < n; i += 1) {
    const xi = X[i];
    let li = 1;
    let dli = 0;
    for (let j = 0; j < n; j += 1) {
      if (i !== j) {
        const diff = xi - X[j];
        li *= (value - X[j]) / diff;
        dli += 1 / diff;
      }
    }
    const liSq = li * li;
    const dx = value - xi;
    const ai = (1 - 2 * dx * dli) * liSq;
    const bi = dx * liSq;
    result += ai * F[i] + bi * dF[i];
  }

  return result;
}

/**
 * Evaluates the Lagrange interpolating polynomial through `(X[i], F[i])` at `value`
 * without mutating inputs.
 */
export function lagrange(X: ReadonlyVector, F: ReadonlyVector, value: number): number {
  const n = X.length;
  let result = 0;

  for (let i = 0; i < n; i += 1) {
    const xi = X[i];
    let term = F[i];
    for (let j = 0; j < n; j += 1) {
      if (i !== j) {
        term *= (value - X[j]) / (xi - X[j]);
      }
    }
    result += term;
  }

  return result;
}

/**
 * Evaluates the natural cubic spline (`c_0 = c_{n-1} = 0`) through ascending knots `(X[i], F[i])`
 * at `value` using an `O(n)` Thomas tridiagonal solve without mutating inputs (ADR-004).
 */
export function cubic_spline(X: ReadonlyVector, F: ReadonlyVector, value: number): number {
  const n = X.length;
  if (n === 0) {
    return NaN;
  }
  if (n === 1) {
    return F[0];
  }

  const h: Vector = [];
  for (let i = 0; i < n - 1; i += 1) {
    h.push(X[i + 1] - X[i]);
  }

  if (n === 2) {
    return F[0] + ((F[1] - F[0]) / h[0]) * (value - X[0]);
  }

  let s = 0;
  while (s < n - 2 && X[s + 1] <= value) {
    s += 1;
  }

  const mu: Vector = [0];
  const sweepRhs: Vector = [0];
  for (let i = 1; i < n - 1; i += 1) {
    const hPrev = h[i - 1];
    const hCurr = h[i];
    const alpha = (3 / hCurr) * (F[i + 1] - F[i]) - (3 / hPrev) * (F[i] - F[i - 1]);
    const l = 2 * (hPrev + hCurr) - hPrev * mu[i - 1];
    mu.push(hCurr / l);
    sweepRhs.push((alpha - hPrev * sweepRhs[i - 1]) / l);
  }

  let cNext = 0;
  let cCurr = 0;
  for (let j = n - 2; j >= s; j -= 1) {
    cCurr = sweepRhs[j] - mu[j] * cNext;
    if (j > s) {
      cNext = cCurr;
    }
  }

  const hs = h[s];
  const dx = value - X[s];
  const bs = (F[s + 1] - F[s]) / hs - (hs * (cNext + 2 * cCurr)) / 3;
  const ds = (cNext - cCurr) / (3 * hs);
  return F[s] + dx * (bs + dx * (cCurr + dx * ds));
}
