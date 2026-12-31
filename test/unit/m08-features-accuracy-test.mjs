import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { after, describe, test } from 'node:test';
import {
  arcsine,
  beta,
  binomial,
  cauchy,
  centralF,
  chisquare,
  exponential,
  gamma,
  hypgeom,
  invgamma,
  kumaraswamy,
  laplace,
  lognormal,
  negbin,
  noncentralt,
  normal,
  pareto,
  poisson,
  studentt,
  triangular,
  tukey,
  uniform,
  weibull,
} from '../../src/core/distributions/index.ts';
import { combinationln, erfc, ibeta, lowRegGamma, uppRegGamma } from '../../src/core/special.ts';

const require = createRequire(import.meta.url);
const { assertApproxEqual, assertRelativeEqual } = require('../helpers.js');

const ORIGINAL_MATH_RANDOM = Math.random;

after(() => {
  assert.strictEqual(Math.random, ORIGINAL_MATH_RANDOM, 'Math.random must remain restored');
});

function withPoisonedMathRandom(fn) {
  const saved = Math.random;
  Math.random = () => {
    throw new Error('Math.random must not be invoked by deterministic M08 pure-core evaluators');
  };
  try {
    return fn();
  } finally {
    Math.random = saved;
  }
}

/** Independent exact binomial CDF via log-space PMF summation (for small/moderate n). */
function exactBinomialCdf(k, n, prob) {
  if (k < 0) {
    return 0;
  }
  if (k >= n) {
    return 1;
  }
  if (prob === 0) {
    return 1;
  }
  if (prob === 1) {
    return 0;
  }
  if (k === 0) {
    return Math.exp(n * Math.log1p(-prob));
  }
  const logP = Math.log(prob);
  const logQ = Math.log1p(-prob);
  let sum = 0;
  for (let i = 0; i <= k; i += 1) {
    sum += Math.exp(combinationln(n, i) + i * logP + (n - i) * logQ);
  }
  return Math.min(1, sum);
}

describe('M08 pure-core differential accuracy: uppRegGamma', () => {
  test('matches deep upper-tail checkpoint, complement identity, closed forms, and guards', () => {
    withPoisonedMathRandom(() => {
      // Naive 1 - lowRegGamma cancels completely to 0 while uppRegGamma stays within 1e-13
      const xDeep = 161.1336015828745 / 2;
      assert.strictEqual(1 - lowRegGamma(2, xDeep), 0);
      assertRelativeEqual(uppRegGamma(2, xDeep), 8.352114133839945e-34, 1e-13);

      // Complement identity across series (x < a + 1) and CF (x >= a + 1) branches
      const complementCases = [
        [0.5, 0.2],
        [0.5, 3],
        [2, 1],
        [2, 5],
        [5, 3],
        [5, 10],
        [20, 15],
        [20, 30],
      ];
      for (const [a, x] of complementCases) {
        assertApproxEqual(
          lowRegGamma(a, x) + uppRegGamma(a, x),
          1,
          1e-13,
          `lowRegGamma + uppRegGamma at (${a}, ${x})`
        );
      }

      // Exact closed forms and CF deep-tail accuracy
      assertRelativeEqual(uppRegGamma(1, 500), Math.exp(-500), 1e-12);
      assertRelativeEqual(uppRegGamma(2, 100), 101 * Math.exp(-100), 1e-12);
      assertRelativeEqual(uppRegGamma(0.5, 50), erfc(Math.sqrt(50)), 1e-12);
      assertRelativeEqual(uppRegGamma(0.5, 100), erfc(10), 1e-12);

      // Endpoints and invalid domain guards
      assert.strictEqual(uppRegGamma(2, 0), 1);
      assert.strictEqual(uppRegGamma(2, Infinity), 0);
      assert.strictEqual(Number.isNaN(uppRegGamma(2, -1)), true);
      assert.strictEqual(Number.isNaN(uppRegGamma(0, 1)), true);
      assert.strictEqual(Number.isNaN(uppRegGamma(-1, 1)), true);
      assert.strictEqual(Number.isNaN(uppRegGamma(Infinity, 1)), true);
      assert.strictEqual(Number.isNaN(uppRegGamma(NaN, 1)), true);
      assert.strictEqual(Number.isNaN(uppRegGamma(2, NaN)), true);
    });
  });
});

