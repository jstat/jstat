import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { after, describe, test } from 'node:test';
import {
  beta,
  betaCdf,
  kumaraswamy,
  pareto,
} from '../../src/core/distributions/continuous-bounded/beta-kumaraswamy-pareto.ts';

const require = createRequire(import.meta.url);
const { jStat, withOracleSeededRandom } = require('../fixtures/oracle-1.9.6.js');
const { EXPECTED_DISTRIBUTION_STATIC_METHODS } = require('../compat/api-surface-data.js');
const { assertApproxEqual, assertRelativeEqual, createSeededRandom } = require('../helpers.js');
const { evaluateV2Spec } = require('../helpers-gate.js');
const distributionSpecs = require('../v2-fixes/expectations/distributions.js');

const TOL = 1e-7;
const TIGHT_TOL = 1e-12;
const BKP_V2_SPEC_IDS = [
  'V2-DIST-KUMARASWAMY-VAR-1-1',
  'V2-DIST-KUMARASWAMY-VAR-2-1',
  'V2-DIST-PARETO-MEAN',
  'V2-DIST-PARETO-MEDIAN',
];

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

function nonLogBetaPdf(x, alpha, betaParam) {
  if (x > 1 || x < 0) {
    return 0;
  }
  return (Math.pow(x, alpha - 1) * Math.pow(1 - x, betaParam - 1)) / jStat.betafn(alpha, betaParam);
}

describe('bounded-family leaf shard: beta-kumaraswamy-pareto exports & inventory', () => {
  test('matches exact static method inventories (including sf and logpdf) and wires betaCdf directly', () => {
    assert.deepStrictEqual(
      Object.keys(beta).sort(compareLex),
      EXPECTED_DISTRIBUTION_STATIC_METHODS.beta
    );
    assert.deepStrictEqual(
      Object.keys(kumaraswamy).sort(compareLex),
      EXPECTED_DISTRIBUTION_STATIC_METHODS.kumaraswamy
    );
    assert.deepStrictEqual(
      Object.keys(pareto).sort(compareLex),
      EXPECTED_DISTRIBUTION_STATIC_METHODS.pareto
    );

    assert.strictEqual('sample' in kumaraswamy, false);
    assert.strictEqual('sample' in pareto, false);
    assert.strictEqual(pareto.mode.length, 1);

    for (const ns of [beta, kumaraswamy, pareto]) {
      for (const key of Object.keys(ns)) {
        assert.strictEqual(typeof ns[key], 'function', `${key} must be a function`);
      }
    }

    assert.strictEqual(beta.cdf, betaCdf);
    for (const x of [-0.1, 0, 0.25, 0.5, 1, 1.1, NaN]) {
      assert.ok(
        Object.is(betaCdf(x, 2, 3), beta.cdf(x, 2, 3)),
        `betaCdf(${x}, 2, 3) must match beta.cdf`
      );
    }
  });
});

