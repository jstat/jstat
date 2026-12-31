import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { after, describe, test } from 'node:test';
import * as continuousGammaModule from '../../src/core/distributions/continuous-gamma.ts';
import { chisquare, gamma, invgamma } from '../../src/core/distributions/continuous-gamma.ts';
import * as ewfShard from '../../src/core/distributions/continuous-gamma/exponential-weibull-centralf.ts';
import { centralFCdf } from '../../src/core/distributions/continuous-gamma/exponential-weibull-centralf.ts';
import * as gicShard from '../../src/core/distributions/continuous-gamma/gamma-invgamma-chisquare.ts';
import * as noncentralFShard from '../../src/core/distributions/continuous-gamma/noncentralf.ts';

const require = createRequire(import.meta.url);
const { jStat, withOracleSeededRandom } = require('../fixtures/oracle-1.9.6.js');
const { assertApproxEqual, assertRelativeEqual, createSeededRandom } = require('../helpers.js');
const { EXPECTED_DISTRIBUTION_STATIC_METHODS } = require('../compat/api-surface-data.js');

const ROUND_TRIP_PROBS = [0.01, 0.1, 0.25, 0.5, 0.75, 0.9, 0.99];
const TOL_6 = 1e-6;
const TOL_7 = 1e-7;
const TOL_5 = 1e-5;
const EXACT_TOL = 1e-12;
const ORIG_MATH_RANDOM = Math.random;
const ORIG_JSTAT_RANDOM = jStat._random_fn;

after(() => {
  assert.strictEqual(Math.random, ORIG_MATH_RANDOM, 'Math.random must remain restored');
  assert.strictEqual(jStat._random_fn, ORIG_JSTAT_RANDOM, 'jStat._random_fn must remain restored');
});

function withPoisonedMathRandom(fn) {
  const saved = Math.random;
  Math.random = () => {
    throw new Error('Math.random must not be called by pure core gamma-family distributions');
  };
  try {
    return fn();
  } finally {
    Math.random = saved;
  }
}

describe('src/core/distributions/continuous-gamma.ts export inventory and shard identity', () => {
  test('exports strictly the 7 gamma-family namespaces matching method inventory', () => {
    const exportedKeys = Object.keys(continuousGammaModule).sort();
    assert.deepEqual(exportedKeys, [
      'centralF',
      'chisquare',
      'exponential',
      'gamma',
      'invgamma',
      'noncentralF',
      'weibull',
    ]);

    for (const hiddenName of [
      'betaSmallTail',
      'centralFCdf',
      'centralFLogpdf',
      'centralFPdf',
      'centralFSf',
      'chisquareLogpdf',
      'chisquarePdf',
      'chisquareSf',
      'computeBetaArgs',
      'evalBetaCdf',
      'exponentialLogpdf',
      'exponentialPdf',
      'exponentialSf',
      'findSeriesPeak',
      'gammaLogpdf',
      'gammaPdf',
      'gammaSf',
      'invgammaLogpdf',
      'invgammaPdf',
      'invgammaSf',
      'noncentralFCdf',
      'noncentralFInv',
      'noncentralFLogpdf',
      'noncentralFMean',
      'noncentralFPdf',
      'noncentralFSample',
      'noncentralFSf',
      'noncentralFVariance',
      'uppRegGammaTail',
      'weibullLogpdf',
      'weibullMean',
      'weibullPdf',
      'weibullSf',
    ]) {
      assert.equal(Object.hasOwn(continuousGammaModule, hiddenName), false);
    }

    let totalMethods = 0;
    for (const distName of exportedKeys) {
      const namespace = continuousGammaModule[distName];
      assert.equal(typeof namespace, 'object');
      assert.notEqual(namespace, null);

      const methodKeys = Object.keys(namespace).sort();
      assert.deepEqual(
        methodKeys,
        [...EXPECTED_DISTRIBUTION_STATIC_METHODS[distName]],
        `${distName} methods must match EXPECTED_DISTRIBUTION_STATIC_METHODS`
      );
      for (const method of methodKeys) {
        assert.equal(typeof namespace[method], 'function', `${distName}.${method}`);
      }
      totalMethods += methodKeys.length;
    }
    assert.equal(totalMethods, 65);
  });

  test('re-exports shards with exact referential identity and exposes centralFCdf leaf helper', () => {
    assert.strictEqual(continuousGammaModule.gamma, gicShard.gamma);
    assert.strictEqual(continuousGammaModule.invgamma, gicShard.invgamma);
    assert.strictEqual(continuousGammaModule.chisquare, gicShard.chisquare);
    assert.strictEqual(continuousGammaModule.exponential, ewfShard.exponential);
    assert.strictEqual(continuousGammaModule.weibull, ewfShard.weibull);
    assert.strictEqual(continuousGammaModule.centralF, ewfShard.centralF);
    assert.strictEqual(continuousGammaModule.noncentralF, noncentralFShard.noncentralF);
    assert.strictEqual(centralFCdf, continuousGammaModule.centralF.cdf);

    assert.deepEqual(Object.keys(gicShard).sort(), ['chisquare', 'gamma', 'invgamma']);
    assert.deepEqual(Object.keys(ewfShard).sort(), [
      'centralF',
      'centralFCdf',
      'exponential',
      'weibull',
    ]);
    assert.deepEqual(Object.keys(noncentralFShard).sort(), ['noncentralF']);
  });
});