describe('M08 pure-core differential accuracy: all 23 survival functions (sf)', () => {
  const ALL_23_SF_CASES = [
    {
      name: 'arcsine',
      dist: arcsine,
      params: [2, 6],
      xs: [3, 4, 5],
      lo: 1,
      hi: 7,
      invalid: [6, 2],
    },
    {
      name: 'beta',
      dist: beta,
      params: [2, 5],
      xs: [0.1, 0.4, 0.8],
      lo: -0.1,
      hi: 1.1,
      invalid: [0, 2],
    },
    {
      name: 'binomial',
      dist: binomial,
      params: [20, 0.35],
      xs: [2, 7, 12],
      lo: -1,
      hi: 20,
      invalid: [10, 1.5],
    },
    {
      name: 'cauchy',
      dist: cauchy,
      params: [1, 2],
      xs: [-3, 1, 5],
      lo: -Infinity,
      hi: Infinity,
      invalid: [0, 0],
    },
    {
      name: 'centralF',
      dist: centralF,
      params: [5, 12],
      xs: [0.3, 1.2, 4],
      lo: -1,
      hi: Infinity,
      invalid: [0, 5],
    },
    {
      name: 'chisquare',
      dist: chisquare,
      params: [6],
      xs: [1, 5, 12],
      lo: -1,
      hi: Infinity,
      invalid: [0],
    },
    {
      name: 'exponential',
      dist: exponential,
      params: [2],
      xs: [0.1, 0.5, 2],
      lo: -1,
      hi: Infinity,
      invalid: [0],
    },
    {
      name: 'gamma',
      dist: gamma,
      params: [3, 2],
      xs: [1, 5, 12],
      lo: -1,
      hi: Infinity,
      invalid: [0, 2],
    },
    {
      name: 'hypgeom',
      dist: hypgeom,
      params: [20, 8, 5],
      xs: [0, 2, 4],
      lo: -1,
      hi: 5,
      invalid: [20, 25, 5],
    },
    {
      name: 'invgamma',
      dist: invgamma,
      params: [3, 2],
      xs: [0.3, 1, 3],
      lo: -1,
      hi: Infinity,
      invalid: [0, 2],
    },
    {
      name: 'kumaraswamy',
      dist: kumaraswamy,
      params: [2, 3],
      xs: [0.2, 0.5, 0.8],
      lo: -0.1,
      hi: 1.1,
      invalid: [0, 3],
    },
    {
      name: 'laplace',
      dist: laplace,
      params: [1, 2],
      xs: [-3, 1, 5],
      lo: -Infinity,
      hi: Infinity,
      invalid: [1, NaN],
    },
    {
      name: 'lognormal',
      dist: lognormal,
      params: [0.5, 0.6],
      xs: [0.5, 1.5, 4],
      lo: -1,
      hi: Infinity,
      invalid: [0, 0],
    },
    {
      name: 'negbin',
      dist: negbin,
      params: [5, 0.35],
      xs: [1, 6, 15],
      lo: -1,
      hi: Infinity,
      invalid: [0, 0.5],
    },
    {
      name: 'noncentralt',
      dist: noncentralt,
      params: [6, 2],
      xs: [-1, 1, 4],
      lo: -Infinity,
      hi: Infinity,
      invalid: [0, 2],
    },
    {
      name: 'normal',
      dist: normal,
      params: [2, 3],
      xs: [-2, 2, 6],
      lo: -Infinity,
      hi: Infinity,
      invalid: [0, 0],
    },
    {
      name: 'pareto',
      dist: pareto,
      params: [2, 3],
      xs: [2.5, 4, 10],
      lo: 1,
      hi: Infinity,
      invalid: [0, 3],
    },
    {
      name: 'poisson',
      dist: poisson,
      params: [4],
      xs: [0, 3, 8],
      lo: -1,
      hi: Infinity,
      invalid: [-1],
    },
    {
      name: 'studentt',
      dist: studentt,
      params: [8],
      xs: [-2, 0, 2.5],
      lo: -Infinity,
      hi: Infinity,
      invalid: [0],
    },
    {
      name: 'triangular',
      dist: triangular,
      params: [1, 11, 5],
      xs: [2, 5, 8],
      lo: 0,
      hi: 12,
      invalid: [5, 10, 4],
    },
    {
      name: 'tukey',
      dist: tukey,
      params: [2, 100],
      xs: [1, 2, 3],
      lo: -1,
      hi: Infinity,
      invalid: [1, 10],
    },
    {
      name: 'uniform',
      dist: uniform,
      params: [2, 6],
      xs: [2.5, 4, 5.5],
      lo: 1,
      hi: 7,
      invalid: [6, 2],
    },
    {
      name: 'weibull',
      dist: weibull,
      params: [2, 1.5],
      xs: [0.5, 2, 5],
      lo: -1,
      hi: Infinity,
      invalid: [0, 1.5],
    },
  ];

  test('satisfies cdf + sf === 1, endpoints, and invalid-param guards across all 23 distributions', () => {
    withPoisonedMathRandom(() => {
      assert.strictEqual(ALL_23_SF_CASES.length, 23);
      for (const { name, dist, params, xs, lo, hi, invalid } of ALL_23_SF_CASES) {
        assert.strictEqual(dist.sf(lo, ...params), 1, `${name}.sf lower bound`);
        assert.strictEqual(dist.sf(hi, ...params), 0, `${name}.sf upper bound`);
        if (name !== 'tukey') {
          assert.strictEqual(Number.isNaN(dist.sf(NaN, ...params)), true, `${name}.sf(NaN)`);
        }
        assert.strictEqual(
          Number.isNaN(dist.sf(xs[0], ...invalid)),
          true,
          `${name}.sf invalid params`
        );
        for (const x of xs) {
          assertApproxEqual(
            dist.cdf(x, ...params) + dist.sf(x, ...params),
            1,
            name === 'binomial' ? 1e-9 : 1e-11,
            `${name} cdf + sf at x=${x}`
          );
        }
      }
      // Legacy compatibility contract: laplace.sf returns 0 for b <= 0
      assert.strictEqual(laplace.sf(1, 1, 0), 0);
      assert.strictEqual(laplace.sf(1, 1, -1), 0);
      assert.strictEqual(Object.hasOwn(tukey, 'logpdf'), false);
    });
  });

  test('preserves cancellation-free deep tails across gamma, location, bounded, and discrete families', () => {
    withPoisonedMathRandom(() => {
      // Gamma family (6)
      assertRelativeEqual(chisquare.sf(161.1336015828745, 4), 8.352114133839941e-34, 1e-13);
      assertRelativeEqual(chisquare.sf(1, 2e-15), 5.59773594776161e-16, 1e-12);
      assertRelativeEqual(gamma.sf(100, 2, 1), 101 * Math.exp(-100), 1e-12);
      assertRelativeEqual(gamma.sf(0.5, 1e-15, 1), 5.59773594776161e-16, 1e-12);
      assertRelativeEqual(exponential.sf(500, 1), Math.exp(-500), 1e-12);
      assertRelativeEqual(weibull.sf(10, 1, 2), Math.exp(-100), 1e-12);
      assertRelativeEqual(invgamma.sf(1e10, 5, 2), 2.666666666222214e-51, 1e-12);
      // FA-fec745c4cf89: scaled ratio when df1 * x overflows
      assertRelativeEqual(centralF.sf(1e308, 4, 2), 1e-308, 1e-12);
      assertRelativeEqual(centralF.sf(50, 10, 1000), 3.0003813684080655e-81, 1e-12);

      // Location family (6)
      assertRelativeEqual(normal.sf(25, 0, 1), 3.056696706382561e-138, 1e-12);
      assertRelativeEqual(lognormal.sf(Math.exp(25), 0, 1), 3.056696706382561e-138, 1e-12);
      assertRelativeEqual(cauchy.sf(1e12, 0, 1), 1 / (Math.PI * 1e12), 1e-12);
      assertRelativeEqual(laplace.sf(100, 0, 1), 0.5 * Math.exp(-100), 1e-12);
      assertRelativeEqual(studentt.sf(1e6, 2), 5e-13, 1e-10);
      assertRelativeEqual(studentt.cdf(-1e9, 2), 5e-19, 1e-10);
      assertRelativeEqual(studentt.sf(10, 400), 1.8317732047783824e-21, 1e-12);
      // FA-1a8f0c6ade0e: studentt.cdf preserves legacy NaN for +/-Infinity
      assert.strictEqual(Number.isNaN(studentt.cdf(Infinity, 5)), true);
      assert.strictEqual(Number.isNaN(studentt.cdf(-Infinity, 5)), true);

      // Exact noncentralt reflection identity across opposite-sign, same-sign, extreme tails, and ncp = 0
      const nctSymmetryCases = [
        [60, 1e6, 40],
        [1e200, 1, 2],
        [1e6, 2, 1e6],
        [-40, 5, 40],
        [1e6, 2, 0],
        [-1e9, 2, 0],
        [0, 5, 2],
      ];
      for (const [x, dof, ncp] of nctSymmetryCases) {
        assert.strictEqual(
          Object.is(noncentralt.sf(x, dof, ncp), noncentralt.cdf(-x, dof, -ncp)),
          true,
          `exact noncentralt.sf(${x}, ${dof}, ${ncp}) === cdf(${-x}, ${dof}, ${-ncp})`
        );
      }
      assertRelativeEqual(noncentralt.sf(60, 1e6, 40), 3.948731238512362e-89, 1e-10);
      assertRelativeEqual(noncentralt.sf(1e200, 1, 2), 1.602543722134024e-200, 1e-10);
      assertRelativeEqual(noncentralt.sf(1e6, 2, 1e6), 0.6321205588281898, 1e-12);

      // Bounded family (7)
      assertRelativeEqual(beta.sf(0.99, 2, 10), Math.pow(0.01, 10) * 10.9, 1e-12);
      // FA-f64b26e68270: Maechler log1mexp near x = 1
      assertRelativeEqual(
        kumaraswamy.sf(1 - Number.EPSILON / 2, 0.25, 0.5),
        5.268356063861746e-9,
        1e-12
      );
      assertRelativeEqual(pareto.sf(1e10, 1, 2), 1e-20, 1e-12);
      assertRelativeEqual(uniform.sf(3 - Math.pow(2, -50), 0, 3), Math.pow(2, -50) / 3, 1e-12);
      // FA-d41c80d84520: ratio-product scale safety at tiny scale mode
      assert.strictEqual(triangular.sf(5e-201, 0, 1e-200, 5e-201), 0.5);
      assertRelativeEqual(
        arcsine.sf(1 - Math.pow(2, -52), 0, 1),
        (2 / Math.PI) * Math.asin(Math.pow(2, -26)),
        1e-12
      );
      assert.strictEqual(tukey.sf(3, 2, 100) + tukey.cdf(3, 2, 100), 1);

      // Discrete family (4): O(1) tails and zero-cancellation direct hypergeometric tail
      assertRelativeEqual(binomial.sf(99, 100, 0.5), Math.pow(0.5, 100), 1e-12);
      assertRelativeEqual(binomial.sf(0, 1e15, 1e-15), -Math.expm1(-1), 1e-12);
      assertApproxEqual(negbin.sf(1000, 1000, 0.5), 1 - 0.5089195055728136, 1e-12);
      assertRelativeEqual(negbin.sf(1, 1e-10, 0.25), 6.362943611277721e-11, 1e-12);
      assertRelativeEqual(poisson.sf(50, 10), 3.6200015809232306e-20, 1e-12);
      // FA-7da87e0d144c: direct upper tail bypassing 1 - cdf complement
      assertRelativeEqual(hypgeom.sf(9, 100, 10, 10), 1 / 17310309456440, 1e-12);
      assertRelativeEqual(hypgeom.sf(9, 100, 10, 10), hypgeom.pdf(10, 100, 10, 10), 1e-12);
    });
  });
});

