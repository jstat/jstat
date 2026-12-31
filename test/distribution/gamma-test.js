'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const {
  jStat,
  assertApproxEqual,
  assertApproxDeepEqual,
  assertRelativeEqual,
  withSeededRandom,
} = require('../helpers.js');

const ROUND_TRIP_PROBS = [0.01, 0.1, 0.25, 0.5, 0.75, 0.9, 0.99];

describe('jStat.gamma', () => {
  describe('static pdf', () => {
    test('matches R dgamma reference values, support boundaries, and shape = 1 closed form', () => {
      // Reference: R dgamma(x, shape, scale = scale)
      const tol = 1e-6;
      assertApproxEqual(jStat.gamma.pdf(2, 1, 1), 0.1353352832, tol);
      assertApproxEqual(jStat.gamma.pdf(5, 10, 2), 0.000431450369, tol);
      assertApproxEqual(jStat.gamma.pdf(18, 22, 0.8), 0.1029848021, tol);
      assert.equal(jStat.gamma.pdf(-5, 7, 10), 0);

      // Outside support and x = 0 branches by shape
      assert.equal(jStat.gamma.pdf(-1, 2, 1), 0);
      assert.equal(jStat.gamma.pdf(0, 0.5, 2), Infinity);
      assertApproxEqual(jStat.gamma.pdf(0, 1, 2), 0.5, 1e-12);
      assert.equal(jStat.gamma.pdf(0, 2, 2), 0);

      // Closed form for shape = 1 (exponential with rate = 1 / scale):
      // f(x; 1, scale) = (1 / scale) * exp(-x / scale)
      assertApproxEqual(jStat.gamma.pdf(2, 1, 2), 0.5 * Math.exp(-1), 1e-7);
    });
  });

  describe('static cdf', () => {
    test('matches R pgamma reference values, support boundaries, and shape = 1 closed form', () => {
      // Reference: R pgamma(q, shape, rate = 1 / scale)
      const tol = 1e-6;
      assertApproxEqual(jStat.gamma.cdf(2, 1, 1), 0.8646647, tol);
      assertApproxEqual(jStat.gamma.cdf(5, 10, 2), 0.0002773, tol);
      assertApproxEqual(jStat.gamma.cdf(18, 22, 0.8), 0.5701725, tol);
      assert.equal(jStat.gamma.cdf(-1, 5, 5), 0);

      // Support boundaries
      assert.equal(jStat.gamma.cdf(-1, 2, 1), 0);
      assert.equal(jStat.gamma.cdf(0, 0.5, 2), 0);
      assert.equal(jStat.gamma.cdf(0, 2, 2), 0);

      // Closed form for shape = 1: F(x; 1, scale) = 1 - exp(-x / scale)
      assertApproxEqual(jStat.gamma.cdf(2, 1, 2), 1 - Math.exp(-1), 1e-7);
    });

    test('is monotone non-decreasing across [-2, 25] and strictly increasing for x > 0', () => {
      const grid = [-2, 0, 0.5, 1, 2, 5, 10, 25];
      for (const params of [[2, 2], [0.5, 2]]) {
        let prev = -1;
        for (const x of grid) {
          const val = jStat.gamma.cdf(x, ...params);
          assert.ok(val >= 0 && val <= 1, `cdf(${x}) out of [0, 1]: ${val}`);
          if (x > 0) {
            assert.ok(val > prev, `expected strictly increasing cdf at x=${x}: ${val} <= ${prev}`);
          } else {
            assert.equal(val, 0);
            assert.ok(val >= prev);
          }
          prev = val;
        }
      }
    });
  });

  describe('static sf', () => {
    test('is cancellation-free in extreme upper tails, complements cdf, and validates domain', () => {
      assert.equal(jStat.gamma.sf(-1, 2, 1), 1);
      assert.equal(jStat.gamma.sf(0, 2, 1), 1);
      assert.equal(jStat.gamma.sf(Infinity, 2, 1), 0);

      for (const [shape, scale] of [[0.5, 2], [1, 1], [3, 2], [10, 2]]) {
        for (const x of [0.25, 1, 2, 5, 10]) {
          assertApproxEqual(
            jStat.gamma.cdf(x, shape, scale) + jStat.gamma.sf(x, shape, scale),
            1,
            1e-12
          );
        }
      }

      assert.equal(1 - jStat.gamma.cdf(100, 2, 1), 0);
      assertRelativeEqual(jStat.gamma.sf(100, 2, 1), 101 * Math.exp(-100), 1e-12);
      assert.ok(jStat.gamma.sf(0.5, 1e-15, 1) > 0);
      assertRelativeEqual(jStat.gamma.sf(0.5, 1e-15, 1), 5.59773594776161e-16, 1e-12);

      assert.ok(Number.isNaN(jStat.gamma.sf(1, 0, 1)));
      assert.ok(Number.isNaN(jStat.gamma.sf(1, 2, -1)));
      assert.ok(Number.isNaN(jStat.gamma.sf(NaN, 2, 1)));
      assert.ok(Number.isNaN(jStat.gamma.sf(-1, 0, 1)));
    });
  });

  describe('static logpdf', () => {
    test('handles extreme tails, poles, boundaries, +Infinity, and invalid parameters', () => {
      assert.equal(jStat.gamma.logpdf(-1, 2, 1), -Infinity);
      assert.equal(jStat.gamma.logpdf(0, 0.5, 1), Infinity);
      assert.equal(Object.is(jStat.gamma.logpdf(0, 1, 1), 0), true);
      assertApproxEqual(jStat.gamma.logpdf(0, 1, 2), -Math.log(2), 1e-12);
      assert.equal(jStat.gamma.logpdf(0, 2, 1), -Infinity);
      assert.equal(jStat.gamma.logpdf(Infinity, 2, 1), -Infinity);

      for (const [shape, scale] of [[0.5, 2], [2, 2], [10, 2]]) {
        for (const x of [0.25, 1, 2, 5, 10]) {
          assertRelativeEqual(
            Math.exp(jStat.gamma.logpdf(x, shape, scale)),
            jStat.gamma.pdf(x, shape, scale),
            1e-12
          );
        }
      }

      assert.equal(jStat.gamma.pdf(1000, 5, 1), 0);
      assertApproxEqual(jStat.gamma.logpdf(1000, 5, 1), -975.5470327144194, 1e-9);

      assert.ok(Number.isNaN(jStat.gamma.logpdf(1, 0, 1)));
      assert.ok(Number.isNaN(jStat.gamma.logpdf(1, 2, -1)));
      assert.ok(Number.isNaN(jStat.gamma.logpdf(NaN, 2, 1)));
      assert.ok(Number.isNaN(jStat.gamma.logpdf(Infinity, 0, 1)));
    });
  });

  describe('static inv', () => {
    test('matches R qgamma reference values and shape = 1 closed form', () => {
      // Reference: R qgamma(p, shape, rate = 1 / scale)
      const tol = 1e-5;
      assertApproxEqual(jStat.gamma.inv(0.86, 10, 2), 26.83397, tol);
      assertApproxEqual(jStat.gamma.inv(0.57, 22, 0.8), 17.99833, tol);

      // Closed form for shape = 1: F^{-1}(0.5; 1, scale) = scale * ln(2)
      assertApproxEqual(jStat.gamma.inv(0.5, 1, 2), 2 * Math.log(2), 1e-7);
    });

    test('round-trips cdf(inv(p)) close to p for shape > 1 and shape < 1', () => {
      for (const [shape, scale] of [[3, 2], [0.5, 2]]) {
        for (const p of ROUND_TRIP_PROBS) {
          const x = jStat.gamma.inv(p, shape, scale);
          assertApproxEqual(jStat.gamma.cdf(x, shape, scale), p, 1e-7);
        }
      }
    });
  });

  describe('static moments', () => {
    test('matches closed forms for mean, mode (including shape <= 1), and variance', () => {
      // Closed forms:
      // mean = shape * scale, variance = shape * scale^2,
      // mode = (shape - 1) * scale for shape > 1, undefined for shape <= 1
      assertApproxEqual(jStat.gamma.mean(3, 2), 6, 1e-12);
      assertApproxEqual(jStat.gamma.mean(0.5, 2), 1, 1e-12);

      assertApproxEqual(jStat.gamma.variance(3, 2), 12, 1e-12);
      assertApproxEqual(jStat.gamma.variance(0.5, 2), 2, 1e-12);

      assert.equal(jStat.gamma.mode(0.5, 2), undefined);
      assert.equal(jStat.gamma.mode(1, 2), undefined);
      assertApproxEqual(jStat.gamma.mode(2.5, 3), 4.5, 1e-12);
    });
  });

  describe('static sample', () => {
    test('is repeatable for a fixed seed and differs across seeds', () => {
      const drawBatch = () => Array.from({ length: 8 }, () => jStat.gamma.sample(3, 2));
      const first = withSeededRandom(106, drawBatch);
      const second = withSeededRandom(106, drawBatch);
      const other = withSeededRandom(207, drawBatch);

      assert.deepEqual(first, second);
      assert.notDeepEqual(first, other);
    });

    test('produces non-negative draws matching theoretical mean for shape > 1 and shape < 1', () => {
      const n = 10000;
      const cases = [
        { shape: 3, scale: 2, seed: 106 },
        { shape: 0.5, scale: 2, seed: 107 },
      ];

      for (const { shape, scale, seed } of cases) {
        const expectedMean = shape * scale;
        const expectedVariance = shape * scale * scale;
        // 5 * SE(sample mean) = 5 * sqrt(variance / n); P(|Z| > 5) < 6e-7
        const tol = 5 * Math.sqrt(expectedVariance / n);

        const sampleMean = withSeededRandom(seed, () => {
          let sum = 0;
          for (let i = 0; i < n; i += 1) {
            const x = jStat.gamma.sample(shape, scale);
            assert.ok(Number.isFinite(x) && x >= 0, `expected non-negative finite sample, got ${x}`);
            sum += x;
          }
          return sum / n;
        });

        assertApproxEqual(sampleMean, expectedMean, tol);
      }
    });
  });

  describe('instance and data-bound forms', () => {
    const shape = 3;
    const scale = 2;
    const vec = [0.5, 2, 4, 8];
    const mat = [[0.5, 2], [4, 8]];
    const pVec = [0.1, 0.5, 0.9];
    const pMat = [[0.1, 0.25], [0.75, 0.9]];

    test('constructs with and without new and matches static scalars and defined moments', () => {
      // Legacy parity check on (5, 1) across [-1, 0, 1]
      const legacyGamma = jStat.gamma(5, 1);
      for (const x of [-1, 0, 1]) {
        assert.equal(legacyGamma.pdf(x), jStat.gamma.pdf(x, 5, 1));
      }

      const d1 = jStat.gamma(shape, scale);
      const d2 = new jStat.gamma(shape, scale);

      assert.ok(d1 instanceof jStat.gamma);
      assert.ok(d2 instanceof jStat.gamma);

      for (const x of [-1, 0, ...vec]) {
        assert.equal(typeof d1.pdf(x), 'number');
        assertApproxEqual(d1.pdf(x), jStat.gamma.pdf(x, shape, scale), 0);
        assertApproxEqual(d2.pdf(x), jStat.gamma.pdf(x, shape, scale), 0);

        assert.equal(typeof d1.logpdf(x), 'number');
        assertApproxEqual(d1.logpdf(x), jStat.gamma.logpdf(x, shape, scale), 0);
        assertApproxEqual(d2.logpdf(x), jStat.gamma.logpdf(x, shape, scale), 0);

        assert.equal(typeof d1.cdf(x), 'number');
        assertApproxEqual(d1.cdf(x), jStat.gamma.cdf(x, shape, scale), 0);
        assertApproxEqual(d2.cdf(x), jStat.gamma.cdf(x, shape, scale), 0);

        assert.equal(typeof d1.sf(x), 'number');
        assertApproxEqual(d1.sf(x), jStat.gamma.sf(x, shape, scale), 0);
        assertApproxEqual(d2.sf(x), jStat.gamma.sf(x, shape, scale), 0);
      }

      for (const p of pVec) {
        assert.equal(typeof d1.inv(p), 'number');
        assertApproxEqual(d1.inv(p), jStat.gamma.inv(p, shape, scale), 0);
        assertApproxEqual(d2.inv(p), jStat.gamma.inv(p, shape, scale), 0);
      }

      for (const method of ['mean', 'mode', 'variance']) {
        assert.equal(d1[method](), jStat.gamma[method](shape, scale));
        assert.equal(d2[method](), jStat.gamma[method](shape, scale));
      }

      assert.equal(jStat.gamma(1, 2).mode(), undefined);
      assert.equal(new jStat.gamma(0.5, 2).mode(), undefined);
    });

    test('maps pdf, logpdf, cdf, sf, and inv over vectors and matrices returning jStat instances', () => {
      const d1 = jStat.gamma(shape, scale);
      const d2 = new jStat.gamma(shape, scale);

      const pdfVecRes = d1.pdf(vec);
      const pdfMatRes = d2.pdf(mat);
      assert.ok(pdfVecRes instanceof jStat);
      assert.ok(pdfMatRes instanceof jStat);
      assertApproxDeepEqual(pdfVecRes.toArray(), vec.map((x) => jStat.gamma.pdf(x, shape, scale)), 1e-12);
      assertApproxDeepEqual(
        pdfMatRes.toArray(),
        mat.map((row) => row.map((x) => jStat.gamma.pdf(x, shape, scale))),
        1e-12
      );

      const logpdfVecRes = d1.logpdf(vec);
      const logpdfMatRes = d2.logpdf(mat);
      assert.ok(logpdfVecRes instanceof jStat);
      assert.ok(logpdfMatRes instanceof jStat);
      assertApproxDeepEqual(
        logpdfVecRes.toArray(),
        vec.map((x) => jStat.gamma.logpdf(x, shape, scale)),
        1e-12
      );
      assertApproxDeepEqual(
        logpdfMatRes.toArray(),
        mat.map((row) => row.map((x) => jStat.gamma.logpdf(x, shape, scale))),
        1e-12
      );

      const cdfVecRes = d1.cdf(vec);
      const cdfMatRes = d2.cdf(mat);
      assert.ok(cdfVecRes instanceof jStat);
      assert.ok(cdfMatRes instanceof jStat);
      assertApproxDeepEqual(cdfVecRes.toArray(), vec.map((x) => jStat.gamma.cdf(x, shape, scale)), 1e-12);
      assertApproxDeepEqual(
        cdfMatRes.toArray(),
        mat.map((row) => row.map((x) => jStat.gamma.cdf(x, shape, scale))),
        1e-12
      );

      const sfVecRes = d1.sf(vec);
      const sfMatRes = d2.sf(mat);
      assert.ok(sfVecRes instanceof jStat);
      assert.ok(sfMatRes instanceof jStat);
      assertApproxDeepEqual(sfVecRes.toArray(), vec.map((x) => jStat.gamma.sf(x, shape, scale)), 1e-12);
      assertApproxDeepEqual(
        sfMatRes.toArray(),
        mat.map((row) => row.map((x) => jStat.gamma.sf(x, shape, scale))),
        1e-12
      );

      const invVecRes = d1.inv(pVec);
      const invMatRes = d2.inv(pMat);
      assert.ok(invVecRes instanceof jStat);
      assert.ok(invMatRes instanceof jStat);
      assertApproxDeepEqual(invVecRes.toArray(), pVec.map((p) => jStat.gamma.inv(p, shape, scale)), 1e-12);
      assertApproxDeepEqual(
        invMatRes.toArray(),
        pMat.map((row) => row.map((p) => jStat.gamma.inv(p, shape, scale))),
        1e-12
      );
    });

    test('uses bound jStat data when x is omitted and preserves explicit 0 override', () => {
      const boundVec = jStat(vec).gamma(shape, scale);
      const boundMat = jStat(mat).gamma(shape, scale);
      const boundProbVec = jStat(pVec).gamma(shape, scale);
      const boundProbMat = jStat(pMat).gamma(shape, scale);

      const cdfVec = boundVec.cdf();
      const cdfMat = boundMat.cdf();
      assert.ok(cdfVec instanceof jStat);
      assert.ok(cdfMat instanceof jStat);
      assertApproxDeepEqual(cdfVec.toArray(), vec.map((x) => jStat.gamma.cdf(x, shape, scale)), 1e-12);
      assertApproxDeepEqual(
        cdfMat.toArray(),
        mat.map((row) => row.map((x) => jStat.gamma.cdf(x, shape, scale))),
        1e-12
      );

      const pdfVec = boundVec.pdf();
      const pdfMat = boundMat.pdf();
      assert.ok(pdfVec instanceof jStat);
      assert.ok(pdfMat instanceof jStat);
      assertApproxDeepEqual(pdfVec.toArray(), vec.map((x) => jStat.gamma.pdf(x, shape, scale)), 1e-12);
      assertApproxDeepEqual(
        pdfMat.toArray(),
        mat.map((row) => row.map((x) => jStat.gamma.pdf(x, shape, scale))),
        1e-12
      );

      const logpdfVec = boundVec.logpdf();
      const logpdfMat = boundMat.logpdf();
      assert.ok(logpdfVec instanceof jStat);
      assert.ok(logpdfMat instanceof jStat);
      assertApproxDeepEqual(
        logpdfVec.toArray(),
        vec.map((x) => jStat.gamma.logpdf(x, shape, scale)),
        1e-12
      );
      assertApproxDeepEqual(
        logpdfMat.toArray(),
        mat.map((row) => row.map((x) => jStat.gamma.logpdf(x, shape, scale))),
        1e-12
      );

      const sfVec = boundVec.sf();
      const sfMat = boundMat.sf();
      assert.ok(sfVec instanceof jStat);
      assert.ok(sfMat instanceof jStat);
      assertApproxDeepEqual(sfVec.toArray(), vec.map((x) => jStat.gamma.sf(x, shape, scale)), 1e-12);
      assertApproxDeepEqual(
        sfMat.toArray(),
        mat.map((row) => row.map((x) => jStat.gamma.sf(x, shape, scale))),
        1e-12
      );

      const invVec = boundProbVec.inv();
      const invMat = boundProbMat.inv();
      assert.ok(invVec instanceof jStat);
      assert.ok(invMat instanceof jStat);
      assertApproxDeepEqual(invVec.toArray(), pVec.map((p) => jStat.gamma.inv(p, shape, scale)), 1e-12);
      assertApproxDeepEqual(
        invMat.toArray(),
        pMat.map((row) => row.map((p) => jStat.gamma.inv(p, shape, scale))),
        1e-12
      );

      assert.equal(typeof boundVec.cdf(0), 'number');
      assert.equal(boundVec.cdf(0), 0);
      assert.equal(typeof boundVec.sf(0), 'number');
      assert.equal(boundVec.sf(0), jStat.gamma.sf(0, shape, scale));
      assert.equal(typeof boundVec.pdf(0), 'number');
      assert.equal(boundVec.pdf(0), 0);
      assert.equal(typeof boundVec.logpdf(0), 'number');
      assert.equal(boundVec.logpdf(0), jStat.gamma.logpdf(0, shape, scale));
    });

    test('samples scalar numbers and fills vectors and matrices in place', () => {
      const d1 = jStat.gamma(shape, scale);
      const d2 = new jStat.gamma(shape, scale);

      const scalar = withSeededRandom(316, () => d1.sample());
      assert.equal(typeof scalar, 'number');
      assert.ok(Number.isFinite(scalar) && scalar >= 0);

      const expectedVec = withSeededRandom(317, () => [d1.sample(), d1.sample(), d1.sample()]);
      const vecBuf = [0, 0, 0];
      const vecRet = withSeededRandom(317, () => d2.sample(vecBuf));
      assert.equal(vecRet, vecBuf);
      assert.deepEqual(vecBuf, expectedVec);

      const expectedMat = withSeededRandom(318, () => [
        [d1.sample(), d1.sample()],
        [d1.sample(), d1.sample()],
      ]);
      const matBuf = [[0, 0], [0, 0]];
      const matRet = withSeededRandom(318, () => d2.sample(matBuf));
      assert.equal(matRet, matBuf);
      assert.deepEqual(matBuf, expectedMat);
    });
  });
});