describe('gamma pure core distribution', () => {
  test('pdf matches R dgamma references, support boundaries, shape = 1 closed form, and 1.x oracle', () => {
    assertApproxEqual(gamma.pdf(2, 1, 1), 0.1353352832, TOL_6);
    assertApproxEqual(gamma.pdf(5, 10, 2), 0.000431450369, TOL_6);
    assertApproxEqual(gamma.pdf(18, 22, 0.8), 0.1029848021, TOL_6);
    assert.equal(gamma.pdf(-5, 7, 10), 0);
    assert.equal(gamma.pdf(-1, 2, 1), 0);

    // x = 0 branches across shape regimes
    assert.equal(gamma.pdf(0, 0.5, 2), Infinity);
    assertApproxEqual(gamma.pdf(0, 1, 2), 0.5, EXACT_TOL);
    assert.equal(gamma.pdf(0, 2, 2), 0);

    // shape = 1 closed form: f(x; 1, scale) = (1 / scale) * exp(-x / scale)
    assertApproxEqual(gamma.pdf(2, 1, 2), 0.5 * Math.exp(-1), TOL_7);

    for (const [x, shape, scale] of [
      [-5, 7, 10],
      [0, 0.5, 2],
      [0, 1, 2],
      [0, 2, 2],
      [2, 1, 1],
      [5, 10, 2],
      [18, 22, 0.8],
    ]) {
      const actual = gamma.pdf(x, shape, scale);
      const expected = jStat.gamma.pdf(x, shape, scale);
      if (!Number.isFinite(expected) || expected === 0) {
        assert.equal(Object.is(actual, expected), true, `gamma.pdf(${x}, ${shape}, ${scale})`);
      } else {
        assertApproxEqual(actual, expected, TOL_7, `gamma.pdf(${x}, ${shape}, ${scale})`);
      }
    }
  });

  test('cdf matches R pgamma references, boundaries, monotonicity, and 1.x oracle', () => {
    assertApproxEqual(gamma.cdf(2, 1, 1), 0.8646647, TOL_6);
    assertApproxEqual(gamma.cdf(5, 10, 2), 0.0002773, TOL_6);
    assertApproxEqual(gamma.cdf(18, 22, 0.8), 0.5701725, TOL_6);
    assert.equal(gamma.cdf(-1, 5, 5), 0);
    assert.equal(gamma.cdf(-1, 2, 1), 0);
    assert.equal(gamma.cdf(0, 0.5, 2), 0);
    assert.equal(gamma.cdf(0, 2, 2), 0);
    assertApproxEqual(gamma.cdf(2, 1, 2), 1 - Math.exp(-1), TOL_7);

    const grid = [-2, 0, 0.5, 1, 2, 5, 10, 25];
    for (const [shape, scale] of [
      [2, 2],
      [0.5, 2],
    ]) {
      let prev = -1;
      for (const x of grid) {
        const val = gamma.cdf(x, shape, scale);
        assertApproxEqual(val, jStat.gamma.cdf(x, shape, scale), TOL_7);
        assert.equal(val >= 0 && val <= 1, true);
        if (x > 0) {
          assert.equal(val > prev, true, `expected strictly increasing gamma.cdf at x=${x}`);
        } else {
          assert.equal(val, 0);
          assert.equal(val >= prev, true);
        }
        prev = val;
      }
    }
  });

  test('inv matches R qgamma references, boundaries, round-trips, and 1.x oracle', () => {
    assertApproxEqual(gamma.inv(0.86, 10, 2), 26.83397, TOL_5);
    assertApproxEqual(gamma.inv(0.57, 22, 0.8), 17.99833, TOL_5);
    assertApproxEqual(gamma.inv(0.5, 1, 2), 2 * Math.log(2), TOL_7);
    assert.equal(gamma.inv(0, 3, 2), 0);

    for (const [shape, scale] of [
      [3, 2],
      [0.5, 2],
    ]) {
      for (const p of ROUND_TRIP_PROBS) {
        const x = gamma.inv(p, shape, scale);
        assertApproxEqual(x, jStat.gamma.inv(p, shape, scale), TOL_5);
        assertApproxEqual(gamma.cdf(x, shape, scale), p, EXACT_TOL);
      }
    }
  });

  test('moments match closed forms, undefined mode boundaries, and 1.x oracle', () => {
    assertApproxEqual(gamma.mean(3, 2), 6, EXACT_TOL);
    assertApproxEqual(gamma.mean(0.5, 2), 1, EXACT_TOL);
    assertApproxEqual(gamma.variance(3, 2), 12, EXACT_TOL);
    assertApproxEqual(gamma.variance(0.5, 2), 2, EXACT_TOL);

    assert.equal(gamma.mode(0.5, 2), undefined);
    assert.equal(gamma.mode(1, 2), undefined);
    assertApproxEqual(gamma.mode(2.5, 3), 4.5, EXACT_TOL);

    for (const [shape, scale] of [
      [0.5, 2],
      [1, 2],
      [2.5, 3],
      [3, 2],
    ]) {
      assert.equal(Object.is(gamma.mean(shape, scale), jStat.gamma.mean(shape, scale)), true);
      assert.equal(Object.is(gamma.mode(shape, scale), jStat.gamma.mode(shape, scale)), true);
      assert.equal(
        Object.is(gamma.variance(shape, scale), jStat.gamma.variance(shape, scale)),
        true
      );
    }
  });

  test('sf and logpdf are cancellation-free, handle extreme tails, poles, +Infinity, and invalid params', () => {
    withPoisonedMathRandom(() => {
      // Interior complement and exp(logpdf) parity
      for (const [shape, scale] of [
        [0.5, 2],
        [1, 1],
        [2, 2],
        [5, 1],
        [10, 2],
      ]) {
        for (const x of [0.1, 0.5, 1, 2, 5, 15]) {
          assertApproxEqual(gamma.cdf(x, shape, scale) + gamma.sf(x, shape, scale), 1, EXACT_TOL);
          assertRelativeEqual(
            Math.exp(gamma.logpdf(x, shape, scale)),
            gamma.pdf(x, shape, scale),
            EXACT_TOL
          );
        }
      }

      // Extreme upper tail where 1 - cdf cancels to 0: sf(100, 2, 1) = 101 * exp(-100)
      assert.equal(1 - gamma.cdf(100, 2, 1), 0);
      assertRelativeEqual(gamma.sf(100, 2, 1), 101 * Math.exp(-100), EXACT_TOL);

      // Small-shape upper tail regression (CR2): Q(a, x) -> a * E1(x) must stay positive and accurate
      assert.equal(gamma.sf(0.5, 1e-15, 1) > 0, true);
      assertRelativeEqual(gamma.sf(0.5, 1e-15, 1), 5.59773594776161e-16, EXACT_TOL);
      assertRelativeEqual(gamma.sf(1, 1e-15, 1), 1e-15 * 0.21938393439552026, EXACT_TOL);
      assertRelativeEqual(gamma.sf(0.5, 1e-100, 1), 1e-100 * 0.5597735947761608, EXACT_TOL);

      // Extreme log-density where pdf underflows to 0
      assert.equal(gamma.pdf(1000, 5, 1), 0);
      assertApproxEqual(gamma.logpdf(1000, 5, 1), -975.5470327144194, 1e-9);

      // Support boundaries, poles, +0 at (0, 1, 1), and explicit +Infinity -> -Infinity (FA-00905b37e37b)
      assert.equal(gamma.sf(-1, 2, 1), 1);
      assert.equal(gamma.sf(-Infinity, 2, 1), 1);
      assert.equal(gamma.sf(0, 2, 1), 1);
      assert.equal(gamma.sf(Infinity, 2, 1), 0);
      assert.equal(gamma.sf(1, 2, Infinity), 1);

      assert.equal(gamma.logpdf(-1, 2, 1), -Infinity);
      assert.equal(gamma.logpdf(-Infinity, 2, 1), -Infinity);
      assert.equal(gamma.logpdf(0, 0.5, 1), Infinity);
      assert.equal(Object.is(gamma.logpdf(0, 1, 1), 0), true);
      assertApproxEqual(gamma.logpdf(0, 1, 2), -Math.log(2), EXACT_TOL);
      assert.equal(gamma.logpdf(0, 2, 1), -Infinity);
      for (const shape of [0.5, 1, 2, 5]) {
        assert.equal(gamma.logpdf(Infinity, shape, 1), -Infinity);
      }

      // Invalid params and NaN guards (including at x = -1, 0, Infinity)
      for (const [x, shape, scale] of [
        [NaN, 2, 1],
        [1, 0, 1],
        [1, -2, 1],
        [1, NaN, 1],
        [1, 2, 0],
        [1, 2, -1],
        [1, 2, NaN],
        [-1, 0, 1],
        [0, 0, 1],
        [Infinity, 0, 1],
        [Infinity, 2, -1],
      ]) {
        assert.equal(Number.isNaN(gamma.sf(x, shape, scale)), true);
        assert.equal(Number.isNaN(gamma.logpdf(x, shape, scale)), true);
      }
    });
  });
});

