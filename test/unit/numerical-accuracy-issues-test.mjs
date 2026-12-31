import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { describe, test } from 'node:test';
import {
  arcsine,
  beta,
  cauchy,
  centralF,
  chisquare,
  exponential,
  gamma,
  invgamma,
  kumaraswamy,
  lognormal,
  normal,
  weibull,
} from '../../src/core/distributions/index.ts';
import {
  betafn,
  betaln,
  erfc,
  erfcinv,
  gammafn,
  gammaln,
  gammapinv,
  ibeta,
  ibetainv,
  lowRegGamma,
} from '../../src/core/special.ts';

const require = createRequire(import.meta.url);
const jStat = require('../../dist/jstat.js');
const { assertApproxEqual, assertRelativeEqual } = require('../helpers.js');

describe('Issue #130 — gammafn and gammaln float64 accuracy', () => {
  test('gammafn matches 60-digit mpmath references across (0.1..2.9), negatives, and boundaries', () => {
    // 60-digit mpmath.gamma(x) references for x = 0.1, 0.2, ..., 2.9
    const positiveRefs = [
      [0.1, 9.5135076986687306],
      [0.2, 4.5908437119988026],
      [0.3, 2.9915689876875899],
      [0.4, 2.2181595437576882],
      [0.5, 1.7724538509055161],
      [0.6, 1.4891922488128171],
      [0.7, 1.2980553326475577],
      [0.8, 1.1642297137253033],
      [0.9, 1.0686287021193193],
      [1.0, 1.0],
      [1.5, 0.8862269254527581],
      [2.0, 1.0],
      [2.5, 1.3293403881791375],
      [2.9, 1.8273550806240366],
      [1e-5, 99999.4227942281],
      [1e-12, 999999999999.4227],
      [170, 4.2690680090047051e304],
    ];
    for (const [x, expected] of positiveRefs) {
      assertRelativeEqual(gammafn(x), expected, 1e-12, `core gammafn(${x})`);
      assertRelativeEqual(jStat.gammafn(x), expected, 1e-12, `dist gammafn(${x})`);
    }

    // Exact positive integer factorials up to 22! (gammafn(1..23))
    let fact = 1;
    for (let n = 1; n <= 22; n += 1) {
      if (n > 1) {
        fact *= n - 1;
      }
      assert.equal(gammafn(n), fact, `exact gammafn(${n})`);
    }

    // Reflection branch for negative non-integers (including near-pole arguments)
    const negativeRefs = [
      [-0.5, -3.5449077018110322],
      [-1.5, 2.3632718012073548],
      [-3.5, 0.27008820585226911],
      [-0.999999999, -1000000028.7047166],
    ];
    for (const [x, expected] of negativeRefs) {
      assertRelativeEqual(gammafn(x), expected, 1e-12, `gammafn(${x})`);
    }

    // Poles, NaN, and overflow boundaries
    assert.equal(gammafn(0), Infinity);
    assert.equal(gammafn(-0), -Infinity);
    assert.equal(Number.isNaN(gammafn(-1)), true);
    assert.equal(Number.isNaN(gammafn(-5)), true);
    assert.equal(Number.isNaN(gammafn(-Infinity)), true);
    assert.equal(Number.isNaN(gammafn(NaN)), true);
    assert.equal(Number.isFinite(gammafn(171.6243769536075)), true);
    assert.equal(gammafn(171.6243769536076), Infinity);
  });

  test('gammaln and betafn achieve full float64 precision', () => {
    assert.equal(Object.is(gammaln(1), 0), true);
    assert.equal(Object.is(gammaln(2), 0), true);
    assertRelativeEqual(gammaln(0.5), 0.5723649429247001, 1e-14);
    assertRelativeEqual(gammaln(0.25), 1.2880225246980774, 1e-14);
    assertRelativeEqual(gammaln(10.5), 13.940625219403763, 1e-14);
    assertRelativeEqual(betafn(0.5, 0.5), Math.PI, 1e-14);
    assertRelativeEqual(betaln(0.5, 0.5), Math.log(Math.PI), 1e-14);
  });
});

