'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, assertApproxEqual } = require('../helpers.js');

describe('jStat.gammap', () => {
  // Checked against Mathematica Gamma[a, 0, x]
  // Also checked against R's gammainc(x, a) via the pracma library ('lowinc')
  test('matches Mathematica and R pracma reference values', () => {
    const tol = 1e-6;
    assertApproxEqual(jStat.gammap(5, 5), 13.4281611, tol);
    assertApproxEqual(jStat.gammap(5, 4), 8.90791355, tol);
    assertApproxEqual(jStat.gammap(5, 7), 19.8482014, tol);
  });

  test('matches analytical closed forms for integer shape parameters', () => {
    const tol = 1e-10;
    assertApproxEqual(jStat.gammap(1, 2), 1 - Math.exp(-2), tol);
    assertApproxEqual(jStat.gammap(2, 3), 1 - 4 * Math.exp(-3), tol);
    assertApproxEqual(
      jStat.gammap(3, 4),
      2 * (1 - (1 + 4 + 8) * Math.exp(-4)),
      tol
    );
  });

  test('agrees with lowRegGamma(a, x) * gammafn(a)', () => {
    const tol = 1e-10;
    for (const [a, x] of [
      [0.5, 1],
      [1.5, 2],
      [4, 5],
      [5, 7],
    ]) {
      assertApproxEqual(
        jStat.gammap(a, x),
        jStat.lowRegGamma(a, x) * jStat.gammafn(a),
        tol,
        `gammap(${a}, ${x})`
      );
    }
  });

  test('returns 0 at x = 0 for positive a and NaN outside its domain', () => {
    assert.equal(jStat.gammap(2, 0), 0);
    assert.ok(Number.isNaN(jStat.gammap(2, -1)));
    assert.ok(Number.isNaN(jStat.gammap(0, 1)));
    assert.ok(Number.isNaN(jStat.gammap(-1, 1)));
  });
});
