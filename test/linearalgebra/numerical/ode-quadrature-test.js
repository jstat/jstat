'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, assertApproxEqual } = require('../../helpers.js');

describe('jStat.rungekutta', () => {
  test('solves u\'(t) = -2*t*u for orders 2 and 4 with smaller error for order 4', () => {
    const f = (t, u) => -2 * t * u;
    const h = 0.0625;
    const p = 0.9375; // while (t <= p) terminates after stepping to p + h = 1.0
    const exact = Math.exp(-1);

    const rk2 = jStat.rungekutta(f, h, p, 0, 1, 2);
    const rk4 = jStat.rungekutta(f, h, p, 0, 1, 4);
    const err2 = Math.abs(rk2 - exact);
    const err4 = Math.abs(rk4 - exact);

    assertApproxEqual(rk2, exact, 1e-3, 'RK2 approximation at p + h = 1');
    assertApproxEqual(rk4, exact, 1e-5, 'RK4 approximation at p + h = 1');
    assert.ok(err4 < err2, `expected RK4 error (${err4}) to be smaller than RK2 error (${err2})`);
  });

  test('returns the value at p + h on an exact binary step for u\'(t) = u', () => {
    const f = (_t, u) => u;
    const h = 0.125;
    const p = 1; // stops at p + h = 1.125
    const exact = Math.exp(p + h);

    const rk2 = jStat.rungekutta(f, h, p, 0, 1, 2);
    const rk4 = jStat.rungekutta(f, h, p, 0, 1, 4);
    const err2 = Math.abs(rk2 - exact);
    const err4 = Math.abs(rk4 - exact);

    assertApproxEqual(rk2, exact, 1.5e-2, 'RK2 approximation at p + h = 1.125');
    assertApproxEqual(rk4, exact, 1e-5, 'RK4 approximation at p + h = 1.125');
    assert.ok(err4 < err2, `expected RK4 error (${err4}) to be smaller than RK2 error (${err2})`);
  });
});

describe('jStat.simpson', () => {
  test('integrates a cubic polynomial exactly on a binary-exact grid with even intervals', () => {
    const poly3 = (x) => 3 * x * x * x - 2 * x * x + 5 * x - 1;
    const exact = 44 / 3;
    const result = jStat.simpson(poly3, 0, 2, 2);
    assertApproxEqual(result, exact, 1e-12);
  });

  test('accurately integrates a smooth function exp(x) on [0, 1]', () => {
    const exact = Math.E - 1;
    const result = jStat.simpson(Math.exp, 0, 1, 16);
    assertApproxEqual(result, exact, 1e-6);
  });
});

describe('jStat.romberg', () => {
  test('integrates degree-3 and degree-5 polynomials exactly and returns a 1-element array', () => {
    const poly3 = (x) => 3 * x * x * x - 2 * x * x + 5 * x - 1;
    const res3 = jStat.romberg(poly3, 0, 2, 4);
    assert.ok(Array.isArray(res3) && res3.length === 1);
    assertApproxEqual(res3[0], 44 / 3, 1e-12);

    const poly5 = (x) => x ** 5 - 2 * x ** 4 + 3 * x * x - 1;
    const res5 = jStat.romberg(poly5, 0, 2, 6);
    assert.ok(Array.isArray(res5) && res5.length === 1);
    assertApproxEqual(res5[0], 58 / 15, 1e-12);
  });

  test('accurately integrates a smooth function exp(x) on [0, 1]', () => {
    const res = jStat.romberg(Math.exp, 0, 1, 8);
    assert.ok(Array.isArray(res) && res.length === 1);
    assertApproxEqual(res[0], Math.E - 1, 1e-8);
  });
});

describe('jStat.richardson', () => {
  const step = 0.0625; // 1/16, exact in binary floating point
  const grid = Array.from({ length: 33 }, (_, k) => k * step); // [0, 2]

  test('computes the exact second derivative of a degree-4 polynomial as a 1-element array', () => {
    // f(x) = x^4 - 3x^2 + 2x + 5 => f''(x) = 12x^2 - 6 => f''(1) = 6
    const values = grid.map((x) => x ** 4 - 3 * x * x + 2 * x + 5);
    const res = jStat.richardson(grid, values, 1, 0.25);

    assert.ok(Array.isArray(res) && res.length === 1);
    assertApproxEqual(res[0], 6, 1e-11);
  });

  test('accurately computes the second derivative of tabulated exp(x) at x = 1', () => {
    const values = grid.map((x) => Math.exp(x));
    const res = jStat.richardson(grid, values, 1, 0.25);

    assert.ok(Array.isArray(res) && res.length === 1);
    assertApproxEqual(res[0], Math.E, 1e-8);
  });
});
