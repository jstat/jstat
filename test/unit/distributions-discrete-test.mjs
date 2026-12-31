import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { after, describe, test } from 'node:test';
import * as discreteModule from '../../src/core/distributions/discrete.ts';
import { binomial, hypgeom, negbin, poisson } from '../../src/core/distributions/discrete.ts';
import * as bnhShard from '../../src/core/distributions/discrete/binomial-negbin-hypgeom.ts';
import { binomialPdf } from '../../src/core/distributions/discrete/binomial-negbin-hypgeom.ts';
import * as poissonShard from '../../src/core/distributions/discrete/poisson.ts';

const require = createRequire(import.meta.url);
const { jStat, withOracleSeededRandom } = require('../fixtures/oracle-1.9.6.js');
const { assertApproxEqual, createSeededRandom } = require('../helpers.js');
const { evaluateV2Spec } = require('../helpers-gate.js');
const { EXPECTED_DISTRIBUTION_STATIC_METHODS } = require('../compat/api-surface-data.js');
const distributionV2Specs = require('../v2-fixes/expectations/distributions.js');

const TOL = 1e-7;
const EXACT_TOL = 1e-12;
const ORIG_MATH_RANDOM = Math.random;
const ORIG_MATH_LOG = Math.log;
const ORIG_JSTAT_RANDOM = jStat._random_fn;

after(() => {
  assert.strictEqual(Math.random, ORIG_MATH_RANDOM, 'Math.random must remain restored');
  assert.strictEqual(Math.log, ORIG_MATH_LOG, 'Math.log must remain restored');
  assert.strictEqual(jStat._random_fn, ORIG_JSTAT_RANDOM, 'jStat._random_fn must remain restored');
});

function withMathLogCounter(fn) {
  const savedLog = Math.log;
  let logCalls = 0;
  Math.log = (x) => {
    logCalls += 1;
    return savedLog(x);
  };
  try {
    const value = fn();
    return { value, logCalls };
  } finally {
    Math.log = savedLog;
  }
}

function comb(n, k) {
  if (k < 0 || k > n) {
    return 0;
  }
  const r = Math.min(k, n - k);
  let result = 1;
  for (let i = 1; i <= r; i += 1) {
    result = (result * (n - r + i)) / i;
  }
  return result;
}

function withPoisonedMathRandom(fn) {
  const saved = Math.random;
  Math.random = () => {
    throw new Error('Math.random must not be called by pure core discrete distributions');
  };
  try {
    return fn();
  } finally {
    Math.random = saved;
  }
}

function createSequenceRng(values) {
  let index = 0;
  return () => {
    if (index >= values.length) {
      throw new RangeError(`sequence RNG exhausted at index ${index}`);
    }
    const value = values[index];
    index += 1;
    return value;
  };
}

describe('src/core/distributions/discrete.ts export inventory and shard identity', () => {
  test('exports strictly the 4 discrete distribution namespaces and matches 1.x method inventory', () => {
    const exportedKeys = Object.keys(discreteModule).sort();
    assert.deepEqual(exportedKeys, ['binomial', 'hypgeom', 'negbin', 'poisson']);

    // Internal helpers and cross-shard leaf exports must not leak on the spec barrel.
    for (const hiddenName of [
      'bd0Exact',
      'betinc',
      'binomialInv',
      'binomialInvMeetsTarget',
      'binomialLogpdf',
      'binomialPdf',
      'binomialSf',
      'evalPoly',
      'exactBetaCf',
      'exactBinomialCdf',
      'exactBinomialSf',
      'exactIbetaIntComplement',
      'exactIbetaPair',
      'exactIbetaSmallBComplement',
      'hypgeomLogMass',
      'hypgeomLogpdf',
      'hypgeomPdf',
      'hypgeomSf',
      'isInvalidHypgeomParams',
      'logBinomMass',
      'logGamma1p',
      'logGammaRatioSmallB',
      'lowRegGammaLargeStable',
      'lowRegGammaTemme',
      'negbinLogpdf',
      'negbinPdf',
      'negbinSf',
      'poissonBd0',
      'poissonLogpdf',
      'poissonPdf',
      'poissonSf',
      'poissonStirlerr',
      'stirlerr',
    ]) {
      assert.equal(Object.hasOwn(discreteModule, hiddenName), false);
    }

    for (const distName of exportedKeys) {
      const namespace = discreteModule[distName];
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
    }
  });

  test('re-exports shards with exact referential identity and exposes binomialPdf leaf helper', () => {
    assert.strictEqual(discreteModule.binomial, bnhShard.binomial);
    assert.strictEqual(discreteModule.negbin, bnhShard.negbin);
    assert.strictEqual(discreteModule.hypgeom, bnhShard.hypgeom);
    assert.strictEqual(discreteModule.poisson, poissonShard.poisson);
    assert.strictEqual(binomialPdf, binomial.pdf);
    assert.deepEqual(Object.keys(bnhShard).sort(), [
      'binomial',
      'binomialPdf',
      'hypgeom',
      'negbin',
    ]);
    assert.deepEqual(Object.keys(poissonShard).sort(), ['poisson']);
  });
});