describe('pure-core beta distribution', () => {
  test('pdf matches non-log form, handles large parameters, boundaries, and invalid params', () => {
    const args = [0, 0.1, 0.3, 0.5, 0.7, 0.9, 1];
    for (const arg of args) {
      assertApproxEqual(beta.pdf(arg, 0.1, 0.1), nonLogBetaPdf(arg, 0.1, 0.1), TOL);
      assert.strictEqual(beta.pdf(arg, 1, 1), 1);
      assertApproxEqual(beta.pdf(arg, 10, 50), nonLogBetaPdf(arg, 10, 50), TOL);
      assert.strictEqual(
        Number.isNaN(beta.pdf(arg, 1000, 5000)),
        false,
        `beta.pdf(${arg}, 1000, 5000) must not be NaN`
      );
    }

    // Threshold transition at alpha/beta = 511 (direct betafn) vs 512 (log-domain betaln)
    const pdf511 = beta.pdf(0.5, 511, 511);
    const pdf512 = beta.pdf(0.5, 512, 512);
    assert.ok(Number.isFinite(pdf511) && pdf511 > 0);
    assert.ok(Number.isFinite(pdf512) && pdf512 > 0);
    assertApproxEqual(pdf511, jStat.beta.pdf(0.5, 511, 511), TOL);
    assertApproxEqual(pdf512, jStat.beta.pdf(0.5, 512, 512), TOL);

    assertApproxEqual(beta.pdf(999 / 5998, 1000, 5000), 82.93357993379672, TOL);
    assert.strictEqual(beta.pdf(0, 1000, 5000), 0);
    assert.strictEqual(beta.pdf(1, 1000, 5000), 0);
    assert.strictEqual(beta.pdf(0.5, 200, 4000), 0);

    assert.strictEqual(beta.pdf(0, 1, 4), 4);
    assert.strictEqual(beta.pdf(1, 4, 1), 4);
    assert.strictEqual(beta.pdf(0, 1, 512), 512);
    assert.strictEqual(beta.pdf(1, 512, 1), 512);
    assert.strictEqual(beta.pdf(0, 0.5, 512), Infinity);
    assert.strictEqual(beta.pdf(1, 512, 0.5), Infinity);
    assert.strictEqual(beta.pdf(-0.1, 2, 3), 0);
    assert.strictEqual(beta.pdf(1.1, 2, 3), 0);
    assert.strictEqual(beta.pdf(0, 2, 3), 0);
    assert.strictEqual(beta.pdf(1, 2, 3), 0);
    assert.strictEqual(beta.pdf(0, 0.5, 0.5), Infinity);
    assert.strictEqual(beta.pdf(1, 0.5, 0.5), Infinity);

    assert.ok(Number.isNaN(beta.pdf(0.5, 0, 2)));
    assert.ok(Number.isNaN(beta.pdf(0.5, -1, 2)));
    assert.ok(Number.isNaN(beta.pdf(0.5, 2, 0)));
    assert.ok(Number.isNaN(beta.pdf(0.5, 2, -3)));
    assert.ok(Number.isNaN(beta.pdf(0.5, 0, 512)));
    assert.ok(Number.isNaN(beta.pdf(0.5, 512, 0)));
    assert.ok(Number.isNaN(beta.pdf(0.5, -1, 512)));
    assert.ok(Number.isNaN(beta.pdf(0.5, 512, -1)));
    assert.ok(Number.isNaN(beta.pdf(0, NaN, 2)));
    assert.ok(Number.isNaN(beta.pdf(1, 2, NaN)));
  });

  test('cdf and inv satisfy closed forms, support boundaries, and cdf(inv(p)) round-trip', () => {
    assert.strictEqual(beta.cdf(-0.1, 2, 3), 0);
    assert.strictEqual(beta.cdf(0, 2, 3), 0);
    assert.strictEqual(beta.cdf(1, 2, 3), 1);
    assert.strictEqual(beta.cdf(1.1, 2, 3), 1);
    assert.ok(Number.isNaN(beta.cdf(NaN, 2, 3)));

    assertApproxEqual(beta.cdf(0.5, 1, 1), 0.5, TOL);
    assertApproxEqual(beta.cdf(0.5, 2, 1), 0.25, TOL);
    assertApproxEqual(beta.cdf(0.5, 1, 3), 0.875, TOL);
    assertApproxEqual(beta.cdf(0.5, 2, 3), 0.6875, TOL);

    assert.strictEqual(beta.inv(0, 2, 3), 0);
    assert.strictEqual(beta.inv(1, 2, 3), 1);
    assertApproxEqual(beta.inv(0.5, 5, 10), 0.3257511553, TOL);

    const shapes = [
      [0.5, 0.5],
      [1, 1],
      [2, 5],
      [5, 2],
      [10, 20],
    ];
    const probs = [0.1, 0.25, 0.5, 0.75, 0.9];
    for (const [a, b] of shapes) {
      for (const p of probs) {
        const x = beta.inv(p, a, b);
        assertApproxEqual(beta.cdf(x, a, b), p, TOL, `beta(${a}, ${b}) at p=${p}`);
      }
    }
  });

  test('moments match closed forms and R references', () => {
    assertApproxEqual(beta.mean(2, 3), 0.4, TOL);
    assert.strictEqual(beta.mean(1, 1), 0.5);
    assertApproxEqual(beta.mean(5, 10), 1 / 3, TOL);

    assertApproxEqual(beta.median(5, 10), 0.3257511553, TOL);
    assertApproxEqual(beta.median(2.05, 2), 0.5072797399, TOL);
    assertApproxEqual(beta.median(3, 3), 0.5, TOL);
    assert.strictEqual(beta.median(5, 10), beta.inv(0.5, 5, 10));
    assert.strictEqual(beta.median(2.05, 2), beta.inv(0.5, 2.05, 2));

    assertApproxEqual(beta.mode(5, 10), 0.3076923077, TOL);
    assertApproxEqual(beta.mode(2.05, 2), 0.512195122, TOL);
    assertApproxEqual(beta.mode(3, 3), 0.5, TOL);
    assert.ok(Number.isNaN(beta.mode(1, 1)));

    assertApproxEqual(beta.variance(2, 3), 0.04, TOL);
    assertApproxEqual(beta.variance(1, 1), 1 / 12, TIGHT_TOL);
    assertApproxEqual(beta.variance(5, 10), 50 / (225 * 16), TIGHT_TOL);
  });

  test('sf is cancellation-free in upper tails, complements cdf, and validates domain', async () => {
    await withPoisonedMathRandom(() => {
      assert.strictEqual(beta.sf(-0.1, 2, 3), 1);
      assert.strictEqual(beta.sf(-Infinity, 2, 3), 1);
      assert.strictEqual(beta.sf(0, 2, 3), 1);
      assert.strictEqual(beta.sf(1, 2, 3), 0);
      assert.strictEqual(beta.sf(1.1, 2, 3), 0);
      assert.strictEqual(beta.sf(Infinity, 2, 3), 0);

      assertApproxEqual(beta.sf(0.5, 1, 1), 0.5, TIGHT_TOL);
      assertApproxEqual(beta.sf(0.5, 2, 1), 0.75, TIGHT_TOL);
      assertApproxEqual(beta.sf(0.5, 1, 3), 0.125, TIGHT_TOL);
      assertApproxEqual(beta.sf(0.5, 2, 3), 0.3125, TIGHT_TOL);

      for (const [a, b] of [
        [0.5, 0.5],
        [1, 3],
        [2, 5],
        [5, 2],
        [10, 20],
      ]) {
        for (const x of [0.1, 0.3, 0.5, 0.7, 0.9]) {
          assertApproxEqual(
            beta.cdf(x, a, b) + beta.sf(x, a, b),
            1,
            TIGHT_TOL,
            `beta cdf+sf(${x}, ${a}, ${b})`
          );
        }
      }

      // Cancellation-free extreme upper tail where 1 - beta.cdf(0.99, 2, 10) cancels to 0.
      const exactTail = Math.pow(1 - 0.99, 10) * (1 + 10 * 0.99);
      assert.strictEqual(1 - beta.cdf(0.99, 2, 10), 0);
      assertRelativeEqual(beta.sf(0.99, 2, 10), exactTail, TIGHT_TOL);

      // CR1 regression: small positive x on lower side preserves x instead of rounding 1 - x to 1.
      const smallXExactSf = -Math.expm1(0.01 * Math.log(1e-20));
      const smallXSf = beta.sf(1e-20, 0.01, 1);
      assertRelativeEqual(smallXSf, smallXExactSf, TIGHT_TOL);
      assertApproxEqual(beta.cdf(1e-20, 0.01, 1) + smallXSf, 1, TIGHT_TOL);
      const smallXBeta2Sf = beta.sf(1e-20, 0.01, 2);
      assert.ok(smallXBeta2Sf > 0 && smallXBeta2Sf < 1);
      assertApproxEqual(beta.cdf(1e-20, 0.01, 2) + smallXBeta2Sf, 1, TIGHT_TOL);

      for (const args of [
        [0.5, 0, 2],
        [0.5, -1, 2],
        [0.5, 2, 0],
        [0.5, 2, -3],
        [0.5, NaN, 2],
        [0.5, 2, NaN],
        [NaN, 2, 3],
        [-1, 0, 2],
        [2, 2, -1],
      ]) {
        assert.ok(Number.isNaN(beta.sf(...args)), `beta.sf(${args.join(', ')}) must be NaN`);
      }
    });
  });

  test('logpdf handles direct log-space extreme params, poles, boundaries, and invalid inputs', async () => {
    await withPoisonedMathRandom(() => {
      assert.strictEqual(beta.logpdf(-0.1, 2, 3), -Infinity);
      assert.strictEqual(beta.logpdf(-Infinity, 2, 3), -Infinity);
      assert.strictEqual(beta.logpdf(1.1, 2, 3), -Infinity);
      assert.strictEqual(beta.logpdf(Infinity, 2, 3), -Infinity);

      assert.strictEqual(Object.is(beta.logpdf(0, 1, 1), 0), true);
      assert.strictEqual(Object.is(beta.logpdf(0.5, 1, 1), 0), true);
      assert.strictEqual(Object.is(beta.logpdf(1, 1, 1), 0), true);

      assert.strictEqual(beta.logpdf(0, 0.5, 2), Infinity);
      assert.strictEqual(beta.logpdf(1, 2, 0.5), Infinity);
      assert.strictEqual(beta.logpdf(0, 0.5, 0.5), Infinity);
      assert.strictEqual(beta.logpdf(1, 0.5, 0.5), Infinity);
      assertApproxEqual(beta.logpdf(0, 1, 4), Math.log(4), TIGHT_TOL);
      assertApproxEqual(beta.logpdf(1, 4, 1), Math.log(4), TIGHT_TOL);
      assert.strictEqual(beta.logpdf(0, 2, 3), -Infinity);
      assert.strictEqual(beta.logpdf(1, 2, 3), -Infinity);

      for (const [a, b] of [
        [0.5, 0.5],
        [1, 3],
        [2, 5],
        [10, 50],
      ]) {
        for (const x of [0.1, 0.3, 0.5, 0.7, 0.9]) {
          assertRelativeEqual(
            Math.exp(beta.logpdf(x, a, b)),
            beta.pdf(x, a, b),
            TIGHT_TOL,
            `exp(beta.logpdf(${x}, ${a}, ${b}))`
          );
        }
      }

      // Extreme shape where beta.pdf underflows to 0 but beta.logpdf remains finite.
      assert.strictEqual(beta.pdf(0.5, 1000, 5000), 0);
      const extremeLogpdf = beta.logpdf(0.5, 1000, 5000);
      assert.ok(Number.isFinite(extremeLogpdf));
      assertApproxEqual(extremeLogpdf, -1451.6858435839486, 1e-9);

      for (const args of [
        [0.5, 0, 2],
        [0.5, -1, 2],
        [0.5, 2, 0],
        [0.5, 2, -3],
        [0.5, NaN, 2],
        [0.5, 2, NaN],
        [NaN, 2, 3],
        [-1, 0, 2],
        [2, 2, -1],
      ]) {
        assert.ok(
          Number.isNaN(beta.logpdf(...args)),
          `beta.logpdf(${args.join(', ')}) must be NaN`
        );
      }
    });
  });
});

