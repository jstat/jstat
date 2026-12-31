'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, assertApproxEqual } = require('../../helpers.js');

describe('jStat.optimize', () => {
  test('converges on verified #277 checkpoints (quadratic, normal.pdf maximum, boundary minimum)', () => {
    // Minimizing (x - 1/3)^2 on [0, 1]
    const quad = jStat.optimize((x) => (x - 1 / 3) ** 2, 0, 1);
    assert.strictEqual(quad.converged, true);
    assert.strictEqual(quad.x, quad.minimum);
    assert.strictEqual(quad.maximum, undefined);
    assert.ok(quad.iterations > 0);
    assertApproxEqual(quad.minimum, 1 / 3, 1e-8);
    assertApproxEqual(quad.objective, 0, 1e-15);

    // Maximizing normal.pdf(x, 2.5, 1.2) on [-5, 10] with { maximum: true }
    const normMax = jStat.optimize((x) => jStat.normal.pdf(x, 2.5, 1.2), -5, 10, {
      maximum: true,
    });
    assert.strictEqual(normMax.converged, true);
    assert.strictEqual(normMax.x, normMax.maximum);
    assert.strictEqual(normMax.minimum, undefined);
    assert.ok(normMax.iterations > 0);
    assertApproxEqual(normMax.maximum, 2.5, 1e-7);
    assertApproxEqual(normMax.objective, jStat.normal.pdf(2.5, 2.5, 1.2), 1e-12);

    // Left boundary minimum x^2 on [2, 5]
    const boundary = jStat.optimize((x) => x * x, 2, 5);
    assert.strictEqual(boundary.converged, true);
    assert.strictEqual(boundary.x, boundary.minimum);
    assertApproxEqual(boundary.x, 2, 1e-7);
    assertApproxEqual(boundary.objective, 4, 5e-7);
  });

  test('supports numeric tol shorthand and partial/undefined option fields', () => {
    const shorthand = jStat.optimize((x) => Math.cos(x), 0, 2 * Math.PI, 1e-10);
    assert.strictEqual(shorthand.converged, true);
    assertApproxEqual(shorthand.minimum, Math.PI, 1e-7);
    assertApproxEqual(shorthand.objective, -1, 1e-12);

    const emptyOpts = jStat.optimize((x) => (x - 0.4) ** 2, 0, 1, {});
    assert.strictEqual(emptyOpts.converged, true);
    assertApproxEqual(emptyOpts.minimum, 0.4, 1e-8);

    const undefFields = jStat.optimize((x) => (x - 0.4) ** 2, 0, 1, {
      tol: undefined,
      maximum: undefined,
      maxIter: undefined,
    });
    assert.strictEqual(undefFields.converged, true);
    assertApproxEqual(undefFields.minimum, 0.4, 1e-8);
    assert.strictEqual(undefFields.maximum, undefined);

    // Caller tolerance controls stopping speed (coarse tol converges in 2 iters; default does not)
    const coarseShort = jStat.optimize((x) => x * x, 0, 1, 0.4);
    const coarseOpts = jStat.optimize((x) => x * x, 0, 1, { tol: 0.4, maxIter: 2 });
    const defaultCap = jStat.optimize((x) => x * x, 0, 1, { maxIter: 2 });
    assert.strictEqual(coarseShort.converged, true);
    assert.strictEqual(coarseShort.iterations, 2);
    assert.strictEqual(coarseOpts.converged, true);
    assert.strictEqual(coarseOpts.iterations, 2);
    assert.strictEqual(defaultCap.converged, false);
    assert.strictEqual(defaultCap.iterations, 2);

    // Fixed 5-iteration quadratic budget exercises both endpoint-safeguard step directions
    for (const target of [1 / 3, 2 / 3, 0.25, 0.75]) {
      const quadFixed = jStat.optimize((x) => (x - target) ** 2, 0, 1, { maxIter: 5 });
      assert.strictEqual(quadFixed.converged, true);
      assert.ok(quadFixed.iterations <= 5);
      assertApproxEqual(quadFixed.minimum, target, 1e-8);
    }
  });

  test('handles degenerate lower === upper interval for finite and NaN objectives', () => {
    let calls = 0;
    const minRes = jStat.optimize(
      (x) => {
        calls += 1;
        return 3 * x + 1;
      },
      2,
      2
    );
    assert.strictEqual(calls, 1);
    assert.deepStrictEqual(minRes, {
      x: 2,
      objective: 7,
      minimum: 2,
      iterations: 0,
      converged: true,
    });

    const maxRes = jStat.optimize((x) => 3 * x + 1, 2, 2, { maximum: true });
    assert.deepStrictEqual(maxRes, {
      x: 2,
      objective: 7,
      maximum: 2,
      iterations: 0,
      converged: true,
    });

    const nanMin = jStat.optimize(() => NaN, 2, 2);
    assert.strictEqual(nanMin.x, 2);
    assert.strictEqual(nanMin.minimum, 2);
    assert.strictEqual(nanMin.maximum, undefined);
    assert.strictEqual(Number.isNaN(nanMin.objective), true);
    assert.strictEqual(nanMin.iterations, 0);
    assert.strictEqual(nanMin.converged, false);

    const nanMax = jStat.optimize(() => NaN, 2, 2, { maximum: true });
    assert.strictEqual(nanMax.x, 2);
    assert.strictEqual(nanMax.maximum, 2);
    assert.strictEqual(nanMax.minimum, undefined);
    assert.strictEqual(Number.isNaN(nanMax.objective), true);
    assert.strictEqual(nanMax.iterations, 0);
    assert.strictEqual(nanMax.converged, false);
  });

  test('maximizes without -0 objective artifacts and handles right-boundary, non-smooth, and flat functions', () => {
    const zeroConst = jStat.optimize(() => 0, 0, 2, { maximum: true });
    assert.strictEqual(zeroConst.converged, true);
    assert.strictEqual(Object.is(zeroConst.objective, 0), true);
    assert.strictEqual(zeroConst.minimum, undefined);

    const zeroDeg = jStat.optimize((x) => 0 - (x - 1) ** 2, 1, 1, { maximum: true });
    assert.strictEqual(zeroDeg.converged, true);
    assert.strictEqual(Object.is(zeroDeg.objective, 0), true);

    const zeroPeak = jStat.optimize((x) => 0 - (x - 1) ** 2, 0, 2, { maximum: true });
    assert.strictEqual(zeroPeak.converged, true);
    assertApproxEqual(zeroPeak.maximum, 1, 1e-8);
    assertApproxEqual(zeroPeak.objective, 0, 1e-15);
    if (zeroPeak.objective === 0) {
      assert.strictEqual(Object.is(zeroPeak.objective, 0), true);
    }

    // Right boundary minimum on [2, 5] (tol2 ~= 1.59e-7 at x = 5)
    const rightBound = jStat.optimize((x) => -x * x, 2, 5);
    assert.strictEqual(rightBound.converged, true);
    assertApproxEqual(rightBound.x, 5, 2e-7);
    assertApproxEqual(rightBound.objective, -25, 2e-6);

    // Non-smooth V-function
    const vFunc = jStat.optimize((x) => Math.abs(x - 0.7), 0, 1);
    assert.strictEqual(vFunc.converged, true);
    assertApproxEqual(vFunc.minimum, 0.7, 1e-7);
    assertApproxEqual(vFunc.objective, 0, 1e-7);

    // Flat constant function
    const flat = jStat.optimize(() => 3.5, -2, 4);
    assert.strictEqual(flat.converged, true);
    assert.ok(flat.x >= -2 && flat.x <= 4);
    assert.strictEqual(flat.objective, 3.5);
  });

  test('reports maxIter non-convergence and short-circuits on NaN objective', () => {
    const capped = jStat.optimize((x) => x * x, 2, 5, { maxIter: 2 });
    assert.strictEqual(capped.converged, false);
    assert.strictEqual(capped.iterations, 2);
    assert.strictEqual(capped.x, capped.minimum);

    let initCalls = 0;
    const initNaN = jStat.optimize(
      () => {
        initCalls += 1;
        return NaN;
      },
      0,
      1
    );
    assert.strictEqual(initCalls, 1);
    assert.strictEqual(initNaN.converged, false);
    assert.strictEqual(initNaN.iterations, 0);
    assert.strictEqual(Number.isNaN(initNaN.objective), true);

    let loopCalls = 0;
    const midNaN = jStat.optimize(
      (x) => {
        loopCalls += 1;
        return loopCalls === 3 ? NaN : (x - 0.2) ** 2;
      },
      0,
      1
    );
    assert.strictEqual(loopCalls, 3);
    assert.strictEqual(midNaN.converged, false);
    assert.strictEqual(midNaN.iterations, 2);
    assert.strictEqual(Number.isFinite(midNaN.objective), true);
  });

  test('throws RangeError for invalid bounds, tolerance, or maxIter', () => {
    const f = (x) => x * x;

    assert.throws(() => jStat.optimize(f, NaN, 1), RangeError);
    assert.throws(() => jStat.optimize(f, -Infinity, 1), RangeError);
    assert.throws(() => jStat.optimize(f, 0, Infinity), RangeError);
    assert.throws(() => jStat.optimize(f, 0, NaN), RangeError);
    assert.throws(() => jStat.optimize(f, 5, 2), RangeError);

    assert.throws(() => jStat.optimize(f, 0, 1, 0), RangeError);
    assert.throws(() => jStat.optimize(f, 0, 1, -1e-6), RangeError);
    assert.throws(() => jStat.optimize(f, 0, 1, NaN), RangeError);
    assert.throws(() => jStat.optimize(f, 0, 1, Infinity), RangeError);
    assert.throws(() => jStat.optimize(f, 0, 1, { tol: 0 }), RangeError);
    assert.throws(() => jStat.optimize(f, 0, 1, { tol: -1 }), RangeError);
    assert.throws(() => jStat.optimize(f, 0, 1, { tol: Infinity }), RangeError);

    assert.throws(() => jStat.optimize(f, 0, 1, { maxIter: 0 }), RangeError);
    assert.throws(() => jStat.optimize(f, 0, 1, { maxIter: -5 }), RangeError);
    assert.throws(() => jStat.optimize(f, 0, 1, { maxIter: 1.5 }), RangeError);
    assert.throws(() => jStat.optimize(f, 0, 1, { maxIter: NaN }), RangeError);
    assert.throws(() => jStat.optimize(f, 0, 1, { maxIter: Infinity }), RangeError);
  });
});