describe('binomial pure core distribution', () => {
  test('pdf matches R dbinom() references, boundaries, degenerate p, and half-integer inputs', () => {
    assertApproxEqual(binomial.pdf(10, 25, 0.5), 0.09741664, TOL);
    assertApproxEqual(binomial.pdf(50, 1000, 0.05), 0.05778798, TOL);
    assertApproxEqual(binomial.pdf(0, 5, 0.5), 0.03125, EXACT_TOL);
    assertApproxEqual(binomial.pdf(5, 5, 0.5), 0.03125, EXACT_TOL);

    assert.equal(binomial.pdf(0, 5, 0), 1);
    assert.equal(binomial.pdf(1, 5, 0), 0);
    assert.equal(binomial.pdf(5, 5, 1), 1);
    assert.equal(binomial.pdf(4, 5, 1), 0);

    // Non-integer / half-integer inputs required by centralF.pdf ((df1 - 2) / 2, (df1 + df2 - 2) / 2, p).
    const centralFCases = [
      [0.5, 5.5, 0.3],
      [0.5, 3, 0],
      [149, 154, (300 * 10) / (10 + 300 * 10)],
      [199.5, 204.5, 0.95],
    ];
    for (const [k, n, p] of centralFCases) {
      const actual = binomialPdf(k, n, p);
      const expected = jStat.binomial.pdf(k, n, p);
      assertApproxEqual(actual, expected, 1e-7, `binomialPdf(${k}, ${n}, ${p})`);
      assert.equal(Number.isFinite(actual) && actual >= 0, true);
    }
    assert.equal(binomialPdf(0.5, 3, 0), 0);

    // Log-domain fallback avoids intermediate coefficient/power overflow (CR2).
    // Reference: C(2000, 1000) * 2^-2000 = 0.017839011145627227 (exact log-factorial sum).
    assertApproxEqual(binomial.pdf(1000, 2000, 0.5), 0.017839011145627227, 1e-9);
    // Out-of-support k returns 0 (#96), while invalid parameters return NaN.
    assert.equal(binomial.pdf(-1, 5, 0.5), 0);
    assert.equal(binomial.pdf(6, 5, 0.5), 0);
    assert.equal(Number.isNaN(binomial.pdf(2, 5, -0.1)), true);
    assert.equal(Number.isNaN(binomial.pdf(2, 5, 1.1)), true);
    assert.equal(Number.isNaN(binomial.pdf(2, -1, 0.5)), true);
  });

  test('cdf matches R pbinom() references, guard order, flooring, and both betinc branches', () => {
    assertApproxEqual(binomial.cdf(10, 25, 0.5), 0.2121781, TOL);
    assertApproxEqual(binomial.cdf(50, 1000, 0.05), 0.537529, TOL);
    assertApproxEqual(binomial.cdf(101073, 101184, 0.9988219676207195), 0.7857313651, TOL);

    // Explicit both continued-fraction symmetry branches:
    // z < (a + 1) / (s + 2): (10, 25, 0.3) -> 0.3 < 12 / 28
    // z >= (a + 1) / (s + 2): (10, 25, 0.5) -> 0.5 >= 12 / 28, (3, 10, 0.7) -> 0.7 >= 5 / 13
    for (const [x, n, p] of [
      [10, 25, 0.3],
      [50, 1000, 0.05],
      [10, 25, 0.5],
      [3, 10, 0.7],
    ]) {
      assertApproxEqual(
        binomial.cdf(x, n, p),
        jStat.binomial.cdf(x, n, p),
        1e-7,
        `binomial.cdf(${x}, ${n}, ${p})`
      );
    }

    // Invalid parameters and load-bearing guard order (x < 0, then x >= n, then p/n invalid).
    assert.equal(Number.isNaN(binomial.cdf(10, 12, -1)), true);
    assert.equal(Number.isNaN(binomial.cdf(10, 12, 2)), true);
    assert.equal(Number.isNaN(binomial.cdf(NaN, 5, 0.5)), true);
    assert.equal(binomial.cdf(12, 10, 0.5), 1);
    assert.equal(binomial.cdf(12, -1, 0.5), 1);
    assert.equal(binomial.cdf(0, 0, 0.5), 1);
    assert.equal(binomial.cdf(-1, 0, 0.5), 0);

    // Boundaries, degenerate p = 0 and p = 1, and flooring.
    assert.equal(binomial.cdf(-1, 5, 0.4), 0);
    assert.equal(binomial.cdf(5, 5, 0.4), 1);
    assert.equal(binomial.cdf(0, 5, 0), 1);
    assert.equal(binomial.cdf(-1, 5, 0), 0);
    assert.equal(binomial.cdf(4, 5, 1), 0);
    assert.equal(binomial.cdf(5, 5, 1), 1);
    assert.equal(binomial.cdf(2.7, 5, 0.4), binomial.cdf(2, 5, 0.4));
  });

  test('PMF sums to 1, CDF matches running PDF sum, and matches 1.x oracle bit-for-bit', () => {
    for (const [n, p] of [
      [5, 0.5],
      [10, 0.3],
      [15, 0.7],
    ]) {
      let runningSum = 0;
      for (let k = 0; k <= n; k += 1) {
        const pdfVal = binomial.pdf(k, n, p);
        const cdfVal = binomial.cdf(k, n, p);
        assertApproxEqual(pdfVal, jStat.binomial.pdf(k, n, p), 1e-7);
        assertApproxEqual(cdfVal, jStat.binomial.cdf(k, n, p), 1e-7);
        runningSum += pdfVal;
        assertApproxEqual(cdfVal, runningSum, TOL, `binomial(${n}, ${p}) cdf at k=${k}`);
      }
      assertApproxEqual(runningSum, 1, TOL, `binomial(${n}, ${p}) PMF sum`);
    }
  });
});