describe('pure-core kumaraswamy distribution', () => {
  test('pdf matches R VGAM references across all 10 shapes and returns 0 outside [0, 1]', () => {
    const cases = [
      [0.5, 0.5, Infinity, 0.6532814824, Infinity],
      [0.8, 1, Infinity, 0.918958684, 0.8],
      [1, 0.4, 0.4, 0.6062866266, Infinity],
      [0.6, 1.2, Infinity, 0.7657783992, 0],
      [1.3, 0.5, 0, 0.6851052165, Infinity],
      [1, 1, 1, 1, 1],
      [2, 1, 0, 1, 2],
      [1, 1.5, 1.5, 1.060660172, 0],
      [1.5, 1.5, 0, 1.279186452, 0],
      [7, 25, 0, 2.265208101, 0],
    ];
    for (const [a, b, at0, atHalf, at1] of cases) {
      assertApproxEqual(kumaraswamy.pdf(0, a, b), at0, TOL, `pdf(0, ${a}, ${b})`);
      assertApproxEqual(kumaraswamy.pdf(0.5, a, b), atHalf, TOL, `pdf(0.5, ${a}, ${b})`);
      assertApproxEqual(kumaraswamy.pdf(1, a, b), at1, TOL, `pdf(1, ${a}, ${b})`);
    }

    // v2 support fix: 0 outside [0, 1] (1.x returned NaN)
    assert.strictEqual(kumaraswamy.pdf(-5, 2, 2), 0);
    assert.strictEqual(kumaraswamy.pdf(-0.001, 2, 2), 0);
    assert.strictEqual(kumaraswamy.pdf(1.001, 2, 2), 0);
    assert.strictEqual(kumaraswamy.pdf(5, 2, 2), 0);
    assert.ok(Number.isNaN(jStat.kumaraswamy.pdf(-5, 2, 2)));
    assert.ok(Number.isNaN(jStat.kumaraswamy.pdf(5, 2, 2)));
  });

  test('cdf and inv match R VGAM references, boundaries, and cdf(inv(p)) round-trip', () => {
    const cdfCases = [
      [0.5, 0.5, 0.4588038999],
      [0.8, 1, 0.5743491775],
      [1, 0.4, 0.2421417167],
      [0.6, 1.2, 0.7257468009],
      [1.3, 0.5, 0.2293679206],
      [1, 1, 0.5],
      [2, 1, 0.25],
      [1, 1.5, 0.6464466094],
      [1.5, 1.5, 0.4802446206],
      [7, 25, 0.1780530605],
    ];
    for (const [a, b, mid] of cdfCases) {
      assertApproxEqual(kumaraswamy.cdf(0, a, b), 0, TOL, `cdf(0, ${a}, ${b})`);
      assertApproxEqual(kumaraswamy.cdf(0.5, a, b), mid, TOL, `cdf(0.5, ${a}, ${b})`);
      assertApproxEqual(kumaraswamy.cdf(1, a, b), 1, TOL, `cdf(1, ${a}, ${b})`);
    }
    assert.strictEqual(kumaraswamy.cdf(-5, 2, 2), 0);
    assert.strictEqual(kumaraswamy.cdf(5, 2, 2), 1);

    const invCases = [
      [0.5, 0.5, 0.5625],
      [0.8, 1, 0.4204482076],
      [1, 0.4, 0.8232233047],
      [0.6, 1.2, 0.2533532737],
      [1, 1, 0.5],
      [2, 1, 0.7071067812],
      [1.5, 1.5, 0.5154248709],
      [7, 25, 0.5979941923],
    ];
    for (const [a, b, mid] of invCases) {
      assertApproxEqual(kumaraswamy.inv(0, a, b), 0, TOL, `inv(0, ${a}, ${b})`);
      assertApproxEqual(kumaraswamy.inv(0.5, a, b), mid, TOL, `inv(0.5, ${a}, ${b})`);
      assertApproxEqual(kumaraswamy.inv(1, a, b), 1, TOL, `inv(1, ${a}, ${b})`);
    }

    const shapes = [
      [0.5, 0.5],
      [0.8, 1],
      [1, 0.4],
      [1, 1],
      [1.5, 1.5],
      [2, 3],
      [7, 25],
    ];
    const probs = [0, 0.1, 0.25, 0.5, 0.75, 0.9, 1];
    for (const [a, b] of shapes) {
      for (const p of probs) {
        const x = kumaraswamy.inv(p, a, b);
        assertApproxEqual(kumaraswamy.cdf(x, a, b), p, TOL, `kumaraswamy(${a}, ${b}) at p=${p}`);
      }
    }

    // Extreme lower-tail accuracy without 1 - x^alpha or 1 - p cancellation
    const tailProb = Math.pow(2, -60);
    assertRelativeEqual(kumaraswamy.cdf(0.5, 60, 1), tailProb, TIGHT_TOL);
    assertRelativeEqual(kumaraswamy.inv(tailProb, 60, 1), 0.5, TIGHT_TOL);
    assertRelativeEqual(kumaraswamy.cdf(0.5, 60, 3), 3 * tailProb, TIGHT_TOL);
    assertRelativeEqual(kumaraswamy.inv(3 * tailProb, 60, 3), 0.5, TIGHT_TOL);
    assertRelativeEqual(kumaraswamy.cdf(kumaraswamy.inv(1e-20, 2, 5), 2, 5), 1e-20, TIGHT_TOL);
  });

  test('mean, median, mode, and ADR-001 variance satisfy closed forms and overflow safety', () => {
    assertApproxEqual(kumaraswamy.mean(1, 1), 0.5, TIGHT_TOL);
    assertApproxEqual(kumaraswamy.mean(1, 3), 0.25, TIGHT_TOL);
    assertApproxEqual(kumaraswamy.mean(3, 1), 0.75, TIGHT_TOL);
    assertApproxEqual(kumaraswamy.mean(2, 3), 16 / 35, TIGHT_TOL);

    // Overflow safety above gammafn(170): v2 uses betafn, 1.x overflows to NaN
    const largeMean = kumaraswamy.mean(2, 200);
    assert.ok(Number.isFinite(largeMean) && largeMean > 0);
    assertApproxEqual(largeMean, 0.06254851384905794, TIGHT_TOL);
    assert.ok(Number.isNaN(jStat.kumaraswamy.mean(2, 200)));
    assert.ok(Number.isNaN(kumaraswamy.mean(2, 0)));

    for (const [a, b] of [
      [0.5, 0.5],
      [1, 1],
      [2, 3],
      [7, 25],
    ]) {
      const expected = Math.pow(1 - Math.pow(2, -1 / b), 1 / a);
      assertApproxEqual(kumaraswamy.median(a, b), expected, TIGHT_TOL);
      assertApproxEqual(kumaraswamy.median(a, b), kumaraswamy.inv(0.5, a, b), TIGHT_TOL);
    }

    for (const [a, b] of [
      [2, 3],
      [3, 2],
      [1.5, 1.5],
    ]) {
      const expected = Math.pow((a - 1) / (a * b - 1), 1 / a);
      assertApproxEqual(kumaraswamy.mode(a, b), expected, TIGHT_TOL);
    }
    for (const [a, b] of [
      [1, 1],
      [1, 2],
      [2, 1],
      [0.5, 2],
      [2, 0.5],
      [NaN, 2],
      [2, NaN],
    ]) {
      assert.strictEqual(kumaraswamy.mode(a, b), undefined);
    }

    // ADR-001 variance closed forms, large-parameter stability, and <= 0 guards
    assertApproxEqual(kumaraswamy.variance(1, 1), 1 / 12, TIGHT_TOL);
    assertApproxEqual(kumaraswamy.variance(2, 1), 1 / 18, TIGHT_TOL);
    assertApproxEqual(kumaraswamy.variance(2, 3), 201 / 4900, TIGHT_TOL);

    for (const [a, b] of [
      [2, 200],
      [200, 200],
      [2, 500],
      [1000, 1000],
    ]) {
      const v = kumaraswamy.variance(a, b);
      assert.ok(Number.isFinite(v) && v > 0, `variance(${a}, ${b}) must be finite > 0, got ${v}`);
    }

    for (const [a, b] of [
      [0, 1],
      [1, 0],
      [-5, 2],
      [2, -1],
      [-2, -2],
      [NaN, 2],
      [2, NaN],
    ]) {
      assert.ok(Number.isNaN(kumaraswamy.variance(a, b)), `variance(${a}, ${b}) must be NaN`);
    }
  });

  test('sf and logpdf use Maechler log1mexp (FA-f64b26e68270), handle tails, poles, and invalid inputs', async () => {
    await withPoisonedMathRandom(() => {
      assert.strictEqual(kumaraswamy.sf(-0.5, 2, 3), 1);
      assert.strictEqual(kumaraswamy.sf(-Infinity, 2, 3), 1);
      assert.strictEqual(kumaraswamy.sf(0, 2, 3), 1);
      assert.strictEqual(kumaraswamy.sf(1, 2, 3), 0);
      assert.strictEqual(kumaraswamy.sf(1.5, 2, 3), 0);
      assert.strictEqual(kumaraswamy.sf(Infinity, 2, 3), 0);

      for (const [a, b] of [
        [0.5, 0.5],
        [1, 1],
        [1.5, 2.5],
        [2, 3],
        [7, 25],
      ]) {
        for (const x of [0.1, 0.3, 0.5, 0.7, 0.9]) {
          assertApproxEqual(
            kumaraswamy.cdf(x, a, b) + kumaraswamy.sf(x, a, b),
            1,
            TIGHT_TOL,
            `kumaraswamy cdf+sf(${x}, ${a}, ${b})`
          );
          assertRelativeEqual(
            Math.exp(kumaraswamy.logpdf(x, a, b)),
            kumaraswamy.pdf(x, a, b),
            TIGHT_TOL,
            `exp(kumaraswamy.logpdf(${x}, ${a}, ${b}))`
          );
        }
      }

      // Cancellation-free upper tail where 1 - cdf cancels to 0.
      const exactTail = Math.pow(1 - 0.99 * 0.99, 20);
      assert.strictEqual(1 - kumaraswamy.cdf(0.99, 2, 20), 0);
      assertRelativeEqual(kumaraswamy.sf(0.99, 2, 20), exactTail, TIGHT_TOL);

      // Binding regression FA-f64b26e68270: near-one log1mexp avoids spurious sf=0 / logpdf=Infinity.
      const nearOne = 1 - Number.EPSILON / 2;
      const sfNearOne = kumaraswamy.sf(nearOne, 0.25, 0.5);
      assert.ok(Number.isFinite(sfNearOne) && sfNearOne > 0);
      assertRelativeEqual(sfNearOne, 5.268356063861746e-9, TIGHT_TOL);

      const logpdfNearOne = kumaraswamy.logpdf(nearOne, 0.25, 0.5);
      assert.ok(Number.isFinite(logpdfNearOne));
      assertRelativeEqual(logpdfNearOne, 16.982105923718663, TIGHT_TOL);

      // Poles, endpoints, and out-of-support -Infinity.
      assert.strictEqual(kumaraswamy.logpdf(-0.1, 2, 3), -Infinity);
      assert.strictEqual(kumaraswamy.logpdf(-Infinity, 2, 3), -Infinity);
      assert.strictEqual(kumaraswamy.logpdf(1.1, 2, 3), -Infinity);
      assert.strictEqual(kumaraswamy.logpdf(Infinity, 2, 3), -Infinity);
      assert.strictEqual(kumaraswamy.logpdf(0, 0.5, 2), Infinity);
      assert.strictEqual(kumaraswamy.logpdf(1, 2, 0.5), Infinity);
      assertApproxEqual(kumaraswamy.logpdf(0, 1, 3), Math.log(3), TIGHT_TOL);
      assertApproxEqual(kumaraswamy.logpdf(1, 3, 1), Math.log(3), TIGHT_TOL);
      assert.strictEqual(kumaraswamy.logpdf(0, 2, 3), -Infinity);
      assert.strictEqual(kumaraswamy.logpdf(1, 2, 3), -Infinity);
      assert.strictEqual(kumaraswamy.logpdf(0.5, 1, 1), 0);

      for (const args of [
        [0.5, 0, 2],
        [0.5, -1, 2],
        [0.5, 2, 0],
        [0.5, 2, -3],
        [0.5, NaN, 2],
        [0.5, 2, NaN],
        [NaN, 2, 3],
        [-1, 0, 2],
        [2, 2, -1],
      ]) {
        assert.ok(Number.isNaN(kumaraswamy.sf(...args)), `kumaraswamy.sf(${args.join(', ')})`);
        assert.ok(
          Number.isNaN(kumaraswamy.logpdf(...args)),
          `kumaraswamy.logpdf(${args.join(', ')})`
        );
      }
    });
  });
});