describe('invgamma pure core distribution (REQ-029 / ADR-001 / AC-04)', () => {
  test('pdf matches R pscl::densigamma references, x <= 0 boundaries, and 1.x oracle', () => {
    assertApproxEqual(invgamma.pdf(0.5, 1, 1), 0.5413411329, TOL_6);
    assertApproxEqual(invgamma.pdf(0.25, 10, 2), 3.970461353, TOL_6);
    assertApproxEqual(invgamma.pdf(0.95, 18, 10), 0.1998306597, TOL_6);
    assert.equal(invgamma.pdf(-5, 2, 4), 0);
    assert.equal(invgamma.pdf(-1, 2, 4), 0);
    assert.equal(invgamma.pdf(0, 2, 4), 0);
    assertApproxEqual(invgamma.pdf(1, 1, 2), 2 * Math.exp(-2), TOL_7);

    for (const [x, shape, scale] of [
      [-5, 2, 4],
      [0, 2, 4],
      [0.5, 1, 1],
      [0.25, 10, 2],
      [0.95, 18, 10],
    ]) {
      assertApproxEqual(
        invgamma.pdf(x, shape, scale),
        jStat.invgamma.pdf(x, shape, scale),
        TOL_7,
        `invgamma.pdf(${x}, ${shape}, ${scale})`
      );
    }
  });

  test('cdf matches R pscl::pigamma references, x <= 0 boundaries, monotonicity, and 1.x oracle', () => {
    assertApproxEqual(invgamma.cdf(0.5, 1, 1), 0.1353353, TOL_6);
    assertApproxEqual(invgamma.cdf(0.25, 10, 2), 0.7166243, TOL_6);
    assertApproxEqual(invgamma.cdf(0.95, 18, 10), 0.9776673, TOL_6);
    assert.equal(invgamma.cdf(-5, 5, 20), 0);
    assert.equal(invgamma.cdf(-1, 2, 4), 0);
    assert.equal(invgamma.cdf(0, 2, 4), 0);
    assertApproxEqual(invgamma.cdf(1, 1, 2), Math.exp(-2), TOL_7);

    const grid = [-1, 0, 0.1, 0.25, 0.5, 1, 2, 5, 20];
    for (const [shape, scale] of [
      [3, 2],
      [1, 1],
    ]) {
      let prev = -1;
      for (const x of grid) {
        const val = invgamma.cdf(x, shape, scale);
        assertApproxEqual(val, jStat.invgamma.cdf(x, shape, scale), TOL_7);
        assert.equal(val >= 0 && val <= 1, true);
        if (x > 0) {
          assert.equal(val > prev, true, `expected strictly increasing invgamma.cdf at x=${x}`);
        } else {
          assert.equal(val, 0);
          assert.equal(val >= prev, true);
        }
        prev = val;
      }
    }
  });

  test('inv matches R pscl::qigamma references, boundaries, round-trips, and 1.x oracle', () => {
    assertApproxEqual(invgamma.inv(0.135, 1, 1), 0.4993806, TOL_5);
    assertApproxEqual(invgamma.inv(0.716, 10, 2), 0.2498429, TOL_5);
    assertApproxEqual(invgamma.inv(Math.exp(-2), 1, 2), 1, TOL_7);
    assert.equal(invgamma.inv(1, 3, 2), Infinity);

    for (const [shape, scale] of [
      [3, 2],
      [1, 1],
    ]) {
      for (const p of ROUND_TRIP_PROBS) {
        const x = invgamma.inv(p, shape, scale);
        assertApproxEqual(x, jStat.invgamma.inv(p, shape, scale), TOL_5);
        assertApproxEqual(invgamma.cdf(x, shape, scale), p, EXACT_TOL);
      }
    }
  });

  test('moments match closed forms including ungated variance (shape <= 2 -> undefined) and 1.x oracle', () => {
    assert.equal(invgamma.mean(0.5, 2), undefined);
    assert.equal(invgamma.mean(1, 2), undefined);
    assertApproxEqual(invgamma.mean(3, 2), 1, EXACT_TOL);
    assertApproxEqual(invgamma.mean(5, 4), 1, EXACT_TOL);

    assertApproxEqual(invgamma.mode(1, 1), 0.5, EXACT_TOL);
    assertApproxEqual(invgamma.mode(3, 2), 0.5, EXACT_TOL);
    assertApproxEqual(invgamma.mode(0.5, 3), 2, EXACT_TOL);

    // Closed-form variance per REQ-029 / ADR-001 / AC-04
    assert.equal(invgamma.variance(0.5, 2), undefined);
    assert.equal(invgamma.variance(1, 2), undefined);
    assert.equal(invgamma.variance(1.5, 2), undefined);
    assert.equal(invgamma.variance(2, 2), undefined);
    assertApproxEqual(invgamma.variance(3, 2), 1, EXACT_TOL);
    assertApproxEqual(invgamma.variance(5, 4), 1 / 3, EXACT_TOL);

    for (const [shape, scale] of [
      [0.5, 2],
      [1, 2],
      [1.5, 2],
      [2, 2],
      [3, 2],
      [5, 4],
    ]) {
      assert.equal(Object.is(invgamma.mean(shape, scale), jStat.invgamma.mean(shape, scale)), true);
      assert.equal(Object.is(invgamma.mode(shape, scale), jStat.invgamma.mode(shape, scale)), true);
      assert.equal(
        Object.is(invgamma.variance(shape, scale), jStat.invgamma.variance(shape, scale)),
        true
      );
    }
  });

  test('sf and logpdf are cancellation-free, handle subnormal ratios, +Infinity, and invalid params', () => {
    withPoisonedMathRandom(() => {
      for (const [shape, scale] of [
        [0.5, 2],
        [1, 1],
        [3, 2],
        [10, 2],
      ]) {
        for (const x of [0.1, 0.25, 0.5, 1, 2, 10]) {
          assertApproxEqual(
            invgamma.cdf(x, shape, scale) + invgamma.sf(x, shape, scale),
            1,
            EXACT_TOL
          );
          assertRelativeEqual(
            Math.exp(invgamma.logpdf(x, shape, scale)),
            invgamma.pdf(x, shape, scale),
            EXACT_TOL
          );
        }
      }

      // Extreme upper tail where 1 - cdf cancels to 0
      assert.equal(1 - invgamma.cdf(1e10, 5, 2), 0);
      assertRelativeEqual(invgamma.sf(1e10, 5, 2), 2.666666666222214e-51, EXACT_TOL);

      // Subnormal/underflowing z = scale / x with shape < 1 preserves representable upper tail
      assertRelativeEqual(invgamma.sf(1e300, 0.25, 1e-100), 1.103262651320828e-100, EXACT_TOL);

      // Small-shape survival probability must stay in [0, 1] without overshooting 1
      assert.equal(invgamma.sf(2, 1e-15, 1) <= 1, true);
      assertApproxEqual(invgamma.sf(2, 1e-15, 1), 1 - 5.59773594776161e-16, 1e-15);

      // Extreme log-density where pdf underflows to 0
      assert.equal(invgamma.pdf(1e300, 2, 1), 0);
      assertApproxEqual(invgamma.logpdf(1e300, 2, 1), -2072.326583694641, 1e-9);

      // Support boundaries and explicit +Infinity -> -Infinity (FA-00905b37e37b)
      assert.equal(invgamma.sf(-1, 3, 2), 1);
      assert.equal(invgamma.sf(-Infinity, 3, 2), 1);
      assert.equal(invgamma.sf(0, 3, 2), 1);
      assert.equal(invgamma.sf(Infinity, 3, 2), 0);

      assert.equal(invgamma.logpdf(-1, 3, 2), -Infinity);
      assert.equal(invgamma.logpdf(-Infinity, 3, 2), -Infinity);
      assert.equal(invgamma.logpdf(0, 3, 2), -Infinity);
      for (const shape of [0.5, 1, 2, 5, Infinity]) {
        assert.equal(invgamma.logpdf(Infinity, shape, 2), -Infinity);
      }

      // Invalid params and NaN guards
      for (const [x, shape, scale] of [
        [NaN, 3, 2],
        [1, 0, 2],
        [1, -1, 2],
        [1, NaN, 2],
        [1, 3, 0],
        [1, 3, -2],
        [1, 3, NaN],
        [-1, 0, 2],
        [0, 3, 0],
        [Infinity, 0, 2],
        [Infinity, 3, -1],
      ]) {
        assert.equal(Number.isNaN(invgamma.sf(x, shape, scale)), true);
        assert.equal(Number.isNaN(invgamma.logpdf(x, shape, scale)), true);
      }
    });
  });
});