describe('negbin pure core distribution', () => {
  test('pdf matches references, geometric special case, degenerate p, and false sentinel', () => {
    assertApproxEqual(negbin.pdf(10, 5, 0.25), 0.05504866037517786, EXACT_TOL);
    for (const k of [0, 1, 3, 5]) {
      assertApproxEqual(negbin.pdf(k, 1, 0.4), Math.pow(0.6, k) * 0.4, EXACT_TOL);
    }

    assertApproxEqual(negbin.pdf(0, 3, 0.5), 0.125, EXACT_TOL);
    assert.equal(negbin.pdf(-0, 5, 0.25), negbin.pdf(0, 5, 0.25));
    assert.equal(negbin.pdf(0, 3, 1), 1);
    assert.equal(negbin.pdf(1, 3, 1), 0);

    for (const invalidK of [-1, 1.5, NaN, Infinity, -Infinity, 4294967296]) {
      assert.strictEqual(negbin.pdf(invalidK, 5, 0.25), false, `negbin.pdf(${invalidK})`);
      assert.strictEqual(jStat.negbin.pdf(invalidK, 5, 0.25), false);
    }

    // Log-domain fallback avoids overflow for large counts (CR2) and boundary p at huge counts.
    // Reference: C(1999, 999) * 2^-2000 = 0.008919505572812075 = 0.5 * binomial.pdf(1000, 2000, 0.5).
    assertApproxEqual(negbin.pdf(1000, 1000, 0.5), 0.008919505572812075, 1e-9);
    assert.equal(negbin.pdf(1000, 1000, 1), 0);
    assert.equal(negbin.pdf(0, 1000, 1), 1);
    assert.equal(negbin.pdf(1000, 1000, 0), 0);
    assert.equal(Number.isNaN(negbin.pdf(0, 0, 0.5)), true);
  });

  test('cdf matches references, boundaries, flooring, truncated PMF sum, and 1.x oracle', () => {
    assertApproxEqual(negbin.cdf(10, 5, 0.25), 0.3135140584781766, EXACT_TOL);
    assertApproxEqual(negbin.cdf(3, 1, 0.4), 1 - Math.pow(0.6, 4), EXACT_TOL);

    assert.equal(negbin.cdf(-1, 5, 0.25), 0);
    assert.equal(negbin.cdf(NaN, 5, 0.25), 0);
    assert.equal(negbin.cdf(0, 3, 1), 1);
    assert.equal(negbin.cdf(2.7, 3, 0.6), negbin.cdf(2, 3, 0.6));

    let runningSum = 0;
    for (let k = 0; k <= 80; k += 1) {
      const pdfVal = negbin.pdf(k, 3, 0.5);
      assert.equal(typeof pdfVal, 'number');
      const cdfVal = negbin.cdf(k, 3, 0.5);
      assertApproxEqual(pdfVal, jStat.negbin.pdf(k, 3, 0.5), 1e-7);
      assertApproxEqual(cdfVal, jStat.negbin.cdf(k, 3, 0.5), 1e-7);
      runningSum += pdfVal;
      assertApproxEqual(cdfVal, runningSum, EXACT_TOL, `negbin(3, 0.5) cdf at k=${k}`);
    }
    assertApproxEqual(runningSum, 1, EXACT_TOL);

    // Large-count running CDF matches P(NB(1000, 0.5) <= 1000) = 0.5 + 0.5 * P(Bin(2000, 0.5) = 1000).
    assertApproxEqual(negbin.cdf(1000, 1000, 0.5), 0.5089195055728136, 1e-8);
    assertApproxEqual(negbin.cdf(1000, 1000, 0.5), binomial.cdf(1000, 2000, 0.5), 1e-8);
  });
});

