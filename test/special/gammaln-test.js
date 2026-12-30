'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const {
  jStat,
  assertApproxEqual,
  assertRelativeEqual,
} = require('../helpers.js');

describe('jStat.gammaln and jStat.loggam', () => {
  test('match integer factorials ln((n - 1)!) and half-integer values', () => {
    assert.equal(jStat.gammaln(1), 0);
    assertApproxEqual(jStat.gammaln(2), 0, 1e-12);
    assert.equal(jStat.loggam(1), 0);
    assert.equal(jStat.loggam(2), 0);

    const factorials = [1, 1, 2, 6, 24, 120, 720, 5040, 40320, 362880];
    for (let n = 3; n <= factorials.length; n += 1) {
      const expected = Math.log(factorials[n - 1]);
      assertApproxEqual(jStat.gammaln(n), expected, 1e-11, `gammaln(${n})`);
      assertApproxEqual(jStat.loggam(n), expected, 1e-11, `loggam(${n})`);
    }

    const sqrtPi = Math.sqrt(Math.PI);
    for (const [x, gammaVal] of [
      [0.5, sqrtPi],
      [1.5, 0.5 * sqrtPi],
      [2.5, 0.75 * sqrtPi],
    ]) {
      const expected = Math.log(gammaVal);
      assertApproxEqual(jStat.gammaln(x), expected, 1e-11, `gammaln(${x})`);
      assertApproxEqual(jStat.loggam(x), expected, 1e-11, `loggam(${x})`);
    }
  });

  test('satisfy the recurrence f(x + 1) = f(x) + ln(x) across shift and asymptotic branches', () => {
    for (const x of [0.25, 0.5, 1, 2.5, 6.5, 7, 7.5, 10, 50, 100]) {
      assertApproxEqual(
        jStat.gammaln(x + 1),
        jStat.gammaln(x) + Math.log(x),
        1e-11,
        `gammaln recurrence at x=${x}`
      );
      assertApproxEqual(
        jStat.loggam(x + 1),
        jStat.loggam(x) + Math.log(x),
        1e-11,
        `loggam recurrence at x=${x}`
      );
    }
  });

  test('agree with each other across x < 1, 1 <= x <= 7, and x > 7', () => {
    for (const x of [0.25, 0.5, 1, 1.5, 2, 2.5, 5, 7, 7.5, 10]) {
      assertApproxEqual(
        jStat.gammaln(x),
        jStat.loggam(x),
        1e-11,
        `gammaln vs loggam at x=${x}`
      );
    }

    for (const x of [25, 50, 100]) {
      assertRelativeEqual(
        jStat.gammaln(x),
        jStat.loggam(x),
        1e-11,
        `gammaln vs loggam at x=${x}`
      );
    }
  });
});

describe('jStat.gammapinv', () => {
  test('inverts lowRegGamma for a below, at, and above 1', () => {
    // gammapinv stops Halley refinement at EPS = 1e-8.
    const tol = 1e-7;
    const probs = [0.01, 0.1, 0.25, 0.5, 0.75, 0.9, 0.99];
    for (const a of [0.25, 0.5, 1, 2.5, 5, 20]) {
      for (const p of probs) {
        const x = jStat.gammapinv(p, a);
        assert.ok(Number.isFinite(x) && x > 0, `gammapinv(${p}, ${a}) > 0`);
        assertApproxEqual(
          jStat.lowRegGamma(a, x),
          p,
          tol,
          `lowRegGamma(${a}, gammapinv(${p}, ${a}))`
        );
      }
    }
  });

  test('matches exact exponential inverse -ln(1 - p) when a = 1', () => {
    const tol = 1e-7;
    for (const p of [0.01, 0.1, 0.25, 0.5, 0.75, 0.9, 0.99]) {
      assertApproxEqual(
        jStat.gammapinv(p, 1),
        -Math.log(1 - p),
        tol,
        `gammapinv(${p}, 1)`
      );
    }
  });

  test('clamps boundary probabilities p <= 0 and p >= 1', () => {
    assert.equal(jStat.gammapinv(0, 2), 0);
    assert.equal(jStat.gammapinv(-0.1, 2), 0);
    assert.equal(jStat.gammapinv(1, 0.5), 100);
    assert.equal(jStat.gammapinv(1, 2), 2 + 100 * Math.sqrt(2));
    assert.equal(jStat.gammapinv(1.5, 5), 5 + 100 * Math.sqrt(5));
  });
});
