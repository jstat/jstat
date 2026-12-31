'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, assertApproxEqual, assertRelativeEqual } = require('../helpers.js');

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

describe('jStat.uppRegGamma', () => {
  test('matches #182 extreme upper-tail checkpoint without cancellation', () => {
    assertRelativeEqual(
      jStat.uppRegGamma(2, 161.1336015828745 / 2),
      8.352114133839945e-34,
      1e-13,
      'Q(2, 161.1336015828745 / 2)'
    );
  });

  test('satisfies lowRegGamma(a, x) + uppRegGamma(a, x) = 1 across series, boundary, and CF branches', () => {
    for (const a of [0.5, 1, 2, 5, 10]) {
      for (const x of [0.25, a, a + 1, a + 5]) {
        assertApproxEqual(
          jStat.lowRegGamma(a, x) + jStat.uppRegGamma(a, x),
          1,
          1e-12,
          `P(${a}, ${x}) + Q(${a}, ${x})`
        );
      }
    }
  });

  test('matches exact closed forms across series (x < a + 1) and continued-fraction (x >= a + 1) branches', () => {
    // a = 1: Q(1, x) = exp(-x); branch threshold at x = 2
    for (const x of [0.5, 1, 1.99, 2, 2.01, 5, 10]) {
      assertApproxEqual(jStat.uppRegGamma(1, x), Math.exp(-x), 1e-12, `Q(1, ${x})`);
    }

    // a = 2: Q(2, x) = (1 + x) * exp(-x); branch threshold at x = 3
    for (const x of [0.5, 2, 3, 5, 10]) {
      assertApproxEqual(jStat.uppRegGamma(2, x), (1 + x) * Math.exp(-x), 1e-12, `Q(2, ${x})`);
    }

    // a = 0.5: Q(0.5, x) = erfc(sqrt(x)); branch threshold at x = 1.5
    for (const x of [0.25, 1, 1.5, 2, 4]) {
      assertApproxEqual(
        jStat.uppRegGamma(0.5, x),
        jStat.erfc(Math.sqrt(x)),
        1e-10,
        `Q(0.5, ${x})`
      );
    }
  });

  test('enforces zero, infinity, and invalid-domain NaN boundaries', () => {
    for (const a of [0.5, 1, 2, 172]) {
      assert.equal(jStat.uppRegGamma(a, 0), 1, `uppRegGamma(${a}, 0)`);
      assert.equal(jStat.uppRegGamma(a, Infinity), 0, `uppRegGamma(${a}, Infinity)`);
    }

    for (const [a, x] of [
      [2, -1],
      [0.5, -0.01],
      [0, 1],
      [-1, 1],
      [0, 0],
      [-2, -1],
      [NaN, 1],
      [1, NaN],
      [NaN, 0],
      [Infinity, 0],
      [Infinity, 1],
      [Infinity, Infinity],
      [-Infinity, 1],
      [1, -Infinity],
    ]) {
      assert.ok(
        Number.isNaN(jStat.uppRegGamma(a, x)),
        `expected NaN for uppRegGamma(${a}, ${x})`
      );
    }
  });
});
