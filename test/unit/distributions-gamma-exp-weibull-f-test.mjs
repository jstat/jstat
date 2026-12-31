import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { after, describe, test } from 'node:test';
import { centralF, exponential, weibull } from '../../src/core/distributions/continuous-gamma.ts';
import { centralFCdf } from '../../src/core/distributions/continuous-gamma/exponential-weibull-centralf.ts';

const require = createRequire(import.meta.url);
const { jStat, withOracleSeededRandom } = require('../fixtures/oracle-1.9.6.js');
const { assertApproxEqual, assertRelativeEqual, createSeededRandom } = require('../helpers.js');

const ROUND_TRIP_PROBS = [0.01, 0.1, 0.25, 0.5, 0.75, 0.9, 0.99];
const TOL_6 = 1e-6;
const TOL_7 = 1e-7;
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

describe('exponential pure core distribution', () => {
  test('pdf, cdf, and inv match closed forms, support boundaries, monotonicity, and 1.x oracle', () => {
    assert.equal(exponential.pdf(-1, 1), 0);
    assert.equal(exponential.pdf(-0.001, 2.5), 0);
    assert.equal(exponential.pdf(0, 1), 1);
    assert.equal(exponential.pdf(0, 2.5), 2.5);
    assertApproxEqual(exponential.pdf(1, 1), Math.exp(-1), EXACT_TOL);
    assertApproxEqual(exponential.pdf(2, 0.5), 0.5 * Math.exp(-1), EXACT_TOL);
    assertApproxEqual(exponential.pdf(1.5, 2), 2 * Math.exp(-3), EXACT_TOL);

    assert.equal(exponential.cdf(-1, 1), 0);
    assert.equal(exponential.cdf(0, 2.5), 0);
    assertApproxEqual(exponential.cdf(1, 1), 1 - Math.exp(-1), EXACT_TOL);
    assertApproxEqual(exponential.cdf(Math.log(2) / 2, 2), 0.5, EXACT_TOL);
    assertApproxEqual(exponential.cdf(1.5, 2), 1 - Math.exp(-3), EXACT_TOL);

    // inv boundaries: exact +0 at p = 0 (fixes #314 -0 artifact), Infinity at p = 1
    assert.equal(Object.is(exponential.inv(0, 2), 0), true);
    assert.equal(exponential.inv(1, 2), Infinity);
    assertApproxEqual(exponential.inv(0.5, 2), Math.log(2) / 2, EXACT_TOL);
    assertApproxEqual(exponential.inv(1 - Math.exp(-3), 2), 1.5, EXACT_TOL);

    const grid = [-2, 0, 0.1, 0.5, 1, 2, 5, 10];
    for (const rate of [0.5, 1.5]) {
      let prev = -1;
      for (const x of grid) {
        assert.equal(Object.is(exponential.pdf(x, rate), jStat.exponential.pdf(x, rate)), true);
        const val = exponential.cdf(x, rate);
        assertApproxEqual(val, jStat.exponential.cdf(x, rate), EXACT_TOL);
        assert.equal(val >= 0 && val <= 1, true);
        if (x > 0) {
          assert.equal(val > prev, true, `expected strictly increasing exponential.cdf at x=${x}`);
        } else {
          assert.equal(val, 0);
          assert.equal(val >= prev, true);
        }
        prev = val;
      }
    }

    for (const rate of [1, 2.5]) {
      for (const p of ROUND_TRIP_PROBS) {
        const x = exponential.inv(p, rate);
        assertApproxEqual(x, jStat.exponential.inv(p, rate), EXACT_TOL);
        assertApproxEqual(exponential.cdf(x, rate), p, TOL_7);
      }
    }
  });

  test('moments match closed forms, optional rate on mode, and 1.x oracle', () => {
    assert.equal(exponential.mode.length, 0);
    assert.equal(exponential.mode(), 0);

    for (const rate of [0.5, 1, 2, 5]) {
      assertApproxEqual(exponential.mean(rate), 1 / rate, EXACT_TOL);
      assertApproxEqual(exponential.median(rate), Math.log(2) / rate, EXACT_TOL);
      assert.equal(exponential.mode(rate), 0);
      assertApproxEqual(exponential.variance(rate), 1 / (rate * rate), EXACT_TOL);

      assert.equal(Object.is(exponential.mean(rate), jStat.exponential.mean(rate)), true);
      assert.equal(Object.is(exponential.median(rate), jStat.exponential.median(rate)), true);
      assert.equal(Object.is(exponential.mode(rate), jStat.exponential.mode(rate)), true);
      assert.equal(Object.is(exponential.variance(rate), jStat.exponential.variance(rate)), true);
    }
  });

  test('sf and logpdf are cancellation-free, handle extreme tails, +Infinity, and invalid params', () => {
    withPoisonedMathRandom(() => {
      for (const rate of [0.5, 1, 2.5, 5]) {
        for (const x of [0, 0.1, 0.5, 1, 2, 5]) {
          assertApproxEqual(exponential.cdf(x, rate) + exponential.sf(x, rate), 1, EXACT_TOL);
          assertRelativeEqual(
            Math.exp(exponential.logpdf(x, rate)),
            exponential.pdf(x, rate),
            EXACT_TOL
          );
        }
      }

      // Extreme tail where 1 - cdf cancels to 0 and pdf underflows to 0
      assert.equal(1 - exponential.cdf(500, 1), 0);
      assertRelativeEqual(exponential.sf(500, 1), Math.exp(-500), EXACT_TOL);
      assert.equal(exponential.pdf(1000, 1), 0);
      assert.equal(exponential.logpdf(1000, 1), -1000);

      // Support boundaries, +0 at (0, 1), infinite rate, and explicit +Infinity -> -Infinity (FA-00905b37e37b)
      assert.equal(exponential.sf(-1, 2), 1);
      assert.equal(exponential.sf(-Infinity, 2), 1);
      assert.equal(exponential.sf(0, 2), 1);
      assert.equal(exponential.sf(Infinity, 2), 0);
      assert.equal(exponential.sf(1, Infinity), 0);

      assert.equal(exponential.logpdf(-1, 2), -Infinity);
      assert.equal(exponential.logpdf(-Infinity, 2), -Infinity);
      assert.equal(Object.is(exponential.logpdf(0, 1), 0), true);
      assertApproxEqual(exponential.logpdf(0, 2.5), Math.log(2.5), EXACT_TOL);
      assert.equal(exponential.logpdf(Infinity, 0.5), -Infinity);
      assert.equal(exponential.logpdf(Infinity, 2), -Infinity);
      assert.equal(exponential.logpdf(Infinity, Infinity), -Infinity);

      // Invalid params and NaN guards
      for (const [x, rate] of [
        [NaN, 2],
        [1, 0],
        [1, -2],
        [1, NaN],
        [-1, 0],
        [0, -1],
        [Infinity, 0],
        [Infinity, -2],
      ]) {
        assert.equal(Number.isNaN(exponential.sf(x, rate)), true);
        assert.equal(Number.isNaN(exponential.logpdf(x, rate)), true);
      }
    });
  });
});

