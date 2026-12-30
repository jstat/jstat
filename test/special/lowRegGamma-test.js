'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, assertApproxEqual } = require('../helpers.js');

describe('jStat.lowRegGamma', () => {
  // Checked against Mathematica Gamma[a, 0, x] / Gamma[a]
  // Also checked against R's pracma::gammainc(x, a) ('reginc')
  test('matches Mathematica and R pracma reference values', () => {
    const tol = 1e-6;
    assertApproxEqual(jStat.lowRegGamma(5, 5), 0.5595067, tol);
    assertApproxEqual(jStat.lowRegGamma(4, 5), 0.7349741, tol);
    assertApproxEqual(jStat.lowRegGamma(11, 10), 0.4169602, tol);
  });

  test('matches exact closed forms across series (x < a + 1) and continued-fraction (x >= a + 1) branches', () => {
    const tol = 1e-10;

    // a = 1: P(1, x) = 1 - exp(-x); branch threshold at x = 2
    for (const x of [0.5, 1, 1.99, 2, 2.01, 5, 10]) {
      assertApproxEqual(
        jStat.lowRegGamma(1, x),
        1 - Math.exp(-x),
        tol,
        `P(1, ${x})`
      );
    }

    // a = 2: P(2, x) = 1 - (1 + x) * exp(-x); branch threshold at x = 3
    for (const x of [0.5, 2, 3, 5, 10]) {
      assertApproxEqual(
        jStat.lowRegGamma(2, x),
        1 - (1 + x) * Math.exp(-x),
        tol,
        `P(2, ${x})`
      );
    }

    // a = 0.5: P(0.5, x) = erf(sqrt(x)); branch threshold at x = 1.5
    for (const x of [0.25, 1, 1.5, 2, 4]) {
      assertApproxEqual(
        jStat.lowRegGamma(0.5, x),
        jStat.erf(Math.sqrt(x)),
        tol,
        `P(0.5, ${x})`
      );
    }
  });

  test('is continuous and increasing across the series/continued-fraction boundary x = a + 1', () => {
    const delta = 1e-6;
    for (const a of [0.5, 1, 2, 5, 10]) {
      const below = jStat.lowRegGamma(a, a + 1 - delta);
      const atBoundary = jStat.lowRegGamma(a, a + 1);
      const above = jStat.lowRegGamma(a, a + 1 + delta);
      assert.ok(below < atBoundary, `below < atBoundary for a=${a}`);
      assert.ok(atBoundary < above, `atBoundary < above for a=${a}`);
      assert.ok(
        Math.abs(atBoundary - below) < 1e-5,
        `continuity jump at a=${a}`
      );
    }
  });

  test('returns 0 at x = 0 for a > 0 and NaN for x < 0 or a <= 0', () => {
    for (const a of [0.5, 1, 2]) {
      assert.equal(jStat.lowRegGamma(a, 0), 0, `lowRegGamma(${a}, 0)`);
    }

    for (const [a, x] of [
      [2, -1],
      [0.5, -0.01],
      [0, 1],
      [-1, 1],
      [0, 0],
      [-2, -1],
    ]) {
      assert.ok(
        Number.isNaN(jStat.lowRegGamma(a, x)),
        `expected NaN for lowRegGamma(${a}, ${x})`
      );
    }
  });
});
