import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { after, describe, test } from 'node:test';
import * as leafModule from '../../src/core/distributions/continuous-location/normal-lognormal-cauchy.ts';
import {
  cauchy,
  lognormal,
  normal,
  normalCdf,
  normalInv,
} from '../../src/core/distributions/continuous-location/normal-lognormal-cauchy.ts';

const require = createRequire(import.meta.url);
const { jStat, withOracleSeededRandom } = require('../fixtures/oracle-1.9.6.js');
const { assertApproxEqual, assertRelativeEqual, createSeededRandom } = require('../helpers.js');
const { EXPECTED_DISTRIBUTION_STATIC_METHODS } = require('../compat/api-surface-data.js');

const ROUND_TRIP_PROBS = [0.01, 0.1, 0.25, 0.5, 0.75, 0.9, 0.99];
const ORIG_MATH_RANDOM = Math.random;
const ORIG_JSTAT_RANDOM = jStat._random_fn;

after(() => {
  assert.strictEqual(Math.random, ORIG_MATH_RANDOM, 'Math.random must remain restored');
  assert.strictEqual(jStat._random_fn, ORIG_JSTAT_RANDOM, 'jStat._random_fn must remain restored');
});

function withPoisonedMathRandom(fn) {
  const saved = Math.random;
  Math.random = () => {
    throw new Error('Math.random must not be called by pure core location distributions');
  };
  try {
    return fn();
  } finally {
    Math.random = saved;
  }
}

function assertObjectIsParity(actual, expected, label) {
  assert.equal(
    Object.is(actual, expected),
    true,
    `${label}: expected Object.is(${String(actual)}, ${String(expected)})`
  );
}

describe('normal-lognormal-cauchy leaf module surface, arities, and direct exports', () => {
  test('exports exact module surface and hides private helpers', () => {
    assert.deepEqual(Object.keys(leafModule).sort(), [
      'cauchy',
      'lognormal',
      'normal',
      'normalCdf',
      'normalInv',
    ]);

    const privateHelpers = [
      'normalPdf',
      'normalSf',
      'normalLogpdf',
      'normalMean',
      'normalMedian',
      'normalMode',
      'normalSample',
      'normalVariance',
      'lognormalPdf',
      'lognormalCdf',
      'lognormalSf',
      'lognormalLogpdf',
      'lognormalInv',
      'lognormalMean',
      'lognormalMedian',
      'lognormalMode',
      'lognormalSample',
      'lognormalVariance',
      'cauchyPdf',
      'cauchyCdf',
      'cauchySf',
      'cauchyLogpdf',
      'cauchyInv',
      'cauchyMedian',
      'cauchyMode',
      'cauchySample',
    ];
    for (const helperName of privateHelpers) {
      assert.equal(Object.hasOwn(leafModule, helperName), false, `unexpected export ${helperName}`);
    }
  });

  test('matches exact 1.x method inventories and arities on normal, lognormal, and cauchy', () => {
    const namespaces = { normal, lognormal, cauchy };
    for (const [name, namespace] of Object.entries(namespaces)) {
      assert.equal(typeof namespace, 'object');
      assert.notEqual(namespace, null);
      const methodKeys = Object.keys(namespace).sort();
      assert.deepEqual(
        methodKeys,
        [...EXPECTED_DISTRIBUTION_STATIC_METHODS[name]],
        `${name} method inventory must match 1.x`
      );
      for (const method of methodKeys) {
        assert.equal(typeof namespace[method], 'function', `${name}.${method}`);
      }
    }

    assert.equal(Object.hasOwn(cauchy, 'mean'), false);
    assert.equal(Object.hasOwn(cauchy, 'variance'), false);

    assert.deepEqual(
      {
        pdf: normal.pdf.length,
        cdf: normal.cdf.length,
        sf: normal.sf.length,
        logpdf: normal.logpdf.length,
        inv: normal.inv.length,
        mean: normal.mean.length,
        median: normal.median.length,
        mode: normal.mode.length,
        sample: normal.sample.length,
        variance: normal.variance.length,
      },
      {
        pdf: 3,
        cdf: 3,
        sf: 3,
        logpdf: 3,
        inv: 3,
        mean: 1,
        median: 1,
        mode: 1,
        sample: 3,
        variance: 2,
      }
    );

    assert.deepEqual(
      {
        pdf: lognormal.pdf.length,
        cdf: lognormal.cdf.length,
        sf: lognormal.sf.length,
        logpdf: lognormal.logpdf.length,
        inv: lognormal.inv.length,
        mean: lognormal.mean.length,
        median: lognormal.median.length,
        mode: lognormal.mode.length,
        sample: lognormal.sample.length,
        variance: lognormal.variance.length,
      },
      {
        pdf: 3,
        cdf: 3,
        sf: 3,
        logpdf: 3,
        inv: 3,
        mean: 2,
        median: 1,
        mode: 2,
        sample: 3,
        variance: 2,
      }
    );

    assert.deepEqual(
      {
        pdf: cauchy.pdf.length,
        cdf: cauchy.cdf.length,
        sf: cauchy.sf.length,
        logpdf: cauchy.logpdf.length,
        inv: cauchy.inv.length,
        median: cauchy.median.length,
        mode: cauchy.mode.length,
        sample: cauchy.sample.length,
      },
      { pdf: 3, cdf: 3, sf: 3, logpdf: 3, inv: 3, median: 1, mode: 1, sample: 3 }
    );
  });

  test('normalCdf and normalInv match normal.cdf, normal.inv, and 1.x jStat.normal identically', () => {
    assert.strictEqual(normal.cdf, normalCdf);
    assert.strictEqual(normal.inv, normalInv);

    // Downstream call patterns from noncentralt, tukey, and hypothesis (ztest/normalci).
    const cdfCalls = [
      [-2.5, 0, 1],
      [-Math.abs(-1.96), 0, 1],
      [1.2, 0.4, 1],
      [0, 0, 1],
      [5, 10, 3],
    ];
    for (const [x, mean, std] of cdfCalls) {
      const direct = normalCdf(x, mean, std);
      assertObjectIsParity(direct, normal.cdf(x, mean, std), `normalCdf vs normal.cdf (${x})`);
      assertApproxEqual(direct, jStat.normal.cdf(x, mean, std), 1e-12, `normalCdf vs 1.x (${x})`);
    }

    const invCalls = [
      [0.025, 0, 1],
      [0.05 / 2, 0, 1],
      [0.5, 10, 3],
      [0.65, -2, 0.5],
      [0.975, 0, 1],
    ];
    for (const [p, mean, std] of invCalls) {
      const direct = normalInv(p, mean, std);
      assertObjectIsParity(direct, normal.inv(p, mean, std), `normalInv vs normal.inv (${p})`);
      assertApproxEqual(direct, jStat.normal.inv(p, mean, std), 1e-7, `normalInv vs 1.x (${p})`);
    }
  });
});

