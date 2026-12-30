import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { after, describe, test } from 'node:test';
import * as numericalModule from '../../src/core/linalg/numerical.ts';
import {
  cubic_spline,
  gauss_quadrature,
  hermite,
  lagrange,
  richardson,
  romberg,
  rungekutta,
  simpson,
} from '../../src/core/linalg/numerical.ts';

const require = createRequire(import.meta.url);
const jStat = require('../fixtures/jstat-1.9.6.js');
const { assertApproxEqual } = require('../helpers.js');
const { evaluateV2Spec } = require('../helpers-gate.js');
const linearAlgebraSpecs = require('../v2-fixes/expectations/linearalgebra.js');

const EXPECTED_EXPORTS = [
  'cubic_spline',
  'gauss_quadrature',
  'hermite',
  'lagrange',
  'richardson',
  'romberg',
  'rungekutta',
  'simpson',
];

const NUMERICAL_V2_SPEC_IDS = [
  'V2-LA-CUBIC-SPLINE-COLLINEAR',
  'V2-LA-CUBIC-SPLINE-KNOT-0',
  'V2-LA-CUBIC-SPLINE-KNOT-1',
  'V2-LA-CUBIC-SPLINE-KNOT-2',
  'V2-LA-CUBIC-SPLINE-MIDPOINT',
  'V2-LA-GAUSS-QUAD-EXP',
  'V2-LA-GAUSS-QUAD-X2',
];

const ORIG_MATH_RANDOM = Math.random;
const ORIG_JSTAT_RANDOM = jStat._random_fn;

after(() => {
  assert.strictEqual(Math.random, ORIG_MATH_RANDOM, 'Math.random must remain restored');
  assert.strictEqual(jStat._random_fn, ORIG_JSTAT_RANDOM, 'jStat._random_fn must remain restored');
});