describe('M08 pure-core differential accuracy: all 22 log-density evaluators (logpdf)', () => {
  const ALL_22_LOGPDF_CASES = [
    { name: 'arcsine', dist: arcsine, params: [2, 6], xs: [3, 4, 5], out: 2, invalid: [6, 2] },
    { name: 'beta', dist: beta, params: [2, 5], xs: [0.1, 0.4, 0.8], out: -0.1, invalid: [0, 2] },
    {
      name: 'binomial',
      dist: binomial,
      params: [20, 0.35],
      xs: [2, 7, 12],
      out: -1,
      invalid: [10, 1.5],
    },
    {
      name: 'cauchy',
      dist: cauchy,
      params: [1, 2],
      xs: [-3, 1, 5],
      out: Infinity,
      invalid: [0, 0],
    },
    {
      name: 'centralF',
      dist: centralF,
      params: [5, 12],
      xs: [0.3, 1.2, 4],
      out: -1,
      invalid: [0, 5],
    },
    { name: 'chisquare', dist: chisquare, params: [6], xs: [1, 5, 12], out: -1, invalid: [0] },
    {
      name: 'exponential',
      dist: exponential,
      params: [2],
      xs: [0.1, 0.5, 2],
      out: -1,
      invalid: [0],
    },
    { name: 'gamma', dist: gamma, params: [3, 2], xs: [1, 5, 12], out: -1, invalid: [0, 2] },
    {
      name: 'hypgeom',
      dist: hypgeom,
      params: [20, 8, 5],
      xs: [0, 2, 4],
      out: -1,
      invalid: [20, 25, 5],
    },
    { name: 'invgamma', dist: invgamma, params: [3, 2], xs: [0.3, 1, 3], out: 0, invalid: [0, 2] },
    {
      name: 'kumaraswamy',
      dist: kumaraswamy,
      params: [2, 3],
      xs: [0.2, 0.5, 0.8],
      out: -0.1,
      invalid: [0, 3],
    },
    {
      name: 'laplace',
      dist: laplace,
      params: [1, 2],
      xs: [-3, 1, 5],
      out: Infinity,
      invalid: [1, NaN],
    },
    {
      name: 'lognormal',
      dist: lognormal,
      params: [0.5, 0.6],
      xs: [0.5, 1.5, 4],
      out: 0,
      invalid: [0, 0],
    },
    { name: 'negbin', dist: negbin, params: [5, 0.35], xs: [0, 6, 15], out: -1, invalid: [0, 0.5] },
    {
      name: 'noncentralt',
      dist: noncentralt,
      params: [6, 2],
      xs: [-1, 1, 4],
      out: Infinity,
      invalid: [0, 2],
    },
    {
      name: 'normal',
      dist: normal,
      params: [2, 3],
      xs: [-2, 2, 6],
      out: Infinity,
      invalid: [0, 0],
    },
    { name: 'pareto', dist: pareto, params: [2, 3], xs: [2.5, 4, 10], out: 1, invalid: [0, 3] },
    { name: 'poisson', dist: poisson, params: [4], xs: [0, 3, 8], out: -1, invalid: [-1] },
    {
      name: 'studentt',
      dist: studentt,
      params: [8],
      xs: [-2, 0, 2.5],
      out: Infinity,
      invalid: [0],
    },
    {
      name: 'triangular',
      dist: triangular,
      params: [1, 11, 5],
      xs: [2, 5, 8],
      out: 0,
      invalid: [5, 10, 4],
    },
    { name: 'uniform', dist: uniform, params: [2, 6], xs: [2.5, 4, 5.5], out: 1, invalid: [6, 2] },
    {
      name: 'weibull',
      dist: weibull,
      params: [2, 1.5],
      xs: [0.5, 2, 5],
      out: -1,
      invalid: [0, 1.5],
    },
  ];

  test('matches exp(logpdf) === pdf, out-of-support -Infinity, and invalid-param NaN across all 22 distributions', () => {
    withPoisonedMathRandom(() => {
      assert.strictEqual(ALL_22_LOGPDF_CASES.length, 22);
      assert.strictEqual(tukey.logpdf, undefined);

      for (const { name, dist, params, xs, out, invalid } of ALL_22_LOGPDF_CASES) {
        assert.strictEqual(dist.logpdf(out, ...params), -Infinity, `${name}.logpdf out-of-support`);
        assert.strictEqual(Number.isNaN(dist.logpdf(NaN, ...params)), true, `${name}.logpdf(NaN)`);
        assert.strictEqual(
          Number.isNaN(dist.logpdf(xs[0], ...invalid)),
          true,
          `${name}.logpdf invalid params`
        );
        for (const x of xs) {
          assertRelativeEqual(
            Math.exp(dist.logpdf(x, ...params)),
            dist.pdf(x, ...params),
            1e-11,
            `${name} exp(logpdf) vs pdf at x=${x}`
          );
        }
      }
      // Legacy compatibility contract: laplace.logpdf returns -Infinity for b <= 0
      assert.strictEqual(laplace.logpdf(1, 1, 0), -Infinity);
      assert.strictEqual(laplace.logpdf(1, 1, -1), -Infinity);
    });
  });

  test('evaluates extreme log-space checkpoints, +Infinity guards (FA-00905b37e37b), and poles', () => {
    withPoisonedMathRandom(() => {
      // Extreme log-space checkpoints where pdf underflows to 0
      assert.strictEqual(normal.pdf(100, 0, 1), 0);
      assertApproxEqual(normal.logpdf(100, 0, 1), -5000.918938533205, 1e-10);
      // Binding FA-abc46b53901c corrected checkpoints
      assertApproxEqual(binomial.logpdf(5000, 10000, 0.5), -4.830986538647267, 1e-10);
      assertApproxEqual(poisson.logpdf(4000, 4000), -5.0659841865890485, 1e-10);
      assert.strictEqual(gamma.pdf(1000, 5, 1), 0);
      assertApproxEqual(gamma.logpdf(1000, 5, 1), -975.5470327144194, 1e-9);
      assertApproxEqual(cauchy.logpdf(1e12, 0, 1), -Math.log(Math.PI) - 2 * Math.log(1e12), 1e-12);
      assertApproxEqual(
        cauchy.logpdf(1e200, 0, 1),
        -Math.log(Math.PI) - 2 * Math.log(1e200),
        1e-12
      );
      // FA-f64b26e68270: near-one Maechler log1mexp precision
      assertRelativeEqual(
        kumaraswamy.logpdf(1 - Number.EPSILON / 2, 0.25, 0.5),
        16.982105923718663,
        1e-12
      );
      // Same-sign and opposite-sign noncentralt.logpdf
      assertApproxEqual(noncentralt.logpdf(1e6, 2, 1e6), -14.122363377406328, 1e-10);
      assert.strictEqual(noncentralt.pdf(-40, 5, 40), 0);
      assertApproxEqual(noncentralt.logpdf(-40, 5, 40), -837.7119137138968, 1e-9);

      // FA-00905b37e37b: x === Infinity -> -Infinity after param validation (NaN when invalid)
      const infGuardCases = [
        ['gamma', gamma, [2, 1], [0, 1]],
        ['chisquare', chisquare, [4], [0]],
        ['weibull', weibull, [2, 1.5], [0, 1.5]],
        ['invgamma', invgamma, [3, 2], [0, 2]],
        ['exponential', exponential, [2], [0]],
        ['centralF', centralF, [5, 10], [0, 10]],
      ];
      for (const [name, dist, validParams, invalidParams] of infGuardCases) {
        assert.strictEqual(
          dist.logpdf(Infinity, ...validParams),
          -Infinity,
          `${name}.logpdf(Infinity) must return -Infinity`
        );
        assert.strictEqual(
          Number.isNaN(dist.logpdf(Infinity, ...invalidParams)),
          true,
          `${name}.logpdf(Infinity, invalid) must return NaN`
        );
      }

      // Poles returning +Infinity
      assert.strictEqual(beta.logpdf(0, 0.5, 2), Infinity);
      assert.strictEqual(beta.logpdf(1, 2, 0.5), Infinity);
      assert.strictEqual(centralF.logpdf(0, 1, 5), Infinity);
      assert.strictEqual(gamma.logpdf(0, 0.5, 1), Infinity);
      assert.strictEqual(chisquare.logpdf(0, 1), Infinity);
      assert.strictEqual(weibull.logpdf(0, 2, 0.5), Infinity);
      assert.strictEqual(kumaraswamy.logpdf(0, 0.5, 2), Infinity);
      assert.strictEqual(kumaraswamy.logpdf(1, 2, 0.5), Infinity);
    });
  });
});