describe('pure-core pareto distribution', () => {
  test('pdf, cdf, and inv match R VGAM references, boundaries, and round-trips', () => {
    assertApproxEqual(pareto.pdf(0, 1, 1), 0, TOL);
    assertApproxEqual(pareto.pdf(1, 1, 1), 1, TOL);
    assertApproxEqual(pareto.pdf(2, 1, 1), 0.25, TOL);
    assertApproxEqual(pareto.pdf(-1, 1, 2), 0, TOL);
    assertApproxEqual(pareto.pdf(1, 1, 2), 2, TOL);
    assertApproxEqual(pareto.pdf(4, 1, 2), 0.03125, TOL);
    assertApproxEqual(pareto.pdf(1, 2, 2), 0, TOL);
    assertApproxEqual(pareto.pdf(2, 2, 2), 1, TOL);
    assertApproxEqual(pareto.pdf(10, 2, 2), 0.008, TOL);

    // Large scale/shape overflow avoidance at lower boundary and nearby interior point
    assertRelativeEqual(pareto.pdf(100000, 100000, 65), 65 / 100000, TIGHT_TOL);
    const expectedLargeInterior = Math.exp(
      Math.log(65) - Math.log(100001) - 65 * Math.log1p(1 / 100000)
    );
    assertRelativeEqual(pareto.pdf(100001, 100000, 65), expectedLargeInterior, TIGHT_TOL);

    assertApproxEqual(pareto.cdf(0, 1, 1), 0, TOL);
    assertApproxEqual(pareto.cdf(1, 1, 1), 0, TOL);
    assertApproxEqual(pareto.cdf(2, 1, 1), 0.5, TOL);
    assertApproxEqual(pareto.cdf(-1, 1, 2), 0, TOL);
    assertApproxEqual(pareto.cdf(1, 1, 2), 0, TOL);
    assertApproxEqual(pareto.cdf(4, 1, 2), 0.9375, TOL);
    assertApproxEqual(pareto.cdf(1, 2, 2), 0, TOL);
    assertApproxEqual(pareto.cdf(2, 2, 2), 0, TOL);
    assertApproxEqual(pareto.cdf(10, 2, 2), 0.96, TOL);

    assertApproxEqual(pareto.inv(0, 1, 1), 1, TOL);
    assertApproxEqual(pareto.inv(0.5, 1, 1), 2, TOL);
    assert.strictEqual(pareto.inv(1, 1, 1), Infinity);
    assertApproxEqual(pareto.inv(0, 1, 2), 1, TOL);
    assertApproxEqual(pareto.inv(0.5, 1, 2), 1.414213562, TOL);
    assert.strictEqual(pareto.inv(1, 1, 2), Infinity);
    assertApproxEqual(pareto.inv(0, 2, 2), 2, TOL);
    assertApproxEqual(pareto.inv(0.5, 2, 2), 2.828427125, TOL);
    assert.strictEqual(pareto.inv(1, 2, 2), Infinity);

    const params = [
      [1, 1],
      [1, 2],
      [2, 2],
      [3, 4],
    ];
    const probs = [0, 0.1, 0.25, 0.5, 0.75, 0.9, 0.99];
    for (const [scale, shape] of params) {
      for (const p of probs) {
        const x = pareto.inv(p, scale, shape);
        assertApproxEqual(pareto.cdf(x, scale, shape), p, TOL, `pareto(${scale}, ${shape}) p=${p}`);
      }
    }
  });

  test('moments implement AC-10 fixes for mean and median alongside mode and variance', () => {
    assertApproxEqual(pareto.mean(2, 3), 3, TIGHT_TOL);
    assertApproxEqual(pareto.mean(3, 2), 6, TIGHT_TOL);
    assertApproxEqual(pareto.mean(1, 2), 2, TIGHT_TOL);
    assertApproxEqual(pareto.mean(1, 5), 1.25, TIGHT_TOL);
    for (const [scale, shape] of [
      [1, 1],
      [2, 1],
      [2, 0.5],
      [2, 0],
      [2, -1],
    ]) {
      assert.strictEqual(pareto.mean(scale, shape), undefined);
    }

    assertApproxEqual(pareto.median(2, 1), 4, TIGHT_TOL);
    assertApproxEqual(pareto.median(1, 1), 2, TIGHT_TOL);
    assertApproxEqual(pareto.median(2, 2), 2 * Math.SQRT2, TIGHT_TOL);
    assertApproxEqual(pareto.median(3, 4), 3 * Math.pow(2, 0.25), TIGHT_TOL);
    for (const [scale, shape] of [
      [2, 1],
      [1, 1],
      [2, 2],
      [3, 4],
    ]) {
      assertApproxEqual(pareto.median(scale, shape), pareto.inv(0.5, scale, shape), TIGHT_TOL);
    }

    assert.strictEqual(pareto.mode(2), 2);
    assert.strictEqual(pareto.mode(2, 3), 2);
    assert.strictEqual(pareto.mode(5.5, 0.5), 5.5);

    for (const [scale, shape] of [
      [1, 1],
      [1, 2],
      [2, 2],
      [2, 1.5],
    ]) {
      assert.strictEqual(pareto.variance(scale, shape), undefined);
    }
    assertApproxEqual(pareto.variance(1, 3), 0.75, TIGHT_TOL);
    assertApproxEqual(pareto.variance(2, 3), 3, TIGHT_TOL);
    assertApproxEqual(pareto.variance(3, 4), 2, TIGHT_TOL);
  });

  test('sf and logpdf are cancellation-free in far tails, overflow-safe, and validate domain', async () => {
    await withPoisonedMathRandom(() => {
      assert.strictEqual(pareto.sf(0, 1, 2), 1);
      assert.strictEqual(pareto.sf(-Infinity, 2, 3), 1);
      assert.strictEqual(pareto.sf(2, 2, 3), 1);
      assert.strictEqual(pareto.sf(Infinity, 2, 3), 0);

      for (const [scale, shape] of [
        [1, 1],
        [1, 2],
        [2, 3],
        [3.5, 4.5],
      ]) {
        for (const mult of [1, 1.25, 2, 5, 20]) {
          const x = scale * mult;
          assertApproxEqual(
            pareto.cdf(x, scale, shape) + pareto.sf(x, scale, shape),
            1,
            TIGHT_TOL,
            `pareto cdf+sf(${x}, ${scale}, ${shape})`
          );
          assertRelativeEqual(
            Math.exp(pareto.logpdf(x, scale, shape)),
            pareto.pdf(x, scale, shape),
            TIGHT_TOL,
            `exp(pareto.logpdf(${x}, ${scale}, ${shape}))`
          );
        }
      }

      // Far upper tail where 1 - pareto.cdf(1e10, 1, 2) cancels to 0.
      assert.strictEqual(1 - pareto.cdf(1e10, 1, 2), 0);
      assertRelativeEqual(pareto.sf(1e10, 1, 2), 1e-20, TIGHT_TOL);

      // CR3 regression: underflowing/subnormal scale/x ratios recover positive tail via log-diff.
      const underflowRatioSf = pareto.sf(1e200, 1e-200, 0.5);
      assert.ok(Number.isFinite(underflowRatioSf) && underflowRatioSf > 0);
      assertRelativeEqual(underflowRatioSf, 1e-200, TIGHT_TOL);
      assertRelativeEqual(pareto.sf(1e160, 1e-160, 0.1), 1e-32, TIGHT_TOL);

      // Out-of-support and extreme scale/shape logpdf stability.
      assert.strictEqual(pareto.logpdf(0.5, 1, 2), -Infinity);
      assert.strictEqual(pareto.logpdf(-Infinity, 1, 2), -Infinity);
      assert.strictEqual(pareto.logpdf(Infinity, 1, 2), -Infinity);
      assertApproxEqual(
        pareto.logpdf(100000, 100000, 65),
        Math.log(65) - Math.log(100000),
        TIGHT_TOL
      );
      const hugeRatioLogpdf = pareto.logpdf(1e200, 1e-200, 2);
      assert.ok(Number.isFinite(hugeRatioLogpdf));
      assertRelativeEqual(
        hugeRatioLogpdf,
        Math.log(2) - Math.log(1e200) - 2 * (Math.log(1e200) - Math.log(1e-200)),
        TIGHT_TOL
      );

      for (const args of [
        [2, 0, 2],
        [2, -1, 2],
        [2, 2, 0],
        [2, 2, -3],
        [2, NaN, 2],
        [2, 2, NaN],
        [NaN, 2, 3],
        [0, 0, 2],
        [0, 2, -1],
      ]) {
        assert.ok(Number.isNaN(pareto.sf(...args)), `pareto.sf(${args.join(', ')})`);
        assert.ok(Number.isNaN(pareto.logpdf(...args)), `pareto.logpdf(${args.join(', ')})`);
      }
    });
  });
});