describe('chisquare pure core distribution', () => {
  test('pdf matches R dchisq references, x <= 0 boundaries, dof = 2 closed form, and 1.x oracle', () => {
    assertApproxEqual(chisquare.pdf(3.5, 10), 0.03395437, TOL_7);
    assert.equal(chisquare.pdf(0, 5), 0);
    assertApproxEqual(chisquare.pdf(0, 2), 0.5, EXACT_TOL);
    assert.equal(chisquare.pdf(0, 1), Infinity);
    assert.equal(chisquare.pdf(-10, 8), 0);
    assertApproxEqual(chisquare.pdf(2, 2), 0.5 * Math.exp(-1), TOL_7);

    for (const [x, dof] of [
      [-10, 8],
      [0, 1],
      [0, 2],
      [0, 5],
      [2, 2],
      [3.5, 10],
    ]) {
      const actual = chisquare.pdf(x, dof);
      const expected = jStat.chisquare.pdf(x, dof);
      if (!Number.isFinite(expected) || expected === 0) {
        assert.equal(Object.is(actual, expected), true, `chisquare.pdf(${x}, ${dof})`);
      } else {
        assertApproxEqual(actual, expected, TOL_7, `chisquare.pdf(${x}, ${dof})`);
      }
    }
  });

  test('cdf matches R pchisq references, boundaries, monotonicity, and 1.x oracle', () => {
    assertApproxEqual(chisquare.cdf(2.5, 8), 0.03826905, TOL_7);
    assert.equal(chisquare.cdf(-5, 21), 0);
    assert.equal(chisquare.cdf(0, 1), 0);
    assert.equal(chisquare.cdf(0, 2), 0);
    assert.equal(chisquare.cdf(0, 5), 0);
    assertApproxEqual(chisquare.cdf(2, 2), 1 - Math.exp(-1), TOL_7);

    const grid = [-1, 0, 0.5, 1, 2, 5, 10, 20, 40];
    for (const dof of [1, 5]) {
      let prev = -1;
      for (const x of grid) {
        const val = chisquare.cdf(x, dof);
        assertApproxEqual(val, jStat.chisquare.cdf(x, dof), TOL_7);
        assert.equal(val >= 0 && val <= 1, true);
        if (x > 0) {
          assert.equal(val > prev, true, `expected strictly increasing chisquare.cdf at x=${x}`);
        } else {
          assert.equal(val, 0);
          assert.equal(val >= prev, true);
        }
        prev = val;
      }
    }
  });

  test('inv matches R qchisq references, round-trips, and 1.x oracle', () => {
    assertApproxEqual(chisquare.inv(0.95, 10), 18.30704, TOL_5);
    assertApproxEqual(chisquare.inv(0.85, 10), 14.53394, TOL_5);
    assertApproxEqual(chisquare.inv(0.5, 2), 2 * Math.log(2), TOL_7);

    for (const dof of [1, 8]) {
      for (const p of ROUND_TRIP_PROBS) {
        const x = chisquare.inv(p, dof);
        assertApproxEqual(x, jStat.chisquare.inv(p, dof), TOL_5);
        assertApproxEqual(chisquare.cdf(x, dof), p, EXACT_TOL);
      }
    }
  });

  test('moments match closed forms, Wilson-Hilferty median, and 1.x oracle', () => {
    for (const dof of [1, 2, 5, 10]) {
      assert.equal(chisquare.mean(dof), dof);
      assert.equal(chisquare.variance(dof), 2 * dof);
      assert.equal(Object.is(chisquare.mean(dof), jStat.chisquare.mean(dof)), true);
      assert.equal(Object.is(chisquare.variance(dof), jStat.chisquare.variance(dof)), true);
      assert.equal(Object.is(chisquare.mode(dof), jStat.chisquare.mode(dof)), true);
      assert.equal(Object.is(chisquare.median(dof), jStat.chisquare.median(dof)), true);
    }

    assert.equal(chisquare.mode(1), 0);
    assert.equal(chisquare.mode(2), 0);
    assert.equal(chisquare.mode(5), 3);
    assert.equal(chisquare.mode(10), 8);

    for (const dof of [1, 5, 10]) {
      const expectedMedian = dof * Math.pow(1 - 2 / (9 * dof), 3);
      assertApproxEqual(chisquare.median(dof), expectedMedian, EXACT_TOL);
    }
  });

  test('sf and logpdf hit Issue #182 checkpoint, handle extreme tails, poles, +Infinity, and invalid params', () => {
    withPoisonedMathRandom(() => {
      for (const dof of [1, 2, 4, 8, 20]) {
        for (const x of [0.1, 0.5, 1, 2.5, 8, 20]) {
          assertApproxEqual(chisquare.cdf(x, dof) + chisquare.sf(x, dof), 1, EXACT_TOL);
          assertRelativeEqual(Math.exp(chisquare.logpdf(x, dof)), chisquare.pdf(x, dof), EXACT_TOL);
        }
      }

      // Issue #182 extreme-tail checkpoint where 1 - cdf cancels to 0
      assert.equal(1 - chisquare.cdf(161.1336015828745, 4), 0);
      assertRelativeEqual(chisquare.sf(161.1336015828745, 4), 8.352114133839941e-34, 1e-13);

      // Small-dof upper tail regression (CR2): Q(dof / 2, x / 2) stays positive and matches a * E1(x / 2)
      assert.equal(chisquare.sf(1, 2e-15) > 0, true);
      assertRelativeEqual(chisquare.sf(1, 2e-15), 5.59773594776161e-16, EXACT_TOL);
      assertRelativeEqual(chisquare.sf(2, 2e-15), 1e-15 * 0.21938393439552026, EXACT_TOL);

      // Direct logpdf precision on deep tails (both representable and underflowing pdf)
      assertApproxEqual(chisquare.logpdf(1000, 4), -494.4785390821378, 1e-9);
      assertRelativeEqual(Math.exp(chisquare.logpdf(1000, 4)), chisquare.pdf(1000, 4), EXACT_TOL);
      assert.equal(chisquare.pdf(2000, 4), 0);
      assertApproxEqual(chisquare.logpdf(2000, 4), -993.7853919015778, 1e-9);

      // Support boundaries, poles, and explicit +Infinity -> -Infinity (FA-00905b37e37b)
      assert.equal(chisquare.sf(-1, 4), 1);
      assert.equal(chisquare.sf(-Infinity, 4), 1);
      assert.equal(chisquare.sf(0, 4), 1);
      assert.equal(chisquare.sf(Infinity, 4), 0);

      assert.equal(chisquare.logpdf(-1, 4), -Infinity);
      assert.equal(chisquare.logpdf(-Infinity, 4), -Infinity);
      assert.equal(chisquare.logpdf(0, 1), Infinity);
      assertApproxEqual(chisquare.logpdf(0, 2), -Math.LN2, EXACT_TOL);
      assert.equal(chisquare.logpdf(0, 4), -Infinity);
      for (const dof of [1, 2, 4, 10]) {
        assert.equal(chisquare.logpdf(Infinity, dof), -Infinity);
      }

      // Invalid params and NaN guards
      for (const [x, dof] of [
        [NaN, 4],
        [1, 0],
        [1, -2],
        [1, NaN],
        [-1, 0],
        [0, -1],
        [Infinity, 0],
        [Infinity, -2],
      ]) {
        assert.equal(Number.isNaN(chisquare.sf(x, dof)), true);
        assert.equal(Number.isNaN(chisquare.logpdf(x, dof)), true);
      }
    });
  });
});

