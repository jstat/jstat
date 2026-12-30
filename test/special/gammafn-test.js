'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const {
  jStat,
  assertApproxEqual,
  assertRelativeEqual,
} = require('../helpers.js');

describe('jStat.gammafn', () => {
  // Checked against Mathematica Gamma[a]
  test('matches Mathematica reference values and overflow threshold', () => {
    const tol = 1e-6;
    assertApproxEqual(jStat.gammafn(0.00001), 99999.422794, tol);
    assertApproxEqual(jStat.gammafn(0.2), 4.590843, tol);
    assert.equal(jStat.gammafn(10), 362880);
    assert.equal(jStat.gammafn(171.6243769536076), Infinity);
  });

  test('matches integer factorials Gamma(n) = (n - 1)! for n = 1..10', () => {
    const factorials = [1, 1, 2, 6, 24, 120, 720, 5040, 40320, 362880];
    for (let n = 1; n <= factorials.length; n += 1) {
      assert.equal(jStat.gammafn(n), factorials[n - 1], `gammafn(${n})`);
    }
  });

  test('matches exact half-integer values (positive and negative)', () => {
    // Rational Chebyshev approximation in 1.x has ~2.8e-9 relative error on half-integers.
    const tol = 1e-7;
    const sqrtPi = Math.sqrt(Math.PI);
    assertApproxEqual(jStat.gammafn(0.5), sqrtPi, tol);
    assertApproxEqual(jStat.gammafn(1.5), 0.5 * sqrtPi, tol);
    assertApproxEqual(jStat.gammafn(2.5), 0.75 * sqrtPi, tol);
    assertApproxEqual(jStat.gammafn(-0.5), -2 * sqrtPi, tol);
    assertApproxEqual(jStat.gammafn(-1.5), (4 / 3) * sqrtPi, tol);
  });

  test('satisfies the recurrence Gamma(x + 1) = x * Gamma(x) away from poles', () => {
    for (const x of [0.25, 0.5, 1.3, 4.7, 10.5]) {
      assertRelativeEqual(
        jStat.gammafn(x + 1),
        x * jStat.gammafn(x),
        1e-12,
        `positive recurrence at x=${x}`
      );
    }

    // Negative non-integers exercise the reflection branch; avoid integer poles 0, -1, -2, ...
    for (const x of [-0.5, -1.5, -2.3]) {
      assertRelativeEqual(
        jStat.gammafn(x + 1),
        x * jStat.gammafn(x),
        1e-7,
        `negative recurrence at x=${x}`
      );
    }
  });

  test('stays finite below the overflow boundary and overflows to Infinity at/above it', () => {
    assert.ok(Number.isFinite(jStat.gammafn(171.6)));
    assert.ok(jStat.gammafn(171.6) > 0);
    assert.equal(jStat.gammafn(171.6243769536076), Infinity);
    assert.equal(jStat.gammafn(172), Infinity);
  });
});