describe('M08 pure-core differential accuracy: binomial.inv', () => {
  test('matches issue #198, FA-19d6259d768c exact jumps, large-n checkpoints, and bracket invariant', () => {
    withPoisonedMathRandom(() => {
      // Issue #198 checkpoint
      assert.strictEqual(binomial.inv(0.016462853, 200, 0.3), 46);

      // Binding FA-19d6259d768c exact CDF jump points for Bin(3, 0.5)
      assert.strictEqual(binomial.inv(0.125, 3, 0.5), 0);
      assert.strictEqual(binomial.inv(0.5, 3, 0.5), 1);
      assert.strictEqual(binomial.inv(0.875, 3, 0.5), 2);
      assert.strictEqual(binomial.inv(0.125 + 1e-9, 3, 0.5), 1);
      assert.strictEqual(binomial.inv(0.875 + 1e-9, 3, 0.5), 3);

      // Large-n precision checkpoints
      assert.strictEqual(binomial.inv(9.31559988354e-14, 100000, 0.0003), 1);
      assert.strictEqual(binomial.inv(0.49873843689, 100000, 0.5), 49999);
      assert.strictEqual(binomial.inv(0.498738436895, 100000, 0.5), 50000);
      assert.strictEqual(binomial.inv(1 - 1e-15, 100, 0.5), 87);

      // Exact bracket invariant: exactBinomialCdf(k - 1) < p <= exactBinomialCdf(k)
      const smallModerateConfigs = [
        [1, 0.3],
        [3, 0.5],
        [10, 0.25],
        [25, 0.5],
        [50, 0.7],
        [200, 0.3],
      ];
      const probePs = [1e-6, 0.01, 0.1, 0.25, 0.5, 0.75, 0.9, 0.99, 1 - 1e-6];
      for (const [n, prob] of smallModerateConfigs) {
        for (const p of probePs) {
          const k = binomial.inv(p, n, prob);
          assert.ok(
            Number.isInteger(k) && k >= 0 && k <= n,
            `valid integer k for (${p}, ${n}, ${prob})`
          );
          const cdfPrev = exactBinomialCdf(k - 1, n, prob);
          const cdfCurr = exactBinomialCdf(k, n, prob);
          assert.ok(
            cdfPrev < p && p <= cdfCurr * (1 + 1e-12),
            `exact bracket failed for (${p}, ${n}, ${prob}): k=${k}, F(k-1)=${cdfPrev}, F(k)=${cdfCurr}`
          );
        }
      }

      // Large-n bracket invariant via exact ibeta / sf tail identity
      const largeConfigs = [
        [1000, 0.05],
        [10000, 0.5],
        [100000, 0.3],
        [100000, 0.99],
      ];
      for (const [n, prob] of largeConfigs) {
        for (const p of [1e-9, 0.01, 0.5, 0.99, 1 - 1e-9]) {
          const k = binomial.inv(p, n, prob);
          assert.ok(Number.isInteger(k) && k >= 0 && k <= n);
          const cdfPrev = k === 0 ? 0 : ibeta(1 - prob, n - (k - 1), k);
          const cdfCurr = k === n ? 1 : ibeta(1 - prob, n - k, k + 1);
          assert.ok(
            cdfPrev < p && cdfCurr >= p * (1 - 1e-11),
            `large-n bracket failed for (${p}, ${n}, ${prob}): k=${k}, F(k-1)=${cdfPrev}, F(k)=${cdfCurr}`
          );
          if (p > 0.5 && k < n) {
            assert.ok(binomial.sf(k, n, prob) <= (1 - p) * (1 + 1e-9));
          }
        }
      }

      // Boundaries and invalid parameter guards
      assert.strictEqual(binomial.inv(0, 10, 0.4), 0);
      assert.strictEqual(binomial.inv(1, 10, 0.4), 10);
      assert.strictEqual(binomial.inv(0.5, 0, 0.5), 0);
      assert.strictEqual(binomial.inv(0.5, 10, 0), 0);
      assert.strictEqual(binomial.inv(0, 10, 1), 0);
      assert.strictEqual(binomial.inv(0.5, 10, 1), 10);
      assert.strictEqual(Number.isNaN(binomial.inv(-0.1, 10, 0.5)), true);
      assert.strictEqual(Number.isNaN(binomial.inv(1.1, 10, 0.5)), true);
      assert.strictEqual(Number.isNaN(binomial.inv(0.5, -1, 0.5)), true);
      assert.strictEqual(Number.isNaN(binomial.inv(0.5, 10.5, 0.5)), true);
      assert.strictEqual(Number.isNaN(binomial.inv(0.5, 10, -0.1)), true);
      assert.strictEqual(Number.isNaN(binomial.inv(0.5, 10, 1.1)), true);
      assert.strictEqual(Number.isNaN(binomial.inv(NaN, 10, 0.5)), true);
    });
  });
});