describe('normal pure core distribution', () => {
  test('pdf matches R dnorm references, closed-form peak, symmetry, tail limits, and 1.x oracle', () => {
    const tol = 1e-6;
    assertApproxEqual(normal.pdf(0, 0, 1.0), 0.3989423, tol);
    assertApproxEqual(normal.pdf(5, 10, 3.0), 0.03315905, tol);
    assertApproxEqual(normal.pdf(-1, 1, 0.5), 0.00026766, tol);

    assertApproxEqual(normal.pdf(0, 0, 1), 1 / Math.sqrt(2 * Math.PI), 1e-12);
    assertApproxEqual(normal.pdf(10, 10, 3), 1 / (3 * Math.sqrt(2 * Math.PI)), 1e-12);

    assertApproxEqual(normal.pdf(7, 10, 3), normal.pdf(13, 10, 3), 1e-12);
    assertApproxEqual(normal.pdf(-2.5, 0, 1), normal.pdf(2.5, 0, 1), 1e-12);

    assert.equal(normal.pdf(-Infinity, 0, 1), 0);
    assert.equal(normal.pdf(Infinity, 0, 1), 0);
    assert.ok(normal.pdf(-100, 0, 1) < 1e-300);
    assert.ok(normal.pdf(100, 0, 1) < 1e-300);

    const oracleCases = [
      [0, 0, 1],
      [5, 10, 3],
      [-1, 1, 0.5],
      [7, 10, 3],
      [13, 10, 3],
      [-Infinity, 0, 1],
      [Infinity, 0, 1],
      [-100, 0, 1],
      [100, 0, 1],
    ];
    for (const [x, mean, std] of oracleCases) {
      assertObjectIsParity(
        normal.pdf(x, mean, std),
        jStat.normal.pdf(x, mean, std),
        `normal.pdf(${x}, ${mean}, ${std})`
      );
    }
  });

  test('cdf matches closed forms, R pnorm references, symmetry, monotonicity, tails, and 1.x oracle', () => {
    assertApproxEqual(normal.cdf(0, 0, 1), 0.5, 1e-12);
    assertApproxEqual(normal.cdf(10, 10, 3), 0.5, 1e-12);

    assertApproxEqual(normal.cdf(1, 0, 1), 0.8413447460685429, 1e-7);
    assertApproxEqual(normal.cdf(-1.96, 0, 1), 0.024997895148220435, 1e-7);
    assertApproxEqual(normal.cdf(5, 10, 3), 0.0477903522728147, 1e-7);

    // Symmetry: F(mu - d) + F(mu + d) = 1
    assertApproxEqual(normal.cdf(-1.5, 0, 1) + normal.cdf(1.5, 0, 1), 1, 1e-12);
    assertApproxEqual(normal.cdf(7, 10, 3) + normal.cdf(13, 10, 3), 1, 1e-12);

    // Tail limits
    assert.equal(normal.cdf(-Infinity, 0, 1), 0);
    assert.equal(normal.cdf(Infinity, 0, 1), 1);

    const monotoneCases = [
      { params: [0, 1], grid: [-6, -3, -1, 0, 1, 3, 6] },
      { params: [10, 3], grid: [1, 4, 10, 16, 19] },
    ];
    for (const { params, grid } of monotoneCases) {
      let prev = -1;
      for (const x of grid) {
        const val = normal.cdf(x, params[0], params[1]);
        assert.ok(val >= 0 && val <= 1, `normal.cdf(${x}) out of [0, 1]: ${val}`);
        assert.ok(val > prev, `expected strictly increasing normal.cdf at x=${x}`);
        assertApproxEqual(
          val,
          jStat.normal.cdf(x, params[0], params[1]),
          1e-12,
          `normal.cdf(${x}, ${params[0]}, ${params[1]})`
        );
        prev = val;
      }
    }

    assertObjectIsParity(
      normal.cdf(-Infinity, 0, 1),
      jStat.normal.cdf(-Infinity, 0, 1),
      'cdf -Inf'
    );
    assertObjectIsParity(normal.cdf(Infinity, 0, 1), jStat.normal.cdf(Infinity, 0, 1), 'cdf +Inf');
  });

  test('inv matches R qnorm references, median, endpoint clamping, round-trips, and 1.x oracle', () => {
    const tol = 1e-6;
    assertApproxEqual(normal.inv(0.3989423, 0, 1.0), -0.2560858, tol);
    assertApproxEqual(normal.inv(0.05, 10, 3.0), 5.065439, tol);
    assertApproxEqual(normal.inv(0.65, -2, 0.5), -1.80734, tol);
    assertApproxEqual(normal.inv(0.5, 10, 3), 10, 1e-12);

    for (const [p, mu, std] of [
      [0, 0, 1],
      [1, 0, 1],
      [0, 10, 3],
      [1, 10, 3],
      [-0.1, 0, 1],
      [1.1, 0, 1],
    ]) {
      assertObjectIsParity(
        normal.inv(p, mu, std),
        jStat.normal.inv(p, mu, std),
        `normal.inv(${p}, ${mu}, ${std})`
      );
    }

    for (const [mu, sigma] of [
      [0, 1],
      [10, 3],
    ]) {
      for (const p of ROUND_TRIP_PROBS) {
        const x = normal.inv(p, mu, sigma);
        assertApproxEqual(normal.cdf(x, mu, sigma), p, 1e-12);
        assertApproxEqual(
          x,
          jStat.normal.inv(p, mu, sigma),
          1e-7,
          `normal.inv(${p}, ${mu}, ${sigma})`
        );
      }
    }
  });

  test('moments match closed forms for 1-arg and 2-arg calls and 1.x oracle', () => {
    for (const [mu, sigma] of [
      [0, 1],
      [10, 3],
      [-2, 0.5],
    ]) {
      assert.equal(normal.mean(mu), mu);
      assert.equal(normal.mean(mu, sigma), mu);
      assert.equal(normal.median(mu), mu);
      assert.equal(normal.median(mu, sigma), mu);
      assert.equal(normal.mode(mu), mu);
      assert.equal(normal.mode(mu, sigma), mu);
      assertApproxEqual(normal.variance(mu, sigma), sigma * sigma, 1e-12);

      assertObjectIsParity(normal.mean(mu, sigma), jStat.normal.mean(mu, sigma), 'normal.mean');
      assertObjectIsParity(
        normal.median(mu, sigma),
        jStat.normal.median(mu, sigma),
        'normal.median'
      );
      assertObjectIsParity(normal.mode(mu, sigma), jStat.normal.mode(mu, sigma), 'normal.mode');
      assertObjectIsParity(
        normal.variance(mu, sigma),
        jStat.normal.variance(mu, sigma),
        'normal.variance'
      );
    }
  });

  test('sf and logpdf evaluate extreme tails without cancellation/underflow and guard invalid inputs', () => {
    assertRelativeEqual(normal.sf(25, 0, 1), 3.056696706382561e-138, 1e-12);
    assertRelativeEqual(normal.sf(2e200, 0, 1e200), normal.sf(2, 0, 1), 1e-12);
    assertRelativeEqual(normal.sf(1e308, -1e308, 1e308), normal.sf(2, 0, 1), 1e-12);
    assertApproxEqual(normal.sf(-1.5, 0, 1) + normal.cdf(-1.5, 0, 1), 1, 1e-12);
    assert.equal(normal.sf(-Infinity, 0, 1), 1);
    assert.equal(normal.sf(Infinity, 0, 1), 0);

    assertApproxEqual(normal.logpdf(100, 0, 1), -5000.918938533205, 1e-10);
    assertApproxEqual(
      normal.logpdf(0, 0, 1e-200),
      -0.5 * Math.log(2 * Math.PI) - Math.log(1e-200),
      1e-10
    );
    assertApproxEqual(
      normal.logpdf(1e308, -1e308, 1e308),
      normal.logpdf(2, 0, 1) - Math.log(1e308),
      1e-10
    );
    assert.equal(normal.logpdf(-Infinity, 0, 1), -Infinity);
    assert.equal(normal.logpdf(Infinity, 0, 1), -Infinity);

    for (const args of [
      [0, 0, 0],
      [0, 0, -1],
      [0, 0, NaN],
      [NaN, 0, 1],
      [0, NaN, 1],
    ]) {
      assert.equal(Number.isNaN(normal.sf(...args)), true, `normal.sf(${args})`);
      assert.equal(Number.isNaN(normal.logpdf(...args)), true, `normal.logpdf(${args})`);
    }
  });
});