describe('hypgeom pure core distribution', () => {
  test('pdf matches legacy GeneProf references, NaN false sentinel, and zero-population edge', () => {
    const cases = [
      [10, 100, 20, 15, 0.000017532028090435493],
      [16, 3589, 16, 2290, 0.0007404996809672229],
    ];
    for (const [k, N, m, n, expected] of cases) {
      const actual = hypgeom.pdf(k, N, m, n);
      assert.equal(typeof actual, 'number');
      assertApproxEqual(actual, expected, TOL);
      assert.equal(Object.is(actual, jStat.hypgeom.pdf(k, N, m, n)), true);
    }

    assert.strictEqual(hypgeom.pdf(NaN, 20, 8, 5), false);
    assert.equal(hypgeom.pdf(-1, 20, 8, 5), 0);
    assert.equal(hypgeom.pdf(0, 0, 0, 0), 1);
    assert.equal(Object.is(hypgeom.cdf(NaN, 20, 8, 5), jStat.hypgeom.cdf(NaN, 20, 8, 5)), true);
  });

  test('pdf and cdf match exact combinatorics and 1.x oracle across all 5 reflection/swap branches', () => {
    const branchCases = [
      ['base (2m <= N, 2n <= N, m >= n)', 20, 8, 5],
      ['swap (2m <= N, 2n <= N, m < n)', 20, 4, 7],
      ['more than half successes (2m > N, 2n <= N)', 20, 14, 6],
      ['more than half sampled (2m <= N, 2n > N)', 20, 6, 14],
      ['both > half (2m > N, 2n > N)', 20, 14, 15],
    ];

    for (const [label, N, m, n] of branchCases) {
      const lo = Math.max(0, m + n - N);
      const hi = Math.min(m, n);
      const denom = comb(N, n);

      assert.equal(hypgeom.pdf(lo - 1, N, m, n), 0, `${label}: pdf below support`);
      assert.equal(hypgeom.cdf(lo - 1, N, m, n), 0, `${label}: cdf below support`);
      assert.equal(hypgeom.pdf(hi + 1, N, m, n), 0, `${label}: pdf above support`);
      assert.equal(hypgeom.cdf(hi + 1, N, m, n), 1, `${label}: cdf above support`);

      let runningSum = 0;
      for (let k = lo; k <= hi; k += 1) {
        const expectedPdf = (comb(m, k) * comb(N - m, n - k)) / denom;
        const actualPdf = hypgeom.pdf(k, N, m, n);
        const actualCdf = hypgeom.cdf(k, N, m, n);
        assert.equal(Object.is(actualPdf, jStat.hypgeom.pdf(k, N, m, n)), true);
        assert.equal(Object.is(actualCdf, jStat.hypgeom.cdf(k, N, m, n)), true);
        assertApproxEqual(actualPdf, expectedPdf, EXACT_TOL, `${label}: pdf(${k})`);
        runningSum += actualPdf;
        assertApproxEqual(actualCdf, runningSum, EXACT_TOL, `${label}: cdf(${k})`);
        assertApproxEqual(
          hypgeom.cdf(k + 0.5, N, m, n),
          runningSum,
          EXACT_TOL,
          `${label}: fractional cdf(${k + 0.5}) matches running PMF through floor(x)`
        );
      }
      assert.equal(hypgeom.cdf(lo - 0.5, N, m, n), 0, `${label}: fractional cdf below support`);
      assert.equal(hypgeom.cdf(hi + 0.5, N, m, n), 1, `${label}: fractional cdf above support`);
      assertApproxEqual(runningSum, 1, EXACT_TOL, `${label}: PMF sum`);
    }

    // Explicit CR3 regression: hypgeom.cdf(0.5, 20, 8, 5) equals cdf(0) = pdf(0), not cdf(1).
    assertApproxEqual(hypgeom.cdf(0.5, 20, 8, 5), hypgeom.pdf(0, 20, 8, 5), EXACT_TOL);
    assert.equal(hypgeom.cdf(0.5, 20, 8, 5), hypgeom.cdf(0, 20, 8, 5));
  });

  test('pdf and cdf stay normalized and match 1.x oracle for larger partial-normalization inputs', () => {
    for (const [N, m, n] of [
      [100, 40, 30],
      [100, 70, 60],
    ]) {
      const lo = Math.max(0, m + n - N);
      const hi = Math.min(m, n);
      assert.equal(hypgeom.pdf(lo - 1, N, m, n), 0);
      assert.equal(hypgeom.cdf(lo - 1, N, m, n), 0);
      assert.equal(hypgeom.pdf(hi + 1, N, m, n), 0);
      assert.equal(hypgeom.cdf(hi + 1, N, m, n), 1);

      let runningSum = 0;
      for (let k = lo; k <= hi; k += 1) {
        const actualPdf = hypgeom.pdf(k, N, m, n);
        const actualCdf = hypgeom.cdf(k, N, m, n);
        assert.equal(Object.is(actualPdf, jStat.hypgeom.pdf(k, N, m, n)), true);
        assert.equal(Object.is(actualCdf, jStat.hypgeom.cdf(k, N, m, n)), true);
        assert.equal(actualPdf >= 0 && actualPdf <= 1, true);
        assert.equal(actualCdf >= 0 && actualCdf <= 1, true);
        runningSum += actualPdf;
        assertApproxEqual(actualCdf, runningSum, EXACT_TOL, `hypgeom(${N}, ${m}, ${n}) k=${k}`);
      }
      assertApproxEqual(runningSum, 1, EXACT_TOL);
    }
  });
});

