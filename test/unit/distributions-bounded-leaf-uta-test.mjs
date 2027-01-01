import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { after, describe, test } from 'node:test';
import {
  arcsine,
  triangular,
  uniform,
} from '../../src/core/distributions/continuous-bounded/uniform-triangular-arcsine.ts';

const require = createRequire(import.meta.url);
const { jStat, withOracleSeededRandom } = require('../fixtures/oracle-1.9.6.js');
const { EXPECTED_DISTRIBUTION_STATIC_METHODS } = require('../compat/api-surface-data.js');
const { assertApproxEqual, assertRelativeEqual, createSeededRandom } = require('../helpers.js');
const { evaluateV2Spec } = require('../helpers-gate.js');
const distributionSpecs = require('../v2-fixes/expectations/distributions.js');

const TOL = 1e-7;
const TIGHT_TOL = 1e-12;
const UTA_V2_SPEC_IDS = ['V2-DIST-UNIFORM-MODE', 'V2-DIST-UNIFORM-MEDIAN', 'V2-DIST-ARCSINE-MODE'];

const ORIG_MATH_RANDOM = Math.random;
const ORIG_JSTAT_RANDOM = jStat._random_fn;

after(() => {
  assert.strictEqual(Math.random, ORIG_MATH_RANDOM, 'Math.random must be restored');
  assert.strictEqual(jStat._random_fn, ORIG_JSTAT_RANDOM, 'jStat._random_fn must be restored');
});