describe('weibull pure core distribution (scale-first parameter order)', () => {
  test('pdf matches closed forms, negative-parameter guards, x = 0 shape branches, and 1.x oracle', () => {
    assertApproxEqual(weibull.pdf(1, 1, 1), Math.exp(-1), TOL_7);
    assertApproxEqual(weibull.pdf(3, 1, 1), Math.exp(-3), TOL_7);
    assertApproxEqual(weibull.pdf(1, 2, 1), 0.5 * Math.exp(-0.5), TOL_7);
    assertApproxEqual(weibull.pdf(1, 10, 1), 0.1 * Math.exp(-0.1), TOL_7);
    assertApproxEqual(weibull.pdf(1, 1, 4), 4 * Math.exp(-1), TOL_7);
    assertApproxEqual(weibull.pdf(2, 1, 2), 4 * Math.exp(-4), TOL_7);

    // Outside support or negative parameters return 0
    assert.equal(weibull.pdf(-1, 1, 1), 0);
    assert.equal(weibull.pdf(1, -1, 1), 0);
    assert.equal(weibull.pdf(1, 1, -1), 0);

    // x = 0 branches: shape < 1 -> Infinity, shape === 1 -> 1 / scale, shape > 1 -> 0
    assert.equal(weibull.pdf(0, 2, 0.5), Infinity);
    assertApproxEqual(weibull.pdf(0, 2, 1), 0.5, EXACT_TOL);
    assert.equal(weibull.pdf(0, 2, 2), 0);

    for (const [x, scale, shape] of [
      [-1, 1, 1],
      [1, -1, 1],
      [1, 1, -1],
      [0, 2, 0.5],
      [0, 2, 1],
      [0, 2, 2],
      [1, 2, 1],
      [2, 1, 2],
    ]) {
      assert.equal(
        Object.is(weibull.pdf(x, scale, shape), jStat.weibull.pdf(x, scale, shape)),
        true,
        `weibull.pdf(${x}, ${scale}, ${shape})`
      );
    }
  });

  test('cdf and inv match closed forms, boundaries, monotonicity, round-trips, and 1.x oracle', () => {
    assertApproxEqual(weibull.cdf(1, 1, 1), 1 - Math.exp(-1), TOL_7);
    assertApproxEqual(weibull.cdf(2, 1, 1), 1 - Math.exp(-2), TOL_7);
    assertApproxEqual(weibull.cdf(1, 2, 1), 1 - Math.exp(-0.5), TOL_7);
    assertApproxEqual(weibull.cdf(2, 1, 2), 1 - Math.exp(-4), TOL_7);
    assert.equal(weibull.cdf(-1, 2, 1.5), 0);
    assert.equal(weibull.cdf(0, 2, 1.5), 0);

    const grid = [-1, 0, 0.25, 0.5, 1, 2, 4, 8];
    for (const [scale, shape] of [
      [2, 1.5],
      [1, 0.5],
    ]) {
      let prev = -1;
      for (const x of grid) {
        const val = weibull.cdf(x, scale, shape);
        assertApproxEqual(val, jStat.weibull.cdf(x, scale, shape), EXACT_TOL);
        assert.equal(val >= 0 && val <= 1, true);
        if (x > 0) {
          assert.equal(val > prev, true, `expected strictly increasing weibull.cdf at x=${x}`);
        } else {
          assert.equal(val, 0);
          assert.equal(val >= prev, true);
        }
        prev = val;
      }
    }

    assertApproxEqual(weibull.inv(0, 2, 1.5), 0, 0);
    assertApproxEqual(weibull.inv(0.5, 2, 1.5), 2 * Math.pow(Math.log(2), 1 / 1.5), EXACT_TOL);
    assertApproxEqual(weibull.inv(1 - Math.exp(-4), 1, 2), 2, EXACT_TOL);

    for (const [scale, shape] of [
      [2, 1.5],
      [1.5, 0.5],
    ]) {
      for (const p of ROUND_TRIP_PROBS) {
        const x = weibull.inv(p, scale, shape);
        assertApproxEqual(x, jStat.weibull.inv(p, scale, shape), EXACT_TOL);
        assertApproxEqual(weibull.cdf(x, scale, shape), p, TOL_7);
      }
    }
  });

  test('moments verify scale-first asymmetry, closed forms within 1e-7, and exact 1.x oracle parity', () => {
    // Explicit scale-first asymmetry: Gamma(1 + 1/shape) differs between (2, 1) and (1, 2)
    assertApproxEqual(weibull.mean(1, 1), 1, TOL_7);
    assertApproxEqual(weibull.mean(2, 1), 2, TOL_7);
    assertApproxEqual(weibull.mean(1, 2), Math.sqrt(Math.PI) / 2, TOL_7);

    assertApproxEqual(weibull.median(1, 1), Math.log(2), TOL_7);
    assertApproxEqual(weibull.median(1, 2), Math.sqrt(Math.log(2)), TOL_7);
    assertApproxEqual(weibull.median(2, 1), 2 * Math.log(2), TOL_7);

    assert.equal(weibull.mode(2, 0.5), 0);
    assert.equal(weibull.mode(1, 1), 0);
    assertApproxEqual(weibull.mode(1, 2), Math.sqrt(0.5), TOL_7);
    assertApproxEqual(weibull.mode(3, 2), 3 * Math.sqrt(0.5), TOL_7);

    assertApproxEqual(weibull.variance(1, 1), 1, TOL_7);
    assertApproxEqual(weibull.variance(1, 2), 1 - Math.PI / 4, TOL_7);
    assertApproxEqual(weibull.variance(3, 2), 9 * (1 - Math.PI / 4), TOL_7);

    for (const [scale, shape] of [
      [1, 1],
      [2, 1],
      [1, 2],
      [2, 0.5],
      [3, 2],
    ]) {
      assertApproxEqual(weibull.mean(scale, shape), jStat.weibull.mean(scale, shape), TOL_7);
      assert.equal(
        Object.is(weibull.median(scale, shape), jStat.weibull.median(scale, shape)),
        true
      );
      assert.equal(Object.is(weibull.mode(scale, shape), jStat.weibull.mode(scale, shape)), true);
      assertApproxEqual(
        weibull.variance(scale, shape),
        jStat.weibull.variance(scale, shape),
        TOL_7
      );
    }
  });

  test('sf and logpdf preserve scale-first order, avoid overflow/underflow, and handle poles/+Infinity/NaN', () => {
    withPoisonedMathRandom(() => {
      for (const [scale, shape] of [
        [1, 0.5],
        [2, 1],
        [2, 1.5],
        [1, 2],
      ]) {
        for (const x of [0.1, 0.5, 1, 2, 4]) {
          assertApproxEqual(
            weibull.cdf(x, scale, shape) + weibull.sf(x, scale, shape),
            1,
            EXACT_TOL
          );
          assertRelativeEqual(
            Math.exp(weibull.logpdf(x, scale, shape)),
            weibull.pdf(x, scale, shape),
            EXACT_TOL
          );
        }
      }

      // Scale-first asymmetry: (scale=2, shape=1) !== (scale=1, shape=2)
      assert.notEqual(weibull.sf(2, 2, 1), weibull.sf(2, 1, 2));
      assert.notEqual(weibull.logpdf(2, 2, 1), weibull.logpdf(2, 1, 2));

      // Extreme upper tail where 1 - cdf cancels to 0 and pdf underflows to 0
      assert.equal(1 - weibull.cdf(10, 1, 2), 0);
      assertRelativeEqual(weibull.sf(10, 1, 2), Math.exp(-100), EXACT_TOL);
      assert.equal(weibull.pdf(100, 1, 2), 0);
      assertApproxEqual(weibull.logpdf(100, 1, 2), -9994.701682633451, 1e-9);

      // Ratio overflow/underflow fallback for extreme scale/x pairs (CR3 exact numerical power terms)
      assertRelativeEqual(weibull.sf(1e200, 1e-200, 0.001), 0.08111507678432228, EXACT_TOL);
      assertRelativeEqual(weibull.sf(1e-200, 1e200, 0.001), 0.6715900491278007, EXACT_TOL);
      assertApproxEqual(
        weibull.logpdf(1e-200, 1e200, 0.001),
        196.6 * Math.LN10 - Math.pow(10, -0.4),
        1e-11
      );
      assertApproxEqual(
        weibull.logpdf(1e200, 1e-200, 0.001),
        -202.6 * Math.LN10 - Math.pow(10, 0.4),
        1e-11
      );

      // Support boundaries, poles, +0 at (0, 1, 1), and explicit +Infinity -> -Infinity (FA-00905b37e37b)
      assert.equal(weibull.sf(-1, 2, 1.5), 1);
      assert.equal(weibull.sf(-Infinity, 2, 1.5), 1);
      assert.equal(weibull.sf(0, 2, 1.5), 1);
      assert.equal(weibull.sf(Infinity, 2, 1.5), 0);

      assert.equal(weibull.logpdf(-1, 2, 1.5), -Infinity);
      assert.equal(weibull.logpdf(-Infinity, 2, 1.5), -Infinity);
      assert.equal(weibull.logpdf(0, 2, 0.5), Infinity);
      assert.equal(Object.is(weibull.logpdf(0, 1, 1), 0), true);
      assertApproxEqual(weibull.logpdf(0, 2, 1), -Math.log(2), EXACT_TOL);
      assert.equal(weibull.logpdf(0, 2, 2), -Infinity);
      for (const shape of [0.5, 1, 2]) {
        assert.equal(weibull.logpdf(Infinity, 2, shape), -Infinity);
      }

      // Invalid params and NaN guards
      for (const [x, scale, shape] of [
        [NaN, 2, 1.5],
        [1, 0, 1.5],
        [1, -2, 1.5],
        [1, NaN, 1.5],
        [1, 2, 0],
        [1, 2, -1],
        [1, 2, NaN],
        [-1, 0, 1.5],
        [0, 2, 0],
        [Infinity, 0, 1.5],
        [Infinity, 2, -1],
      ]) {
        assert.equal(Number.isNaN(weibull.sf(x, scale, shape)), true);
        assert.equal(Number.isNaN(weibull.logpdf(x, scale, shape)), true);
      }
    });
  });
});