describe('Issue #314 — far-tail elementary CDF and inverse CDF accuracy', () => {
  test('exponential, weibull, kumaraswamy, cauchy, and arcsine avoid far-tail cancellation', () => {
    // Exponential: exact +0 at 0, zero cancellation at 1e-17 and 1e-16
    assert.equal(Object.is(exponential.inv(0, 1), 0), true);
    assertRelativeEqual(exponential.inv(1e-17, 1), 1e-17, 1e-14);
    assertRelativeEqual(exponential.inv(1e-16, 1), 1e-16, 1e-14);
    assertRelativeEqual(exponential.cdf(1e-17, 1), 1e-17, 1e-14);
    assertRelativeEqual(jStat.exponential.inv(1e-17, 1), 1e-17, 1e-14);

    // Kumaraswamy: accurate at p = 1e-16 (1.x returned 0)
    const kumExpected = 0.00045730505192732634;
    assertRelativeEqual(kumaraswamy.inv(1e-16, 5, 5), kumExpected, 1e-13);
    assertRelativeEqual(jStat.kumaraswamy.inv(1e-16, 5, 5), kumExpected, 1e-13);
    assertRelativeEqual(kumaraswamy.cdf(kumExpected, 5, 5), 1e-16, 1e-12);

    // Weibull: accurate at small p and small shape (1.x had 0.16% and 185% errors)
    assertRelativeEqual(weibull.inv(1e-14, 1, 0.5), 1.00000000000001e-28, 1e-13);
    assertRelativeEqual(weibull.inv(1e-16, 1, 0.1), 1.0000000000000005e-160, 1e-13);
    assertRelativeEqual(weibull.cdf(1e-28, 1, 0.5), 1e-14, 1e-13);
    assert.equal(Object.is(weibull.inv(0, 1, 0.5), 0), true);

    // Cauchy: cotangent identity in far tails (1.x had 1.4e-5 error at 1e-12)
    assertRelativeEqual(cauchy.inv(1e-12, 0, 1), -318309886183.79065, 1e-14);
    assertRelativeEqual(cauchy.cdf(-318309886183.79065, 0, 1), 1e-12, 1e-14);
    assertRelativeEqual(cauchy.cdf(cauchy.inv(1e-12, 0, 1), 0, 1), 1e-12, 1e-14);
    assert.equal(cauchy.inv(0, 0, 1), -Infinity);
    assert.equal(cauchy.inv(1, 0, 1), Infinity);
    assert.equal(cauchy.inv(0.5, 3, 2), 3);

    // Arcsine: sin^2(pi*p/2) avoids 1 - cos(pi*p) cancellation at small p
    assertRelativeEqual(arcsine.inv(1e-12, 0, 1), 2.4674011002723395e-24, 1e-14);
  });
});

