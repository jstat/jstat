import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { after, describe, test } from 'node:test';
import * as continuousLocationModule from '../../src/core/distributions/continuous-location.ts';
import {
  laplace,
  noncentralt,
  skewnormal,
  studentt,
} from '../../src/core/distributions/continuous-location.ts';
import * as lsnShard from '../../src/core/distributions/continuous-location/laplace-studentt-noncentralt.ts';
import {
  studenttCdf,
  studenttInv,
  studenttPdf,
  studenttSf,
} from '../../src/core/distributions/continuous-location/laplace-studentt-noncentralt.ts';
import * as nlcShard from '../../src/core/distributions/continuous-location/normal-lognormal-cauchy.ts';
import * as skewnormalShard from '../../src/core/distributions/continuous-location/skewnormal.ts';

const require = createRequire(import.meta.url);
const { jStat, withOracleSeededRandom } = require('../fixtures/oracle-1.9.6.js');
const { assertApproxEqual, assertRelativeEqual, createSeededRandom } = require('../helpers.js');
const { EXPECTED_DISTRIBUTION_STATIC_METHODS } = require('../compat/api-surface-data.js');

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

describe('src/core/distributions/continuous-location.ts export inventory and shard identity', () => {
  test('exports strictly the 7 location-family namespaces matching method inventory', () => {
    const exportedKeys = Object.keys(continuousLocationModule).sort();
    assert.deepEqual(exportedKeys, [
      'cauchy',
      'laplace',
      'lognormal',
      'noncentralt',
      'normal',
      'skewnormal',
      'studentt',
    ]);

    for (const hiddenName of [
      'normalCdf',
      'normalInv',
      'normalSf',
      'normalLogpdf',
      'studenttPdf',
      'studenttCdf',
      'studenttSf',
      'studenttLogpdf',
      'studenttInv',
      'laplaceSign',
      'laplacePdf',
      'laplaceCdf',
      'laplaceSf',
      'laplaceLogpdf',
      'laplaceInv',
      'noncentraltPdf',
      'noncentraltCdf',
      'noncentraltSf',
      'noncentraltLogpdf',
      'noncentraltInv',
      'noncentraltCdfCore',
      'noncentraltSfCore',
      'noncentraltLogpdfCore',
      'noncentraltInvCore',
      'owensT',
      'logNormalCdf',
      'skewnormalLowerTail',
      'skewnormalPdf',
      'skewnormalCdf',
      'skewnormalSf',
      'skewnormalLogpdf',
      'skewnormalInv',
      'skewnormalMean',
      'skewnormalMedian',
      'skewnormalMode',
      'skewnormalSample',
      'skewnormalVariance',
      'skewnormalModeZ',
    ]) {
      assert.equal(
        Object.hasOwn(continuousLocationModule, hiddenName),
        false,
        `unexpected barrel export ${hiddenName}`
      );
    }

    let totalMethods = 0;
    for (const distName of exportedKeys) {
      const namespace = continuousLocationModule[distName];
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
    assert.equal(totalMethods, 63);
    assert.equal(Object.hasOwn(laplace, 'inv'), true);
    assert.deepEqual(Object.keys(noncentralt).sort(), ['cdf', 'inv', 'logpdf', 'pdf', 'sf']);
  });

  test('re-exports shards with exact referential identity, arities, and M04/M09 leaf helpers', () => {
    assert.strictEqual(continuousLocationModule.normal, nlcShard.normal);
    assert.strictEqual(continuousLocationModule.lognormal, nlcShard.lognormal);
    assert.strictEqual(continuousLocationModule.cauchy, nlcShard.cauchy);
    assert.strictEqual(continuousLocationModule.laplace, lsnShard.laplace);
    assert.strictEqual(continuousLocationModule.studentt, lsnShard.studentt);
    assert.strictEqual(continuousLocationModule.noncentralt, lsnShard.noncentralt);
    assert.strictEqual(continuousLocationModule.skewnormal, skewnormalShard.skewnormal);

    assert.deepEqual(Object.keys(skewnormalShard), ['skewnormal']);

    assert.deepEqual(Object.keys(lsnShard).sort(), [
      'laplace',
      'noncentralt',
      'studentt',
      'studenttCdf',
      'studenttInv',
      'studenttPdf',
      'studenttSf',
    ]);

    assert.equal(Object.hasOwn(lsnShard, 'laplaceSign'), false);
    assert.equal(Object.hasOwn(lsnShard, 'laplacePdf'), false);
    assert.equal(Object.hasOwn(lsnShard, 'laplaceSf'), false);
    assert.equal(Object.hasOwn(lsnShard, 'laplaceInv'), false);
    assert.equal(Object.hasOwn(lsnShard, 'studenttLogpdf'), false);
    assert.equal(Object.hasOwn(lsnShard, 'noncentraltCdf'), false);
    assert.equal(Object.hasOwn(lsnShard, 'noncentraltSf'), false);
    assert.equal(Object.hasOwn(lsnShard, 'noncentraltInv'), false);

    assert.deepEqual(
      {
        pdf: laplace.pdf.length,
        cdf: laplace.cdf.length,
        sf: laplace.sf.length,
        logpdf: laplace.logpdf.length,
        inv: laplace.inv.length,
        mean: laplace.mean.length,
        median: laplace.median.length,
        mode: laplace.mode.length,
        sample: laplace.sample.length,
        variance: laplace.variance.length,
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
        pdf: studentt.pdf.length,
        cdf: studentt.cdf.length,
        sf: studentt.sf.length,
        logpdf: studentt.logpdf.length,
        inv: studentt.inv.length,
        mean: studentt.mean.length,
        median: studentt.median.length,
        mode: studentt.mode.length,
        sample: studentt.sample.length,
        variance: studentt.variance.length,
      },
      {
        pdf: 2,
        cdf: 2,
        sf: 2,
        logpdf: 2,
        inv: 2,
        mean: 1,
        median: 0,
        mode: 0,
        sample: 2,
        variance: 1,
      }
    );

    assert.deepEqual(
      {
        pdf: noncentralt.pdf.length,
        cdf: noncentralt.cdf.length,
        sf: noncentralt.sf.length,
        logpdf: noncentralt.logpdf.length,
        inv: noncentralt.inv.length,
      },
      { pdf: 3, cdf: 3, sf: 3, logpdf: 3, inv: 3 }
    );

    assert.deepEqual(
      {
        pdf: skewnormal.pdf.length,
        cdf: skewnormal.cdf.length,
        sf: skewnormal.sf.length,
        logpdf: skewnormal.logpdf.length,
        inv: skewnormal.inv.length,
        mean: skewnormal.mean.length,
        median: skewnormal.median.length,
        mode: skewnormal.mode.length,
        sample: skewnormal.sample.length,
        variance: skewnormal.variance.length,
      },
      {
        pdf: 4,
        cdf: 4,
        sf: 4,
        logpdf: 4,
        inv: 4,
        mean: 3,
        median: 3,
        mode: 3,
        sample: 4,
        variance: 3,
      }
    );

    assert.strictEqual(studentt.pdf, studenttPdf);
    assert.strictEqual(studentt.cdf, studenttCdf);
    assert.strictEqual(studentt.sf, studenttSf);
    assert.strictEqual(studentt.inv, studenttInv);

    // M04 hypothesis.ts (ttest/tci) and models.ts (ols) direct call patterns.
    for (const [tscore, df] of [
      [1.8, 12],
      [-2.35, 24],
      [0.5, 40],
    ]) {
      const absT = Math.abs(tscore);
      assertApproxEqual(
        studenttPdf(tscore, df),
        jStat.studentt.pdf(tscore, df),
        TOL_7,
        `studenttPdf(${tscore}, ${df})`
      );
      assertApproxEqual(
        studenttCdf(-absT, df),
        jStat.ttest(tscore, df + 1, 1),
        TOL_6,
        `ttest 1-sided (${tscore}, ${df})`
      );
      assertApproxEqual(
        studenttCdf(-absT, df) * 2,
        jStat.ttest(tscore, df + 1, 2),
        TOL_6,
        `ttest 2-sided (${tscore}, ${df})`
      );
      assertApproxEqual(
        1 - studenttCdf(absT, df),
        1 - jStat.studentt.cdf(absT, df),
        TOL_6,
        `1 - studenttCdf(${absT}, ${df})`
      );
      assertApproxEqual(
        studenttCdf(tscore, df),
        jStat.studentt.cdf(tscore, df),
        TOL_6,
        `ols studenttCdf(${tscore}, ${df})`
      );
    }

    for (const [p, df] of [
      [0.05 / 2, 12],
      [0.01 / 2, 24],
      [0.975, 18],
    ]) {
      assertApproxEqual(
        studenttInv(p, df),
        jStat.studentt.inv(p, df),
        1e-5,
        `studenttInv(${p}, ${df})`
      );
    }
  });
});

describe('laplace pure core distribution', () => {
  test('pdf matches closed forms, symmetry, invalid scale, tail limits, and 1.x oracle', () => {
    assertApproxEqual(laplace.pdf(0, 0, 1), 0.5, TOL_7);
    assertApproxEqual(laplace.pdf(2, 0, 1), 0.5 * Math.exp(-2), TOL_7);
    assertApproxEqual(laplace.pdf(0, 1, 1), 0.5 * Math.exp(-1), TOL_7);
    assertApproxEqual(laplace.pdf(0, 3, 1), 0.5 * Math.exp(-3), TOL_7);
    assertApproxEqual(laplace.pdf(0, -3, 1), 0.5 * Math.exp(-3), TOL_7);
    assertApproxEqual(laplace.pdf(0, 0, 5), 0.1, TOL_7);
    assertApproxEqual(laplace.pdf(0, 400, 500), 0.001 * Math.exp(-0.8), TOL_7);

    // Symmetry around mu
    assertApproxEqual(laplace.pdf(1.5, 4, 2), laplace.pdf(6.5, 4, 2), EXACT_TOL);

    // Invalid non-positive scale returns exact 0; NaN scale propagates NaN
    assert.equal(laplace.pdf(0, 0, 0), 0);
    assert.equal(laplace.pdf(0, 0, -3), 0);
    assert.equal(Number.isNaN(laplace.pdf(0, 0, NaN)), true);

    // Tail limits
    assert.equal(laplace.pdf(-Infinity, 0, 1), 0);
    assert.equal(laplace.pdf(Infinity, 0, 1), 0);

    for (const [x, mu, b] of [
      [0, 0, 1],
      [2, 0, 1],
      [0, 1, 1],
      [0, 3, 1],
      [0, -3, 1],
      [0, 0, 5],
      [0, 400, 500],
      [0, 0, 0],
      [0, 0, -3],
      [0, 0, NaN],
      [-Infinity, 0, 1],
      [Infinity, 0, 1],
    ]) {
      assertObjectIsParity(
        laplace.pdf(x, mu, b),
        jStat.laplace.pdf(x, mu, b),
        `laplace.pdf(${x}, ${mu}, ${b})`
      );
    }
  });

  test('cdf matches closed forms, symmetry, invalid scale, monotonicity, tails, and 1.x oracle', () => {
    assertApproxEqual(laplace.cdf(0, 0, 1), 0.5, TOL_7);
    assertApproxEqual(laplace.cdf(1, 0, 1), 1 - 0.5 * Math.exp(-1), TOL_7);
    assertApproxEqual(laplace.cdf(0, 2, 1), 0.5 * Math.exp(-2), TOL_7);
    assertApproxEqual(laplace.cdf(3, 2, 1), 1 - 0.5 * Math.exp(-1), TOL_7);
    assertApproxEqual(laplace.cdf(0, 0, 3), 0.5, TOL_7);
    assertApproxEqual(laplace.cdf(3, 0, 3), 1 - 0.5 * Math.exp(-1), TOL_7);
    assertApproxEqual(laplace.cdf(-2, 0, 4), 0.5 * Math.exp(-0.5), TOL_7);

    // Symmetry: F(mu - d) + F(mu + d) = 1
    assertApproxEqual(laplace.cdf(-1.5, 2, 1.5) + laplace.cdf(5.5, 2, 1.5), 1, EXACT_TOL);

    // Invalid scale and tail limits
    assert.equal(laplace.cdf(1, 1, 0), 0);
    assert.equal(laplace.cdf(1, 1, -2), 0);
    assert.equal(Number.isNaN(laplace.cdf(1, 1, NaN)), true);
    assert.equal(laplace.cdf(-Infinity, 0, 1), 0);
    assert.equal(laplace.cdf(Infinity, 0, 1), 1);

    const grid = [-10, -3, -1, 0, 1, 3, 10];
    for (const [mu, b] of [
      [0, 1],
      [2, 1.5],
    ]) {
      let prev = -1;
      for (const x of grid) {
        const val = laplace.cdf(x, mu, b);
        assert.ok(val >= 0 && val <= 1, `laplace.cdf(${x}) out of [0, 1]: ${val}`);
        assert.ok(val > prev, `expected strictly increasing laplace.cdf at x=${x}`);
        assertObjectIsParity(val, jStat.laplace.cdf(x, mu, b), `laplace.cdf(${x}, ${mu}, ${b})`);
        prev = val;
      }
    }

    for (const [x, mu, b] of [
      [1, 1, 0],
      [1, 1, -2],
      [1, 1, NaN],
      [-Infinity, 0, 1],
      [Infinity, 0, 1],
    ]) {
      assertObjectIsParity(
        laplace.cdf(x, mu, b),
        jStat.laplace.cdf(x, mu, b),
        `laplace.cdf(${x}, ${mu}, ${b})`
      );
    }
  });

  test('moments match closed forms (1-arg and 2-arg calls) and 1.x oracle', () => {
    for (const [mu, b] of [
      [0, 2],
      [1, 2],
      [-5, 3],
      [0, 0.25],
    ]) {
      assert.equal(laplace.mean(mu), mu);
      assert.equal(laplace.mean(mu, b), mu);
      assert.equal(laplace.median(mu), mu);
      assert.equal(laplace.median(mu, b), mu);
      assert.equal(laplace.mode(mu), mu);
      assert.equal(laplace.mode(mu, b), mu);
      assertApproxEqual(laplace.variance(mu, b), 2 * b * b, EXACT_TOL);

      assertObjectIsParity(laplace.mean(mu, b), jStat.laplace.mean(mu, b), 'laplace.mean');
      assertObjectIsParity(laplace.median(mu, b), jStat.laplace.median(mu, b), 'laplace.median');
      assertObjectIsParity(laplace.mode(mu, b), jStat.laplace.mode(mu, b), 'laplace.mode');
      assertObjectIsParity(
        laplace.variance(mu, b),
        jStat.laplace.variance(mu, b),
        'laplace.variance'
      );
    }
  });

  test('sf and logpdf evaluate extreme tails, large scales, invalid scales, and NaN', () => {
    assertRelativeEqual(laplace.sf(100, 0, 1), 0.5 * Math.exp(-100), EXACT_TOL);
    assertApproxEqual(laplace.sf(-2, 0, 4), 1 - 0.5 * Math.exp(-0.5), EXACT_TOL);
    // CR3 regression: scaled displacement fallback when finite x - mu overflows
    assertRelativeEqual(laplace.sf(1e308, -1e308, 1e308), 0.5 * Math.exp(-2), EXACT_TOL);
    assertRelativeEqual(laplace.sf(-1e308, 1e308, 1e308), 1 - 0.5 * Math.exp(-2), EXACT_TOL);
    assert.equal(laplace.sf(0, 0, 1), 0.5);
    assert.equal(laplace.sf(1, 1, 0), 0);
    assert.equal(laplace.sf(1, 1, -2), 0);
    assert.equal(laplace.sf(-Infinity, 0, 1), 1);
    assert.equal(laplace.sf(Infinity, 0, 1), 0);

    assertApproxEqual(laplace.logpdf(1000, 0, 1), -Math.LN2 - 1000, EXACT_TOL);
    assertApproxEqual(laplace.logpdf(0, 0, 1e308), -Math.LN2 - Math.log(1e308), EXACT_TOL);
    assertApproxEqual(
      laplace.logpdf(1e308, -1e308, 1e308),
      -Math.LN2 - Math.log(1e308) - 2,
      EXACT_TOL
    );
    assertApproxEqual(
      laplace.logpdf(-1e308, 1e308, 1e308),
      -Math.LN2 - Math.log(1e308) - 2,
      EXACT_TOL
    );
    assert.equal(laplace.logpdf(0, 0, 0), -Infinity);
    assert.equal(laplace.logpdf(0, 0, -2), -Infinity);
    assert.equal(laplace.logpdf(-Infinity, 0, 1), -Infinity);
    assert.equal(laplace.logpdf(Infinity, 0, 1), -Infinity);

    for (const args of [
      [NaN, 0, 1],
      [0, NaN, 1],
      [0, 0, NaN],
    ]) {
      assert.equal(Number.isNaN(laplace.sf(...args)), true);
      assert.equal(Number.isNaN(laplace.logpdf(...args)), true);
    }
  });

  test('inv evaluates cancellation-free quantiles, endpoints, invalid domains, and 1e-12 round-trips', () => {
    withPoisonedMathRandom(() => {
      assertApproxEqual(laplace.inv(0.01, 0, 1), -3.912023005428146, EXACT_TOL);
      assertApproxEqual(laplace.inv(0.05, 0, 1), -2.3025850929940455, EXACT_TOL);
      assertApproxEqual(laplace.inv(0.95, -1, 2), 3.605170185988091, EXACT_TOL);
      assertApproxEqual(laplace.inv(0.99, -1, 3), 10.7360690162844, EXACT_TOL);
      assertApproxEqual(laplace.inv(0.99, -1, 3), -1 + 3 * Math.log(50), EXACT_TOL);

      const qLo = laplace.inv(1e-100, 0, 1);
      assert.equal(Number.isFinite(qLo), true);
      assertRelativeEqual(qLo, Math.log(2e-100), EXACT_TOL);
      assert.equal(Number.isFinite(laplace.inv(Number.MIN_VALUE, 0, 1)), true);

      const pHi = 1 - 1e-15;
      const qHi = laplace.inv(pHi, 0, 1);
      assert.equal(Number.isFinite(qHi), true);
      assertRelativeEqual(qHi, -Math.log(2 * (1 - pHi)), EXACT_TOL);
      assertRelativeEqual(laplace.sf(qHi, 0, 1), 1 - pHi, EXACT_TOL);
      assert.equal(Number.isFinite(laplace.inv(1 - Number.EPSILON / 2, 0, 1)), true);

      // CR1 regression: intermediate b * z overflow restored to finite result by opposite-sign mu
      const qLargeLo = laplace.inv(0.05, 1e308, 1e308);
      const qLargeHi = laplace.inv(0.95, -1e308, 1e308);
      assert.equal(Number.isFinite(qLargeLo), true);
      assert.equal(Number.isFinite(qLargeHi), true);
      assertRelativeEqual(qLargeLo, 1e308 * (1 + Math.log(0.1)), EXACT_TOL);
      assertRelativeEqual(qLargeHi, 1e308 * (-1 - Math.log(0.1)), EXACT_TOL);
      assertRelativeEqual(laplace.sf(qLargeLo, 1e308, 1e308), 0.95, EXACT_TOL);
      assertRelativeEqual(laplace.sf(qLargeHi, -1e308, 1e308), 0.05, EXACT_TOL);

      // Genuine overflow remains ±Infinity for both overflowed and finite displacements
      assert.equal(laplace.inv(0.95, 1e308, 1e308), Infinity);
      assert.equal(laplace.inv(0.05, -1e308, 1e308), -Infinity);
      assert.equal(laplace.inv(0.01, 1e308, 1e308), -Infinity);
      assert.equal(laplace.inv(0.99, -1e308, 1e308), Infinity);
      assert.equal(laplace.inv(0.9, 1e308, 5e307), Infinity);
      assert.equal(laplace.inv(0.1, -1e308, 5e307), -Infinity);

      assert.equal(laplace.inv(0, 0, 1), -Infinity);
      assert.equal(laplace.inv(-0, 0, 1), -Infinity);
      assert.equal(laplace.inv(1, 0, 1), Infinity);
      assert.equal(laplace.inv(0.5, -2.5, 3), -2.5);
      assertObjectIsParity(laplace.inv(0.5, -0, 1), -0, 'laplace.inv(0.5, -0, 1)');

      for (const args of [
        [-0.1, 0, 1],
        [1.1, 0, 1],
        [-Infinity, 0, 1],
        [Infinity, 0, 1],
        [NaN, 0, 1],
        [0.5, 0, 0],
        [0.5, 0, -0],
        [0.5, 0, -1],
        [0.5, 0, Infinity],
        [0.5, 0, -Infinity],
        [0.5, 0, NaN],
        [0.5, NaN, 1],
        [0.5, Infinity, 1],
        [0.5, -Infinity, 1],
        [0, 0, 0],
        [1, 0, -1],
        [0, Infinity, 1],
        [1, 0, Infinity],
      ]) {
        assert.equal(Number.isNaN(laplace.inv(...args)), true, `laplace.inv(${args.join(', ')})`);
      }

      for (const [mu, b] of [
        [0, 1],
        [-2, 2.5],
      ]) {
        for (const p of ROUND_TRIP_PROBS) {
          const q = laplace.inv(p, mu, b);
          assertApproxEqual(laplace.cdf(q, mu, b), p, EXACT_TOL);
          assertApproxEqual(q + laplace.inv(1 - p, mu, b), 2 * mu, EXACT_TOL);
        }
      }
    });
  });
});

describe('studentt pure core distribution', () => {
  test('pdf matches R dt references, closed forms, dof > 1e100 clamp, betafn NaN narrowing, and 1.x oracle', () => {
    assertApproxEqual(studentt.pdf(0.5, 40), 0.3489195, TOL_7);
    assertApproxEqual(studentt.pdf(-1.0, 20), 0.2360456, TOL_7);
    assertApproxEqual(studentt.pdf(0.45, 400), 0.3602198, TOL_7);
    assertApproxEqual(studentt.pdf(2.95, 525), 0.005283244, TOL_7);

    // dof = 1 (standard Cauchy) closed form and even symmetry
    assertApproxEqual(studentt.pdf(0, 1), 1 / Math.PI, TOL_7);
    assertApproxEqual(studentt.pdf(1, 1), 1 / (2 * Math.PI), TOL_7);
    assertApproxEqual(studentt.pdf(-2, 5), studentt.pdf(2, 5), EXACT_TOL);

    // Tail decay and ±Infinity
    assert.ok(studentt.pdf(-1000, 5) < 1e-10);
    assert.ok(studentt.pdf(1000, 5) < 1e-10);
    assert.equal(studentt.pdf(-Infinity, 5), 0);
    assert.equal(studentt.pdf(Infinity, 5), 0);

    // dof > 1e100 clamping retains clamp identity and converges accurately to standard normal pdf
    const normalPdf0 = 1 / Math.sqrt(2 * Math.PI);
    const normalPdf1 = Math.exp(-0.5) / Math.sqrt(2 * Math.PI);
    const clampedAtZero = studentt.pdf(0, 1e100);
    const clampedAtOne = studentt.pdf(1, 1e100);
    assertApproxEqual(clampedAtZero, normalPdf0, EXACT_TOL, 'studentt.pdf(0, 1e100) normal limit');
    assertApproxEqual(clampedAtOne, normalPdf1, EXACT_TOL, 'studentt.pdf(1, 1e100) normal limit');
    assertApproxEqual(studentt.pdf(-1, 1e100), normalPdf1, EXACT_TOL, 'studentt.pdf(-1, 1e100)');
    assert.equal(studentt.pdf(Infinity, 1e100), 0);
    assert.equal(studentt.pdf(-Infinity, 1e100), 0);
    assertObjectIsParity(studentt.pdf(0, 1e200), clampedAtZero, 'studentt.pdf(0, 1e200) clamp');
    assertObjectIsParity(studentt.pdf(0, Infinity), clampedAtZero, 'studentt.pdf(0, Inf) clamp');
    assertObjectIsParity(studentt.pdf(1, 1e200), clampedAtOne, 'studentt.pdf(1, 1e200) clamp');
    assertObjectIsParity(studentt.pdf(1, Infinity), clampedAtOne, 'studentt.pdf(1, Inf) clamp');
    assertApproxEqual(studentt.pdf(0, 1e12), normalPdf0, 1e-11, 'studentt.pdf(0, 1e12)');
    assertApproxEqual(studentt.pdf(1, 1e12), normalPdf1, 1e-11, 'studentt.pdf(1, 1e12)');
    // Legacy 1.x suffers beta/pow precision collapse at dof = 1e100 (~1e-50 instead of ~0.3989)
    assert.ok(jStat.studentt.pdf(0, 1e100) < 1e-40);

    // betafn undefined -> NaN narrowing for non-positive dof
    for (const badDof of [0, -1]) {
      const val = studentt.pdf(0, badDof);
      assert.equal(typeof val, 'number');
      assert.equal(Number.isNaN(val), true, `studentt.pdf(0, ${badDof})`);
    }

    // 1.x oracle parity on ordinary dof <= 1000 and non-positive/infinite-x boundaries
    for (const [x, dof] of [
      [0.5, 40],
      [-1.0, 20],
      [0.45, 400],
      [2.95, 525],
      [0, 1],
      [1, 1],
      [-2, 5],
      [0, 0],
      [0, -1],
      [-Infinity, 5],
      [Infinity, 5],
    ]) {
      const actual = studentt.pdf(x, dof);
      const expected = jStat.studentt.pdf(x, dof);
      if (!Number.isFinite(expected) || expected === 0) {
        assertObjectIsParity(actual, expected, `studentt.pdf(${x}, ${dof})`);
      } else {
        assertApproxEqual(actual, expected, TOL_7, `studentt.pdf(${x}, ${dof})`);
      }
    }
  });

  test('cdf matches R pt, closed forms, monotonicity, ibeta NaN narrowing, Temme large-dof, and 1.x oracle', () => {
    assertApproxEqual(studentt.cdf(0.5, 40), 0.6900926, TOL_7);
    assertApproxEqual(studentt.cdf(1, 1), 0.75, TOL_7);
    assertApproxEqual(studentt.cdf(2, 2), 0.5 + 1 / Math.sqrt(6), TOL_7);
    assertApproxEqual(studentt.cdf(0, 5), 0.5, TOL_7);

    // Symmetry and finite tail decay
    assertApproxEqual(studentt.cdf(-2.5, 5) + studentt.cdf(2.5, 5), 1, EXACT_TOL);
    assert.ok(studentt.cdf(-1000, 5) < 1e-10);
    assert.ok(studentt.cdf(1000, 5) > 1 - 1e-10);

    // ibeta false -> NaN narrowing (1.x returns false for studentt.cdf(2, -1))
    assert.strictEqual(jStat.studentt.cdf(2, -1), false);
    const narrowed = studentt.cdf(2, -1);
    assert.equal(typeof narrowed, 'number');
    assert.equal(Number.isNaN(narrowed), true);

    assert.equal(Number.isNaN(studentt.cdf(1, -2)), true);
    assert.equal(Number.isNaN(studentt.cdf(-Infinity, 5)), true);
    assert.equal(Number.isNaN(studentt.cdf(Infinity, 5)), true);

    // Large-dof Temme asymptotic fallback in core ibeta achieves high accuracy at dof = 100000
    assertApproxEqual(studentt.cdf(0, 100000), 0.5, 1e-9);

    const grid = [-10, -3, -1, 0, 1, 3, 10];
    for (const dof of [1, 5]) {
      let prev = -1;
      for (const x of grid) {
        const val = studentt.cdf(x, dof);
        assert.ok(val >= 0 && val <= 1, `studentt.cdf(${x}, ${dof}) out of [0, 1]: ${val}`);
        assert.ok(val > prev, `expected strictly increasing studentt.cdf at x=${x}`);
        assertApproxEqual(val, jStat.studentt.cdf(x, dof), TOL_6, `studentt.cdf(${x}, ${dof})`);
        prev = val;
      }
    }

    for (const [x, dof] of [
      [0.5, 40],
      [2, 2],
      [0.45, 400],
      [2.95, 525],
    ]) {
      assertApproxEqual(
        studentt.cdf(x, dof),
        jStat.studentt.cdf(x, dof),
        TOL_6,
        `studentt.cdf(${x}, ${dof})`
      );
    }
  });

  test('inv matches R qt, endpoints, interior round-trips (0 < p < 1), and 1.x oracle', () => {
    assertApproxEqual(studentt.inv(0.5, 40), 0, TOL_7);
    assertApproxEqual(studentt.inv(0.7, 20), 0.5328628, TOL_7);
    assertApproxEqual(studentt.inv(0.2, 10), -0.8790578, TOL_7);
    assertApproxEqual(studentt.inv(0.75, 1), 1, TOL_6);

    // Inverse endpoints checked separately (studentt.cdf(±Infinity, dof) is NaN per 1.x)
    for (const dof of [1, 5, 40]) {
      assertObjectIsParity(studentt.inv(0, dof), -Infinity, `studentt.inv(0, ${dof})`);
      assertObjectIsParity(studentt.inv(0.5, dof), -0, `studentt.inv(0.5, ${dof})`);
      assertObjectIsParity(studentt.inv(1, dof), Infinity, `studentt.inv(1, ${dof})`);
      for (const p of [0, 0.5, 1]) {
        assertObjectIsParity(
          studentt.inv(p, dof),
          jStat.studentt.inv(p, dof),
          `studentt.inv(${p}, ${dof}) oracle`
        );
      }
    }

    // Interior round-trips strictly on 0 < p < 1
    for (const dof of [1, 5, 40]) {
      for (const p of ROUND_TRIP_PROBS) {
        const x = studentt.inv(p, dof);
        assertApproxEqual(x, jStat.studentt.inv(p, dof), 1e-5, `studentt.inv(${p}, ${dof})`);
        assertApproxEqual(studentt.cdf(x, dof), p, EXACT_TOL);
      }
    }
  });

  test('moments match closed forms across all low-dof regimes and 1.x oracle', () => {
    assert.equal(studentt.mean(0.5), undefined);
    assert.equal(studentt.mean(1), undefined);
    assert.equal(studentt.mean(1.5), 0);
    assert.equal(studentt.mean(5), 0);

    assert.equal(studentt.median(), 0);
    assert.equal(studentt.mode(), 0);
    for (const dof of [0.5, 1, 10]) {
      assert.equal(studentt.median(dof), 0);
      assert.equal(studentt.mode(dof), 0);
    }

    assert.equal(studentt.variance(0.5), undefined);
    assert.equal(studentt.variance(1), undefined);
    assert.equal(studentt.variance(1.5), Infinity);
    assert.equal(studentt.variance(2), Infinity);
    assertApproxEqual(studentt.variance(3), 3, EXACT_TOL);
    assertApproxEqual(studentt.variance(10), 1.25, EXACT_TOL);

    for (const dof of [0.5, 1, 1.5, 2, 3, 10]) {
      assertObjectIsParity(studentt.mean(dof), jStat.studentt.mean(dof), `studentt.mean(${dof})`);
      assertObjectIsParity(
        studentt.median(dof),
        jStat.studentt.median(dof),
        `studentt.median(${dof})`
      );
      assertObjectIsParity(studentt.mode(dof), jStat.studentt.mode(dof), `studentt.mode(${dof})`);
      assertObjectIsParity(
        studentt.variance(dof),
        jStat.studentt.variance(dof),
        `studentt.variance(${dof})`
      );
    }
  });

  test('sf, shared cancellation-free cdf, and logpdf cover deep tails, near-zero, and large-dof regimes', () => {
    // Binding [inb-1c220d61-246] F1 regressions: both conjuncts of absX < 0.5 && absX * absX < dof
    assertRelativeEqual(studentt.sf(10, 400), 1.8317732047783824e-21, EXACT_TOL);
    assertRelativeEqual(studentt.cdf(-10, 400), 1.8317732047783824e-21, EXACT_TOL);
    // CR5 regression: absX = 0.25 < 0.5 but absX^2 = 0.0625 >= dof = 1e-20 must use direct tail (~0.5, not 0)
    assertApproxEqual(studentt.sf(0.25, 1e-20), 0.5, 1e-12);
    assertApproxEqual(studentt.cdf(-0.25, 1e-20), 0.5, 1e-12);
    assertObjectIsParity(studentt.sf(0.25, 1e-20), studentt.cdf(-0.25, 1e-20), 'CR5 sym');

    // Deep tails and near-zero precision
    assertRelativeEqual(studentt.sf(1e6, 2), 5e-13, 1e-10);
    assertRelativeEqual(studentt.cdf(-1e9, 2), 5e-19, 1e-10);
    assertApproxEqual(studentt.cdf(1e-8, 5), 0.5000000037960669, 1e-15);
    assertRelativeEqual(studentt.sf(1e200, 1), 1 / (Math.PI * 1e200), EXACT_TOL);
    assertRelativeEqual(studentt.sf(10, 1e16), nlcShard.normal.sf(10, 0, 1), EXACT_TOL);
    assertRelativeEqual(studentt.sf(10, Infinity), nlcShard.normal.sf(10, 0, 1), EXACT_TOL);
    assert.equal(studentt.sf(-Infinity, 5), 1);
    assert.equal(studentt.sf(Infinity, 5), 0);
    assert.equal(Number.isNaN(studentt.cdf(-Infinity, 5)), true);
    assert.equal(Number.isNaN(studentt.cdf(Infinity, 5)), true);

    // Exact sign symmetry for all finite x between studenttSf and studenttCdf
    for (const dof of [0.5, 1, 2, 5, 400, 1e12]) {
      for (const x of [-10, -0.25, -0, 0, 0.25, 10]) {
        assertObjectIsParity(studenttSf(x, dof), studenttCdf(-x, dof), `sym(${x}, ${dof})`);
      }
    }

    // Direct logpdf across ordinary, Stirling (>1000), huge-x, and huge-dof regimes
    assertApproxEqual(studentt.logpdf(100, 10000), -3467.001439923211, 1e-9);
    assertApproxEqual(studentt.logpdf(1e100, 5), -1377.69136164818, 1e-9);
    assert.equal(Number.isFinite(studentt.logpdf(1e10, 1e100)), true);
    assert.equal(studentt.logpdf(-Infinity, 5), -Infinity);
    assert.equal(studentt.logpdf(Infinity, 5), -Infinity);

    for (const [x, dof] of [
      [0, 0],
      [0, -1],
      [NaN, 5],
      [1, NaN],
    ]) {
      assert.equal(Number.isNaN(studentt.sf(x, dof)), true);
      assert.equal(Number.isNaN(studentt.logpdf(x, dof)), true);
    }
  });
});

describe('noncentralt pure core distribution', () => {
  test('pdf matches R dt(x, df, ncp), ncp ≈ 0 fallback, x ≈ 0 closed form, reflection, and 1.x oracle', () => {
    const rCases = [
      [-0.5, 3, 2, 0.0159905834194889],
      [0.5, 3, 2, 0.1296653879954894],
      [7, 3, 2, 0.01796331192039574],
      [23, 8, 25, 0.06329514733502346],
      [30, 8, 25, 0.04088472607966773],
      [2, 28, 5, 0.006044279465609167],
      [8, 28, 5, 0.02883829067311495],
    ];
    for (const [x, dof, ncp, expected] of rCases) {
      const actual = noncentralt.pdf(x, dof, ncp);
      assertApproxEqual(actual, expected, TOL_7, `noncentralt.pdf(${x}, ${dof}, ${ncp})`);
      if (Math.abs(ncp) <= 10) {
        assertApproxEqual(
          actual,
          jStat.noncentralt.pdf(x, dof, ncp),
          TOL_6,
          `noncentralt.pdf(${x}, ${dof}, ${ncp}) oracle`
        );
      } else {
        assertApproxEqual(
          actual,
          jStat.noncentralt.pdf(x, dof, ncp),
          TOL_6,
          `noncentralt.pdf(${x}, ${dof}, ${ncp}) oracle`
        );
      }
    }

    // ncp === 0 and |ncp| < 1e-14 fallback to studenttPdf
    for (const dof of [3, 10]) {
      for (const x of [-2, -0.5, 0, 0.5, 2]) {
        for (const tinyNcp of [0, 1e-15, -1e-15]) {
          assertObjectIsParity(
            noncentralt.pdf(x, dof, tinyNcp),
            studenttPdf(x, dof),
            `noncentralt.pdf(${x}, ${dof}, ${tinyNcp}) fallback`
          );
        }
      }
    }

    // x === 0 and |x| < 1e-14 closed forms
    assertApproxEqual(noncentralt.pdf(0, 1, 2), Math.exp(-2) / Math.PI, TOL_7);
    assertApproxEqual(noncentralt.pdf(0, 1, -1.5), Math.exp(-1.125) / Math.PI, TOL_7);
    assertApproxEqual(noncentralt.pdf(0, 2, 2), Math.exp(-2) / (2 * Math.SQRT2), TOL_7);
    assertObjectIsParity(noncentralt.pdf(1e-15, 3, 2), noncentralt.pdf(0, 3, 2), 'x = 1e-15 pdf');
    assertObjectIsParity(noncentralt.pdf(-1e-15, 3, 2), noncentralt.pdf(0, 3, 2), 'x = -1e-15 pdf');

    // Reflection symmetry and tail decay
    assertApproxEqual(noncentralt.pdf(-1.5, 5, -2), noncentralt.pdf(1.5, 5, 2), TOL_7);
    assertApproxEqual(
      noncentralt.pdf(-1.5, 5, -2),
      jStat.noncentralt.pdf(-1.5, 5, -2),
      TOL_6,
      'reflection pdf oracle'
    );
    assert.ok(noncentralt.pdf(-20, 5, 2) < 1e-7);
    assert.ok(noncentralt.pdf(30, 5, 2) < 1e-5);
  });

  test('cdf matches R pt(x, df, ncp), ncp ≈ 0 fallback, x = 0 closed form, reflection, monotonicity, and 1.x oracle', () => {
    const rCases = [
      [-0.5, 3, 2, 0.007800301076444027],
      [0.5, 3, 2, 0.06547898556460677],
      [7, 3, 2, 0.9527511310481739],
      [23, 8, 25, 0.3084615014611897],
      [30, 8, 25, 0.695466162732754],
      [2, 28, 5, 0.001787373536766708],
      [8, 28, 5, 0.9790186262147481],
    ];
    for (const [x, dof, ncp, expected] of rCases) {
      const actual = noncentralt.cdf(x, dof, ncp);
      assertApproxEqual(actual, expected, TOL_7, `noncentralt.cdf(${x}, ${dof}, ${ncp})`);
      assertApproxEqual(
        actual,
        jStat.noncentralt.cdf(x, dof, ncp),
        TOL_6,
        `noncentralt.cdf(${x}, ${dof}, ${ncp}) oracle`
      );
    }

    // ncp === 0 and |ncp| < 1e-14 fallback to studenttCdf
    for (const dof of [3, 10]) {
      for (const x of [-2, -0.5, 0, 0.5, 2]) {
        for (const tinyNcp of [0, 1e-15, -1e-15]) {
          assertObjectIsParity(
            noncentralt.cdf(x, dof, tinyNcp),
            studenttCdf(x, dof),
            `noncentralt.cdf(${x}, ${dof}, ${tinyNcp}) fallback`
          );
        }
      }
    }

    // x = 0 closed form: P(T <= 0) = Phi(-ncp)
    assertApproxEqual(noncentralt.cdf(0, 5, 2), 0.02275013194817921, TOL_7);
    assertApproxEqual(noncentralt.cdf(0, 5, -1), 0.8413447460685429, TOL_7);

    // Negative-x reflection symmetry: F(-x; dof, -ncp) = 1 - F(x; dof, ncp)
    assertApproxEqual(noncentralt.cdf(-1.5, 5, -2), 1 - noncentralt.cdf(1.5, 5, 2), TOL_7);
    assertApproxEqual(noncentralt.cdf(-23, 8, -25), 1 - noncentralt.cdf(23, 8, 25), TOL_7);
    assertApproxEqual(
      noncentralt.cdf(-23, 8, -25),
      jStat.noncentralt.cdf(-23, 8, -25),
      TOL_6,
      'negative-x large-ncp reflection oracle'
    );

    // Tail decay
    assert.ok(noncentralt.cdf(-20, 5, 2) < 1e-7);
    assert.ok(noncentralt.cdf(30, 5, 2) > 0.9999);

    const monotoneCases = [
      { params: [3, 2], grid: [-5, -1, 0, 1, 2, 4, 8, 15] },
      { params: [5, -2], grid: [-10, -4, -1, 0, 1, 4] },
    ];
    for (const { params, grid } of monotoneCases) {
      let prev = -1;
      for (const x of grid) {
        const val = noncentralt.cdf(x, params[0], params[1]);
        assert.ok(val >= 0 && val <= 1, `noncentralt.cdf(${x}) out of [0, 1]: ${val}`);
        assert.ok(val > prev, `expected strictly increasing noncentralt.cdf at x=${x}`);
        assertApproxEqual(
          val,
          jStat.noncentralt.cdf(x, params[0], params[1]),
          TOL_6,
          `noncentralt.cdf(${x}, ${params[0]}, ${params[1]})`
        );
        prev = val;
      }
    }
  });

  test('pdf and cdf remain accurate for intermediate and large |ncp| beyond 1.x limits', () => {
    // Independent quadrature references (exact T = (Z + ncp) / sqrt(V / dof) integral, verified < 1e-14):
    //   (26, 5, 26): cdf = 0.4167716371661475, pdf = 0.046595299312549535
    //   (30, 5, 40): cdf = 0.114700125960168,  pdf = 0.024534243802055
    //   (40, 5, 40): cdf = 0.416259550253214,  pdf = 0.030415436072516
    //   (50, 5, 40): cdf = 0.668937420535360,  pdf = 0.019641782807628
    //   (100, 10, 100): cdf = 0.440580856733991, pdf = 0.017529215207693
    const cdf26 = noncentralt.cdf(26, 5, 26);
    const pdf26 = noncentralt.pdf(26, 5, 26);
    assertApproxEqual(cdf26, 0.4167716371661475, TOL_7, 'noncentralt.cdf(26, 5, 26)');
    assertApproxEqual(pdf26, 0.046595299312549535, TOL_7, 'noncentralt.pdf(26, 5, 26)');

    const cdf30 = noncentralt.cdf(30, 5, 40);
    const cdf40 = noncentralt.cdf(40, 5, 40);
    const cdf50 = noncentralt.cdf(50, 5, 40);
    const pdf40 = noncentralt.pdf(40, 5, 40);
    const pdf50 = noncentralt.pdf(50, 5, 40);

    assertApproxEqual(cdf30, 0.114700125960168, TOL_7, 'noncentralt.cdf(30, 5, 40)');
    assertApproxEqual(cdf40, 0.416259550253214, TOL_7, 'noncentralt.cdf(40, 5, 40)');
    assertApproxEqual(cdf50, 0.66893742053536, TOL_7, 'noncentralt.cdf(50, 5, 40)');
    assertApproxEqual(pdf40, 0.030415436072516, TOL_7, 'noncentralt.pdf(40, 5, 40)');
    assertApproxEqual(pdf50, 0.019641782807628, TOL_7, 'noncentralt.pdf(50, 5, 40)');
    assert.ok(cdf30 < cdf40 && cdf40 < cdf50, 'large-ncp cdf must strictly increase across center');

    assertApproxEqual(noncentralt.cdf(100, 10, 100), 0.440580856733991, TOL_7);
    assertApproxEqual(noncentralt.pdf(100, 10, 100), 0.017529215207693, TOL_7);

    // Negative reflection and opposite-sign regimes at |ncp| = 40
    assertApproxEqual(noncentralt.cdf(-40, 5, -40), 1 - cdf40, EXACT_TOL);
    assertApproxEqual(noncentralt.pdf(-40, 5, -40), pdf40, TOL_7);
    assert.equal(noncentralt.cdf(40, 5, -40), 1);
    assert.equal(noncentralt.cdf(-40, 5, 40), 0);
    assert.equal(noncentralt.pdf(40, 5, -40), 0);

    // Boundary, unsafe-integer mode guard (CR3), and invalid inputs at large |ncp|
    assert.equal(noncentralt.cdf(0, 5, 40), 0);
    assert.equal(noncentralt.cdf(0, 5, -40), 1);
    assert.equal(Number.isNaN(noncentralt.cdf(40, -1, 40)), true);
    assert.equal(Number.isNaN(noncentralt.cdf(Infinity, 5, 40)), true);
    assert.equal(Number.isNaN(noncentralt.cdf(40, 5, Infinity)), true);
    assert.equal(Number.isNaN(noncentralt.cdf(40, 5, NaN)), true);
    assert.equal(Number.isNaN(noncentralt.cdf(40, 5, 2e8)), true);
    assert.equal(Number.isNaN(noncentralt.cdf(-40, 5, -2e8)), true);

    // Regression contrast: legacy 1.x terminates early at ncp = 26 and underflows at ncp = 40
    assert.ok(jStat.noncentralt.cdf(26, 5, 26) < 1e-15);
    assert.ok(jStat.noncentralt.pdf(26, 5, 26) < 1e-15);
    assert.equal(jStat.noncentralt.cdf(40, 5, 40), 0);
    assert.equal(jStat.noncentralt.cdf(50, 5, 40), 0);
    assert.equal(jStat.noncentralt.pdf(40, 5, 40), 0);
  });
});

describe('laplace and studentt seeded sampling under poisoned Math.random (AC-06 / ADR-006)', () => {
  test('invokes explicit rng with 0 args, checks draw count, rejects bad rng, and matches laplaceSign boundaries', () => {
    withPoisonedMathRandom(() => {
      const lapArgs = [];
      const lapBase = createSeededRandom('spy-laplace');
      const lapSpy = (...args) => {
        lapArgs.push(args);
        return lapBase();
      };
      const lapVal = laplace.sample(-2, 1.5, lapSpy);
      assert.equal(Number.isFinite(lapVal), true);
      assert.equal(lapArgs.length, 1);
      assert.deepEqual(lapArgs[0], []);

      const stArgs = [];
      const stBase = createSeededRandom('spy-studentt');
      const stSpy = (...args) => {
        stArgs.push(args);
        return stBase();
      };
      const stVal = studentt.sample(10, stSpy);
      assert.equal(Number.isFinite(stVal), true);
      assert.ok(stArgs.length >= 2, 'studentt.sample must draw from both randn and randg');
      for (const callArgs of stArgs) {
        assert.deepEqual(callArgs, []);
      }

      for (const badRng of [undefined, null, 123, 'rng']) {
        assert.throws(() => laplace.sample(-2, 1.5, badRng), TypeError);
        assert.throws(() => studentt.sample(10, badRng), TypeError);
      }
      assert.throws(() => laplace.sample(-2, 1.5), TypeError);
      assert.throws(() => studentt.sample(10), TypeError);
    });

    // laplaceSign boundary parity with 1.x: u = 0 (rng = 0.5) -> NaN, rng = 0 -> -Infinity
    const savedRandom = jStat._random_fn;
    try {
      jStat.setRandom(() => 0.5);
      const legacyHalf = jStat.laplace.sample(2, 3);
      jStat.setRandom(() => 0);
      const legacyZero = jStat.laplace.sample(2, 3);

      withPoisonedMathRandom(() => {
        const coreHalf = laplace.sample(2, 3, () => 0.5);
        const coreZero = laplace.sample(2, 3, () => 0);
        assert.equal(Number.isNaN(coreHalf), true);
        assert.equal(coreZero, -Infinity);
        assertObjectIsParity(coreHalf, legacyHalf, 'laplace.sample rng=0.5 parity');
        assertObjectIsParity(coreZero, legacyZero, 'laplace.sample rng=0 parity');
      });
    } finally {
      jStat._random_fn = savedRandom;
    }
  });

  test('matches 1.x dist/jstat.js bit-for-bit across 20 seeded draws (preserving studentt draw order)', () => {
    const cases = [
      {
        name: 'laplace(-2, 1.5)',
        seed: 103,
        drawCore: (rng) => laplace.sample(-2, 1.5, rng),
        drawLegacy: () => jStat.laplace.sample(-2, 1.5),
      },
      {
        name: 'studentt(10)',
        seed: 105,
        drawCore: (rng) => studentt.sample(10, rng),
        drawLegacy: () => jStat.studentt.sample(10),
      },
      {
        name: 'studentt(1)',
        seed: 106,
        drawCore: (rng) => studentt.sample(1, rng),
        drawLegacy: () => jStat.studentt.sample(1),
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
        ['laplace', 103, 204, (rng) => laplace.sample(-2, 1.5, rng)],
        ['studentt', 105, 206, (rng) => studentt.sample(10, rng)],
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

  test('matches theoretical means on n=10000 seeded samples within 5 CLT standard errors', () => {
    const n = 10000;

    withPoisonedMathRandom(() => {
      // Laplace(-2, 1.5): mean = -2, variance = 2 * b^2 = 4.5
      {
        const mu = -2;
        const b = 1.5;
        const tol = 5 * Math.sqrt(laplace.variance(mu, b) / n);
        const rng = createSeededRandom(103);
        let sum = 0;
        for (let i = 0; i < n; i += 1) {
          const x = laplace.sample(mu, b, rng);
          assert.ok(Number.isFinite(x), `expected finite laplace sample, got ${x}`);
          sum += x;
        }
        assertApproxEqual(sum / n, mu, tol, 'laplace(-2, 1.5) empirical mean');
      }

      // Student's t(10): mean = 0, variance = 10 / 8 = 1.25
      {
        const dof = 10;
        const tol = 5 * Math.sqrt(studentt.variance(dof) / n);
        const rng = createSeededRandom(105);
        let sum = 0;
        for (let i = 0; i < n; i += 1) {
          const x = studentt.sample(dof, rng);
          assert.ok(Number.isFinite(x), `expected finite studentt sample, got ${x}`);
          sum += x;
        }
        assertApproxEqual(sum / n, 0, tol, 'studentt(10) empirical mean');
      }
    });
  });
});
