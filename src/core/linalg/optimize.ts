import { invokeUnary } from '../internal/invoke.ts';
import type { ScalarIntegrand } from './numerical.ts';

const GOLDEN_RATIO = 0.5 * (3 - Math.sqrt(5));
const SQRT_EPS = Math.sqrt(Number.EPSILON);
const DEFAULT_MAX_ITER = 500;

/** Options accepted by `optimize()`. */
export interface OptimizeOptions {
  readonly tol?: number;
  readonly maximum?: boolean;
  readonly maxIter?: number;
}

/** Result returned by `optimize()`. */
export interface OptimizeResult {
  readonly x: number;
  readonly objective: number;
  readonly minimum?: number;
  readonly maximum?: number;
  readonly iterations: number;
  readonly converged: boolean;
}

interface ResolvedOptimizeOptions {
  readonly tol: number;
  readonly maximum: boolean;
  readonly maxIter: number;
}

interface GoldenStep {
  readonly d: number;
  readonly e: number;
}

interface ParabolicStepInput {
  readonly a: number;
  readonly b: number;
  readonly x: number;
  readonly w: number;
  readonly v: number;
  readonly fx: number;
  readonly fw: number;
  readonly fv: number;
  readonly xm: number;
  readonly prevE: number;
  readonly tol1: number;
  readonly tol2: number;
}

function resolveOptimizeOptions(options?: number | OptimizeOptions): ResolvedOptimizeOptions {
  if (options === undefined) {
    return { tol: SQRT_EPS, maximum: false, maxIter: DEFAULT_MAX_ITER };
  }
  if (typeof options === 'number') {
    return { tol: options, maximum: false, maxIter: DEFAULT_MAX_ITER };
  }
  const tol = options.tol === undefined ? SQRT_EPS : options.tol;
  const maximum = options.maximum === true;
  const maxIter = options.maxIter === undefined ? DEFAULT_MAX_ITER : options.maxIter;
  return { tol, maximum, maxIter };
}

function validateOptimizeInputs(lower: number, upper: number, tol: number, maxIter: number): void {
  if (!Number.isFinite(lower) || !Number.isFinite(upper) || lower > upper) {
    throw new RangeError('optimize requires finite bounds with lower <= upper');
  }
  if (!Number.isFinite(tol) || tol <= 0) {
    throw new RangeError('optimize requires a finite positive tolerance tol > 0');
  }
  if (!Number.isInteger(maxIter) || maxIter < 1) {
    throw new RangeError('optimize requires an integer maxIter >= 1');
  }
}

function buildOptimizeResult(
  x: number,
  objective: number,
  iterations: number,
  converged: boolean,
  maximum: boolean
): OptimizeResult {
  if (maximum) {
    return { x, objective, maximum: x, iterations, converged };
  }
  return { x, objective, minimum: x, iterations, converged };
}

function computeGoldenStep(a: number, b: number, x: number, xm: number): GoldenStep {
  const gap = x < xm ? b - x : a - x;
  if (Number.isFinite(gap)) {
    return { d: GOLDEN_RATIO * gap, e: gap };
  }
  const halfGap = x < xm ? 0.5 * b - 0.5 * x : 0.5 * a - 0.5 * x;
  return { d: 2 * GOLDEN_RATIO * halfGap, e: halfGap };
}

function computeParabolicStep(input: ParabolicStepInput): number | undefined {
  const { a, b, x, w, v, fx, fw, fv, xm, prevE, tol1, tol2 } = input;
  const r = (x - w) * (fx - fv);
  let q = (x - v) * (fx - fw);
  let p = (x - v) * q - (x - w) * r;
  q = 2 * (q - r);
  if (q > 0) {
    p = -p;
  } else {
    q = -q;
  }

  const acceptable =
    Number.isFinite(p) &&
    Number.isFinite(q) &&
    q > 0 &&
    Math.abs(p) < Math.abs(0.5 * q * prevE) &&
    p > q * (a - x) &&
    p < q * (b - x);
  if (!acceptable) {
    return undefined;
  }

  let d = p / q;
  const uCandidate = x + d;
  if (!Number.isFinite(d) || !Number.isFinite(uCandidate) || uCandidate < a || uCandidate > b) {
    return undefined;
  }
  if (uCandidate - a < tol2 || b - uCandidate < tol2) {
    d = x < xm ? tol1 : -tol1;
  }
  return d;
}