describe('Issue #302 — high-precision beta.inv, chisquare/gamma.inv, normal.inv, erfc, and erfcinv', () => {
  test('erfc, erfcinv, normal.cdf, normal.inv, and lognormal.cdf stay accurate in extreme tails', () => {
    // erfc no longer cancels via 1 - erf(x)
    assertRelativeEqual(erfc(10), 2.088487583762545e-45, 1e-13);
    assertRelativeEqual(erfc(20), 5.3958656116079005e-176, 1e-13);
    assert.equal(erfc(Infinity), 0);
    assert.equal(erfc(-Infinity), 2);

    // erfcinv & normal.inv match 60-digit mpmath down to 1e-300
    assertRelativeEqual(erfcinv(1e-20), 6.601580622355143, 1e-13);
    assertRelativeEqual(erfcinv(1e-30), 8.148616223169864, 1e-13);
    assertRelativeEqual(erfcinv(1e-100), 15.065574702592647, 1e-13);
    assertRelativeEqual(erfcinv(1e-300), 26.209469960516124, 1e-13);
    assert.equal(erfcinv(1), 0);
    assert.equal(Number.isNaN(erfcinv(NaN)), true);

    assertRelativeEqual(normal.inv(1e-30, 0, 1), -11.464024688443613, 1e-13);
    assertRelativeEqual(normal.inv(1e-300, 0, 1), -37.0470962993612, 1e-13);
    assertRelativeEqual(jStat.normal.inv(1e-30, 0, 1), -11.464024688443613, 1e-13);
    assertRelativeEqual(normal.cdf(-10, 0, 1), 7.619853024160527e-24, 1e-13);
    assertRelativeEqual(normal.cdf(normal.inv(1e-30, 0, 1), 0, 1), 1e-30, 1e-12);
    assertRelativeEqual(lognormal.cdf(Math.exp(-10), 0, 1), 7.619853024160527e-24, 1e-13);
  });

  test('gammapinv, chisquare.inv, gamma.inv, and invgamma.cdf match mpmath across tails', () => {
    assertRelativeEqual(chisquare.inv(1e-15, 15), 0.07174997854776455, 1e-13);
    assertRelativeEqual(chisquare.inv(1e-30, 15), 0.0007145085978513385, 1e-13);
    assertRelativeEqual(chisquare.inv(1e-15, 1), 1.5707963267949039e-30, 1e-13);
    assertRelativeEqual(chisquare.inv(1 - 1e-15, 15), 105.86379538874588, 1e-13);
    assertRelativeEqual(gamma.inv(1e-15, 7.5, 0.1), 0.0035874989273882276, 1e-13);
    assertRelativeEqual(jStat.chisquare.inv(1e-15, 15), 0.07174997854776455, 1e-13);
    assertRelativeEqual(jStat.gamma.inv(1e-15, 7.5, 0.1), 0.0035874989273882276, 1e-13);

    // Round-trip accuracy in tails
    for (const [p, a] of [
      [1e-15, 7.5],
      [1e-30, 7.5],
      [1e-12, 0.5],
      [0.5, 10],
      [1 - 1e-12, 7.5],
    ]) {
      const x = gammapinv(p, a);
      assertRelativeEqual(lowRegGamma(a, x), p, 1e-12, `lowRegGamma(${a}, gammapinv(${p}, ${a}))`);
    }

    // invgamma.cdf uses uppRegGamma directly without left-tail cancellation
    assertRelativeEqual(invgamma.cdf(1 / 50, 5, 1), 5.4497019829205295e-17, 1e-12);

    // Invalid-domain guards
    assert.equal(Number.isNaN(gammapinv(0.5, 0)), true);
    assert.equal(Number.isNaN(gammapinv(0.5, -1)), true);
    assert.equal(Number.isNaN(gammapinv(NaN, 5)), true);
  });

  test('ibetainv and beta.inv match mpmath at symmetric medians, closed forms, and extreme tails', () => {
    // Exact symmetric median (1.x returned 0.49999992983205555)
    assert.equal(beta.inv(0.5, 0.01, 0.01), 0.5);
    assert.equal(jStat.beta.inv(0.5, 0.01, 0.01), 0.5);
    assert.equal(ibeta(0.5, 0.01, 0.01), 0.5);

    // Extreme lower/upper tails and small shapes
    const betaRefs = [
      [1e-12, 0.5, 0.5, 2.4674011002723395e-24],
      [1e-12, 15, 1, 0.15848931924611134],
      [1e-12, 1, 15, 6.666666666669778e-14],
      [1e-12, 2, 30, 4.637391036456049e-8],
      [1 - 1e-12, 2, 30, 0.6398434363943692],
      [1e-15, 5, 5, 0.0003802209058197412],
      [0.5, 0.01, 0.02, 3.105592827577112e-13],
    ];
    for (const [p, a, b, expected] of betaRefs) {
      const actual = ibetainv(p, a, b);
      assertRelativeEqual(actual, expected, 1e-12, `ibetainv(${p}, ${a}, ${b})`);
      assertRelativeEqual(ibeta(actual, a, b), p, 1e-11, `ibeta round-trip (${p}, ${a}, ${b})`);
    }

    // Invalid-domain guards
    assert.equal(Number.isNaN(ibetainv(0.5, 0, 1)), true);
    assert.equal(Number.isNaN(ibetainv(0.5, 1, -2)), true);
    assert.equal(Number.isNaN(ibetainv(NaN, 2, 3)), true);
  });
});

describe('Issue #313 — centralF.inv extreme-tail accuracy without Infinity overflow', () => {
  test('matches 60-digit mpmath in both extreme upper and lower tails', () => {
    const fRefs = [
      [1 - 1e-9, 1, 1, 4.052847574938224e17],
      [1 - 1e-12, 2, 30, 79.64374125229362],
      [1e-12, 30, 2, 0.012555936434391594],
      [1 - 1e-15, 5, 10, 3270.624308270841],
      [1e-15, 5, 10, 5.660986432909715e-7],
    ];
    for (const [p, df1, df2, expected] of fRefs) {
      const actual = centralF.inv(p, df1, df2);
      assert.equal(Number.isFinite(actual), true, `centralF.inv(${p}, ${df1}, ${df2}) finite`);
      assertRelativeEqual(actual, expected, 1e-11, `centralF.inv(${p}, ${df1}, ${df2})`);
      assertRelativeEqual(
        jStat.centralF.inv(p, df1, df2),
        expected,
        1e-11,
        `dist centralF.inv(${p}, ${df1}, ${df2})`
      );
    }

    // Exact reciprocal symmetry for exact float64 complementary probabilities:
    // F_inv(q, d1, d2) * F_inv(1 - q, d2, d1) === 1
    const q = 1 - 1e-12;
    const pExact = 1 - q;
    assertRelativeEqual(centralF.inv(q, 2, 30) * centralF.inv(pExact, 30, 2), 1, 1e-13);
    assertApproxEqual(centralF.inv(0.5, 10, 10), 1, 1e-14);
    assert.equal(centralF.inv(0, 5, 10), 0);
    assert.equal(centralF.inv(1, 5, 10), Infinity);
  });
});