describe('M03 v2-fix expectations for kumaraswamy and pareto', () => {
  const bkpSpecs = distributionSpecs.filter((spec) => BKP_V2_SPEC_IDS.includes(spec.id));

  test('all 4 expectations pass on pure core under poisoned Math.random and remain non-stale on 1.x', async () => {
    assert.strictEqual(bkpSpecs.length, 4);
    const v2Api = { beta, kumaraswamy, pareto };

    for (const spec of bkpSpecs) {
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

describe('pure-core beta.sample determinism, 1.x draw-order parity & CLT checks', () => {
  test('matches 1.x bit-for-bit under poisoned Math.random and calls rng with 0 args', async () => {
    const shapes = [
      [0.5, 0.5],
      [0.5, 2],
      [1, 1],
      [2, 0.5],
      [2, 5],
    ];

    const legacyRuns = shapes.map(([a, b], idx) =>
      withOracleSeededRandom(`beta-parity-${idx}`, () =>
        Array.from({ length: 15 }, () => jStat.beta.sample(a, b))
      )
    );

    await withPoisonedMathRandom(() => {
      shapes.forEach(([a, b], idx) => {
        const seed = `beta-parity-${idx}`;
        const baseRng = createSeededRandom(seed);
        const argCounts = [];
        const spyRng = (...args) => {
          argCounts.push(args.length);
          return baseRng();
        };

        const actual = Array.from({ length: 15 }, () => beta.sample(a, b, spyRng));
        assert.ok(argCounts.length >= 30, 'each beta.sample must draw at least 2 RNG values');
        assert.strictEqual(
          argCounts.every((n) => n === 0),
          true,
          'beta.sample must invoke rng with zero arguments'
        );

        for (let i = 0; i < actual.length; i += 1) {
          assert.ok(
            Object.is(actual[i], legacyRuns[idx][i]),
            `beta.sample(${a}, ${b}) draw ${i}: expected ${legacyRuns[idx][i]}, got ${actual[i]}`
          );
        }
      });

      const rngRepeatA = createSeededRandom('beta-repeat');
      const rngRepeatB = createSeededRandom('beta-repeat');
      const rngDistinct = createSeededRandom('beta-distinct');
      const repeatA = Array.from({ length: 10 }, () => beta.sample(2, 5, rngRepeatA));
      const repeatB = Array.from({ length: 10 }, () => beta.sample(2, 5, rngRepeatB));
      const distinct = Array.from({ length: 10 }, () => beta.sample(2, 5, rngDistinct));
      assert.deepStrictEqual(repeatA, repeatB);
      assert.notDeepStrictEqual(repeatA, distinct);
    });
  });

  test('large-sample draws remain in [0, 1] with empirical means within 5 CLT SEs', async () => {
    const n = 10000;
    await withPoisonedMathRandom(() => {
      for (const [a, b, seed] of [
        [2, 5, 'beta-clt-2-5'],
        [0.5, 0.5, 'beta-clt-half'],
      ]) {
        const rng = createSeededRandom(seed);
        let sum = 0;
        for (let i = 0; i < n; i += 1) {
          const s = beta.sample(a, b, rng);
          assert.ok(Number.isFinite(s) && s >= 0 && s <= 1, `sample ${s} out of [0, 1]`);
          sum += s;
        }
        const se = Math.sqrt(beta.variance(a, b) / n);
        assertApproxEqual(sum / n, beta.mean(a, b), 5 * se, `beta(${a}, ${b}) CLT mean`);
      }
    });
  });
});