describe('gamma, invgamma, and chisquare seeded sampling (AC-06 / ADR-006)', () => {
  test('never invokes Math.random, calls rng with zero args, and rejects non-function rng', () => {
    const receivedArgs = [];
    const baseRng = createSeededRandom('gamma-shard1-poison-check');
    const spyRng = (...args) => {
      receivedArgs.push(args);
      return baseRng();
    };

    withPoisonedMathRandom(() => {
      const gVal = gamma.sample(3, 2, spyRng);
      const igVal = invgamma.sample(5, 4, spyRng);
      const csVal = chisquare.sample(8, spyRng);

      assert.equal(Number.isFinite(gVal) && gVal >= 0, true);
      assert.equal(Number.isFinite(igVal) && igVal > 0, true);
      assert.equal(Number.isFinite(csVal) && csVal >= 0, true);

      for (const badRng of [null, undefined, 42]) {
        assert.throws(() => gamma.sample(3, 2, badRng), TypeError);
        assert.throws(() => invgamma.sample(5, 4, badRng), TypeError);
        assert.throws(() => chisquare.sample(8, badRng), TypeError);
      }
    });

    assert.equal(receivedArgs.length > 0, true);
    for (const args of receivedArgs) {
      assert.deepEqual(args, []);
    }
  });

  test('matches 1.x dist/jstat.js draw order bit-for-bit across shape/dof regimes', () => {
    const parityCases = [
      ['gamma(3, 2)', (rng) => gamma.sample(3, 2, rng), () => jStat.gamma.sample(3, 2)],
      ['gamma(0.5, 2)', (rng) => gamma.sample(0.5, 2, rng), () => jStat.gamma.sample(0.5, 2)],
      ['invgamma(5, 4)', (rng) => invgamma.sample(5, 4, rng), () => jStat.invgamma.sample(5, 4)],
      [
        'invgamma(0.5, 2)',
        (rng) => invgamma.sample(0.5, 2, rng),
        () => jStat.invgamma.sample(0.5, 2),
      ],
      ['chisquare(1)', (rng) => chisquare.sample(1, rng), () => jStat.chisquare.sample(1)],
      ['chisquare(8)', (rng) => chisquare.sample(8, rng), () => jStat.chisquare.sample(8)],
    ];

    for (const [label, coreDraw, legacyDraw] of parityCases) {
      const seed = `parity-${label}`;
      const coreDraws = withPoisonedMathRandom(() => {
        const rng = createSeededRandom(seed);
        return Array.from({ length: 20 }, () => coreDraw(rng));
      });
      const legacyDraws = withOracleSeededRandom(seed, () =>
        Array.from({ length: 20 }, () => legacyDraw())
      );
      assert.equal(coreDraws.length, legacyDraws.length);
      for (let i = 0; i < coreDraws.length; i += 1) {
        assert.equal(Object.is(coreDraws[i], legacyDraws[i]), true, `${label} draw[${i}]`);
      }
    }
  });

  test('is repeatable for identical seeds and diverges across distinct seeds', () => {
    const cases = [
      ['gamma', (rng) => gamma.sample(3, 2, rng)],
      ['invgamma', (rng) => invgamma.sample(5, 4, rng)],
      ['chisquare', (rng) => chisquare.sample(8, rng)],
    ];

    withPoisonedMathRandom(() => {
      for (const [label, draw] of cases) {
        const drawBatch = (seed) => {
          const rng = createSeededRandom(seed);
          return Array.from({ length: 12 }, () => draw(rng));
        };
        const first = drawBatch(`${label}-seed-a`);
        const second = drawBatch(`${label}-seed-a`);
        const other = drawBatch(`${label}-seed-b`);
        assert.deepEqual(first, second, `${label} repeatability`);
        assert.notDeepEqual(first, other, `${label} seed divergence`);
      }
    });
  });

  test('large-sample seeded means match theoretical expectations within 5 CLT SEs', () => {
    const n = 10000;
    const cases = [
      {
        label: 'gamma(3, 2)',
        seed: 106,
        expectedMean: 6,
        expectedVariance: 12,
        strictPositive: false,
        draw: (rng) => gamma.sample(3, 2, rng),
      },
      {
        label: 'gamma(0.5, 2)',
        seed: 107,
        expectedMean: 1,
        expectedVariance: 2,
        strictPositive: false,
        draw: (rng) => gamma.sample(0.5, 2, rng),
      },
      {
        label: 'invgamma(5, 4)',
        seed: 108,
        expectedMean: 1,
        expectedVariance: 1 / 3,
        strictPositive: true,
        draw: (rng) => invgamma.sample(5, 4, rng),
      },
      {
        label: 'chisquare(8)',
        seed: 109,
        expectedMean: 8,
        expectedVariance: 16,
        strictPositive: false,
        draw: (rng) => chisquare.sample(8, rng),
      },
    ];

    withPoisonedMathRandom(() => {
      for (const { label, seed, expectedMean, expectedVariance, strictPositive, draw } of cases) {
        const rng = createSeededRandom(seed);
        let sum = 0;
        for (let i = 0; i < n; i += 1) {
          const x = draw(rng);
          assert.equal(
            Number.isFinite(x) && (strictPositive ? x > 0 : x >= 0),
            true,
            `${label} sample out of support: ${x}`
          );
          sum += x;
        }
        const tol = 5 * Math.sqrt(expectedVariance / n);
        assertApproxEqual(sum / n, expectedMean, tol, `${label} empirical mean`);
      }
    });
  });
});