describe('poisson pure core distribution deterministic methods', () => {
  test('pdf, cdf, mean, and variance match references, boundaries, and 1.x oracle', () => {
    assertApproxEqual(poisson.pdf(1, 1), Math.exp(-1), TOL);
    assertApproxEqual(poisson.pdf(2, 1), Math.exp(-1) / 2, TOL);
    assertApproxEqual(poisson.pdf(1, 3), 3 * Math.exp(-3), TOL);
    assertApproxEqual(poisson.pdf(1, 1.5), 1.5 * Math.exp(-1.5), TOL);

    assert.equal(poisson.pdf(0, 0), 1);
    assert.equal(poisson.pdf(1, 0), 0);
    assertApproxEqual(poisson.pdf(-0, 1), Math.exp(-1), EXACT_TOL);
    assert.equal(poisson.pdf(-1, 1), 0);
    assert.equal(poisson.pdf(1.4, 1), 0);
    assert.equal(poisson.pdf(1, -2), 0);
    assert.equal(poisson.pdf(NaN, 1), 0);
    assert.equal(poisson.pdf(Infinity, 1), 0);

    const pdfVals = [Math.exp(-1), Math.exp(-1), Math.exp(-1) / 2, Math.exp(-1) / 6];
    assertApproxEqual(poisson.cdf(0.5, 1), pdfVals[0], TOL);
    assertApproxEqual(poisson.cdf(2, 1), pdfVals[0] + pdfVals[1] + pdfVals[2], TOL);
    assertApproxEqual(poisson.cdf(3.5, 1), pdfVals[0] + pdfVals[1] + pdfVals[2] + pdfVals[3], TOL);
    assert.equal(poisson.cdf(-1, 1), 0);
    assert.equal(poisson.cdf(0, 0), 1);
    assert.equal(poisson.cdf(-1, 0), 0);
    assert.equal(poisson.cdf(NaN, 1), 0);

    for (const l of [0, 1, 3.5, 25]) {
      assert.equal(poisson.mean(l), l);
      assert.equal(poisson.variance(l), l);
      assert.equal(Object.is(poisson.mean(l), jStat.poisson.mean(l)), true);
      assert.equal(Object.is(poisson.variance(l), jStat.poisson.variance(l)), true);
    }

    let runningSum = 0;
    for (let k = 0; k <= 40; k += 1) {
      const pdfVal = poisson.pdf(k, 3);
      const cdfVal = poisson.cdf(k, 3);
      assertApproxEqual(pdfVal, jStat.poisson.pdf(k, 3), 1e-7);
      assertApproxEqual(cdfVal, jStat.poisson.cdf(k, 3), 1e-7);
      runningSum += pdfVal;
      assertApproxEqual(cdfVal, runningSum, EXACT_TOL, `poisson(3) cdf at k=${k}`);
    }
    assertApproxEqual(runningSum, 1, EXACT_TOL);

    // Log-domain fallback prevents intermediate overflow/underflow for ordinary large counts (CR1).
    // Independent exact log-factorial references:
    //   dpois(155, 150) = 0.029492736600324525, ppois(155, 150) = 0.6772083583024447
    //   dpois(200, 200) = 0.028197727685921072, ppois(200, 200) = 0.5187943096786549
    assertApproxEqual(poisson.pdf(155, 150), 0.029492736600324525, 1e-11);
    assertApproxEqual(poisson.cdf(155, 150), 0.6772083583024447, 1e-10);
    assertApproxEqual(poisson.pdf(200, 200), 0.028197727685921072, 1e-11);
    assertApproxEqual(poisson.cdf(200, 200), 0.5187943096786549, 1e-10);
  });
});