describe('centralF pure core distribution and centralFCdf leaf helper', () => {
  test('pdf covers df1 < 2, df1 === 2, df1 > 2, huge-df stability, betafn NaN narrowing, and 1.x oracle', () => {
    assert.equal(centralF.pdf(-3, 4, 11), 0);

    // df1 < 2
    assert.equal(centralF.pdf(0, 1, 1), Infinity);
    assert.equal(centralF.pdf(0, 1, 20), Infinity);
    assertApproxEqual(centralF.pdf(0.2, 1, 3), 0.722349, TOL_7);
    assertApproxEqual(centralF.pdf(5, 1, 200), 0.0148982, TOL_7);

    // df1 === 2
    assert.equal(centralF.pdf(0, 2, 1), 1);
    assert.equal(centralF.pdf(0, 2, 15), 1);
    assertApproxEqual(centralF.pdf(0.8, 2, 10), 0.4104423, TOL_7);
    assertApproxEqual(centralF.pdf(0.8, 2, 10), Math.pow(1 + 0.16, -6), TOL_7);
    assertApproxEqual(centralF.pdf(4.099, 2, 140), 0.01759074, TOL_7);

    // df1 > 2 (binomialPdf overflow-avoidance path)
    assert.equal(centralF.pdf(0, 3, 5), 0);
    assertApproxEqual(centralF.pdf(0.4, 3, 10), 0.6733766, TOL_7);
    assertApproxEqual(centralF.pdf(1, 100, 100), 1.989731, TOL_7);
    assertApproxEqual(centralF.pdf(2.5, 50, 200), 0.00003610325, TOL_7);
    assertApproxEqual(centralF.pdf(10, 300, 10), 8.304129e-5, TOL_7);

    // Huge-df log-domain stability via binomialPdf:
    // f(1; 2000, 2000) = 500 * C(2000, 1000) * 2^-2000 = 8.919505572813614
    const hugePdf = centralF.pdf(1, 2000, 2000);
    assert.equal(Number.isFinite(hugePdf), true);
    assertApproxEqual(hugePdf, 8.919505572813614, TOL_6);

    // betafn undefined -> NaN narrowing for df1 <= 2 with invalid df1 <= 0 or df2 <= 0
    for (const [x, df1, df2] of [
      [1, 1, 0],
      [1, 1, -2],
      [1, -1, 5],
      [1, 0, 5],
    ]) {
      const actual = centralF.pdf(x, df1, df2);
      assert.equal(typeof actual, 'number');
      assert.equal(Number.isNaN(actual), true, `centralF.pdf(${x}, ${df1}, ${df2})`);
    }

    // 1.x oracle parity on standard valid inputs (within 1.x gammafn/betafn precision)
    for (const [x, df1, df2] of [
      [-3, 4, 11],
      [0, 1, 1],
      [0.2, 1, 3],
      [5, 1, 200],
      [0, 2, 1],
      [0.8, 2, 10],
      [4.099, 2, 140],
      [0, 3, 5],
      [0.4, 3, 10],
      [1, 100, 100],
      [2.5, 50, 200],
      [10, 300, 10],
    ]) {
      const actual = centralF.pdf(x, df1, df2);
      const expected = jStat.centralF.pdf(x, df1, df2);
      if (!Number.isFinite(expected) || expected === 0) {
        assert.equal(Object.is(actual, expected), true, `centralF.pdf(${x}, ${df1}, ${df2})`);
      } else {
        assertApproxEqual(actual, expected, TOL_7, `centralF.pdf(${x}, ${df1}, ${df2})`);
      }
    }
  });

  test('cdf and centralFCdf match R pf, ftest parity, ibeta false -> NaN narrowing, and monotonicity', () => {
    assert.strictEqual(centralFCdf, centralF.cdf);

    assertApproxEqual(centralFCdf(0.2, 1, 3), 0.3149623575, TOL_7);
    assertApproxEqual(centralFCdf(1, 100, 100), 0.5, TOL_7);
    assertApproxEqual(centralFCdf(2.5, 50, 200), 0.9999962786, TOL_7);
    assertApproxEqual(centralFCdf(0.8, 2, 10), 0.5238869846, TOL_7);
    assertApproxEqual(centralFCdf(0.4, 3, 10), 0.2439174275, TOL_7);
    assert.equal(centralFCdf(0, 3, 5), 0);
    assert.equal(centralFCdf(0, 2, 1), 0);
    assert.equal(centralFCdf(0, 1, 1), 0);
    assert.equal(centralFCdf(-5, 5, 20), 0);

    // Upper support boundary x = Infinity with valid positive finite degrees of freedom
    assert.equal(centralFCdf(Infinity, 5, 12), 1);
    assert.equal(centralFCdf(Infinity, 1, 1), 1);
    assert.equal(1 - centralFCdf(Infinity, 5, 12), 0);
    for (const [df1, df2] of [
      [0, 12],
      [5, -1],
      [Infinity, 12],
      [5, Infinity],
    ]) {
      assert.equal(Number.isNaN(centralFCdf(Infinity, df1, df2)), true);
    }

    // M04 hypothesis.ts parity: 1 - centralFCdf(fscore, df1, df2) agrees with jStat.ftest within 1.x ibeta precision
    for (const [fscore, df1, df2] of [
      [0.2, 1, 3],
      [0.8, 2, 10],
      [2.5, 50, 200],
      [4.5, 3, 12],
    ]) {
      assertApproxEqual(
        1 - centralFCdf(fscore, df1, df2),
        jStat.ftest(fscore, df1, df2),
        TOL_6,
        `ftest parity for (${fscore}, ${df1}, ${df2})`
      );
    }

    // ibeta false -> NaN narrowing when (df1 * x) / (df1 * x + df2) falls outside [0, 1]
    for (const [x, df1, df2] of [
      [1, 5, -1],
      [1, 2, -5],
      [1, -1, 5],
    ]) {
      const actual = centralFCdf(x, df1, df2);
      assert.equal(typeof actual, 'number');
      assert.equal(Number.isNaN(actual), true, `centralFCdf(${x}, ${df1}, ${df2})`);
    }

    const grid = [-1, 0, 0.2, 0.5, 1, 2, 5, 10];
    for (const [df1, df2] of [
      [1, 3],
      [2, 10],
      [5, 12],
    ]) {
      let prev = -1;
      for (const x of grid) {
        const val = centralF.cdf(x, df1, df2);
        assertApproxEqual(val, jStat.centralF.cdf(x, df1, df2), TOL_6);
        assert.equal(val >= 0 && val <= 1, true);
        if (x > 0) {
          assert.equal(val > prev, true, `expected strictly increasing centralF.cdf at x=${x}`);
        } else {
          assert.equal(val, 0);
          assert.equal(val >= prev, true);
        }
        prev = val;
      }
    }
  });

  test('inv matches closed forms, boundaries, round-trips, and 1.x oracle', () => {
    assertApproxEqual(centralF.inv(0.5, 5, 5), 1, TOL_7);
    assertApproxEqual(centralF.inv(0.5, 100, 100), 1, TOL_7);
    assertApproxEqual(centralF.inv(0.75, 2, 4), 2, TOL_7);
    assertApproxEqual(centralF.inv(0.5, 2, 10), 5 * (Math.pow(2, 0.2) - 1), TOL_7);
    assert.equal(centralF.inv(0, 5, 12), 0);
    assert.equal(centralF.inv(1, 5, 12), Infinity);
    assert.equal(centralF.cdf(centralF.inv(0, 5, 12), 5, 12), 0);
    assert.equal(centralF.cdf(centralF.inv(1, 5, 12), 5, 12), 1);

    for (const [df1, df2] of [
      [1, 3],
      [2, 10],
      [5, 12],
    ]) {
      for (const p of ROUND_TRIP_PROBS) {
        const x = centralF.inv(p, df1, df2);
        assertApproxEqual(x, jStat.centralF.inv(p, df1, df2), TOL_6);
        assertApproxEqual(centralF.cdf(x, df1, df2), p, EXACT_TOL);
      }
    }
  });

  test('moments match closed forms, undefined boundaries, mean arity, and 1.x oracle', () => {
    assert.equal(centralF.mean.length, 2);
    assert.equal(centralF.mean(5, 1), undefined);
    assert.equal(centralF.mean(5, 2), undefined);
    assertApproxEqual(centralF.mean(5, 4), 2, EXACT_TOL);
    assertApproxEqual(centralF.mean(10, 20), 10 / 9, EXACT_TOL);

    assert.equal(centralF.mode(1, 10), undefined);
    assert.equal(centralF.mode(2, 10), undefined);
    assertApproxEqual(centralF.mode(4, 10), 5 / 12, EXACT_TOL);
    assertApproxEqual(centralF.mode(10, 20), 8 / 11, EXACT_TOL);

    assert.equal(centralF.variance(5, 2), undefined);
    assert.equal(centralF.variance(5, 3), undefined);
    assert.equal(centralF.variance(5, 4), undefined);
    assertApproxEqual(centralF.variance(5, 6), 4.05, EXACT_TOL);
    assertApproxEqual(centralF.variance(10, 20), 35 / 81, EXACT_TOL);

    for (const [df1, df2] of [
      [1, 10],
      [2, 10],
      [5, 1],
      [5, 2],
      [5, 3],
      [5, 4],
      [5, 6],
      [10, 20],
    ]) {
      assert.equal(Object.is(centralF.mean(df1, df2), jStat.centralF.mean(df1, df2)), true);
      assert.equal(Object.is(centralF.mode(df1, df2), jStat.centralF.mode(df1, df2)), true);
      assert.equal(Object.is(centralF.variance(df1, df2), jStat.centralF.variance(df1, df2)), true);
    }
  });

  test('sf and logpdf prevent overflow/cancellation (FA-fec745c4cf89, FA-00905b37e37b) and validate domain', () => {
    withPoisonedMathRandom(() => {
      for (const [df1, df2] of [
        [1, 3],
        [2, 10],
        [5, 12],
        [10, 20],
      ]) {
        for (const x of [0.1, 0.5, 1, 2, 5]) {
          assertApproxEqual(centralF.cdf(x, df1, df2) + centralF.sf(x, df1, df2), 1, EXACT_TOL);
          assertRelativeEqual(
            Math.exp(centralF.logpdf(x, df1, df2)),
            centralF.pdf(x, df1, df2),
            EXACT_TOL
          );
        }
      }

      // FA-fec745c4cf89: df1 * x overflows to Infinity, scaled ratio preserves representable 1e-308 tail
      assertRelativeEqual(centralF.sf(1e308, 4, 2), 1e-308, EXACT_TOL);

      // Small-x complement guard avoids z rounding to 1 while df2 >> df1 stays cancellation-free
      assertRelativeEqual(
        centralF.sf(1e-20, 0.02, 2),
        1 - Math.pow((0.02 * 1e-20) / (0.02 * 1e-20 + 2), 0.01),
        EXACT_TOL
      );
      assert.equal(1 - centralF.cdf(50, 10, 1000), 0);
      assertRelativeEqual(centralF.sf(50, 10, 1000), 3.0003813684080655e-81, EXACT_TOL);

      // Log-ratio / log-space underflow tail & infinite-df branches in centralF.sf (CR1)
      // Closed-form F(2, d) survival: (d / (2x + d))^(d / 2) = exp((d / 2) * (ln(d) - ln(2) - ln(x)))
      const f2dRef = Math.exp(0.5e-16 * (Math.log(1e-16) - Math.LN2 - Math.log(1e308)));
      assert.equal(centralF.sf(1e308, 2, 1e-16) < 1, true);
      assertApproxEqual(centralF.sf(1e308, 2, 1e-16), f2dRef, 1e-15);
      assertRelativeEqual(
        centralF.sf(1e308, 2, 0.5),
        Math.exp(0.25 * (Math.log(0.5) - Math.LN2 - Math.log(1e308))),
        EXACT_TOL
      );
      assertApproxEqual(centralF.sf(1e308, 1, 1e-16), 0.9999999999999627, 1e-15);
      assert.equal(centralF.sf(1e308, 1e200, 1e-200), 1);
      assertRelativeEqual(centralF.sf(1e308, 1e200, 2), 1e-308, EXACT_TOL);
      assertRelativeEqual(centralF.sf(1, 1e308, 1), 0.6826894921370859, EXACT_TOL);
      assert.equal(centralF.sf(1e308, 2, 1000), 0);
      assert.equal(centralF.sf(1e308, 1, 1e308), 0);
      assert.equal(centralF.sf(1e-200, 1e-200, 1e200), 1);
      assert.equal(centralF.sf(1, Infinity, 2), 0);
      assert.equal(centralF.sf(1, 4, Infinity), 1);

      // Extreme-tail & large-df logpdf
      assertApproxEqual(centralF.logpdf(1e308, 4, 2), -1418.3924172843322, 1e-9);
      assert.equal(centralF.pdf(1e100, 10, 20), 0);
      assertApproxEqual(centralF.logpdf(1e100, 10, 20), -2516.700790615542, 1e-9);
      assertApproxEqual(
        centralF.logpdf(1, 2000, 2000),
        Math.log(centralF.pdf(1, 2000, 2000)),
        EXACT_TOL
      );

      // Support boundaries, poles, +0 at (0, 2, df2), and explicit +Infinity -> -Infinity (FA-00905b37e37b)
      assert.equal(centralF.sf(-1, 5, 10), 1);
      assert.equal(centralF.sf(-Infinity, 5, 10), 1);
      assert.equal(centralF.sf(0, 5, 10), 1);
      assert.equal(centralF.sf(Infinity, 5, 10), 0);

      assert.equal(centralF.logpdf(-1, 5, 10), -Infinity);
      assert.equal(centralF.logpdf(-Infinity, 5, 10), -Infinity);
      assert.equal(centralF.logpdf(0, 1, 5), Infinity);
      assert.equal(Object.is(centralF.logpdf(0, 2, 10), 0), true);
      assert.equal(centralF.logpdf(0, 4, 10), -Infinity);
      for (const df1 of [1, 2, 4]) {
        assert.equal(centralF.logpdf(Infinity, df1, 5), -Infinity);
      }

      // Invalid params and NaN guards
      for (const [x, df1, df2] of [
        [NaN, 4, 6],
        [1, 0, 6],
        [1, -2, 6],
        [1, NaN, 6],
        [1, 4, 0],
        [1, 4, -2],
        [1, 4, NaN],
        [-1, 0, 6],
        [0, 4, 0],
        [Infinity, 0, 6],
        [Infinity, 4, -1],
      ]) {
        assert.equal(Number.isNaN(centralF.sf(x, df1, df2)), true);
        assert.equal(Number.isNaN(centralF.logpdf(x, df1, df2)), true);
      }
    });
  });
});