describe('lognormal pure core distribution', () => {
  test('pdf matches R dlnorm references, support boundaries, closed forms, and 1.x oracle', () => {
    assert.equal(lognormal.pdf(-2, 4, 5), 0);
    assert.equal(lognormal.pdf(0, 4, 5), 0);
    assertApproxEqual(lognormal.pdf(4, 4, 5), 0.01739974114, 1e-7);

    // Support boundaries: x <= 0 and +Infinity
    for (const boundaryX of [-Infinity, -0.5, -0, 0, Infinity]) {
      assert.equal(lognormal.pdf(boundaryX, 0, 1), 0, `lognormal.pdf(${boundaryX})`);
      assertObjectIsParity(
        lognormal.pdf(boundaryX, 0, 1),
        jStat.lognormal.pdf(boundaryX, 0, 1),
        `lognormal.pdf(${boundaryX}, 0, 1)`
      );
    }

    assertApproxEqual(lognormal.pdf(1, 0, 1), 1 / Math.sqrt(2 * Math.PI), 1e-12);
    assertApproxEqual(lognormal.pdf(Math.E, 0, 1), Math.exp(-1.5) / Math.sqrt(2 * Math.PI), 1e-12);

    for (const [x, mu, sigma] of [
      [-2, 4, 5],
      [0, 4, 5],
      [4, 4, 5],
      [1, 0, 1],
      [Math.E, 0, 1],
      [2.5, 0.5, 0.4],
    ]) {
      assertObjectIsParity(
        lognormal.pdf(x, mu, sigma),
        jStat.lognormal.pdf(x, mu, sigma),
        `lognormal.pdf(${x}, ${mu}, ${sigma})`
      );
    }
  });

  test('cdf matches R plnorm references, support boundaries, closed forms, monotonicity, and 1.x oracle', () => {
    assert.equal(lognormal.cdf(-2, 4, 5), 0);
    assert.equal(lognormal.cdf(0, 4, 5), 0);
    assertApproxEqual(lognormal.cdf(4, 4, 5), 0.3005772067, 1e-7);

    assertApproxEqual(lognormal.cdf(1, 0, 1), 0.5, 1e-12);
    assertApproxEqual(lognormal.cdf(Math.E, 0, 1), 0.8413447460685429, 1e-7);

    assert.equal(lognormal.cdf(-Infinity, 0, 1), 0);
    assert.equal(lognormal.cdf(-0.5, 0, 1), 0);
    assert.equal(lognormal.cdf(-0, 0, 1), 0);
    assert.equal(lognormal.cdf(0, 0, 1), 0);
    assert.equal(lognormal.cdf(Infinity, 0, 1), 1);

    const grid = [-1, 0, 0.1, 0.5, 1, 2, 5, 20];
    for (const [mu, sigma] of [
      [0, 1],
      [0.5, 0.4],
    ]) {
      let prev = -1;
      for (const x of grid) {
        const val = lognormal.cdf(x, mu, sigma);
        assert.ok(val >= 0 && val <= 1, `lognormal.cdf(${x}) out of [0, 1]: ${val}`);
        if (x > 0) {
          assert.ok(val > prev, `expected strictly increasing lognormal.cdf at x=${x}`);
        } else {
          assert.equal(val, 0);
          assert.ok(val >= prev);
        }
        assertApproxEqual(
          val,
          jStat.lognormal.cdf(x, mu, sigma),
          1e-12,
          `lognormal.cdf(${x}, ${mu}, ${sigma})`
        );
        prev = val;
      }
    }

    for (const [x, mu, sigma] of [
      [-Infinity, 0, 1],
      [Infinity, 0, 1],
      [4, 4, 5],
    ]) {
      assertApproxEqual(
        lognormal.cdf(x, mu, sigma),
        jStat.lognormal.cdf(x, mu, sigma),
        1e-12,
        `lognormal.cdf(${x}, ${mu}, ${sigma})`
      );
    }
  });

  test('inv matches closed forms, R qlnorm reference, endpoints, round-trips, and 1.x oracle', () => {
    assertApproxEqual(lognormal.inv(0.5, 0.5, 0.4), Math.exp(0.5), 1e-12);
    assertApproxEqual(lognormal.inv(0.8413447460685429, 0, 1), Math.E, 1e-7);
    assertApproxEqual(lognormal.inv(0.3005772067, 4, 5), 4, 1e-5);

    for (const [p, mu, sigma] of [
      [0, 0, 1],
      [1, 0, 1],
      [0, 0.5, 0.4],
      [1, 0.5, 0.4],
    ]) {
      assertObjectIsParity(
        lognormal.inv(p, mu, sigma),
        jStat.lognormal.inv(p, mu, sigma),
        `lognormal.inv(${p}, ${mu}, ${sigma})`
      );
    }

    for (const [mu, sigma] of [
      [0, 1],
      [0.5, 0.4],
    ]) {
      for (const p of ROUND_TRIP_PROBS) {
        const x = lognormal.inv(p, mu, sigma);
        assertApproxEqual(lognormal.cdf(x, mu, sigma), p, 1e-12);
        assertApproxEqual(
          x,
          jStat.lognormal.inv(p, mu, sigma),
          1e-7,
          `lognormal.inv(${p}, ${mu}, ${sigma})`
        );
      }
    }
  });

  test('moments match closed forms (1-arg and 2-arg median) and 1.x oracle', () => {
    for (const [mu, sigma] of [
      [0, 1],
      [0.5, 0.4],
    ]) {
      const s2 = sigma * sigma;
      assertApproxEqual(lognormal.mean(mu, sigma), Math.exp(mu + s2 / 2), 1e-12);
      assertApproxEqual(lognormal.median(mu), Math.exp(mu), 1e-12);
      assertApproxEqual(lognormal.median(mu, sigma), Math.exp(mu), 1e-12);
      assertApproxEqual(lognormal.mode(mu, sigma), Math.exp(mu - s2), 1e-12);
      assertApproxEqual(
        lognormal.variance(mu, sigma),
        (Math.exp(s2) - 1) * Math.exp(2 * mu + s2),
        1e-12
      );

      assertObjectIsParity(
        lognormal.mean(mu, sigma),
        jStat.lognormal.mean(mu, sigma),
        'lognormal.mean'
      );
      assertObjectIsParity(
        lognormal.median(mu, sigma),
        jStat.lognormal.median(mu, sigma),
        'lognormal.median'
      );
      assertObjectIsParity(
        lognormal.mode(mu, sigma),
        jStat.lognormal.mode(mu, sigma),
        'lognormal.mode'
      );
      assertObjectIsParity(
        lognormal.variance(mu, sigma),
        jStat.lognormal.variance(mu, sigma),
        'lognormal.variance'
      );
    }
  });

  test('sf and logpdf evaluate extreme tails, support boundaries, and invalid domain guards', () => {
    assertRelativeEqual(lognormal.sf(Math.exp(25), 0, 1), 3.056696706382561e-138, 1e-12);
    assertApproxEqual(lognormal.sf(2.5, 0.5, 0.4) + lognormal.cdf(2.5, 0.5, 0.4), 1, 1e-12);
    assert.equal(lognormal.sf(-1, 0, 1), 1);
    assert.equal(lognormal.sf(0, 0, 1), 1);
    assert.equal(lognormal.sf(Infinity, 0, 1), 0);

    assertApproxEqual(lognormal.logpdf(Math.exp(100), 0, 1), -5100.918938533205, 1e-10);
    assertRelativeEqual(
      Math.exp(lognormal.logpdf(2.5, 0.5, 0.4)),
      lognormal.pdf(2.5, 0.5, 0.4),
      1e-12
    );
    assert.equal(lognormal.logpdf(-1, 0, 1), -Infinity);
    assert.equal(lognormal.logpdf(0, 0, 1), -Infinity);
    assert.equal(lognormal.logpdf(Infinity, 0, 1), -Infinity);

    for (const args of [
      [1, 0, 0],
      [1, 0, -1],
      [1, 0, NaN],
      [NaN, 0, 1],
      [1, NaN, 1],
    ]) {
      assert.equal(Number.isNaN(lognormal.sf(...args)), true, `lognormal.sf(${args})`);
      assert.equal(Number.isNaN(lognormal.logpdf(...args)), true, `lognormal.logpdf(${args})`);
    }
  });
});

