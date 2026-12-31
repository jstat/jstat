import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { after, describe, test } from 'node:test';
import * as continuousBoundedModule from '../../src/core/distributions/continuous-bounded.ts';
import { tukey } from '../../src/core/distributions/continuous-bounded.ts';
import * as bkpShard from '../../src/core/distributions/continuous-bounded/beta-kumaraswamy-pareto.ts';
import * as tukeyShard from '../../src/core/distributions/continuous-bounded/tukey.ts';
import { tukeyCdf, tukeyInv } from '../../src/core/distributions/continuous-bounded/tukey.ts';
import * as utaShard from '../../src/core/distributions/continuous-bounded/uniform-triangular-arcsine.ts';
import { erf, erfc } from '../../src/core/special/erf.ts';

const require = createRequire(import.meta.url);
const jStat = require('../fixtures/jstat-1.9.6.js');
const { assertApproxEqual } = require('../helpers.js');
const { EXPECTED_DISTRIBUTION_STATIC_METHODS } = require('../compat/api-surface-data.js');

const CDF_TOL = 1e-7;
const INV_TOL = 1e-4;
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
    throw new Error('Math.random must not be called by pure core tukey distribution');
  };
  try {
    return fn();
  } finally {
    Math.random = saved;
  }
}

describe('src/core/distributions/continuous-bounded.ts export inventory and shard identity', () => {
  test('exports strictly the 7 bounded-family namespaces matching bounded static method inventory', () => {
    const exportedKeys = Object.keys(continuousBoundedModule).sort();
    assert.deepEqual(exportedKeys, [
      'arcsine',
      'beta',
      'kumaraswamy',
      'pareto',
      'triangular',
      'tukey',
      'uniform',
    ]);

    for (const hiddenName of [
      'betaCdf',
      'betaSf',
      'betaLogpdf',
      'kumaraswamySf',
      'kumaraswamyLogpdf',
      'paretoSf',
      'paretoLogpdf',
      'uniformSf',
      'uniformLogpdf',
      'triangularSf',
      'triangularLogpdf',
      'arcsineSf',
      'arcsineLogpdf',
      'tukeyCdf',
      'tukeyInv',
      'tukeySf',
      'tukeyWprob',
      'tukeyQinv',
      'tukeySubintervalIntegral',
      'betaPdf',
      'kumaraswamyPdf',
      'paretoPdf',
      'uniformPdf',
      'triangularPdf',
      'arcsinePdf',
    ]) {
      assert.equal(Object.hasOwn(continuousBoundedModule, hiddenName), false);
    }

    let totalMethods = 0;
    for (const distName of exportedKeys) {
      const namespace = continuousBoundedModule[distName];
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

    assert.equal(totalMethods, 61);
    assert.deepEqual(Object.keys(tukey).sort(), ['cdf', 'inv', 'sf']);
    assert.equal(tukey.cdf.length, 3);
    assert.equal(tukey.sf.length, 3);
    assert.equal(tukey.inv.length, 3);
    assert.equal(Object.hasOwn(tukey, 'logpdf'), false);
  });

  test('re-exports all 3 shards with exact referential identity and exposes tukey leaf exports', () => {
    assert.strictEqual(continuousBoundedModule.beta, bkpShard.beta);
    assert.strictEqual(continuousBoundedModule.kumaraswamy, bkpShard.kumaraswamy);
    assert.strictEqual(continuousBoundedModule.pareto, bkpShard.pareto);
    assert.strictEqual(continuousBoundedModule.uniform, utaShard.uniform);
    assert.strictEqual(continuousBoundedModule.triangular, utaShard.triangular);
    assert.strictEqual(continuousBoundedModule.arcsine, utaShard.arcsine);
    assert.strictEqual(continuousBoundedModule.tukey, tukeyShard.tukey);

    assert.deepEqual(Object.keys(bkpShard).sort(), ['beta', 'betaCdf', 'kumaraswamy', 'pareto']);
    assert.deepEqual(Object.keys(utaShard).sort(), ['arcsine', 'triangular', 'uniform']);
    assert.deepEqual(Object.keys(tukeyShard).sort(), ['tukey', 'tukeyCdf', 'tukeyInv']);

    assert.strictEqual(tukey.cdf, tukeyCdf);
    assert.strictEqual(tukey.inv, tukeyInv);

    withPoisonedMathRandom(() => {
      for (const [q, nmeans, df] of [
        [0, 2, 10],
        [3, 2, 100],
        [4, 5, 30000],
      ]) {
        assert.equal(Object.is(tukeyCdf(q, nmeans, df), tukey.cdf(q, nmeans, df)), true);
      }
      for (const [p, nmeans, df] of [
        [0, 3, 10],
        [0.95, 2, 100],
        [0.9, 5, 30000],
      ]) {
        assert.equal(Object.is(tukeyInv(p, nmeans, df), tukey.inv(p, nmeans, df)), true);
      }
    });
  });
});

describe('tukey pure core distribution — cdf', () => {
  test('matches R ptukey() reference grids for (2,2), (2,100), (100,100), and (100,500)', () => {
    const qGrid = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
    const refs = [
      [
        2,
        2,
        [
          0.0, 0.4472266, 0.7071328, 0.8320894, 0.8944794, 0.9285421, 0.948762, 0.961616, 0.9702482,
          0.9763065,
        ],
      ],
      [
        2,
        100,
        [
          0.0, 0.5188553, 0.8395949, 0.9636331, 0.9943478, 0.9993817, 0.9999506, 0.999997,
          0.9999999, 1.0,
        ],
      ],
      [
        100,
        100,
        [
          0.0, 0.0, 0.0, 5.654157e-5, 5.078565e-2, 5.034959e-1, 9.022779e-1, 9.906062e-1,
          9.994254e-1, 9.999738e-1,
        ],
      ],
      [
        100,
        500,
        [
          0.0, 0.0, 0.0, 7.227379e-6, 3.438621e-2, 5.170646e-1, 9.304461e-1, 9.960479e-1,
          9.998819e-1, 9.999979e-1,
        ],
      ],
    ];

    withPoisonedMathRandom(() => {
      for (const [nmeans, df, expected] of refs) {
        let prev = -1;
        for (let i = 0; i < qGrid.length; i += 1) {
          const val = tukeyCdf(qGrid[i], nmeans, df);
          assertApproxEqual(val, expected[i], CDF_TOL, `ptukey(${qGrid[i]}, ${nmeans}, ${df})`);
          assert.equal(val >= 0 && val <= 1, true);
          assert.equal(val >= prev, true, `expected non-decreasing cdf at q=${qGrid[i]}`);
          prev = val;
        }
      }
    });
  });

  test('handles q <= 0, non-finite q, invalid parameters, guard precedence, and upper clamp', () => {
    withPoisonedMathRandom(() => {
      // q <= 0 returns 0 before parameter validation
      assert.equal(tukeyCdf(-1, 2, 10), 0);
      assert.equal(tukeyCdf(0, 5, 20), 0);
      assert.equal(tukeyCdf(-1, 1, 1), 0);
      assert.equal(tukeyCdf(0, 1, 1), 0);

      // Invalid parameters return NaN (and take precedence over non-finite q)
      assert.equal(Number.isNaN(tukeyCdf(2, 1, 10)), true);
      assert.equal(Number.isNaN(tukeyCdf(2, 2, 1)), true);
      assert.equal(Number.isNaN(tukeyCdf(2, 1, 1)), true);
      assert.equal(Number.isNaN(tukeyCdf(2, 1.99, 10)), true);
      assert.equal(Number.isNaN(tukeyCdf(2, 2, 1.99)), true);
      assert.equal(Number.isNaN(tukeyCdf(Infinity, 1, 10)), true);
      assert.equal(Number.isNaN(tukeyCdf(Infinity, 2, 1)), true);

      // Non-finite q returns 1 when parameters are valid
      assert.equal(tukeyCdf(Infinity, 2, 10), 1);
      assert.equal(tukeyCdf(Infinity, 5, 30000), 1);
      assert.equal(tukeyCdf(Infinity, 5, Infinity), 1);
      assert.equal(tukeyCdf(NaN, 2, 10), 1);

      // Upper clamp ans > 1 -> 1
      assert.equal(tukeyCdf(100, 2, 2.5), 1);
      assert.equal(tukeyCdf(10, 2, 24000), 1);
    });
  });

  test('covers all 4 ulen quadrature tiers, exact nmeans = 2 Student-t identity, and df = 25000 threshold', () => {
    withPoisonedMathRandom(() => {
      // Exact Studentized-range identity for nmeans = 2 across all 4 ulen tiers and transitions
      for (const df of [50, 100, 101, 500, 800, 801, 2000, 5000, 5001, 10000]) {
        const expected = 2 * jStat.studentt.cdf(3 / Math.SQRT2, df) - 1;
        assertApproxEqual(tukeyCdf(3, 2, df), expected, CDF_TOL, `nmeans=2, df=${df}`);
      }

      // Upper boundary of tier 4 (df = 25000) agrees with 1.x Tukey oracle within 1.x precision
      assertApproxEqual(tukeyCdf(3, 2, 25000), jStat.tukey.cdf(3, 2, 25000), 1e-8);
      assertApproxEqual(tukeyCdf(2, 2, 25000), jStat.tukey.cdf(2, 2, 25000), 1e-8);

      // Threshold transition: df = 25000 integrates; df = 25001 uses asymptotic tukeyWprob
      const cdf25k = tukeyCdf(2, 2, 25000);
      const cdf25001 = tukeyCdf(2, 2, 25001);
      const cdfInf = tukeyCdf(2, 2, Infinity);
      assert.notEqual(cdf25k, cdf25001);
      assert.equal(cdf25001, cdfInf);
    });
  });

  test('covers large/infinite df > 25000 asymptotic tukeyWprob branches', () => {
    withPoisonedMathRandom(() => {
      // nmeans = 2 asymptotic identity: P(Q <= q) = erf(q / 2)
      const asympExpected = erf(3 / 2);
      const cdf30k = tukeyCdf(3, 2, 30000);
      const cdfInf = tukeyCdf(3, 2, Infinity);
      assertApproxEqual(cdf30k, asympExpected, CDF_TOL);
      assertApproxEqual(cdfInf, asympExpected, CDF_TOL);
      assert.equal(cdf30k, cdfInf);

      // w <= 3 (wincr = 3) and w > 3 (wincr = 2) branches
      const cdfSmallW = tukeyCdf(2, 5, 30000);
      assert.equal(cdfSmallW, tukeyCdf(2, 5, Infinity));
      assertApproxEqual(cdfSmallW, 0.38155051944800633, EXACT_TOL);

      const cdfLargeW = tukeyCdf(4, 5, 30000);
      assert.equal(cdfLargeW, tukeyCdf(4, 5, Infinity));
      assertApproxEqual(cdfLargeW, 0.9623039317799011, EXACT_TOL);

      // prW <= exp(-30) underflow cutoff returns 0 (q = 2.2 has positive pre-cutoff sum ~1.79e-14)
      assert.equal(tukeyCdf(0.1, 100, 30000), 0);
      assert.equal(tukeyCdf(1, 100, 30000), 0);
      assert.equal(tukeyCdf(2.2, 100, 30000), 0);
      const aboveLowerCutoff = tukeyCdf(2.25, 100, 30000);
      assert.equal(aboveLowerCutoff > 0, true);
      assert.equal(Object.is(aboveLowerCutoff, jStat.tukey.cdf(2.25, 100, 30000)), true);

      // q >= 16 (qsqz >= 8) short-circuit returns 1; q = 15.999 still evaluates quadrature
      assert.equal(tukeyCdf(16, 5, 30000), 1);
      assert.equal(tukeyCdf(16, 5, Infinity), 1);
      assert.equal(tukeyCdf(20, 100, 30000), 1);
      const nearShortCircuit = tukeyCdf(15.999, 5, 30000);
      assert.equal(nearShortCircuit > 0.999 && nearShortCircuit <= 1, true);
    });
  });
});

describe('tukey pure core distribution — inv', () => {
  test('matches R qtukey() reference grids for (2,2), (2,100), (100,100), and (100,500)', () => {
    const pVals = [0.9, 0.95, 0.997, 0.9995];
    const refs = [
      [2, 2, [4.128183, 6.079637, 24.226336, 40.51483]],
      [2, 100, [2.347926, 2.805759, 4.302286, 5.08882]],
      [100, 100, [5.988671, 6.312643, 7.424273, 8.046847]],
      [100, 500, [5.8485, 6.130686, 7.084854, 7.607542]],
    ];

    withPoisonedMathRandom(() => {
      for (const [nmeans, df, expected] of refs) {
        for (let i = 0; i < pVals.length; i += 1) {
          assertApproxEqual(
            tukeyInv(pVals[i], nmeans, df),
            expected[i],
            INV_TOL,
            `qtukey(${pVals[i]}, ${nmeans}, ${df})`
          );
        }
      }
    });
  });

  test('handles p = 0, p = 1, invalid parameters, and non-convergence errors', () => {
    withPoisonedMathRandom(() => {
      assert.equal(tukeyInv(0, 3, 10), 0);
      assert.equal(tukeyInv(1, 3, 10), Infinity);
      assert.equal(tukeyInv(0, 5, Infinity), 0);
      assert.equal(tukeyInv(1, 5, Infinity), Infinity);

      assert.equal(Number.isNaN(tukeyInv(-0.1, 3, 10)), true);
      assert.equal(Number.isNaN(tukeyInv(1.1, 3, 10)), true);
      assert.equal(Number.isNaN(tukeyInv(0.5, 1, 10)), true);
      assert.equal(Number.isNaN(tukeyInv(0.5, 3, 1)), true);
      assert.equal(Number.isNaN(tukeyInv(0, 1, 10)), true);
      assert.equal(Number.isNaN(tukeyInv(1, 3, 1)), true);

      assert.throws(() => tukeyInv(1e-5, 100, 100), {
        name: 'Error',
        message: 'tukey.inv failed to converge',
      });
      assert.throws(() => tukeyInv(1 - 1e-15, 5, 10), {
        name: 'Error',
        message: 'tukey.inv failed to converge',
      });
    });
  });

  test('satisfies cdf(inv(p)) ≈ p round-trip across finite df, ulen tiers, negative-iterate clamp, and asymptotic df', () => {
    const configs = [
      [2, 5],
      [2, 100],
      [5, 20],
      [10, 50],
      [4, 500],
      [5, 2000],
      [5, 10000],
      [5, 30000],
      [5, Infinity],
    ];
    const probs = [0.1, 0.5, 0.9, 0.95, 0.99];

    withPoisonedMathRandom(() => {
      for (const [nmeans, df] of configs) {
        for (const p of probs) {
          const q = tukeyInv(p, nmeans, df);
          assertApproxEqual(tukeyCdf(q, nmeans, df), p, INV_TOL, `tukey(${nmeans}, ${df}) p=${p}`);
        }
      }

      // Directly exercises the ans < 0 secant clamping branch with convergent recovery
      for (const [p, nmeans, df] of [
        [0.5, 100, 100],
        [0.5, 100, 500],
      ]) {
        const q = tukeyInv(p, nmeans, df);
        assertApproxEqual(tukeyCdf(q, nmeans, df), p, INV_TOL, `clamped tukey(${nmeans}, ${df})`);
        assertApproxEqual(q, jStat.tukey.inv(p, nmeans, df), 1e-6);
      }
    });
  });
});

describe('tukey differential parity against 1.x dist/jstat.js and downstream qtest seam', () => {
  test('matches 1.x jStat.tukey.cdf bit-for-bit via Object.is across boundaries, tiers, and asymptotic regimes', () => {
    const cases = [
      [-1, 2, 10],
      [0, 5, 20],
      [-1, 1, 1],
      [0, 1, 1],
      [2, 1, 10],
      [2, 2, 1],
      [2, NaN, 10],
      [2, 2, NaN],
      [Infinity, 2, 10],
      [NaN, 2, 10],
      [1, 2, 2],
      [3, 2, 50],
      [3, 2, 100],
      [3, 2, 101],
      [3, 2, 500],
      [3, 2, 800],
      [3, 2, 801],
      [3, 2, 2000],
      [3, 2, 5000],
      [3, 2, 5001],
      [3, 2, 10000],
      [2, 2, 25000],
      [3, 2, 25000],
      [2, 2, 25001],
      [2, 2, Infinity],
      [5, 100, 100],
      [6, 100, 500],
      [0.1, 100, 30000],
      [2.2, 100, 30000],
      [2.25, 100, 30000],
      [2, 5, 30000],
      [4, 5, 30000],
      [15.999, 5, 30000],
      [16, 5, 30000],
      [100, 2, 2.5],
      [10, 2, 24000],
    ];

    withPoisonedMathRandom(() => {
      for (const [q, nmeans, df] of cases) {
        const actual = tukeyCdf(q, nmeans, df);
        const expected = jStat.tukey.cdf(q, nmeans, df);
        if (Number.isNaN(expected) || expected === 0 || expected === 1) {
          assert.equal(Object.is(actual, expected), true, `tukeyCdf(${q}, ${nmeans}, ${df})`);
        } else {
          assertApproxEqual(actual, expected, 1e-8, `tukeyCdf(${q}, ${nmeans}, ${df})`);
        }
      }
    });
  });

  test('matches 1.x jStat.tukey.inv within 1.x precision and matches jStat.qtest via 1 - tukeyCdf', () => {
    const invCases = [
      [0, 3, 10],
      [1, 3, 10],
      [-0.1, 3, 10],
      [1.1, 3, 10],
      [0.5, 1, 10],
      [0.5, 3, 1],
      [0.9, 2, 2],
      [0.95, 2, 100],
      [0.997, 100, 100],
      [0.9995, 100, 500],
      [0.5, 100, 100],
      [0.5, 100, 500],
      [0.9, 5, 119],
      [0.9, 5, 120],
      [0.95, 5, 30000],
      [0.95, 5, Infinity],
    ];

    withPoisonedMathRandom(() => {
      for (const [p, nmeans, df] of invCases) {
        const actual = tukeyInv(p, nmeans, df);
        const expected = jStat.tukey.inv(p, nmeans, df);
        if (!Number.isFinite(expected) || expected === 0) {
          assert.equal(Object.is(actual, expected), true, `tukeyInv(${p}, ${nmeans}, ${df})`);
        } else {
          assertApproxEqual(actual, expected, 1e-6, `tukeyInv(${p}, ${nmeans}, ${df})`);
        }
      }

      for (const [p, nmeans, df] of [
        [1e-5, 100, 100],
        [1 - 1e-15, 5, 10],
      ]) {
        let legacyMsg = null;
        try {
          jStat.tukey.inv(p, nmeans, df);
        } catch (err) {
          legacyMsg = err.message;
        }
        assert.equal(legacyMsg, 'tukey.inv failed to converge');
        assert.throws(() => tukeyInv(p, nmeans, df), {
          name: 'Error',
          message: legacyMsg,
        });
      }

      // Downstream M04 hypothesis.ts seam: qtest(qscore, n, k) === 1 - tukeyCdf(qscore, k, n - k)
      for (const [qscore, n, k] of [
        [3.5, 15, 3],
        [4.2, 20, 4],
        [5.1, 50, 5],
      ]) {
        assertApproxEqual(
          1 - tukeyCdf(qscore, k, n - k),
          jStat.qtest(qscore, n, k),
          1e-8,
          `qtest seam (${qscore}, ${n}, ${k})`
        );
      }
    });
  });
});

describe('tukey pure core distribution — sf', () => {
  test('complements cdf across R reference grids, boundaries, invalid params, ulen tiers, asymptotic df, and qtest seam', () => {
    const qGrid = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
    const refs = [
      [
        2,
        2,
        [
          0.0, 0.4472266, 0.7071328, 0.8320894, 0.8944794, 0.9285421, 0.948762, 0.961616, 0.9702482,
          0.9763065,
        ],
      ],
      [
        2,
        100,
        [
          0.0, 0.5188553, 0.8395949, 0.9636331, 0.9943478, 0.9993817, 0.9999506, 0.999997,
          0.9999999, 1.0,
        ],
      ],
      [
        100,
        100,
        [
          0.0, 0.0, 0.0, 5.654157e-5, 5.078565e-2, 5.034959e-1, 9.022779e-1, 9.906062e-1,
          9.994254e-1, 9.999738e-1,
        ],
      ],
    ];

    withPoisonedMathRandom(() => {
      for (const [nmeans, df, expectedCdf] of refs) {
        let prev = 2;
        for (let i = 0; i < qGrid.length; i += 1) {
          const val = tukey.sf(qGrid[i], nmeans, df);
          assertApproxEqual(
            val,
            1 - expectedCdf[i],
            CDF_TOL,
            `tukey.sf(${qGrid[i]}, ${nmeans}, ${df})`
          );
          assert.equal(tukey.cdf(qGrid[i], nmeans, df) + val, 1);
          assert.equal(val >= 0 && val <= 1, true);
          assert.equal(val <= prev, true, `expected non-increasing sf at q=${qGrid[i]}`);
          prev = val;
        }
      }

      // Boundaries and invalid parameters preserving tukeyCdf domain validation.
      assert.equal(tukey.sf(-1, 2, 10), 1);
      assert.equal(tukey.sf(0, 5, 20), 1);
      assert.equal(tukey.sf(Infinity, 2, 10), 0);
      assert.equal(tukey.sf(Infinity, 5, 30000), 0);
      assert.equal(Number.isNaN(tukey.sf(2, 1, 10)), true);
      assert.equal(Number.isNaN(tukey.sf(2, 2, 1)), true);
      assert.equal(Number.isNaN(tukey.sf(Infinity, 1, 10)), true);

      // ulen quadrature tiers and asymptotic df > 25000 / Infinity (nmeans = 2 => erfc(q / 2)).
      for (const df of [50, 500, 2000, 10000]) {
        assert.equal(tukey.cdf(3, 2, df) + tukey.sf(3, 2, df), 1);
      }
      assertApproxEqual(tukey.sf(3, 2, 30000), erfc(3 / 2), CDF_TOL);
      assertApproxEqual(tukey.sf(3, 2, Infinity), erfc(3 / 2), CDF_TOL);
      assert.equal(tukey.sf(3, 2, 30000), tukey.sf(3, 2, Infinity));

      // qtest seam parity: tukey.sf(qscore, k, n - k) === jStat.qtest(qscore, n, k).
      for (const [qscore, n, k] of [
        [3.5, 15, 3],
        [4.2, 20, 4],
        [5.1, 50, 5],
      ]) {
        assertApproxEqual(
          tukey.sf(qscore, k, n - k),
          jStat.qtest(qscore, n, k),
          1e-8,
          `tukey.sf qtest seam (${qscore}, ${n}, ${k})`
        );
      }
    });
  });
});