function compareLex(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

async function withPoisonedMathRandom(fn) {
  const saved = Math.random;
  Math.random = () => {
    throw new Error('Math.random must never be invoked by pure-core distributions');
  };
  try {
    return await fn();
  } finally {
    Math.random = saved;
  }
}

describe('bounded-family leaf shard: uniform-triangular-arcsine exports & inventory', () => {
  test('matches exact static method inventories (including sf and logpdf) and function arities', () => {
    assert.deepStrictEqual(
      Object.keys(uniform).sort(compareLex),
      EXPECTED_DISTRIBUTION_STATIC_METHODS.uniform
    );
    assert.deepStrictEqual(
      Object.keys(triangular).sort(compareLex),
      EXPECTED_DISTRIBUTION_STATIC_METHODS.triangular
    );
    assert.deepStrictEqual(
      Object.keys(arcsine).sort(compareLex),
      EXPECTED_DISTRIBUTION_STATIC_METHODS.arcsine
    );

    assert.strictEqual(triangular.mode.length, 3);
    assert.strictEqual(arcsine.mode.length, 0);

    for (const ns of [uniform, triangular, arcsine]) {
      for (const key of Object.keys(ns)) {
        assert.strictEqual(typeof ns[key], 'function', `${key} must be a function`);
      }
    }
  });
});

describe('pure-core uniform distribution', () => {
  test('pdf, cdf, and inv match references, support boundaries, and round-trips', () => {
    assertApproxEqual(uniform.pdf(10.5, 10, 11), 1.0, TIGHT_TOL);
    assertApproxEqual(uniform.pdf(6, 0, 10), 0.1, TIGHT_TOL);
    assert.strictEqual(uniform.pdf(-0.1, 0, 10), 0);
    assertApproxEqual(uniform.pdf(0, 0, 10), 0.1, TIGHT_TOL);
    assertApproxEqual(uniform.pdf(10, 0, 10), 0.1, TIGHT_TOL);
    assert.strictEqual(uniform.pdf(10.1, 0, 10), 0);
    assertApproxEqual(uniform.pdf(-2, -4, 0), 0.25, TIGHT_TOL);
    assert.strictEqual(uniform.pdf(-5, -4, 0), 0);
    assert.strictEqual(uniform.pdf(1, -4, 0), 0);

    assertApproxEqual(uniform.cdf(7, 0, 10), 0.7, TIGHT_TOL);
    assertApproxEqual(uniform.cdf(10.5, 10, 11), 0.5, TIGHT_TOL);
    assert.strictEqual(uniform.cdf(-1, 0, 10), 0);
    assert.strictEqual(uniform.cdf(0, 0, 10), 0);
    assert.strictEqual(uniform.cdf(10, 0, 10), 1);
    assert.strictEqual(uniform.cdf(12, 0, 10), 1);
    assertApproxEqual(uniform.cdf(-2, -4, 0), 0.5, TIGHT_TOL);

    assertApproxEqual(uniform.inv(0.5, 10, 11), 10.5, TIGHT_TOL);
    assertApproxEqual(uniform.inv(0.7, 0, 10), 7.0, TIGHT_TOL);
    assert.strictEqual(uniform.inv(0, -3, 5), -3);
    assert.strictEqual(uniform.inv(1, -3, 5), 5);

    const intervals = [
      [0, 10],
      [10, 11],
      [-4, 0],
      [-3, 5],
    ];
    const probs = [0, 0.1, 0.25, 0.5, 0.75, 0.9, 1];
    for (const [a, b] of intervals) {
      for (const p of probs) {
        const x = uniform.inv(p, a, b);
        assertApproxEqual(uniform.cdf(x, a, b), p, TIGHT_TOL, `uniform(${a}, ${b}) at p=${p}`);
      }
    }
  });

  test('moments implement AC-04/AC-10 fixes for mode and median alongside mean and variance', () => {
    assert.strictEqual(uniform.mean(0, 10), 5);
    assert.strictEqual(uniform.mean(-3, 5), 1);
    assert.strictEqual(uniform.mean(10, 11), 10.5);

    assertApproxEqual(uniform.median(2, 6), 4, TIGHT_TOL);
    assertApproxEqual(uniform.median(0, 10), 5, TIGHT_TOL);
    assertApproxEqual(uniform.median(-3, 5), 1, TIGHT_TOL);

    assertApproxEqual(uniform.mode(2, 6), 4, TIGHT_TOL);
    assertApproxEqual(uniform.mode(0, 10), 5, TIGHT_TOL);
    assertApproxEqual(uniform.mode(-3, 5), 1, TIGHT_TOL);

    assert.strictEqual(uniform.variance(0, 12), 12);
    assertApproxEqual(uniform.variance(10, 11), 1 / 12, TIGHT_TOL);
    assertApproxEqual(uniform.variance(-3, 5), 64 / 12, TIGHT_TOL);
  });

  test('sf and logpdf preserve cancellation-free tails, exact +0 on unit width, and invalid guards', async () => {
    await withPoisonedMathRandom(() => {
      assert.strictEqual(uniform.sf(-1, 0, 10), 1);
      assert.strictEqual(uniform.sf(-Infinity, 0, 10), 1);
      assert.strictEqual(uniform.sf(0, 0, 10), 1);
      assert.strictEqual(uniform.sf(10, 0, 10), 0);
      assert.strictEqual(uniform.sf(12, 0, 10), 0);
      assert.strictEqual(uniform.sf(Infinity, 0, 10), 0);

      // Exact dyadic upper tail where 1 - uniform.cdf suffers ~12.5% cancellation error.
      const xTail = 3 - Math.pow(2, -50);
      const exactTail = Math.pow(2, -50) / 3;
      assertRelativeEqual(uniform.sf(xTail, 0, 3), exactTail, TIGHT_TOL);

      for (const [a, b] of [
        [0, 1],
        [0, 10],
        [-4, 2],
      ]) {
        for (const frac of [0.1, 0.25, 0.5, 0.75, 0.9]) {
          const x = a + frac * (b - a);
          assertApproxEqual(uniform.cdf(x, a, b) + uniform.sf(x, a, b), 1, TIGHT_TOL);
          assertRelativeEqual(Math.exp(uniform.logpdf(x, a, b)), uniform.pdf(x, a, b), TIGHT_TOL);
        }
      }

      assert.strictEqual(Object.is(uniform.logpdf(0.5, 0, 1), 0), true);
      assert.strictEqual(Object.is(uniform.logpdf(0, 0, 1), 0), true);
      assert.strictEqual(Object.is(uniform.logpdf(1, 0, 1), 0), true);
      assertApproxEqual(uniform.logpdf(5, 0, 10), -Math.log(10), TIGHT_TOL);
      assert.strictEqual(uniform.logpdf(-0.1, 0, 10), -Infinity);
      assert.strictEqual(uniform.logpdf(10.1, 0, 10), -Infinity);
      assert.strictEqual(uniform.logpdf(-Infinity, 0, 10), -Infinity);
      assert.strictEqual(uniform.logpdf(Infinity, 0, 10), -Infinity);

      for (const args of [
        [0.5, 2, 2],
        [0.5, 5, 2],
        [0.5, NaN, 2],
        [0.5, 0, NaN],
        [NaN, 0, 1],
        [-10, 5, 2],
      ]) {
        assert.ok(Number.isNaN(uniform.sf(...args)), `uniform.sf(${args.join(', ')})`);
        assert.ok(Number.isNaN(uniform.logpdf(...args)), `uniform.logpdf(${args.join(', ')})`);
      }
    });
  });
});

describe('pure-core triangular distribution', () => {
  test('pdf matches R mc2d references across interior, degenerate, and invalid shapes', () => {
    // a < c < b
    assertApproxEqual(triangular.pdf(0.5, 1, 11, 5), 0, TOL);
    assertApproxEqual(triangular.pdf(1, 1, 11, 5), 0, TOL);
    assertApproxEqual(triangular.pdf(2.5, 1, 11, 5), 0.075, TOL);
    assertApproxEqual(triangular.pdf(5, 1, 11, 5), 0.2, TOL);
    assertApproxEqual(triangular.pdf(6.5, 1, 11, 5), 0.15, TOL);
    assertApproxEqual(triangular.pdf(11, 1, 11, 5), 0, TOL);
    assertApproxEqual(triangular.pdf(20, 1, 11, 5), 0, TOL);

    // a = c < b
    assertApproxEqual(triangular.pdf(-20, -5, 5, -5), 0, TOL);
    assertApproxEqual(triangular.pdf(-5, -5, 5, -5), 0.2, TOL);
    assertApproxEqual(triangular.pdf(-2.5, -5, 5, -5), 0.15, TOL);
    assertApproxEqual(triangular.pdf(5, -5, 5, -5), 0, TOL);
    assertApproxEqual(triangular.pdf(10, -5, 5, -5), 0, TOL);

    // a < c = b
    assertApproxEqual(triangular.pdf(-10, 0, 8, 8), 0, TOL);
    assertApproxEqual(triangular.pdf(0, 0, 8, 8), 0, TOL);
    assertApproxEqual(triangular.pdf(4, 0, 8, 8), 0.125, TOL);
    assertApproxEqual(triangular.pdf(8, 0, 8, 8), 0.25, TOL);
    assertApproxEqual(triangular.pdf(12, 0, 8, 8), 0, TOL);

    // Invalid params: c < a, c > b, a === b, b < a
    assert.ok(Number.isNaN(triangular.pdf(7, 5, 10, 4)));
    assert.ok(Number.isNaN(triangular.pdf(30, 23, 47, 50)));
    assert.ok(Number.isNaN(triangular.pdf(-10, -10, -10, -10)));
    assert.ok(Number.isNaN(triangular.pdf(3, 5, 2, 3)));
  });

  test('cdf and inv match R mc2d references, invalid guards, and cdf(inv(p)) round-trips', () => {
    // a < c < b
    assertApproxEqual(triangular.cdf(0, 1, 11, 5), 0, TOL);
    assertApproxEqual(triangular.cdf(1, 1, 11, 5), 0, TOL);
    assertApproxEqual(triangular.cdf(3, 1, 11, 5), 0.1, TOL);
    assertApproxEqual(triangular.cdf(5, 1, 11, 5), 0.4, TOL);
    assertApproxEqual(triangular.cdf(7, 1, 11, 5), 0.7333333333, TOL);
    assertApproxEqual(triangular.cdf(11, 1, 11, 5), 1, TOL);
    assertApproxEqual(triangular.cdf(13, 1, 11, 5), 1, TOL);

    // a = c < b
    assertApproxEqual(triangular.cdf(-10, -5, 5, -5), 0, TOL);
    assertApproxEqual(triangular.cdf(-5, -5, 5, -5), 0, TOL);
    assertApproxEqual(triangular.cdf(0, -5, 5, -5), 0.75, TOL);
    assertApproxEqual(triangular.cdf(5, -5, 5, -5), 1, TOL);
    assertApproxEqual(triangular.cdf(10, -5, 5, -5), 1, TOL);

    // a < c = b
    assertApproxEqual(triangular.cdf(-1, 0, 8, 8), 0, TOL);
    assertApproxEqual(triangular.cdf(0, 0, 8, 8), 0, TOL);
    assertApproxEqual(triangular.cdf(4, 0, 8, 8), 0.25, TOL);
    assertApproxEqual(triangular.cdf(8, 0, 8, 8), 1, TOL);
    assertApproxEqual(triangular.cdf(10, 0, 8, 8), 1, TOL);

    assert.ok(Number.isNaN(triangular.cdf(6, 5, 10, 4)));
    assert.ok(Number.isNaN(triangular.cdf(30, 23, 47, 50)));
    assert.ok(Number.isNaN(triangular.cdf(-10, -10, -10, -10)));
    assert.ok(Number.isNaN(triangular.cdf(3, 5, 2, 3)));

    assertApproxEqual(triangular.inv(0, 1, 11, 5), 1, TOL);
    assertApproxEqual(triangular.inv(0.25, 1, 11, 5), 4.16227766, TOL);
    assertApproxEqual(triangular.inv(0.5, 1, 11, 5), 5.522774425, TOL);
    assertApproxEqual(triangular.inv(0.75, 1, 11, 5), 7.127016654, TOL);
    assertApproxEqual(triangular.inv(1, 1, 11, 5), 11, TOL);
    assertApproxEqual(triangular.inv(0, -5, 5, -5), -5, TOL);
    assertApproxEqual(triangular.inv(0.5, -5, 5, -5), -2.071067812, TOL);
    assertApproxEqual(triangular.inv(1, -5, 5, -5), 5, TOL);
    assertApproxEqual(triangular.inv(0, 0, 8, 8), 0, TOL);
    assertApproxEqual(triangular.inv(0.5, 0, 8, 8), 5.656854249, TOL);
    assertApproxEqual(triangular.inv(1, 0, 8, 8), 8, TOL);

    for (const p of [0, 0.5, 1]) {
      assert.ok(Number.isNaN(triangular.inv(p, 5, 10, 4)));
      assert.ok(Number.isNaN(triangular.inv(p, 23, 47, 50)));
      assert.ok(Number.isNaN(triangular.inv(p, -10, -10, -10)));
      assert.ok(Number.isNaN(triangular.inv(p, 5, 2, 3)));
    }

    const shapes = [
      [1, 11, 5],
      [-5, 5, -5],
      [0, 8, 8],
    ];
    const probs = [0, 0.1, 0.25, 0.4, 0.5, 0.75, 0.9, 1];
    for (const [a, b, c] of shapes) {
      for (const p of probs) {
        const x = triangular.inv(p, a, b, c);
        assertApproxEqual(
          triangular.cdf(x, a, b, c),
          p,
          TOL,
          `triangular(${a}, ${b}, ${c}) at p=${p}`
        );
      }
    }
  });

  test('moments match closed forms across all median branches and NaN inputs', () => {
    assertApproxEqual(triangular.mean(1, 11, 5), 17 / 3, TIGHT_TOL);
    assertApproxEqual(triangular.mean(-5, 5, -5), -5 / 3, TIGHT_TOL);
    assertApproxEqual(triangular.mean(0, 8, 8), 16 / 3, TIGHT_TOL);

    const medianCases = [
      [1, 11, 5, 11 - Math.sqrt(30)],
      [1, 11, 7, 1 + Math.sqrt(30)],
      [-2, 6, 2, 2],
      [-5, 5, -5, 5 - Math.sqrt(50)],
      [0, 8, 8, Math.sqrt(32)],
    ];
    for (const [a, b, c, expected] of medianCases) {
      const med = triangular.median(a, b, c);
      assertApproxEqual(med, expected, TIGHT_TOL, `median(${a}, ${b}, ${c})`);
      assertApproxEqual(med, triangular.inv(0.5, a, b, c), TIGHT_TOL);
    }
    assert.ok(Number.isNaN(triangular.median(NaN, 11, 5)));
    assert.ok(Number.isNaN(triangular.median(1, NaN, 5)));
    assert.ok(Number.isNaN(triangular.median(1, 11, NaN)));

    assert.strictEqual(triangular.mode(1, 11, 5), 5);
    assert.strictEqual(triangular.mode(-5, 5, -5), -5);
    assert.strictEqual(triangular.mode(0, 8, 8), 8);

    assertApproxEqual(triangular.variance(1, 11, 5), 76 / 18, TIGHT_TOL);
    assertApproxEqual(triangular.variance(-5, 5, -5), 100 / 18, TIGHT_TOL);
    assertApproxEqual(triangular.variance(0, 8, 8), 64 / 18, TIGHT_TOL);

    // Translation invariance under large offsets (avoids catastrophic cancellation)
    const baseVar = triangular.variance(0, 10, 5);
    assertApproxEqual(baseVar, 25 / 6, TIGHT_TOL);
    assertApproxEqual(triangular.variance(1700000000, 1700000010, 1700000005), baseVar, TIGHT_TOL);

    const largeVar = triangular.variance(0, 2e154, 1e154);
    assert.strictEqual(Number.isFinite(largeVar), true);
    assertApproxEqual(largeVar / 1e308, 1 / 6, TIGHT_TOL);

    const shiftedVar = triangular.variance(1e10, 1e10 + 2, 1e10 + 1);
    assert.strictEqual(shiftedVar, triangular.variance(0, 2, 1));
    assertApproxEqual(shiftedVar, 1 / 6, TIGHT_TOL);
  });

  test('sf and logpdf handle scale extremes (FA-d41c80d84520), tails, degenerate modes, and invalid guards', async () => {
    await withPoisonedMathRandom(() => {
      // Binding regression FA-d41c80d84520: tiny and huge scales avoid 0/0 and Inf/Inf NaN.
      assert.strictEqual(triangular.sf(5e-201, 0, 1e-200, 5e-201), 0.5);
      assert.strictEqual(triangular.sf(5e200, 0, 1e201, 5e200), 0.5);
      assertApproxEqual(triangular.sf(2.5e-201, 0, 1e-200, 5e-201), 0.875, TIGHT_TOL);

      // CR2 regression: endpoint mode c = b preserves small upper tail without 1 - x^2 cancellation.
      const endpointModeSf = triangular.sf(-1e-18, -1, 0, 0);
      assert.ok(Number.isFinite(endpointModeSf) && endpointModeSf > 0);
      assertRelativeEqual(endpointModeSf, 2e-18, TIGHT_TOL);

      // Exact dyadic upper tail where 1 - triangular.cdf cancels to 0.
      const xTail = 8 - Math.pow(2, -30);
      assert.strictEqual(1 - triangular.cdf(xTail, 0, 8, 4), 0);
      assertRelativeEqual(triangular.sf(xTail, 0, 8, 4), Math.pow(2, -65), TIGHT_TOL);

      for (const [a, b, c] of [
        [1, 11, 5],
        [-5, 5, -5],
        [0, 8, 8],
      ]) {
        assert.strictEqual(triangular.sf(a - 1, a, b, c), 1);
        assert.strictEqual(triangular.sf(a, a, b, c), 1);
        assert.strictEqual(triangular.sf(b, a, b, c), 0);
        assert.strictEqual(triangular.sf(b + 1, a, b, c), 0);
        assert.strictEqual(triangular.logpdf(a - 1, a, b, c), -Infinity);
        assert.strictEqual(triangular.logpdf(b + 1, a, b, c), -Infinity);
        assertApproxEqual(triangular.logpdf(c, a, b, c), Math.log(2) - Math.log(b - a), TIGHT_TOL);

        for (const frac of [0.1, 0.25, 0.5, 0.75, 0.9]) {
          const x = a + frac * (b - a);
          assertApproxEqual(triangular.cdf(x, a, b, c) + triangular.sf(x, a, b, c), 1, TIGHT_TOL);
          assertRelativeEqual(
            Math.exp(triangular.logpdf(x, a, b, c)),
            triangular.pdf(x, a, b, c),
            TIGHT_TOL
          );
        }
      }

      // Endpoint logpdf values for interior vs. degenerate modes.
      assert.strictEqual(triangular.logpdf(1, 1, 11, 5), -Infinity);
      assert.strictEqual(triangular.logpdf(11, 1, 11, 5), -Infinity);
      assertApproxEqual(triangular.logpdf(-5, -5, 5, -5), Math.log(0.2), TIGHT_TOL);
      assert.strictEqual(triangular.logpdf(5, -5, 5, -5), -Infinity);
      assert.strictEqual(triangular.logpdf(0, 0, 8, 8), -Infinity);
      assertApproxEqual(triangular.logpdf(8, 0, 8, 8), Math.log(0.25), TIGHT_TOL);

      for (const args of [
        [7, 5, 10, 4],
        [30, 23, 47, 50],
        [-10, -10, -10, -10],
        [3, 5, 2, 3],
        [NaN, 1, 11, 5],
        [5, NaN, 11, 5],
        [5, 1, NaN, 5],
        [5, 1, 11, NaN],
      ]) {
        assert.ok(Number.isNaN(triangular.sf(...args)), `triangular.sf(${args.join(', ')})`);
        assert.ok(
          Number.isNaN(triangular.logpdf(...args)),
          `triangular.logpdf(${args.join(', ')})`
        );
      }
    });
  });
});

describe('pure-core arcsine distribution', () => {
  test('pdf, cdf, and inv match SciPy references, boundaries, invalid guards, and round-trips', () => {
    assert.strictEqual(arcsine.pdf(0, 0, 1), 0);
    assert.strictEqual(arcsine.pdf(1, 0, 1), 0);
    assertApproxEqual(arcsine.pdf(0.001, 0, 1), 10.070879119947094, TOL);
    assertApproxEqual(arcsine.pdf(1 - 0.001, 0, 1), 10.07087911994709, TOL);
    assertApproxEqual(arcsine.pdf(3, 2, 6), 0.1837762984739307, TOL);
    assertApproxEqual(arcsine.pdf(4, 2, 6), 0.15915494309189535, TOL);
    assert.strictEqual(arcsine.pdf(6, 2, 6), 0);
    assert.strictEqual(arcsine.pdf(10, 2, 6), 0);
    assert.strictEqual(arcsine.pdf(-10, 2, 6), 0);
    assert.strictEqual(arcsine.pdf(-2, -2, 0), 0);
    assertApproxEqual(arcsine.pdf(-1, -2, 0), 0.31830988618379069, TOL);
    assert.ok(Number.isNaN(arcsine.pdf(0, 2, 2)));
    assert.ok(Number.isNaN(arcsine.pdf(0, 0, -1)));
    assert.ok(Number.isNaN(arcsine.pdf(0, 1, 0)));
    assert.ok(Number.isNaN(arcsine.pdf(0, -10, -12)));

    assertApproxEqual(arcsine.cdf(1, 0, 2), 0.50000000000000011, TOL);
    assert.strictEqual(arcsine.cdf(2, 0, 2), 1);
    assert.strictEqual(arcsine.cdf(0, 0, 2), 0);
    assert.strictEqual(arcsine.cdf(0, -1, 0), 1);
    assert.strictEqual(arcsine.cdf(-3, -1, 0), 0);
    assert.strictEqual(arcsine.cdf(3, -1, 0), 1);
    assertApproxEqual(arcsine.cdf(7, 5, 9), 0.50000000000000011, TOL);
    assertApproxEqual(arcsine.cdf(8, 5, 9), 0.66666666666666663, TOL);
    assertApproxEqual(arcsine.cdf(6, 5, 9), 0.33333333333333337, TOL);
    assertApproxEqual(arcsine.cdf(5.1, 5, 9), 0.10108262410425969, TOL);
    assertApproxEqual(arcsine.cdf(5.01, 5, 9), 0.031844266473320351, TOL);

    assertApproxEqual(arcsine.inv(0.50000000000000011, 0, 2), 1, TOL);
    assertApproxEqual(arcsine.inv(1, 0, 2), 2, TOL);
    assertApproxEqual(arcsine.inv(0, 0, 2), 0, TOL);
    assertApproxEqual(arcsine.inv(0, -1, 0), -1, TOL);
    assertApproxEqual(arcsine.inv(1, -1, 0), 0, TOL);
    assertApproxEqual(arcsine.inv(0.50000000000000011, 5, 9), 7, TOL);
    assertApproxEqual(arcsine.inv(0.66666666666666663, 5, 9), 8, TOL);
    assertApproxEqual(arcsine.inv(0.33333333333333337, 5, 9), 6, TOL);
    assertApproxEqual(arcsine.inv(0.10108262410425969, 5, 9), 5.1, TOL);
    assertApproxEqual(arcsine.inv(0.031844266473320351, 5, 9), 5.01, TOL);

    const intervals = [
      [0, 1],
      [0, 2],
      [2, 6],
      [-2, 0],
      [5, 9],
    ];
    const probs = [0, 0.1, 0.25, 0.5, 0.75, 0.9, 1];
    for (const [a, b] of intervals) {
      for (const p of probs) {
        const x = arcsine.inv(p, a, b);
        assertApproxEqual(arcsine.cdf(x, a, b), p, TOL, `arcsine(${a}, ${b}) at p=${p}`);
      }
    }
  });

  test('mean, median, variance, and ADR-011 mode match closed forms and invalid guards', () => {
    assert.strictEqual(arcsine.mean(2, 6), 4);
    assert.strictEqual(arcsine.mean(-4, 2), -1);
    assert.strictEqual(arcsine.median(2, 6), 4);
    assert.strictEqual(arcsine.median(-4, 2), -1);

    assertApproxEqual(arcsine.variance(0, 1), 0.125, TIGHT_TOL);
    assertApproxEqual(arcsine.variance(0, 2), 0.5, TIGHT_TOL);
    assertApproxEqual(arcsine.variance(0, 10), 12.5, TIGHT_TOL);
    assertApproxEqual(arcsine.variance(2, 12), 12.5, TIGHT_TOL);
    assertApproxEqual(arcsine.variance(-10, -8), 0.5, TIGHT_TOL);

    for (const [a, b] of [
      [2, 2],
      [0, -1],
      [1, 0],
      [-10, -12],
    ]) {
      assert.ok(Number.isNaN(arcsine.mean(a, b)));
      assert.ok(Number.isNaN(arcsine.median(a, b)));
      assert.ok(Number.isNaN(arcsine.variance(a, b)));
    }

    // ADR-011: arcsine.mode returns undefined without throwing
    assert.strictEqual(arcsine.mode(), undefined);
    assert.strictEqual(arcsine.mode(0, 1), undefined);
    assert.strictEqual(arcsine.mode(2, 6), undefined);
    assert.strictEqual(arcsine.mode(5, 2), undefined);
  });

  test('sf and logpdf preserve cancellation-free upper tails, boundaries, and invalid guards', async () => {
    await withPoisonedMathRandom(() => {
      assert.strictEqual(arcsine.sf(-1, 0, 1), 1);
      assert.strictEqual(arcsine.sf(-Infinity, 0, 1), 1);
      assert.strictEqual(arcsine.sf(0, 0, 1), 1);
      assert.strictEqual(arcsine.sf(1, 0, 1), 0);
      assert.strictEqual(arcsine.sf(2, 0, 1), 0);
      assert.strictEqual(arcsine.sf(Infinity, 0, 1), 0);

      // Exact dyadic upper tail where 1 - arcsine.cdf loses ~7.5 digits of precision.
      const xTail = 1 - Math.pow(2, -52);
      const exactTail = (2 / Math.PI) * Math.asin(Math.pow(2, -26));
      assertRelativeEqual(arcsine.sf(xTail, 0, 1), exactTail, TIGHT_TOL);

      // CR4 regression: wide interval with near-zero endpoint avoids (b - x)/(b - a) underflow.
      const wideTailSf = arcsine.sf(-1e-200, -1e200, 0);
      assert.ok(Number.isFinite(wideTailSf) && wideTailSf > 0);
      assertRelativeEqual(wideTailSf, (2 / Math.PI) * 1e-200, TIGHT_TOL);
      assertApproxEqual(arcsine.sf(0, -1e308, 1e308), 0.5, TIGHT_TOL);

      for (const [a, b] of [
        [0, 1],
        [2, 6],
        [-2, 0],
        [5, 9],
      ]) {
        assert.strictEqual(arcsine.logpdf(a, a, b), -Infinity);
        assert.strictEqual(arcsine.logpdf(b, a, b), -Infinity);
        assert.strictEqual(arcsine.logpdf(a - 1, a, b), -Infinity);
        assert.strictEqual(arcsine.logpdf(b + 1, a, b), -Infinity);

        for (const frac of [0.05, 0.25, 0.5, 0.75, 0.95]) {
          const x = a + frac * (b - a);
          assertApproxEqual(arcsine.cdf(x, a, b) + arcsine.sf(x, a, b), 1, TIGHT_TOL);
          assertRelativeEqual(Math.exp(arcsine.logpdf(x, a, b)), arcsine.pdf(x, a, b), TIGHT_TOL);
        }
      }

      // Extreme interval width remains finite in log-space.
      const wideLogpdf = arcsine.logpdf(5e200, 0, 1e201);
      assert.ok(Number.isFinite(wideLogpdf));
      assertRelativeEqual(wideLogpdf, -Math.log(Math.PI) - Math.log(5e200), TIGHT_TOL);

      for (const args of [
        [0.5, 2, 2],
        [0.5, 5, 2],
        [0.5, NaN, 2],
        [0.5, 0, NaN],
        [NaN, 0, 1],
        [-10, 5, 2],
      ]) {
        assert.ok(Number.isNaN(arcsine.sf(...args)), `arcsine.sf(${args.join(', ')})`);
        assert.ok(Number.isNaN(arcsine.logpdf(...args)), `arcsine.logpdf(${args.join(', ')})`);
      }
    });
  });
});

describe('M03 v2-fix expectations for uniform and arcsine', () => {
  const utaSpecs = distributionSpecs.filter((spec) => UTA_V2_SPEC_IDS.includes(spec.id));

  test('all 3 expectations pass on pure core under poisoned Math.random and remain non-stale on 1.x', async () => {
    assert.strictEqual(utaSpecs.length, 3);
    const v2Api = { uniform, triangular, arcsine };

    for (const spec of utaSpecs) {
      const v2Res = await withPoisonedMathRandom(() =>
        evaluateV2Spec(spec, { isV2: true, api: v2Api })
      );
      if (v2Res.outcome !== 'pass') {
        throw v2Res.error;
      }
      assert.strictEqual(v2Res.outcome, 'pass');

      const v1Res = await evaluateV2Spec(spec, { isV2: false, api: jStat });
      if (v1Res.outcome !== 'pass') {
        throw v1Res.error;
      }
      assert.strictEqual(v1Res.outcome, 'pass');
    }
  });
});

describe('pure-core uniform, triangular, and arcsine samplers', () => {
  test('match 1.x bit-for-bit under poisoned Math.random with exactly 1 zero-arg RNG draw', async () => {
    const cases = [
      {
        label: 'uniform(-3, 5)',
        seed: 'uta-u-1',
        legacy: () => jStat.uniform.sample(-3, 5),
        core: (rng) => uniform.sample(-3, 5, rng),
      },
      {
        label: 'uniform(10, 11)',
        seed: 'uta-u-2',
        legacy: () => jStat.uniform.sample(10, 11),
        core: (rng) => uniform.sample(10, 11, rng),
      },
      {
        label: 'triangular(1, 11, 5)',
        seed: 'uta-t-1',
        legacy: () => jStat.triangular.sample(1, 11, 5),
        core: (rng) => triangular.sample(1, 11, 5, rng),
      },
      {
        label: 'triangular(-5, 5, -5)',
        seed: 'uta-t-2',
        legacy: () => jStat.triangular.sample(-5, 5, -5),
        core: (rng) => triangular.sample(-5, 5, -5, rng),
      },
      {
        label: 'triangular(0, 8, 8)',
        seed: 'uta-t-3',
        legacy: () => jStat.triangular.sample(0, 8, 8),
        core: (rng) => triangular.sample(0, 8, 8, rng),
      },
      {
        label: 'arcsine(0, 1)',
        seed: 'uta-a-1',
        legacy: () => jStat.arcsine.sample(0, 1),
        core: (rng) => arcsine.sample(0, 1, rng),
      },
      {
        label: 'arcsine(2, 6)',
        seed: 'uta-a-2',
        legacy: () => jStat.arcsine.sample(2, 6),
        core: (rng) => arcsine.sample(2, 6, rng),
      },
    ];

    const legacyRuns = cases.map((c) =>
      withOracleSeededRandom(c.seed, () => Array.from({ length: 20 }, () => c.legacy()))
    );

    await withPoisonedMathRandom(() => {
      cases.forEach((c, idx) => {
        const baseRng = createSeededRandom(c.seed);
        const argCounts = [];
        const spyRng = (...args) => {
          argCounts.push(args.length);
          return baseRng();
        };

        const actual = Array.from({ length: 20 }, () => c.core(spyRng));
        assert.strictEqual(argCounts.length, 20, `${c.label} must draw exactly 1 RNG per sample`);
        assert.strictEqual(
          argCounts.every((n) => n === 0),
          true,
          `${c.label} must invoke rng with zero arguments`
        );

        for (let i = 0; i < actual.length; i += 1) {
          assert.ok(
            Object.is(actual[i], legacyRuns[idx][i]),
            `${c.label} draw ${i}: expected ${legacyRuns[idx][i]}, got ${actual[i]}`
          );
        }
      });

      // Repeatability and distinct-seed divergence
      for (const [label, draw] of [
        ['uniform', (rng) => uniform.sample(-3, 5, rng)],
        ['triangular', (rng) => triangular.sample(1, 11, 5, rng)],
        ['arcsine', (rng) => arcsine.sample(2, 6, rng)],
      ]) {
        const rng1 = createSeededRandom(`${label}-same`);
        const rng2 = createSeededRandom(`${label}-same`);
        const rngDiff = createSeededRandom(`${label}-other`);
        const r1 = Array.from({ length: 10 }, () => draw(rng1));
        const r2 = Array.from({ length: 10 }, () => draw(rng2));
        const diff = Array.from({ length: 10 }, () => draw(rngDiff));
        assert.deepStrictEqual(r1, r2, `${label} must be repeatable`);
        assert.notDeepStrictEqual(r1, diff, `${label} must diverge across seeds`);
      }
    });
  });

  test('large-sample draws obey support bounds, branch coverage, and 5-SE CLT means', async () => {
    const n = 10000;
    await withPoisonedMathRandom(() => {
      // Uniform(-3, 5)
      const uRng = createSeededRandom('uta-clt-uniform');
      let uSum = 0;
      for (let i = 0; i < n; i += 1) {
        const s = uniform.sample(-3, 5, uRng);
        assert.ok(Number.isFinite(s) && s >= -3 && s <= 5, `uniform sample ${s} out of [-3, 5]`);
        uSum += s;
      }
      assertApproxEqual(
        uSum / n,
        uniform.mean(-3, 5),
        5 * Math.sqrt(uniform.variance(-3, 5) / n),
        'uniform(-3, 5) CLT mean'
      );

      // Triangular(1, 11, 5)
      const tRng = createSeededRandom('uta-clt-triangular');
      let tSum = 0;
      let belowMode = 0;
      let aboveMode = 0;
      for (let i = 0; i < n; i += 1) {
        const s = triangular.sample(1, 11, 5, tRng);
        assert.ok(Number.isFinite(s) && s >= 1 && s <= 11, `triangular sample ${s} out of [1, 11]`);
        if (s < 5) {
          belowMode += 1;
        } else if (s > 5) {
          aboveMode += 1;
        }
        tSum += s;
      }
      assert.ok(belowMode > 0 && aboveMode > 0, 'triangular must sample both sides of mode');
      assertApproxEqual(
        tSum / n,
        triangular.mean(1, 11, 5),
        5 * Math.sqrt(triangular.variance(1, 11, 5) / n),
        'triangular(1, 11, 5) CLT mean'
      );

      // Arcsine(2, 6)
      const aRng = createSeededRandom('uta-clt-arcsine');
      let aSum = 0;
      for (let i = 0; i < n; i += 1) {
        const s = arcsine.sample(2, 6, aRng);
        assert.ok(Number.isFinite(s) && s >= 2 && s <= 6, `arcsine sample ${s} out of [2, 6]`);
        aSum += s;
      }
      assertApproxEqual(
        aSum / n,
        arcsine.mean(2, 6),
        5 * Math.sqrt(arcsine.variance(2, 6) / n),
        'arcsine(2, 6) CLT mean'
      );
    });
  });
});
