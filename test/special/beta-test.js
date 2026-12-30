'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const {
  jStat,
  assertApproxEqual,
  assertRelativeEqual,
} = require('../helpers.js');

function computeBt(x, a, b) {
  return Math.exp(
    jStat.gammaln(a + b) -
      jStat.gammaln(a) -
      jStat.gammaln(b) +
      a * Math.log(x) +
      b * Math.log(1 - x)
  );
}

describe('jStat.betafn and jStat.betaln', () => {
  test('compute reference values and satisfy symmetry B(x, y) = B(y, x)', () => {
    assert.equal(jStat.betafn(1, 1), 1);
    assertApproxEqual(jStat.betafn(2, 3), 1 / 12, 1e-12);
    // gammafn(0.5) rational approximation error (~2.8e-9) compounds in B(0.5, 0.5) = pi.
    assertApproxEqual(jStat.betafn(0.5, 0.5), Math.PI, 1e-7);

    for (const [x, y] of [
      [2, 5],
      [0.5, 3.5],
      [85, 86],
    ]) {
      assertApproxEqual(
        jStat.betafn(x, y),
        jStat.betafn(y, x),
        1e-11,
        `betafn symmetry (${x}, ${y})`
      );
      assertApproxEqual(
        jStat.betaln(x, y),
        jStat.betaln(y, x),
        1e-11,
        `betaln symmetry (${x}, ${y})`
      );
    }
  });

  test('betafn returns undefined for non-positive inputs', () => {
    for (const [x, y] of [
      [0, 1],
      [1, 0],
      [0, 0],
      [-1, 2],
      [2, -1],
    ]) {
      assert.strictEqual(
        jStat.betafn(x, y),
        undefined,
        `betafn(${x}, ${y})`
      );
    }
  });

  test('betafn uses the logarithmic branch above x + y > 170 and betaln stays finite on underflow', () => {
    assertRelativeEqual(jStat.betafn(170, 2), 1 / (170 * 171), 1e-10);
    assertRelativeEqual(
      jStat.betafn(100, 100),
      Math.exp(jStat.betaln(100, 100)),
      1e-12
    );
    assertRelativeEqual(
      jStat.betafn(85, 86),
      Math.exp(jStat.betaln(85, 86)),
      1e-12
    );

    for (const [x, y] of [
      [2, 3],
      [0.5, 2.5],
    ]) {
      assertApproxEqual(
        jStat.betaln(x, y),
        Math.log(jStat.betafn(x, y)),
        1e-7,
        `betaln(${x}, ${y}) vs ln(betafn)`
      );
    }

    assert.equal(jStat.betafn(1000, 1000), 0);
    const largeBetaln = jStat.betaln(1000, 1000);
    assert.ok(Number.isFinite(largeBetaln) && largeBetaln < 0);
  });
});

describe('jStat.betacf', () => {
  test('matches its documented continued-fraction relation to ibeta in both branches', () => {
    // betacf stops when |del - 1| < 3e-7.
    const tol = 1e-6;

    // Direct branch: x < (a + 1) / (a + b + 2)
    for (const [x, a, b] of [
      [0.2, 2, 3],
      [0.25, 0.5, 2.5],
      [0.1, 2, 5],
    ]) {
      assert.ok(x < (a + 1) / (a + b + 2));
      const viaCf = (computeBt(x, a, b) * jStat.betacf(x, a, b)) / a;
      assertApproxEqual(viaCf, jStat.ibeta(x, a, b), tol, `direct (${x}, ${a}, ${b})`);
    }

    // Symmetry branch: x >= (a + 1) / (a + b + 2)
    for (const [x, a, b] of [
      [0.8, 2, 3],
      [0.7, 5, 2],
      [0.9, 5, 2],
    ]) {
      assert.ok(x >= (a + 1) / (a + b + 2));
      const viaCf = 1 - (computeBt(x, a, b) * jStat.betacf(1 - x, b, a)) / b;
      assertApproxEqual(viaCf, jStat.ibeta(x, a, b), tol, `symmetry (${x}, ${a}, ${b})`);
    }
  });

  test('matches closed-form values at b = 1 and x = 0', () => {
    assert.equal(jStat.betacf(0, 2, 3), 1);
    for (const [x, a] of [
      [0.1, 2],
      [0.25, 3],
      [0.5, 5],
    ]) {
      assertApproxEqual(
        jStat.betacf(x, a, 1),
        1 / (1 - x),
        1e-6,
        `betacf(${x}, ${a}, 1)`
      );
    }
  });
});

describe('jStat.ibeta and jStat.ibetainv', () => {
  test('ibeta returns false outside [0, 1] and exact values at endpoints', () => {
    assert.strictEqual(jStat.ibeta(-0.1, 2, 3), false);
    assert.strictEqual(jStat.ibeta(1.1, 2, 3), false);
    assert.equal(jStat.ibeta(0, 2, 3), 0);
    assert.equal(jStat.ibeta(1, 2, 3), 1);
  });

  test('ibeta satisfies reflection symmetry and closed-form identities', () => {
    // Tolerance matched to betacf's 3e-7 relative stopping criterion.
    const tol = 1e-6;

    for (const [x, a, b] of [
      [0.3, 2, 5],
      [0.7, 5, 2],
      [0.25, 0.5, 2.5],
    ]) {
      assertApproxEqual(
        jStat.ibeta(x, a, b) + jStat.ibeta(1 - x, b, a),
        1,
        tol,
        `ibeta symmetry (${x}, ${a}, ${b})`
      );
    }

    assertApproxEqual(jStat.ibeta(0.5, 1, 1), 0.5, tol);
    for (const x of [0.2, 0.8]) {
      assertApproxEqual(jStat.ibeta(x, 3, 1), Math.pow(x, 3), tol);
      assertApproxEqual(jStat.ibeta(x, 1, 4), 1 - Math.pow(1 - x, 4), tol);
    }
    for (const x of [0.3, 0.7]) {
      const exact = 6 * x * x - 8 * x * x * x + 3 * x * x * x * x;
      assertApproxEqual(jStat.ibeta(x, 2, 3), exact, tol);
    }
    for (const x of [0.25, 0.5, 0.75]) {
      const exact = (2 / Math.PI) * Math.asin(Math.sqrt(x));
      assertApproxEqual(jStat.ibeta(x, 0.5, 0.5), exact, tol);
    }
  });

  test('ibetainv clamps out-of-range probabilities and inverts ibeta across parameter regimes', () => {
    assert.equal(jStat.ibetainv(0, 2, 3), 0);
    assert.equal(jStat.ibetainv(-0.1, 2, 3), 0);
    assert.equal(jStat.ibetainv(1, 2, 3), 1);
    assert.equal(jStat.ibetainv(1.2, 2, 3), 1);

    // Tolerance matched to betacf (3e-7) and ibetainv step limit (1e-8).
    const tol = 1e-6;
    const probs = [0.01, 0.1, 0.25, 0.5, 0.75, 0.9, 0.99];
    for (const [a, b] of [
      [0.5, 0.5],
      [0.5, 2],
      [2, 0.5],
      [1, 1],
      [2, 3],
      [5, 2],
      [10, 10],
    ]) {
      for (const p of probs) {
        const x = jStat.ibetainv(p, a, b);
        assert.ok(x >= 0 && x <= 1, `ibetainv(${p}, ${a}, ${b}) in [0, 1]`);
        assertApproxEqual(
          jStat.ibeta(x, a, b),
          p,
          tol,
          `ibeta(ibetainv(${p}, ${a}, ${b}), ${a}, ${b})`
        );
      }
    }
  });
});