describe('cauchy pure core distribution', () => {
  test('pdf matches closed forms, symmetry, negative/zero scale, tails, and 1.x oracle', () => {
    assertApproxEqual(cauchy.pdf(1, 0, 1), 1 / (2 * Math.PI), 1e-12);
    assertApproxEqual(cauchy.pdf(3, 0, 1), 1 / (10 * Math.PI), 1e-12);
    assertApproxEqual(cauchy.pdf(-2, 0, 1), 1 / (5 * Math.PI), 1e-12);
    assertApproxEqual(cauchy.pdf(1, 1, 1), 1 / Math.PI, 1e-12);
    assertApproxEqual(cauchy.pdf(0, -3, 1), 1 / (10 * Math.PI), 1e-12);
    assertApproxEqual(cauchy.pdf(0, 1, 3), 1 / ((10 / 3) * Math.PI), 1e-12);
    assertApproxEqual(cauchy.pdf(0, 1, 0.5), 1 / (2.5 * Math.PI), 1e-12);

    // Symmetry around local
    assertApproxEqual(cauchy.pdf(-1.5, 2, 3), cauchy.pdf(5.5, 2, 3), 1e-12);
    assertApproxEqual(cauchy.pdf(-4, 0, 1), cauchy.pdf(4, 0, 1), 1e-12);

    // Negative scale returns exact 0
    assert.equal(cauchy.pdf(0, 0, -3), 0);
    assert.equal(cauchy.pdf(2, 1, -0.001), 0);

    // Tail limits
    assert.equal(cauchy.pdf(-Infinity, 0, 1), 0);
    assert.equal(cauchy.pdf(Infinity, 0, 1), 0);
    assert.ok(cauchy.pdf(-1e6, 0, 1) < 1e-12);
    assert.ok(cauchy.pdf(1e6, 0, 1) < 1e-12);

    for (const [x, local, scale] of [
      [1, 0, 1],
      [3, 0, 1],
      [-2, 0, 1],
      [1, 1, 1],
      [0, -3, 1],
      [0, 1, 3],
      [0, 1, 0.5],
      [0, 0, -3],
      [0, 0, 0],
      [1, 0, 0],
      [-Infinity, 0, 1],
      [Infinity, 0, 1],
    ]) {
      assertObjectIsParity(
        cauchy.pdf(x, local, scale),
        jStat.cauchy.pdf(x, local, scale),
        `cauchy.pdf(${x}, ${local}, ${scale})`
      );
    }
  });

  test('cdf matches closed forms, symmetry, tail limits, monotonicity, and 1.x oracle', () => {
    assertApproxEqual(cauchy.cdf(0, 0, 1), 0.5, 1e-12);
    assertApproxEqual(cauchy.cdf(3, 0, 1), Math.atan(3) / Math.PI + 0.5, 1e-12);
    assertApproxEqual(cauchy.cdf(0, 1, 1), Math.atan(-1) / Math.PI + 0.5, 1e-12);
    assertApproxEqual(cauchy.cdf(3, 1, 1), Math.atan(2) / Math.PI + 0.5, 1e-12);
    assertApproxEqual(cauchy.cdf(0, 1, 2), Math.atan(-0.5) / Math.PI + 0.5, 1e-12);
    assertApproxEqual(cauchy.cdf(1, 0, 0.5), Math.atan(2) / Math.PI + 0.5, 1e-12);

    // Symmetry: F(local - d) + F(local + d) = 1
    assertApproxEqual(cauchy.cdf(-2.5, 0, 1) + cauchy.cdf(2.5, 0, 1), 1, 1e-12);
    assertApproxEqual(cauchy.cdf(-5, -2, 3) + cauchy.cdf(1, -2, 3), 1, 1e-12);

    // Tail limits
    assert.equal(cauchy.cdf(-Infinity, 0, 1), 0);
    assert.equal(cauchy.cdf(Infinity, 0, 1), 1);

    const grid = [-20, -5, -1, 0, 1, 5, 20];
    for (const [local, scale] of [
      [0, 1],
      [-2, 3],
    ]) {
      let prev = -1;
      for (const x of grid) {
        const val = cauchy.cdf(x, local, scale);
        assert.ok(val >= 0 && val <= 1, `cauchy.cdf(${x}) out of [0, 1]: ${val}`);
        assert.ok(val > prev, `expected strictly increasing cauchy.cdf at x=${x}`);
        assertApproxEqual(
          val,
          jStat.cauchy.cdf(x, local, scale),
          1e-12,
          `cauchy.cdf(${x}, ${local}, ${scale})`
        );
        prev = val;
      }
    }

    assertObjectIsParity(
      cauchy.cdf(-Infinity, 0, 1),
      jStat.cauchy.cdf(-Infinity, 0, 1),
      'cdf -Inf'
    );
    assertObjectIsParity(cauchy.cdf(Infinity, 0, 1), jStat.cauchy.cdf(Infinity, 0, 1), 'cdf +Inf');
  });

  test('inv matches closed forms, endpoints, round-trips, and 1.x oracle', () => {
    assertApproxEqual(cauchy.inv(0.5, 2, 3), 2, 1e-12);
    assertApproxEqual(cauchy.inv(0.75, 2, 3), 5, 1e-12);
    assertApproxEqual(cauchy.inv(0.25, 2, 3), -1, 1e-12);

    // Exact ±Infinity quantile endpoints (v2 fixes #314 far-tail cotangent accuracy)
    for (const [p, local, scale, expected] of [
      [0, 0, 1, -Infinity],
      [1, 0, 1, Infinity],
      [0, -2, 3, -Infinity],
      [1, -2, 3, Infinity],
    ]) {
      assertObjectIsParity(
        cauchy.inv(p, local, scale),
        expected,
        `cauchy.inv(${p}, ${local}, ${scale})`
      );
    }

    for (const [local, scale] of [
      [0, 1],
      [-2, 3],
    ]) {
      for (const p of ROUND_TRIP_PROBS) {
        const x = cauchy.inv(p, local, scale);
        assertApproxEqual(cauchy.cdf(x, local, scale), p, 1e-12);
        assertApproxEqual(
          x,
          jStat.cauchy.inv(p, local, scale),
          1e-10,
          `cauchy.inv(${p}, ${local}, ${scale})`
        );
      }
    }
  });

  test('moments match closed forms (1-arg and 2-arg median/mode) and 1.x oracle', () => {
    for (const [local, scale, expected] of [
      [0, 1, 0],
      [0, 4, 0],
      [-2, 1, -2],
    ]) {
      assert.equal(cauchy.median(local), expected);
      assert.equal(cauchy.median(local, scale), expected);
      assert.equal(cauchy.mode(local), expected);
      assert.equal(cauchy.mode(local, scale), expected);

      assertObjectIsParity(
        cauchy.median(local, scale),
        jStat.cauchy.median(local, scale),
        'cauchy.median'
      );
      assertObjectIsParity(
        cauchy.mode(local, scale),
        jStat.cauchy.mode(local, scale),
        'cauchy.mode'
      );
    }
  });

  test('sf and logpdf handle far tails, overflow-safe z > 1e8, and invalid domain guards', () => {
    assertRelativeEqual(cauchy.sf(1e12, 0, 1), 1 / (Math.PI * 1e12), 1e-12);
    // CR4 regression: representable subnormal upper tails when z = (x - local) / scale overflows
    const subnormalTail = cauchy.sf(1e300, 0, 1e-10);
    assert.ok(subnormalTail > 0, `expected positive subnormal tail, got ${subnormalTail}`);
    assertRelativeEqual(subnormalTail, 1e-310 / Math.PI, 1e-10);
    const overflowDiffTail = cauchy.sf(1e308, -1e308, 1e-2);
    assert.ok(
      overflowDiffTail > 0,
      `expected positive overflow-diff tail, got ${overflowDiffTail}`
    );
    assertRelativeEqual(overflowDiffTail, 5e-311 / Math.PI, 1e-10);
    assertApproxEqual(cauchy.sf(-5, 0, 1), 1 - Math.atan(0.2) / Math.PI, 1e-12);
    assertApproxEqual(cauchy.sf(0.5, 0, 1), 0.5 - Math.atan(0.5) / Math.PI, 1e-12);
    assertRelativeEqual(cauchy.sf(1e308, -1e308, 1e308), cauchy.sf(2, 0, 1), 1e-12);
    assert.equal(cauchy.sf(-Infinity, 0, 1), 1);
    assert.equal(cauchy.sf(Infinity, 0, 1), 0);

    assertApproxEqual(cauchy.logpdf(1e200, 0, 1), -Math.log(Math.PI) - 2 * Math.log(1e200), 1e-12);
    assertApproxEqual(
      cauchy.logpdf(1e10, 0, 1),
      -Math.log(Math.PI) - 2 * Math.log(1e10) - Math.log1p(1e-20),
      1e-12
    );
    assertApproxEqual(
      cauchy.logpdf(1e300, 0, 1e-100),
      -Math.log(Math.PI) + Math.log(1e-100) - 2 * Math.log(1e300),
      1e-10
    );
    assert.ok(Number.isFinite(cauchy.logpdf(1e308, -1e308, 1)));
    assert.equal(cauchy.logpdf(-Infinity, 0, 1), -Infinity);
    assert.equal(cauchy.logpdf(Infinity, 0, 1), -Infinity);

    for (const args of [
      [0, 0, 0],
      [0, 0, -1],
      [0, 0, NaN],
      [NaN, 0, 1],
      [0, NaN, 1],
      [Infinity, Infinity, 1],
    ]) {
      assert.equal(Number.isNaN(cauchy.sf(...args)), true, `cauchy.sf(${args})`);
      assert.equal(Number.isNaN(cauchy.logpdf(...args)), true, `cauchy.logpdf(${args})`);
    }
  });
});