describe('poisson pure core samplers and V2-DIST-POISSON-SAMPLE-LARGE-RNG (AC-06 / ADR-006)', () => {
  test('never invokes Math.random, calls rng with zero args, and rejects non-function rng', () => {
    const receivedArgs = [];
    const baseRng = createSeededRandom('poisson-poison-check');
    const spyRng = (...args) => {
      receivedArgs.push(args);
      return baseRng();
    };

    withPoisonedMathRandom(() => {
      let zeroDraws = 0;
      const zeroRng = () => {
        zeroDraws += 1;
        return 0.5;
      };
      assert.equal(poisson.sampleSmall(0, zeroRng), 0);
      assert.equal(zeroDraws, 1);

      const smallVal = poisson.sampleSmall(4, spyRng);
      const largeVal = poisson.sampleLarge(25, spyRng);
      const dispatchSmallVal = poisson.sample(4.5, spyRng);
      const dispatchLargeVal = poisson.sample(25, spyRng);
      for (const value of [smallVal, largeVal, dispatchSmallVal, dispatchLargeVal]) {
        assert.equal(Number.isInteger(value) && value >= 0, true);
      }

      for (const badRng of [null, undefined, 42]) {
        assert.throws(() => poisson.sampleSmall(4, badRng), TypeError);
        assert.throws(() => poisson.sampleLarge(25, badRng), TypeError);
        assert.throws(() => poisson.sample(4, badRng), TypeError);
        assert.throws(() => poisson.sample(25, badRng), TypeError);
      }
    });

    assert.equal(receivedArgs.length > 0, true);
    for (const args of receivedArgs) {
      assert.deepEqual(args, []);
    }
  });

  test('sampleSmall and sample(l < 10) match 1.x dist/jstat.js bit-for-bit under seeded PRNG', () => {
    for (const lambda of [0, 4, 9.5]) {
      const seed = `poisson-small-parity-${lambda}`;
      const coreDraws = withPoisonedMathRandom(() => {
        const rng = createSeededRandom(seed);
        return Array.from({ length: 20 }, () => poisson.sampleSmall(lambda, rng));
      });
      const legacyDraws = withOracleSeededRandom(seed, () =>
        Array.from({ length: 20 }, () => jStat.poisson.sampleSmall(lambda))
      );
      assert.deepEqual(coreDraws, legacyDraws, `sampleSmall(${lambda}) oracle parity`);

      const coreDispatched = withPoisonedMathRandom(() => {
        const rng = createSeededRandom(seed);
        return Array.from({ length: 20 }, () => poisson.sample(lambda, rng));
      });
      assert.deepEqual(coreDispatched, legacyDraws, `sample(${lambda}) oracle parity`);
    }
  });

  test('is repeatable under identical seeds, diverges across seeds, and dispatches at l = 10', () => {
    withPoisonedMathRandom(() => {
      const smallA = (() => {
        const rng = createSeededRandom('repeat-small');
        return Array.from({ length: 20 }, () => poisson.sampleSmall(4, rng));
      })();
      const smallB = (() => {
        const rng = createSeededRandom('repeat-small');
        return Array.from({ length: 20 }, () => poisson.sampleSmall(4, rng));
      })();
      const smallOther = (() => {
        const rng = createSeededRandom('repeat-small-other');
        return Array.from({ length: 20 }, () => poisson.sampleSmall(4, rng));
      })();
      assert.deepEqual(smallA, smallB);
      assert.notDeepEqual(smallA, smallOther);

      const largeA = (() => {
        const rng = createSeededRandom('repeat-large');
        return Array.from({ length: 20 }, () => poisson.sampleLarge(25, rng));
      })();
      const largeB = (() => {
        const rng = createSeededRandom('repeat-large');
        return Array.from({ length: 20 }, () => poisson.sampleLarge(25, rng));
      })();
      const largeOther = (() => {
        const rng = createSeededRandom('repeat-large-other');
        return Array.from({ length: 20 }, () => poisson.sampleLarge(25, rng));
      })();
      assert.deepEqual(largeA, largeB);
      assert.notDeepEqual(largeA, largeOther);

      // Dispatch boundary: l < 10 -> sampleSmall; l >= 10 -> sampleLarge.
      for (const l of [0, 4.5, 9.999]) {
        const viaSample = (() => {
          const rng = createSeededRandom(`dispatch-${l}`);
          return Array.from({ length: 15 }, () => poisson.sample(l, rng));
        })();
        const viaDirect = (() => {
          const rng = createSeededRandom(`dispatch-${l}`);
          return Array.from({ length: 15 }, () => poisson.sampleSmall(l, rng));
        })();
        assert.deepEqual(viaSample, viaDirect, `dispatch small l=${l}`);
      }

      for (const l of [10, 25, 100]) {
        const viaSample = (() => {
          const rng = createSeededRandom(`dispatch-${l}`);
          return Array.from({ length: 15 }, () => poisson.sample(l, rng));
        })();
        const viaDirect = (() => {
          const rng = createSeededRandom(`dispatch-${l}`);
          return Array.from({ length: 15 }, () => poisson.sampleLarge(l, rng));
        })();
        assert.deepEqual(viaSample, viaDirect, `dispatch large l=${l}`);
      }
    });
  });

  test('sampleLarge covers fast-accept, k < 0, extreme-tail reject, and log-test branches', () => {
    withPoisonedMathRandom(() => {
      // Fast-accept: u = 0 (us = 0.5 >= 0.07), v = 0.1 <= vr -> returns k = 25 without log test
      // (only initial Math.log(lam) runs; removing fast-accept triggers extra Math.log calls).
      const fastAccept = withMathLogCounter(() =>
        poisson.sampleLarge(25, createSequenceRng([0.5, 0.1]))
      );
      assert.equal(fastAccept.value, 25);
      assert.equal(fastAccept.logCalls, 1);

      // Isolated k < 0 reject: [0, 0, ...] gives u = -0.5, us = 0, v = 0 so (v > us) is false
      // while k = -Infinity < 0 triggers continue before the log test (only initial log(lam) runs).
      const negKReject = withMathLogCounter(() =>
        poisson.sampleLarge(25, createSequenceRng([0, 0, 0.5, 0.1]))
      );
      assert.equal(negKReject.value, 25);
      assert.equal(negKReject.logCalls, 1);

      // Isolated tail reject: [0.995, 0.5, ...] gives k >= 0 and us = 0.005 < 0.013 with v > us,
      // triggering continue before the log test (only initial log(lam) runs).
      const tailReject = withMathLogCounter(() =>
        poisson.sampleLarge(25, createSequenceRng([0.995, 0.5, 0.5, 0.1]))
      );
      assert.equal(tailReject.value, 25);
      assert.equal(tailReject.logCalls, 1);

      // Positive control (log-test reject): u = 0.45 (us = 0.05), v = 0.99 enters log test and rejects.
      const logReject = withMathLogCounter(() =>
        poisson.sampleLarge(25, createSequenceRng([0.95, 0.99, 0.5, 0.1]))
      );
      assert.equal(logReject.value, 25);
      assert.equal(logReject.logCalls > 1, true);

      // Positive control (log-test accept): u = 0 (us = 0.5), v = 0.7 > vr enters log test and accepts.
      const logAccept = withMathLogCounter(() =>
        poisson.sampleLarge(25, createSequenceRng([0.5, 0.7]))
      );
      assert.equal(logAccept.value, 25);
      assert.equal(logAccept.logCalls > 1, true);

      // Log-test accept at v === 0 with us < 0.07 (Math.log(0) === -Infinity).
      const logZeroAccept = withMathLogCounter(() =>
        poisson.sampleLarge(25, createSequenceRng([0.95, 0]))
      );
      assert.equal(logZeroAccept.value, 36);
      assert.equal(logZeroAccept.logCalls > 1, true);
    });
  });

  test('large-sample seeded means match lambda within 5 CLT standard errors', () => {
    const n = 10000;
    withPoisonedMathRandom(() => {
      const smallRng = createSeededRandom('poisson-clt-small-4');
      let smallSum = 0;
      for (let i = 0; i < n; i += 1) {
        const x = poisson.sampleSmall(4, smallRng);
        assert.equal(Number.isInteger(x) && x >= 0, true);
        smallSum += x;
      }
      assertApproxEqual(smallSum / n, 4, 5 * Math.sqrt(4 / n), 'sampleSmall(4) mean');

      for (const lambda of [10, 25, 100, 1000]) {
        const rng = createSeededRandom(`poisson-clt-large-${lambda}`);
        let total = 0;
        for (let i = 0; i < n; i += 1) {
          const x = poisson.sampleLarge(lambda, rng);
          assert.equal(Number.isInteger(x) && x >= 0, true);
          total += x;
        }
        assertApproxEqual(
          total / n,
          lambda,
          5 * Math.sqrt(lambda / n),
          `sampleLarge(${lambda}) mean`
        );
      }
    });
  });

  test('passes V2-DIST-POISSON-SAMPLE-LARGE-RNG (isV2: true) while 1.x fails as expected', async () => {
    const spec = distributionV2Specs.find((item) => item.id === 'V2-DIST-POISSON-SAMPLE-LARGE-RNG');
    assert.ok(spec, 'expected V2-DIST-POISSON-SAMPLE-LARGE-RNG spec');

    const initialRng = () => 0.42;
    let currentRng = initialRng;
    const adapter = {
      setRandom(nextRng) {
        const prev = currentRng;
        currentRng = nextRng;
        return prev;
      },
      poisson: {
        sampleLarge(l) {
          return poisson.sampleLarge(l, currentRng);
        },
      },
    };

    const v2Result = await evaluateV2Spec(spec, { isV2: true, api: adapter });
    if (v2Result.outcome !== 'pass') {
      throw v2Result.error;
    }
    assert.equal(v2Result.outcome, 'pass');
    assert.strictEqual(currentRng, initialRng);

    // Regression contrast: 1.x dist/jstat.js still fails with the expected Math.random error.
    const v1Result = await evaluateV2Spec(spec, { isV2: false, api: jStat });
    assert.equal(v1Result.outcome, 'pass');
  });
});
