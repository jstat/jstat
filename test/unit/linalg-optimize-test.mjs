import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { after, describe, test } from 'node:test';
import { normal } from '../../src/core/distributions/index.ts';
import * as optimizeModule from '../../src/core/linalg/optimize.ts';
import { optimize } from '../../src/core/linalg/optimize.ts';

const require = createRequire(import.meta.url);
const { assertApproxEqual } = require('../helpers.js');

const ORIG_MATH_RANDOM = Math.random;

after(() => {
  assert.strictEqual(Math.random, ORIG_MATH_RANDOM, 'Math.random must remain restored');
});

describe('src/core/linalg/optimize.ts pure-core contract', () => {
  test('exports optimize with exact arity 4 and invokes f via invokeUnary with undefined receiver and 1 arg', () => {
    assert.deepStrictEqual(Object.keys(optimizeModule).sort(), ['optimize']);
    assert.strictEqual(typeof optimize, 'function');
    assert.strictEqual(optimize.length, 4);

    const receivers = [];
    const argCounts = [];
    function objective(...args) {
      receivers.push(this);
      argCounts.push(args.length);
      return (args[0] - 0.25) ** 2;
    }

    const res = optimize(objective, 0, 1);
    assert.strictEqual(res.converged, true);
    assert.ok(receivers.length > 0, 'expected callback invocations');
    assert.strictEqual(
      receivers.every((receiver) => receiver === undefined),
      true,
      'invokeUnary must pass undefined receiver'
    );
    assert.strictEqual(
      argCounts.every((len) => len === 1),
      true,
      'invokeUnary must pass exactly 1 argument'
    );
  });

  test('converges on verified checkpoints, boundaries, and degenerate intervals', () => {
    // Verified checkpoint 1: (x - 1/3)^2 on [0, 1]
    const quad = optimize((x) => (x - 1 / 3) ** 2, 0, 1);
    assert.strictEqual(quad.converged, true);
    assert.strictEqual(quad.x, quad.minimum);
    assert.strictEqual(quad.maximum, undefined);
    assert.strictEqual('maximum' in quad, false);
    assert.ok(quad.iterations > 0);
    assertApproxEqual(quad.minimum, 1 / 3, 1e-8);
    assertApproxEqual(quad.objective, 0, 1e-15);

    // Verified checkpoint 2: normal.pdf(x, 2.5, 1.2) on [-5, 10] with { maximum: true }
    const normMax = optimize((x) => normal.pdf(x, 2.5, 1.2), -5, 10, { maximum: true });
    assert.strictEqual(normMax.converged, true);
    assert.strictEqual(normMax.x, normMax.maximum);
    assert.strictEqual(normMax.minimum, undefined);
    assert.strictEqual('minimum' in normMax, false);
    assert.ok(normMax.iterations > 0);
    assertApproxEqual(normMax.maximum, 2.5, 1e-7);
    assertApproxEqual(normMax.objective, normal.pdf(2.5, 2.5, 1.2), 1e-12);

    // Verified checkpoint 3: left boundary minimum x^2 on [2, 5]
    const leftBound = optimize((x) => x * x, 2, 5);
    assert.strictEqual(leftBound.converged, true);
    assert.strictEqual(leftBound.x, leftBound.minimum);
    assertApproxEqual(leftBound.x, 2, 1e-7);
    assertApproxEqual(leftBound.objective, 4, 5e-7);

    // Right boundary minimum -x^2 on [2, 5] (tol2 ~= 1.59e-7 at x = 5)
    const rightBound = optimize((x) => -x * x, 2, 5);
    assert.strictEqual(rightBound.converged, true);
    assert.strictEqual(rightBound.x, rightBound.minimum);
    assertApproxEqual(rightBound.x, 5, 2e-7);
    assertApproxEqual(rightBound.objective, -25, 2e-6);

    // Non-smooth V-function |x - 0.7| on [0, 1]
    const vFunc = optimize((x) => Math.abs(x - 0.7), 0, 1);
    assert.strictEqual(vFunc.converged, true);
    assertApproxEqual(vFunc.minimum, 0.7, 1e-7);
    assertApproxEqual(vFunc.objective, 0, 1e-7);

    // Flat constant function on [0, 1]
    const flat = optimize(() => 5, 0, 1);
    assert.strictEqual(flat.converged, true);
    assert.ok(flat.x >= 0 && flat.x <= 1);
    assert.strictEqual(flat.objective, 5);

    // Numeric tolerance shorthand
    const cosMin = optimize((x) => Math.cos(x), 0, 2 * Math.PI, 1e-10);
    assert.strictEqual(cosMin.converged, true);
    assertApproxEqual(cosMin.minimum, Math.PI, 1e-7);
    assertApproxEqual(cosMin.objective, -1, 1e-12);

    // Degenerate lower === upper (minimization and maximization)
    let minDegCalls = 0;
    const minDeg = optimize(
      (x) => {
        minDegCalls += 1;
        return x * x;
      },
      2,
      2
    );
    assert.strictEqual(minDegCalls, 1);
    assert.deepStrictEqual(minDeg, {
      x: 2,
      objective: 4,
      minimum: 2,
      iterations: 0,
      converged: true,
    });

    let maxDegCalls = 0;
    const maxDeg = optimize(
      (x) => {
        maxDegCalls += 1;
        return x * x;
      },
      2,
      2,
      { maximum: true }
    );
    assert.strictEqual(maxDegCalls, 1);
    assert.deepStrictEqual(maxDeg, {
      x: 2,
      objective: 4,
      maximum: 2,
      iterations: 0,
      converged: true,
    });

    // Positive-zero preservation under { maximum: true } without -0 negation artifact
    const zeroConstMax = optimize(() => 0, 0, 2, { maximum: true });
    assert.strictEqual(zeroConstMax.converged, true);
    assert.strictEqual(zeroConstMax.minimum, undefined);
    assert.strictEqual(Object.is(zeroConstMax.objective, 0), true);

    const zeroPeakDeg = optimize((x) => 0 - (x - 1) ** 2, 1, 1, { maximum: true });
    assert.strictEqual(zeroPeakDeg.converged, true);
    assert.strictEqual(zeroPeakDeg.x, 1);
    assert.strictEqual(Object.is(zeroPeakDeg.objective, 0), true);

    const zeroPeakMax = optimize((x) => 0 - (x - 1) ** 2, 0, 2, { maximum: true });
    assert.strictEqual(zeroPeakMax.converged, true);
    assertApproxEqual(zeroPeakMax.maximum, 1, 1e-8);
    assertApproxEqual(zeroPeakMax.objective, 0, 1e-15);
    if (zeroPeakMax.objective === 0) {
      assert.strictEqual(Object.is(zeroPeakMax.objective, 0), true);
    }
  });

  test('rejects invalid bounds, tolerance, and maxIter with RangeError before invoking f', () => {
    let calls = 0;
    const spy = (x) => {
      calls += 1;
      return x * x;
    };

    // Invalid bounds
    for (const [lo, hi] of [
      [NaN, 1],
      [-Infinity, 1],
      [Infinity, 1],
      [0, NaN],
      [0, Infinity],
      [0, -Infinity],
      [5, 2],
    ]) {
      assert.throws(() => optimize(spy, lo, hi), RangeError, `bounds [${lo}, ${hi}]`);
    }

    // Invalid tolerance (numeric shorthand, options object, and degenerate interval)
    for (const badTol of [0, -1e-6, NaN, Infinity, -Infinity]) {
      assert.throws(() => optimize(spy, 0, 1, badTol), RangeError, `shorthand tol=${badTol}`);
      assert.throws(() => optimize(spy, 0, 1, { tol: badTol }), RangeError, `opts tol=${badTol}`);
      assert.throws(() => optimize(spy, 1, 1, badTol), RangeError, `deg tol=${badTol}`);
    }

    // Invalid maxIter (including degenerate interval)
    for (const badMaxIter of [0, -1, 2.5, NaN, Infinity, -Infinity]) {
      assert.throws(
        () => optimize(spy, 0, 1, { maxIter: badMaxIter }),
        RangeError,
        `maxIter=${badMaxIter}`
      );
      assert.throws(
        () => optimize(spy, 1, 1, { maxIter: badMaxIter }),
        RangeError,
        `deg maxIter=${badMaxIter}`
      );
    }

    assert.strictEqual(calls, 0, 'invalid arguments must reject before invoking callback f');
  });

  test('short-circuits immediately on NaN objective at initialization, mid-loop, and degenerate bounds', () => {
    // Degenerate lower === upper returning NaN (min and max)
    let degMinCalls = 0;
    const degMin = optimize(
      () => {
        degMinCalls += 1;
        return NaN;
      },
      2,
      2
    );
    assert.strictEqual(degMinCalls, 1);
    assert.strictEqual(degMin.x, 2);
    assert.strictEqual(degMin.minimum, 2);
    assert.strictEqual(degMin.maximum, undefined);
    assert.strictEqual(Number.isNaN(degMin.objective), true);
    assert.strictEqual(degMin.iterations, 0);
    assert.strictEqual(degMin.converged, false);

    let degMaxCalls = 0;
    const degMax = optimize(
      () => {
        degMaxCalls += 1;
        return NaN;
      },
      2,
      2,
      { maximum: true }
    );
    assert.strictEqual(degMaxCalls, 1);
    assert.strictEqual(degMax.x, 2);
    assert.strictEqual(degMax.maximum, 2);
    assert.strictEqual(degMax.minimum, undefined);
    assert.strictEqual(Number.isNaN(degMax.objective), true);
    assert.strictEqual(degMax.iterations, 0);
    assert.strictEqual(degMax.converged, false);

    // Initial interior evaluation returning NaN
    let initCalls = 0;
    const initNaN = optimize(
      () => {
        initCalls += 1;
        return NaN;
      },
      0,
      1
    );
    assert.strictEqual(initCalls, 1);
    assert.strictEqual(Number.isNaN(initNaN.objective), true);
    assert.strictEqual(initNaN.iterations, 0);
    assert.strictEqual(initNaN.converged, false);
    assert.strictEqual(initNaN.minimum, initNaN.x);

    // Mid-loop NaN on call 3 (iteration 2): must stop immediately with zero extra calls
    const evaluated = [];
    const midNaN = optimize(
      (x) => {
        const idx = evaluated.length + 1;
        if (idx === 3) {
          evaluated.push({ x, y: NaN });
          return NaN;
        }
        const y = (x - 0.3) ** 2;
        evaluated.push({ x, y });
        return y;
      },
      0,
      1
    );
    assert.strictEqual(evaluated.length, 3);
    assert.strictEqual(midNaN.iterations, 2);
    assert.strictEqual(midNaN.converged, false);
    const bestPrior = evaluated[0].y <= evaluated[1].y ? evaluated[0] : evaluated[1];
    assert.strictEqual(midNaN.x, bestPrior.x);
    assert.strictEqual(midNaN.minimum, bestPrior.x);
    assert.strictEqual(midNaN.objective, bestPrior.y);

    // Mid-loop NaN under { maximum: true }
    let maxCalls = 0;
    const midMaxNaN = optimize(
      (x) => {
        maxCalls += 1;
        return maxCalls === 3 ? NaN : 1 - (x - 0.3) ** 2;
      },
      0,
      1,
      { maximum: true }
    );
    assert.strictEqual(maxCalls, 3);
    assert.strictEqual(midMaxNaN.iterations, 2);
    assert.strictEqual(midMaxNaN.converged, false);
    assert.strictEqual(Number.isFinite(midMaxNaN.objective), true);
    assert.strictEqual(midMaxNaN.maximum, midMaxNaN.x);
    assert.strictEqual(midMaxNaN.minimum, undefined);
  });

  test('enforces maxIter cap with exact evaluation count and accepts boundary valid tol and maxIter = 1', () => {
    for (const cap of [1, 3]) {
      let calls = 0;
      const res = optimize(
        (x) => {
          calls += 1;
          return x * x;
        },
        2,
        5,
        { maxIter: cap }
      );
      assert.strictEqual(res.converged, false);
      assert.strictEqual(res.iterations, cap);
      assert.strictEqual(calls, 1 + cap);
    }

    // Exact convergence on iteration === maxIter reports converged: true
    const full = optimize((x) => (x - 1 / 3) ** 2, 0, 1);
    assert.strictEqual(full.converged, true);
    const exactCap = optimize((x) => (x - 1 / 3) ** 2, 0, 1, { maxIter: full.iterations });
    assert.strictEqual(exactCap.converged, true);
    assert.strictEqual(exactCap.iterations, full.iterations);

    // Smallest positive subnormal tolerance is valid and does not throw
    const tinyTol = optimize((x) => (x - 0.5) ** 2, 0, 1, Number.MIN_VALUE);
    assert.strictEqual(tinyTol.converged, true);
    assertApproxEqual(tinyTol.minimum, 0.5, 1e-8);
  });

  test('enforces parabolic endpoint safeguard within fixed 5-iteration budget for both step directions', () => {
    // CR1 regression: without the endpoint safeguard (uCandidate - a < tol2 || b - uCandidate < tol2),
    // quadratic minimization wastes extra steps and fails to converge within 5 iterations.
    const targets = [1 / 3, 2 / 3, 0.25, 0.75];
    for (const target of targets) {
      let calls = 0;
      const res = optimize(
        (x) => {
          calls += 1;
          return (x - target) ** 2;
        },
        0,
        1,
        { maxIter: 5 }
      );
      assert.strictEqual(
        res.converged,
        true,
        `expected target ${target} to converge within 5 iters`
      );
      assert.ok(
        res.iterations <= 5,
        `expected target ${target} iterations <= 5, got ${res.iterations}`
      );
      assert.strictEqual(calls, 1 + res.iterations);
      assertApproxEqual(res.minimum, target, 1e-8, `target ${target}`);
      assertApproxEqual(res.objective, 0, 1e-15, `objective at target ${target}`);
    }
  });

  test('honors caller tolerance for both coarse fixed-budget and tight stopping thresholds', () => {
    // CR2 regression: coarse tol = 0.4 on x^2 over [0, 1] must converge in exactly 2 iterations
    // via both numeric shorthand and options object, while default tol exhausts maxIter = 2.
    const coarseShorthand = optimize((x) => x * x, 0, 1, 0.4);
    assert.strictEqual(coarseShorthand.converged, true);
    assert.strictEqual(coarseShorthand.iterations, 2);

    const coarseOptions = optimize((x) => x * x, 0, 1, { tol: 0.4 });
    assert.strictEqual(coarseOptions.converged, true);
    assert.strictEqual(coarseOptions.iterations, 2);
    assert.deepStrictEqual(coarseOptions, coarseShorthand);

    const coarseBudget = optimize((x) => x * x, 0, 1, { tol: 0.4, maxIter: 2 });
    assert.strictEqual(coarseBudget.converged, true);
    assert.strictEqual(coarseBudget.iterations, 2);

    const defaultBudget = optimize((x) => x * x, 0, 1, { maxIter: 2 });
    assert.strictEqual(defaultBudget.converged, false);
    assert.strictEqual(defaultBudget.iterations, 2);

    // Tighter caller tolerance (1e-12) must refine strictly past default SQRT_EPS precision near 0.
    const defaultMin = optimize((x) => x * x, 0, 1);
    const tightMin = optimize((x) => x * x, 0, 1, 1e-12);
    assert.strictEqual(defaultMin.converged, true);
    assert.strictEqual(tightMin.converged, true);
    assert.ok(tightMin.x < 1e-11, `expected tight tol x < 1e-11, got ${tightMin.x}`);
    assert.ok(
      tightMin.x < defaultMin.x * 1e-2,
      `expected tight tol (${tightMin.x}) far smaller than default tol (${defaultMin.x})`
    );
  });

  test('falls back cleanly to golden-section on Infinity objective walls and extreme finite bounds', () => {
    // Infinity barrier wall must not break parabolic acceptance predicate
    const wall = optimize((x) => (x > 0.4 ? Infinity : (x - 0.2) ** 2), 0, 1);
    assert.strictEqual(wall.converged, true);
    assertApproxEqual(wall.minimum, 0.2, 1e-7);
    assertApproxEqual(wall.objective, 0, 1e-14);

    // Extreme finite bounds where (upper - lower) overflows Number.MAX_VALUE
    const extreme = optimize((x) => x, -1e308, 1e308);
    assert.strictEqual(extreme.converged, true);
    assert.strictEqual(Number.isFinite(extreme.x), true);
    assert.strictEqual(Number.isFinite(extreme.objective), true);
    assert.ok(extreme.x >= -1e308 && extreme.x <= -0.999999e308);
  });

  test('never invokes Math.random', () => {
    const prev = Math.random;
    Math.random = () => {
      throw new Error('Math.random must not be called by optimize');
    };
    try {
      assert.strictEqual(optimize((x) => (x - 1 / 3) ** 2, 0, 1).converged, true);
      assert.strictEqual(
        optimize((x) => normal.pdf(x, 2.5, 1.2), -5, 10, { maximum: true }).converged,
        true
      );
      assert.strictEqual(optimize((x) => x * x, 3, 3).converged, true);
    } finally {
      Math.random = prev;
    }
  });
});