describe('deterministic seeded sampling, poisoned Math.random, and empirical moments', () => {
  test('invokes explicit rng with 0 arguments under poisoned Math.random and rejects invalid rng', () => {
    withPoisonedMathRandom(() => {
      for (const [label, draw] of [
        ['normal.sample', (rng) => normal.sample(4, 2.5, rng)],
        ['lognormal.sample', (rng) => lognormal.sample(0.5, 0.4, rng)],
        ['cauchy.sample', (rng) => cauchy.sample(3, 2, rng)],
      ]) {
        const baseRng = createSeededRandom(`spy-${label}`);
        const callArgLists = [];
        const spyRng = (...args) => {
          callArgLists.push(args);
          return baseRng();
        };

        const value = draw(spyRng);
        assert.equal(Number.isFinite(value), true, `${label}: finite sample`);
        assert.ok(callArgLists.length > 0, `${label}: expected at least one RNG call`);
        for (const callArgs of callArgLists) {
          assert.deepEqual(callArgs, [], `${label}: rng must be called with 0 args`);
        }
      }

      for (const badRng of [undefined, null, 123, 'rng']) {
        assert.throws(() => normal.sample(0, 1, badRng), TypeError);
        assert.throws(() => lognormal.sample(0, 1, badRng), TypeError);
        assert.throws(() => cauchy.sample(0, 1, badRng), TypeError);
      }
      assert.throws(() => normal.sample(0, 1), TypeError);
      assert.throws(() => lognormal.sample(0, 1), TypeError);
      assert.throws(() => cauchy.sample(0, 1), TypeError);
    });
  });

  test('matches 1.x dist/jstat.js bit-for-bit across 20 seeded draws (preserving cauchy draw order)', () => {
    const cases = [
      {
        name: 'normal',
        seed: 101,
        drawCore: (rng) => normal.sample(4, 2.5, rng),
        drawLegacy: () => jStat.normal.sample(4, 2.5),
      },
      {
        name: 'lognormal',
        seed: 104,
        drawCore: (rng) => lognormal.sample(0.5, 0.4, rng),
        drawLegacy: () => jStat.lognormal.sample(0.5, 0.4),
      },
      {
        name: 'cauchy',
        seed: 102,
        drawCore: (rng) => cauchy.sample(3, 2, rng),
        drawLegacy: () => jStat.cauchy.sample(3, 2),
      },
    ];

    for (const { name, seed, drawCore, drawLegacy } of cases) {
      const coreDraws = withPoisonedMathRandom(() => {
        const rng = createSeededRandom(seed);
        return Array.from({ length: 20 }, () => drawCore(rng));
      });
      const legacyDraws = withOracleSeededRandom(seed, () =>
        Array.from({ length: 20 }, drawLegacy)
      );

      for (let i = 0; i < 20; i += 1) {
        assertObjectIsParity(coreDraws[i], legacyDraws[i], `${name}.sample draw[${i}]`);
      }
    }
  });

  test('is repeatable under the same seed and diverges under different seeds', () => {
    withPoisonedMathRandom(() => {
      const cases = [
        ['normal', 101, 202, (rng) => normal.sample(4, 2.5, rng)],
        ['lognormal', 104, 205, (rng) => lognormal.sample(0.5, 0.4, rng)],
        ['cauchy', 102, 203, (rng) => cauchy.sample(3, 2, rng)],
      ];
      for (const [label, seedA, seedB, draw] of cases) {
        const drawBatch = (seed) => {
          const rng = createSeededRandom(seed);
          return Array.from({ length: 8 }, () => draw(rng));
        };
        const first = drawBatch(seedA);
        const second = drawBatch(seedA);
        const other = drawBatch(seedB);
        assert.deepEqual(first, second, `${label}: repeatability`);
        assert.notDeepEqual(first, other, `${label}: seed divergence`);
      }
    });
  });

  test('matches theoretical moments on n=10000 seeded samples under poisoned Math.random', () => {
    const n = 10000;

    withPoisonedMathRandom(() => {
      // Normal: empirical mean within 5 CLT SEs of mu = 4
      {
        const mu = 4;
        const sigma = 2.5;
        const tol = 5 * Math.sqrt((sigma * sigma) / n);
        const rng = createSeededRandom(101);
        let sum = 0;
        for (let i = 0; i < n; i += 1) {
          const x = normal.sample(mu, sigma, rng);
          assert.ok(Number.isFinite(x), `expected finite normal sample, got ${x}`);
          sum += x;
        }
        assertApproxEqual(sum / n, mu, tol);
      }

      // Lognormal: strictly positive finite draws, empirical mean within 5 CLT SEs
      {
        const mu = 0.5;
        const sigma = 0.4;
        const expectedMean = lognormal.mean(mu, sigma);
        const tol = 5 * Math.sqrt(lognormal.variance(mu, sigma) / n);
        const rng = createSeededRandom(104);
        let sum = 0;
        for (let i = 0; i < n; i += 1) {
          const x = lognormal.sample(mu, sigma, rng);
          assert.ok(Number.isFinite(x) && x > 0, `expected positive finite lognormal sample: ${x}`);
          sum += x;
        }
        assertApproxEqual(sum / n, expectedMean, tol);
      }

      // Cauchy: finite draws, empirical median within 5 asymptotic SEs of local = 3
      {
        const local = 3;
        const scale = 2;
        const tol = (5 * Math.PI * scale) / (2 * Math.sqrt(n));
        const rng = createSeededRandom(102);
        const samples = new Array(n);
        for (let i = 0; i < n; i += 1) {
          const x = cauchy.sample(local, scale, rng);
          assert.ok(Number.isFinite(x), `expected finite cauchy sample, got ${x}`);
          samples[i] = x;
        }
        samples.sort((a, b) => a - b);
        const sampleMedian = (samples[n / 2 - 1] + samples[n / 2]) / 2;
        assertApproxEqual(sampleMedian, local, tol);
      }
    });
  });
});