/**
 * Finds a local minimum (or maximum when `options.maximum` is `true`) of scalar function `f(x)`
 * on `[lower, upper]` using Richard Brent's (1973) golden-section and safeguarded inverse
 * parabolic interpolation method (matching R `stats::optimize`).
 */
export function optimize(
  f: ScalarIntegrand,
  lower: number,
  upper: number,
  options?: number | OptimizeOptions
): OptimizeResult {
  const { tol, maximum, maxIter } = resolveOptimizeOptions(options);
  validateOptimizeInputs(lower, upper, tol, maxIter);

  if (lower === upper) {
    const rawDegenerate = invokeUnary(f, lower);
    if (Number.isNaN(rawDegenerate)) {
      return buildOptimizeResult(lower, NaN, 0, false, maximum);
    }
    return buildOptimizeResult(lower, rawDegenerate, 0, true, maximum);
  }

  let a = lower;
  let b = upper;
  const tol3 = tol / 3;
  const initialSpan = b - a;
  let x = Number.isFinite(initialSpan)
    ? a + GOLDEN_RATIO * initialSpan
    : a + (GOLDEN_RATIO * b - GOLDEN_RATIO * a);

  const rawInit = invokeUnary(f, x);
  if (Number.isNaN(rawInit)) {
    return buildOptimizeResult(x, NaN, 0, false, maximum);
  }

  let rawBest = rawInit;
  let fx = maximum ? -rawInit : rawInit;
  let w = x;
  let v = x;
  let fw = fx;
  let fv = fx;
  let d = 0;
  let e = 0;
  let iterations = 0;

  for (;;) {
    const xm = Number.isFinite(a + b) ? 0.5 * (a + b) : 0.5 * a + 0.5 * b;
    const halfSpan = Number.isFinite(b - a) ? 0.5 * (b - a) : 0.5 * b - 0.5 * a;
    const tol1 = SQRT_EPS * Math.abs(x) + tol3;
    const tol2 = 2 * tol1;

    if (Math.abs(x - xm) <= tol2 - halfSpan) {
      return buildOptimizeResult(x, rawBest, iterations, true, maximum);
    }
    if (iterations >= maxIter) {
      return buildOptimizeResult(x, rawBest, iterations, false, maximum);
    }

    let stepTaken = false;
    if (Math.abs(e) > tol1) {
      const parabolicD = computeParabolicStep({
        a,
        b,
        x,
        w,
        v,
        fx,
        fw,
        fv,
        xm,
        prevE: e,
        tol1,
        tol2,
      });
      if (parabolicD !== undefined) {
        e = d;
        d = parabolicD;
        stepTaken = true;
      }
    }

    if (!stepTaken) {
      const golden = computeGoldenStep(a, b, x, xm);
      e = golden.e;
      d = golden.d;
    }

    const u = Math.abs(d) >= tol1 ? x + d : d > 0 ? x + tol1 : x - tol1;
    const rawU = invokeUnary(f, u);
    iterations += 1;
    if (Number.isNaN(rawU)) {
      return buildOptimizeResult(x, rawBest, iterations, false, maximum);
    }
    const fu = maximum ? -rawU : rawU;

    if (fu <= fx) {
      if (u < x) {
        b = x;
      } else {
        a = x;
      }
      v = w;
      fv = fw;
      w = x;
      fw = fx;
      x = u;
      fx = fu;
      rawBest = rawU;
    } else {
      if (u < x) {
        a = u;
      } else {
        b = u;
      }
      if (fu <= fw || w === x) {
        v = w;
        fv = fw;
        w = u;
        fw = fu;
      } else if (fu <= fv || v === x || v === w) {
        v = u;
        fv = fu;
      }
    }
  }
}