describe('M08 pure-core differential accuracy: noncentralt.inv', () => {
  test('matches all 6 SciPy checkpoints (FA-0cae7a2da43b), cdf/sf round-trips, reflection, and guards', () => {
    withPoisonedMathRandom(() => {
      const scipyCheckpoints = [
        [0.5, 10, 2, 2.05369115111849],
        [0.95, 10, 2, 4.3574751786644],
        [0.05, 5, -3, -7.09988837557594],
        [0.5, 10, 30, 31.0330643828744],
        [0.99, 10, 40, 79.2432286178877],
        [1e-6, 15, 2, -3.59834763012498],
      ];
      for (const [p, dof, ncp, expected] of scipyCheckpoints) {
        const q = noncentralt.inv(p, dof, ncp);
        assertRelativeEqual(q, expected, 1e-10, `noncentralt.inv(${p}, ${dof}, ${ncp})`);
      }

      // Moderate quantile CDF round-trips
      const moderatePs = [0.01, 0.1, 0.25, 0.5, 0.75, 0.9, 0.99];
      for (const [dof, ncp] of [
        [5, -3],
        [10, 2],
        [15, 10],
        [30, 25],
      ]) {
        for (const p of moderatePs) {
          const x = noncentralt.inv(p, dof, ncp);
          assertApproxEqual(
            noncentralt.cdf(x, dof, ncp),
            p,
            1e-10,
            `cdf(inv(${p}, ${dof}, ${ncp}))`
          );
          assertApproxEqual(
            noncentralt.sf(x, dof, ncp),
            1 - p,
            1e-10,
            `sf(inv(${p}, ${dof}, ${ncp}))`
          );
        }
      }

      // Extreme lower and upper tails (comparing upper tail against exact binary64 complement 1 - pHigh)
      const qLow = noncentralt.inv(1e-12, 12, 3);
      assertRelativeEqual(noncentralt.cdf(qLow, 12, 3), 1e-12, 1e-8);
      const pHigh = 1 - 1e-12;
      const qHigh = noncentralt.inv(pHigh, 12, 3);
      assertRelativeEqual(noncentralt.sf(qHigh, 12, 3), 1 - pHigh, 1e-8);

      // Heavy-tailed fractional dof and large ncp regimes
      const qFrac = noncentralt.inv(0.25, 0.02, 2);
      assertRelativeEqual(qFrac, 131566.7375845174, 1e-10);
      assertApproxEqual(noncentralt.cdf(qFrac, 0.02, 2), 0.25, 1e-12);

      const qHugeNcp = noncentralt.inv(0.5, 5, 1e6);
      assert.ok(Number.isFinite(qHugeNcp) && qHugeNcp > 1e6);
      assertApproxEqual(noncentralt.cdf(qHugeNcp, 5, 1e6), 0.5, 1e-10);

      // Reflection symmetry: inv(p, dof, ncp) === -inv(1 - p, dof, -ncp)
      for (const [p, dof, ncp] of [
        [0.05, 5, 3],
        [0.25, 10, 2],
        [0.9, 15, -4],
      ]) {
        assertRelativeEqual(
          noncentralt.inv(p, dof, ncp),
          -noncentralt.inv(1 - p, dof, -ncp),
          1e-10,
          `reflection at (${p}, ${dof}, ${ncp})`
        );
      }

      // ncp = 0 matches studentt.inv bit-identically
      for (const p of [0.01, 0.25, 0.5, 0.75, 0.99]) {
        assert.strictEqual(
          Object.is(noncentralt.inv(p, 10, 0), studentt.inv(p, 10)),
          true,
          `ncp=0 parity at p=${p}`
        );
      }

      // Endpoints and invalid parameter guards
      assert.strictEqual(noncentralt.inv(0, 10, 2), -Infinity);
      assert.strictEqual(noncentralt.inv(1, 10, 2), Infinity);
      assert.strictEqual(Number.isNaN(noncentralt.inv(-0.1, 10, 2)), true);
      assert.strictEqual(Number.isNaN(noncentralt.inv(1.1, 10, 2)), true);
      assert.strictEqual(Number.isNaN(noncentralt.inv(0.5, 0, 2)), true);
      assert.strictEqual(Number.isNaN(noncentralt.inv(0.5, -5, 2)), true);
      assert.strictEqual(Number.isNaN(noncentralt.inv(0.5, 10, Infinity)), true);
      assert.strictEqual(Number.isNaN(noncentralt.inv(NaN, 10, 2)), true);
    });
  });
});