describe('exponential, weibull, and centralF seeded sampling (AC-06 / ADR-006)', () => {
  test('never invokes Math.random, calls rng with zero args, checks draw count, and rejects non-function rng', () => {
    const receivedArgs = [];
    const baseRng = createSeededRandom('gamma-shard2-poison-check');
    const spyRng = (...args) => {
      receivedArgs.push(args);
      return baseRng();
    };

    withPoisonedMathRandom(() => {
      const beforeExp = receivedArgs.length;
      const expVal = exponential.sample(2, spyRng);
      assert.equal(receivedArgs.length - beforeExp, 1);

      const beforeWeib = receivedArgs.length;
      const weibVal = weibull.sample(2, 1.5, spyRng);
      assert.equal(receivedArgs.length - beforeWeib, 1);

      const fVal = centralF.sample(10, 20, spyRng);

      assert.equal(Number.isFinite(expVal) && expVal >= 0, true);
      assert.equal(Number.isFinite(weibVal) && weibVal >= 0, true);
      assert.equal(Number.isFinite(fVal) && fVal >= 0, true);

      for (const badRng of [null, undefined, 42]) {
        assert.throws(() => exponential.sample(2, badRng), TypeError);
        assert.throws(() => weibull.sample(2, 1.5, badRng), TypeError);
        assert.throws(() => centralF.sample(10, 20, badRng), TypeError);
      }
    });

    assert.equal(receivedArgs.length > 2, true);
    for (const args of receivedArgs) {
      assert.deepEqual(args, []);
    }
  });

  test('matches 1.x dist/jstat.js draw order bit-for-bit across all 3 samplers', () => {
    const parityCases = [
      ['exponential(2)', (rng) => exponential.sample(2, rng), () => jStat.exponential.sample(2)],
      ['weibull(2, 2)', (rng) => weibull.sample(2, 2, rng), () => jStat.weibull.sample(2, 2)],
      [
        'weibull(1.5, 0.5)',
        (rng) => weibull.sample(1.5, 0.5, rng),
        () => jStat.weibull.sample(1.5, 0.5),
      ],
      [
        'centralF(10, 20)',
        (rng) => centralF.sample(10, 20, rng),
        () => jStat.centralF.sample(10, 20),
      ],
      ['centralF(1, 3)', (rng) => centralF.sample(1, 3, rng), () => jStat.centralF.sample(1, 3)],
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
      ['exponential', (rng) => exponential.sample(2, rng)],
      ['weibull', (rng) => weibull.sample(2, 2, rng)],
      ['centralF', (rng) => centralF.sample(10, 20, rng)],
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
        label: 'exponential(2)',
        seed: 110,
        expectedMean: 0.5,
        expectedVariance: 0.25,
        draw: (rng) => exponential.sample(2, rng),
      },
      {
        label: 'weibull(2, 2)',
        seed: 111,
        expectedMean: Math.sqrt(Math.PI),
        expectedVariance: 4 * (1 - Math.PI / 4),
        draw: (rng) => weibull.sample(2, 2, rng),
      },
      {
        label: 'centralF(10, 20)',
        seed: 112,
        expectedMean: 10 / 9,
        expectedVariance: 35 / 81,
        draw: (rng) => centralF.sample(10, 20, rng),
      },
    ];

    withPoisonedMathRandom(() => {
      for (const { label, seed, expectedMean, expectedVariance, draw } of cases) {
        const rng = createSeededRandom(seed);
        let sum = 0;
        for (let i = 0; i < n; i += 1) {
          const x = draw(rng);
          assert.equal(Number.isFinite(x) && x >= 0, true, `${label} sample out of support: ${x}`);
          sum += x;
        }
        const tol = 5 * Math.sqrt(expectedVariance / n);
        assertApproxEqual(sum / n, expectedMean, tol, `${label} empirical mean`);
      }
    });
  });
});