describe('src/core/linalg/numerical.ts module surface, purity, and callback contract', () => {
  test('exports the 8 numerical functions with expected arities and zero leaked helpers', () => {
    const exportedKeys = Object.keys(numericalModule).sort();
    assert.deepEqual(exportedKeys, EXPECTED_EXPORTS);

    for (const key of exportedKeys) {
      assert.equal(typeof numericalModule[key], 'function');
    }

    assert.equal(rungekutta.length, 1);
    assert.equal(romberg.length, 4);
    assert.equal(richardson.length, 4);
    assert.equal(simpson.length, 4);
    assert.equal(gauss_quadrature.length, 4);
    assert.equal(hermite.length, 4);
    assert.equal(lagrange.length, 3);
    assert.equal(cubic_spline.length, 3);
  });

  test('invokes callbacks with undefined receiver and exact arity across ODE/quadrature', () => {
    const rkReceivers = [];
    const rkArgCounts = [];
    function rkDerivative(...args) {
      rkReceivers.push(this);
      rkArgCounts.push(args.length);
      return -2 * args[0] * args[1];
    }
    rungekutta({ f: rkDerivative, h: 0.25, p: 0.5, t0: 0, u0: 1, order: 2 });
    assert.equal(rkReceivers.length, 6);
    assert.ok(rkReceivers.every((receiver) => receiver === undefined));
    assert.ok(rkArgCounts.every((len) => len === 2));

    for (const [label, run] of [
      ['simpson', (fn) => simpson(fn, 0, 1, 4)],
      ['romberg', (fn) => romberg(fn, 0, 1, 4)],
      ['gauss_quadrature', (fn) => gauss_quadrature(fn, 0, 1, 4)],
    ]) {
      const receivers = [];
      const argCounts = [];
      function integrand(...args) {
        receivers.push(this);
        argCounts.push(args.length);
        return args[0] * args[0];
      }
      run(integrand);
      assert.ok(receivers.length > 0, `${label} must invoke callback`);
      assert.equal(
        receivers.every((receiver) => receiver === undefined),
        true,
        `${label} must invoke callback with undefined receiver`
      );
      assert.equal(
        argCounts.every((len) => len === 1),
        true,
        `${label} must pass exactly 1 argument`
      );
    }
  });

  test('never invokes Math.random across any of the 8 exported numerical functions', () => {
    const prev = Math.random;
    Math.random = () => {
      throw new Error('Math.random must not be called by numerical core functions');
    };
    try {
      const grid = [0, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
      const vals = grid.map((x) => x * x);

      assert.equal(
        Number.isFinite(
          rungekutta({ f: (t, u) => -2 * t * u, h: 0.25, p: 0.75, t0: 0, u0: 1, order: 4 })
        ),
        true
      );
      assert.equal(Number.isFinite(simpson((x) => x * x, 0, 1, 4)), true);
      assert.equal(romberg((x) => x * x, 0, 1, 4).length, 1);
      assert.equal(richardson(grid, vals, 1, 0.5).length, 1);
      assert.equal(Number.isFinite(gauss_quadrature((x) => x * x, 0, 1, 3)), true);
      assert.equal(Number.isFinite(hermite([0, 1], [0, 1], [0, 2], 0.5)), true);
      assert.equal(Number.isFinite(lagrange([0, 1, 2], [0, 1, 4], 1.5)), true);
      assert.equal(Number.isFinite(cubic_spline([0, 1, 2], [0, 1, 0], 0.5)), true);
    } finally {
      Math.random = prev;
    }
  });
});

describe('M04 v2-fixes expectations gate (numerical methods)', () => {
  const numericalSpecs = linearAlgebraSpecs.filter((spec) =>
    NUMERICAL_V2_SPEC_IDS.includes(spec.id)
  );

  test('passes all 7 numerical M04 v2-fixes specs and confirms 1.x oracle failures', async () => {
    assert.deepEqual(numericalSpecs.map((spec) => spec.id).sort(), NUMERICAL_V2_SPEC_IDS);

    for (const spec of numericalSpecs) {
      const v2Result = await evaluateV2Spec(spec, { isV2: true, api: numericalModule });
      assert.equal(
        v2Result.outcome,
        'pass',
        `expected ${spec.id} to pass on v2 pure core: ${v2Result.error}`
      );

      const v1Result = await evaluateV2Spec(spec, { isV2: false, api: jStat });
      assert.equal(
        v1Result.outcome,
        'pass',
        `expected ${spec.id} 1.x failure gate to remain unfalsified: ${v1Result.error}`
      );
    }
  });
});

describe('rungekutta (ADR-006)', () => {
  test("solves u'(t) = -2*t*u for orders 2 and 4 with exact 1.x parity and err4 < err2", () => {
    const f = (t, u) => -2 * t * u;
    const h = 0.0625;
    const p = 0.9375; // while (t <= p) terminates after stepping to p + h = 1.0
    const exact = Math.exp(-1);

    const rk2 = rungekutta({ f, h, p, t0: 0, u0: 1, order: 2 });
    const rk4 = rungekutta({ f, h, p, t0: 0, u0: 1, order: 4 });
    const err2 = Math.abs(rk2 - exact);
    const err4 = Math.abs(rk4 - exact);

    assertApproxEqual(rk2, exact, 1e-3, 'RK2 approximation at p + h = 1');
    assertApproxEqual(rk4, exact, 1e-5, 'RK4 approximation at p + h = 1');
    assert.ok(err4 < err2, `expected RK4 error (${err4}) < RK2 error (${err2})`);

    assert.equal(rk2, jStat.rungekutta(f, h, p, 0, 1, 2));
    assert.equal(rk4, jStat.rungekutta(f, h, p, 0, 1, 4));
  });

  test("returns the value at p + h on an exact binary step for u'(t) = u with 1.x parity", () => {
    const f = (_t, u) => u;
    const h = 0.125;
    const p = 1; // stops at p + h = 1.125
    const exact = Math.exp(p + h);

    const rk2 = rungekutta({ f, h, p, t0: 0, u0: 1, order: 2 });
    const rk4 = rungekutta({ f, h, p, t0: 0, u0: 1, order: 4 });
    const err2 = Math.abs(rk2 - exact);
    const err4 = Math.abs(rk4 - exact);

    assertApproxEqual(rk2, exact, 1.5e-2, 'RK2 approximation at p + h = 1.125');
    assertApproxEqual(rk4, exact, 1e-5, 'RK4 approximation at p + h = 1.125');
    assert.ok(err4 < err2, `expected RK4 error (${err4}) < RK2 error (${err2})`);

    assert.equal(rk2, jStat.rungekutta(f, h, p, 0, 1, 2));
    assert.equal(rk4, jStat.rungekutta(f, h, p, 0, 1, 4));
  });

  test('handles t0 > p zero-step and t0 === p single-step boundaries', () => {
    let calls = 0;
    const spy = (_t, u) => {
      calls += 1;
      return u;
    };

    assert.equal(rungekutta({ f: spy, h: 0.25, p: 1, t0: 2, u0: 7.5, order: 2 }), 7.5);
    assert.equal(rungekutta({ f: spy, h: 0.25, p: 1, t0: 2, u0: 7.5, order: 4 }), 7.5);
    assert.equal(rungekutta({ f: spy, h: 0.25, p: -Infinity, t0: 0, u0: 3.25, order: 4 }), 3.25);
    assert.equal(calls, 0);

    let rk2Calls = 0;
    const rk2OneStep = rungekutta({
      f: (_t, u) => {
        rk2Calls += 1;
        return u;
      },
      h: 0.25,
      p: 0,
      t0: 0,
      u0: 1,
      order: 2,
    });
    assert.equal(rk2Calls, 2);
    assert.equal(
      rk2OneStep,
      jStat.rungekutta((_t, u) => u, 0.25, 0, 0, 1, 2)
    );

    let rk4Calls = 0;
    const rk4OneStep = rungekutta({
      f: (_t, u) => {
        rk4Calls += 1;
        return u;
      },
      h: 0.25,
      p: 0,
      t0: 0,
      u0: 1,
      order: 4,
    });
    assert.equal(rk4Calls, 4);
    assert.equal(
      rk4OneStep,
      jStat.rungekutta((_t, u) => u, 0.25, 0, 0, 1, 4)
    );
  });

  test('throws RangeError for non-positive/non-finite h, infinite p, or non-advancing step', () => {
    const f = (_t, u) => u;

    for (const badH of [0, -0.1, NaN, Infinity, -Infinity]) {
      for (const order of [2, 4]) {
        assert.throws(
          () => rungekutta({ f, h: badH, p: 1, t0: 0, u0: 1, order }),
          RangeError,
          `expected RangeError for h = ${String(badH)}, order = ${order} when t0 <= p`
        );
        assert.throws(
          () => rungekutta({ f, h: badH, p: 0, t0: 1, u0: 1, order }),
          RangeError,
          `expected RangeError for h = ${String(badH)}, order = ${order} when t0 > p`
        );
      }
    }

    for (const order of [2, 4]) {
      assert.throws(
        () => rungekutta({ f, h: 0.5, p: Infinity, t0: 0, u0: 1, order }),
        RangeError,
        `expected RangeError for p = Infinity, order = ${order}`
      );
      assert.throws(
        () => rungekutta({ f, h: 1, p: 1e16 + 10, t0: 1e16, u0: 1, order }),
        RangeError,
        `expected RangeError for stagnating step at t0 = 1e16, order = ${order}`
      );
    }
  });
});

describe('simpson', () => {
  test('integrates cubic polynomials and smooth exp(x) matching 1.x parity', () => {
    const poly3 = (x) => 3 * x * x * x - 2 * x * x + 5 * x - 1;
    const exactPoly = 44 / 3;
    const resPoly = simpson(poly3, 0, 2, 2);
    assertApproxEqual(resPoly, exactPoly, 1e-12);
    assert.equal(resPoly, jStat.simpson(poly3, 0, 2, 2));

    const resExp = simpson((x) => Math.exp(x), 0, 1, 16);
    assertApproxEqual(resExp, Math.E - 1, 1e-6);
    assert.equal(resExp, jStat.simpson(Math.exp, 0, 1, 16));
  });

  test('fixes 1.x floating-point grid drift on non-binary grids such as n = 20 on [0, 1]', () => {
    const sq = (x) => x * x;
    const v2Result = simpson(sq, 0, 1, 20);
    const v1Result = jStat.simpson(sq, 0, 1, 20);

    assertApproxEqual(v2Result, 1 / 3, 1e-15);
    assert.ok(
      Math.abs(v1Result - 1 / 3) > 1e-2,
      `expected 1.x simpson drift on n = 20, got ${v1Result}`
    );
  });

  test('handles a === b, a > b, exact n + 1 evaluations, and invalid n guards', () => {
    let calls = 0;
    const res = simpson(
      (x) => {
        calls += 1;
        return x * x;
      },
      0,
      2,
      6
    );
    assert.equal(calls, 7);
    assertApproxEqual(res, 8 / 3, 1e-12);

    assert.equal(
      simpson((x) => x * x, 3, 3, 4),
      0
    );
    assertApproxEqual(
      simpson((x) => x * x, 2, 0, 6),
      -8 / 3,
      1e-12
    );

    assertApproxEqual(
      simpson(() => 1, 0, 1, 2),
      1,
      1e-15
    );
    assertApproxEqual(
      simpson(() => 1, 0, 1, 4),
      1,
      1e-15
    );

    for (const badN of [0, -2, 1, 3, 2.5, NaN, Infinity, -Infinity]) {
      assert.equal(
        Number.isNaN(simpson((x) => x * x, 0, 1, badN)),
        true,
        `expected NaN for n = ${String(badN)}`
      );
      assert.equal(
        Number.isNaN(simpson(() => 1, 0, 1, badN)),
        true,
        `expected NaN for constant integrand with n = ${String(badN)}`
      );
    }
  });
});

describe('romberg', () => {
  test('integrates degree-3, degree-5 polynomials and exp(x) matching 1.x parity', () => {
    const poly3 = (x) => 3 * x * x * x - 2 * x * x + 5 * x - 1;
    const res3 = romberg(poly3, 0, 2, 4);
    assert.ok(Array.isArray(res3) && res3.length === 1);
    assertApproxEqual(res3[0], 44 / 3, 1e-12);
    assert.deepEqual(res3, jStat.romberg(poly3, 0, 2, 4));

    const poly5 = (x) => x ** 5 - 2 * x ** 4 + 3 * x * x - 1;
    const res5 = romberg(poly5, 0, 2, 6);
    assert.ok(Array.isArray(res5) && res5.length === 1);
    assertApproxEqual(res5[0], 58 / 15, 1e-12);
    assert.deepEqual(res5, jStat.romberg(poly5, 0, 2, 6));

    const resExp = romberg((x) => Math.exp(x), 0, 1, 8);
    assert.ok(Array.isArray(resExp) && resExp.length === 1);
    assertApproxEqual(resExp[0], Math.E - 1, 1e-8);
    assert.deepEqual(resExp, jStat.romberg(Math.exp, 0, 1, 8));
  });

  test('handles low orders, a === b, a > b, and non-positive/non-finite orders safely', () => {
    const sq = (x) => x * x;
    const expectedBase = simpson(sq, 0, 2, 2);
    assert.deepEqual(romberg(sq, 0, 2, 1), [expectedBase]);
    assert.deepEqual(romberg(sq, 0, 2, 2), [expectedBase]);

    assert.deepEqual(romberg(sq, 2, 2, 4), [0]);
    const reversed = romberg(sq, 2, 0, 4);
    assert.equal(reversed.length, 1);
    assertApproxEqual(reversed[0], -8 / 3, 1e-12);

    for (const badOrder of [0, -2, NaN, Infinity, -Infinity]) {
      assert.deepEqual(
        romberg(sq, 0, 1, badOrder),
        [],
        `expected [] for order = ${String(badOrder)}`
      );
    }
  });
});

describe('richardson', () => {
  const step = 0.0625;
  const grid = Array.from({ length: 33 }, (_, k) => k * step);

  test('computes second derivatives for degree-4 polynomial and exp(x) matching 1.x parity', () => {
    const polyValues = grid.map((x) => x ** 4 - 3 * x * x + 2 * x + 5);
    const frozenGrid = Object.freeze(grid.slice());
    const frozenPoly = Object.freeze(polyValues.slice());

    const resPoly = richardson(frozenGrid, frozenPoly, 1, 0.25);
    assert.ok(Array.isArray(resPoly) && resPoly.length === 1);
    assertApproxEqual(resPoly[0], 6, 1e-11);
    assert.deepEqual(resPoly, jStat.richardson(grid, polyValues, 1, 0.25));

    const expValues = grid.map((x) => Math.exp(x));
    const frozenExp = Object.freeze(expValues.slice());
    const resExp = richardson(frozenGrid, frozenExp, 1, 0.25);
    assert.ok(Array.isArray(resExp) && resExp.length === 1);
    assertApproxEqual(resExp[0], Math.E, 1e-8);
    assert.deepEqual(resExp, jStat.richardson(grid, expValues, 1, 0.25));
  });

  test('handles decimal grids, non-uniform grids, and last-match duplicate knots accurately', () => {
    // Ordinary decimal grid: 0.2 + 0.1 = 0.30000000000000004 and 0.4 - 0.3 = 0.10000000000000003
    const decX = Object.freeze([0, 0.1, 0.2, 0.3, 0.4]);
    const decF = Object.freeze(decX.map((t) => t * t));

    const at02 = richardson(decX, decF, 0.2, 0.1);
    assert.equal(at02.length, 1);
    assertApproxEqual(at02[0], 2, 1e-12, 'decimal grid x = 0.2, h = 0.1');

    const at02Multi = richardson(decX, decF, 0.2, 0.2);
    assert.equal(at02Multi.length, 1);
    assertApproxEqual(at02Multi[0], 2, 1e-12, 'decimal grid x = 0.2, h = 0.2');

    const at03 = richardson(decX, decF, 0.3, 0.1);
    assert.equal(at03.length, 1);
    assertApproxEqual(at03[0], 2, 1e-12, 'decimal grid x = 0.3, h = 0.1');

    // Non-uniform grid where x - step and x + step both exist at non-reflected indices
    const nonUnifX = Object.freeze([0, 1, 2, 4, 6]);
    const nonUnifF = Object.freeze(nonUnifX.map((t) => t * t));
    const nonUnifRes = richardson(nonUnifX, nonUnifF, 2, 2);
    assert.equal(nonUnifRes.length, 1);
    assertApproxEqual(nonUnifRes[0], 2, 1e-12, 'non-uniform quadratic at x = 2, h = 2');

    // Duplicate knot distinguishes last matching index (idx 2, f = 1) from first (idx 1, f = 99)
    const dupRes = richardson([0, 1, 1, 2], [0, 99, 1, 4], 1, 1);
    assert.equal(dupRes.length, 1);
    assertApproxEqual(dupRes[0], 2, 1e-12, 'last-match duplicate knot at x = 1');
  });

  test('handles single-step h === hMin and degenerate/missing grid guards without hanging', () => {
    const simpleGrid = [0, 0.5, 1, 1.5, 2];
    const simpleVals = simpleGrid.map((x) => x * x);
    const singleStep = richardson(simpleGrid, simpleVals, 1, 0.5);
    assert.equal(singleStep.length, 1);
    assertApproxEqual(singleStep[0], 2, 1e-12);

    // Absent x (with h >= |x - X[0]| so bypassing centerIdx < 0 would enter loop), final knot x,
    // non-finite neighbor knots, undersized h, and invalid h all return []
    assert.deepEqual(richardson(simpleGrid, simpleVals, 0.75, 1), []);
    assert.deepEqual(richardson(simpleGrid, simpleVals, 2, 0.5), []);
    assert.deepEqual(richardson([0, 1, NaN], [0, 1, 2], 1, 1), []);
    assert.deepEqual(richardson([0, 1, Infinity], [0, 1, 2], 1, 1), []);
    assert.deepEqual(richardson(simpleGrid, simpleVals, 1, 0.25), []);
    assert.deepEqual(richardson(simpleGrid, simpleVals, 1, 0), []);
    assert.deepEqual(richardson(simpleGrid, simpleVals, 1, -0.5), []);
    assert.deepEqual(richardson(simpleGrid, simpleVals, 1, NaN), []);
    assert.deepEqual(richardson(simpleGrid, simpleVals, 1, Infinity), []);

    // Missing right sample (populated reflected index and valid-left single-step), missing left
    // sample at left boundary, and truncated f all produce [NaN]
    const missingRight = richardson([0, 1, 2, 3], [0, 1, 4, 9], 1, 1.5);
    assert.equal(missingRight.length, 1);
    assert.equal(Number.isNaN(missingRight[0]), true);

    const missingRightValidLeft = richardson([0, 2, 3.5], [0, 4, 12.25], 2, 2);
    assert.equal(missingRightValidLeft.length, 1);
    assert.equal(Number.isNaN(missingRightValidLeft[0]), true);

    const missingLeft = richardson([0, 1, 2], [0, 1, 4], 0, 1);
    assert.equal(missingLeft.length, 1);
    assert.equal(Number.isNaN(missingLeft[0]), true);

    const shortF = richardson(simpleGrid, [0, 0.25], 1, 0.5);
    assert.equal(shortF.length, 1);
    assert.equal(Number.isNaN(shortF[0]), true);
  });
});

describe('gauss_quadrature (REQ-029 / AC-04)', () => {
  test('is exact for all polynomials of degree <= 2n - 1 across n = 1, 2, 3, 5, 8, and 16', () => {
    for (const n of [1, 2, 3, 5, 8]) {
      const maxExactDeg = 2 * n - 1;
      for (let deg = 0; deg <= maxExactDeg; deg += 1) {
        const result = gauss_quadrature((x) => Math.pow(x, deg), 0, 1, n);
        assertApproxEqual(result, 1 / (deg + 1), 1e-12, `n = ${n}, monomial x^${deg} on [0, 1]`);
      }
    }

    for (const deg of [0, 15, 30, 31]) {
      const result = gauss_quadrature((x) => Math.pow(x, deg), 0, 1, 16);
      assertApproxEqual(result, 1 / (deg + 1), 1e-12, `n = 16, monomial x^${deg} on [0, 1]`);
    }

    // Tight tolerance detects omitting converged-root derivative refresh in Newton refinement
    assertApproxEqual(
      gauss_quadrature((x) => Math.pow(x, 18), -1, 1, 10),
      2 / 19,
      2e-15,
      'n = 10, x^18 on [-1, 1] converged-root weight precision'
    );

    // Verify expected truncation error at degree 2n (proving genuine n-point rule)
    assertApproxEqual(
      gauss_quadrature((x) => x * x, 0, 1, 1),
      0.25,
      1e-12
    );
    assertApproxEqual(
      gauss_quadrature((x) => Math.pow(x, 4), 0, 1, 2),
      7 / 36,
      1e-12
    );
  });

  test('evaluates f exactly n times at abscissas strictly inside (a, b)', () => {
    for (const n of [1, 2, 3, 4, 5, 8, 16]) {
      const seenX = [];
      gauss_quadrature(
        (x) => {
          seenX.push(x);
          return x;
        },
        -3,
        7,
        n
      );
      assert.equal(seenX.length, n, `expected exactly ${n} evaluations`);
      assert.equal(
        seenX.every((x) => x > -3 && x < 7),
        true,
        `expected all ${n} abscissas strictly inside (-3, 7)`
      );
    }
  });

  test('integrates smooth functions on [0, 1], non-[0, 1], a === b, and a > b', () => {
    assertApproxEqual(
      gauss_quadrature((x) => Math.exp(x), 0, 1, 5),
      Math.E - 1,
      1e-10
    );
    assertApproxEqual(
      gauss_quadrature((x) => Math.cos(x), -2, 5, 10),
      Math.sin(5) - Math.sin(-2),
      1e-12
    );
    assertApproxEqual(
      gauss_quadrature((x) => 1 / x, 1, 4, 8),
      Math.log(4),
      5e-8
    );

    // Reversed bounds flip sign
    const forward = gauss_quadrature((x) => Math.cos(x), -2, 5, 10);
    const reversed = gauss_quadrature((x) => Math.cos(x), 5, -2, 10);
    assertApproxEqual(reversed, -forward, 1e-12);

    // Degenerate a === b returns 0 without calling f
    let calls = 0;
    const zeroSpan = gauss_quadrature(
      (x) => {
        calls += 1;
        return x;
      },
      3.5,
      3.5,
      5
    );
    assert.equal(zeroSpan, 0);
    assert.equal(calls, 0);
  });

  test('throws RangeError for non-integer or < 1 order n even when a === b', () => {
    const f = (x) => x;
    for (const badN of [0, -1, -5, 1.5, NaN, Infinity, -Infinity]) {
      assert.throws(
        () => gauss_quadrature(f, 0, 1, badN),
        RangeError,
        `expected RangeError for n = ${String(badN)} on [0, 1]`
      );
      assert.throws(
        () => gauss_quadrature(f, 1, 1, badN),
        RangeError,
        `expected RangeError for n = ${String(badN)} when a === b`
      );
    }
  });
});

describe('hermite and lagrange', () => {
  test('lagrange reproduces nodes, degree n - 1 poly, boundaries, and 1.x parity', () => {
    const nodes = Object.freeze([-1, 0, 2, 3]);
    const poly3 = (x) => 2 * x ** 3 - 3 * x * x + x - 5;
    const values = Object.freeze(nodes.map(poly3));

    for (let i = 0; i < nodes.length; i += 1) {
      const res = lagrange(nodes, values, nodes[i]);
      assertApproxEqual(res, values[i], 1e-12, `node x = ${nodes[i]}`);
      assert.equal(res, jStat.lagrange(nodes, values, nodes[i]));
    }

    for (const x of [-0.5, 0.5, 1.5, 2.5]) {
      const res = lagrange(nodes, values, x);
      assertApproxEqual(res, poly3(x), 1e-11, `poly evaluation at x = ${x}`);
      assert.equal(res, jStat.lagrange(nodes, values, x));
    }

    assert.equal(lagrange([], [], 1.5), 0);
    assert.equal(lagrange([4], [9], 10), 9);
  });

  test('hermite reproduces nodes, derivatives, degree 2n - 1 poly, and 1.x parity', () => {
    const nodes = Object.freeze([-1, 0, 2]);
    const poly5 = (x) => x ** 5 - 2 * x ** 4 + 3 * x ** 3 - x * x + 4 * x - 7;
    const dPoly5 = (x) => 5 * x ** 4 - 8 * x ** 3 + 9 * x * x - 2 * x + 4;
    const values = Object.freeze(nodes.map(poly5));
    const derivs = Object.freeze(nodes.map(dPoly5));

    for (let i = 0; i < nodes.length; i += 1) {
      const res = hermite(nodes, values, derivs, nodes[i]);
      assertApproxEqual(res, values[i], 1e-12, `node x = ${nodes[i]}`);
      assert.equal(res, jStat.hermite(nodes, values, derivs, nodes[i]));

      const eps = 1e-6;
      const numDeriv =
        (hermite(nodes, values, derivs, nodes[i] + eps) -
          hermite(nodes, values, derivs, nodes[i] - eps)) /
        (2 * eps);
      assertApproxEqual(numDeriv, derivs[i], 1e-7, `derivative at node x = ${nodes[i]}`);
    }

    for (const x of [-0.5, 0.5, 1.5]) {
      const res = hermite(nodes, values, derivs, x);
      assertApproxEqual(res, poly5(x), 1e-11, `poly evaluation at x = ${x}`);
      assert.equal(res, jStat.hermite(nodes, values, derivs, x));
    }

    assert.equal(hermite([], [], [], 1.5), 0);
    assert.equal(hermite([2], [5], [3], 4), 11);
  });
});

describe('cubic_spline (ADR-004)', () => {
  test('satisfies all 5 V2-LA-CUBIC-SPLINE specs and analytic extrapolation', () => {
    const X = Object.freeze([0, 1, 2]);
    const F = Object.freeze([0, 1, 0]);

    assertApproxEqual(cubic_spline(X, F, 0.5), 0.6875, 1e-12);
    assertApproxEqual(cubic_spline(X, F, 0), 0, 1e-12);
    assertApproxEqual(cubic_spline(X, F, 1), 1, 1e-12);
    assertApproxEqual(cubic_spline(X, F, 2), 0, 1e-12);
    assertApproxEqual(
      cubic_spline(Object.freeze([0, 1, 3, 6]), Object.freeze([1, 3, 7, 13]), 2),
      5,
      1e-12
    );

    // Analytic segment-0 (1.5x - 0.5x^3) and segment-1 (1 - 1.5(x-1)^2 + 0.5(x-1)^3) extrapolation
    assertApproxEqual(cubic_spline(X, F, -0.5), -0.6875, 1e-12);
    assertApproxEqual(cubic_spline(X, F, 2.5), -0.6875, 1e-12);
  });

  test('handles n = 0, n = 1, and n = 2 exact linear interpolation', () => {
    assert.equal(Number.isNaN(cubic_spline([], [], 0)), true);
    assert.equal(cubic_spline([3], [7], 10), 7);

    const X2 = Object.freeze([2, 6]);
    const F2 = Object.freeze([5, 13]); // y = 2x + 1
    assertApproxEqual(cubic_spline(X2, F2, 2), 5, 1e-12);
    assertApproxEqual(cubic_spline(X2, F2, 4), 9, 1e-12);
    assertApproxEqual(cubic_spline(X2, F2, 6), 13, 1e-12);
    assertApproxEqual(cubic_spline(X2, F2, 0), 1, 1e-12);
    assertApproxEqual(cubic_spline(X2, F2, 8), 17, 1e-12);
  });

  test('enforces C0/C1/C2 continuity and natural boundaries on non-uniform knots', () => {
    const X = Object.freeze([0, 0.5, 2, 3.25, 5]);
    const F = Object.freeze([0, 1.5, -0.5, 2, 0.25]);
    const d = 0.05; // 3 * d = 0.15 < min interval 0.5; 4-point stencils are exact for cubics

    const evalS = (x) => cubic_spline(X, F, x);
    const d1Right = (x) =>
      (-11 * evalS(x) + 18 * evalS(x + d) - 9 * evalS(x + 2 * d) + 2 * evalS(x + 3 * d)) / (6 * d);
    const d1Left = (x) =>
      (11 * evalS(x) - 18 * evalS(x - d) + 9 * evalS(x - 2 * d) - 2 * evalS(x - 3 * d)) / (6 * d);
    const d2Right = (x) =>
      (2 * evalS(x) - 5 * evalS(x + d) + 4 * evalS(x + 2 * d) - evalS(x + 3 * d)) / (d * d);
    const d2Left = (x) =>
      (2 * evalS(x) - 5 * evalS(x - d) + 4 * evalS(x - 2 * d) - evalS(x - 3 * d)) / (d * d);

    // C0 knot reproduction
    for (let i = 0; i < X.length; i += 1) {
      assertApproxEqual(evalS(X[i]), F[i], 1e-12, `knot X[${i}] = ${X[i]}`);
    }

    // C1 and C2 continuity across every interior knot
    for (let i = 1; i < X.length - 1; i += 1) {
      assertApproxEqual(d1Left(X[i]), d1Right(X[i]), 1e-10, `C1 continuity at knot ${X[i]}`);
      assertApproxEqual(d2Left(X[i]), d2Right(X[i]), 1e-10, `C2 continuity at knot ${X[i]}`);
    }

    // Natural boundary conditions S''(X_0) = 0 and S''(X_{n-1}) = 0
    assertApproxEqual(d2Right(X[0]), 0, 1e-10, 'natural left boundary S"(X_0) = 0');
    assertApproxEqual(d2Left(X[X.length - 1]), 0, 1e-10, 'natural right boundary S"(X_{n-1}) = 0');
  });
});
