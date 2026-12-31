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

describe('jStat.normal', () => {
  describe('static pdf', () => {
    test('matches R dnorm(x, mean, sd) reference values', () => {
      // Reference: R dnorm(x, mean, sd)
      const tol = 1e-6;
      assertApproxEqual(jStat.normal.pdf(0, 0, 1.0), 0.3989423, tol);
      assertApproxEqual(jStat.normal.pdf(5, 10, 3.0), 0.03315905, tol);
      assertApproxEqual(jStat.normal.pdf(-1, 1, 0.5), 0.00026766, tol);
    });

    test('matches closed-form peak, symmetry, and tail decay', () => {
      // Closed form: f(mu; mu, sigma) = 1 / (sigma * sqrt(2 * pi))
      assertApproxEqual(jStat.normal.pdf(0, 0, 1), 1 / Math.sqrt(2 * Math.PI), 1e-12);
      assertApproxEqual(jStat.normal.pdf(10, 10, 3), 1 / (3 * Math.sqrt(2 * Math.PI)), 1e-12);

      // Symmetry around mean: f(mu - d) = f(mu + d)
      assertApproxEqual(jStat.normal.pdf(7, 10, 3), jStat.normal.pdf(13, 10, 3), 1e-12);
      assertApproxEqual(jStat.normal.pdf(-2.5, 0, 1), jStat.normal.pdf(2.5, 0, 1), 1e-12);

      // Tail limits on full real-line support (-Infinity, Infinity)
      assert.equal(jStat.normal.pdf(-Infinity, 0, 1), 0);
      assert.equal(jStat.normal.pdf(Infinity, 0, 1), 0);
      assert.ok(jStat.normal.pdf(-100, 0, 1) < 1e-300);
      assert.ok(jStat.normal.pdf(100, 0, 1) < 1e-300);
    });
  });

  describe('static cdf', () => {
    test('matches closed forms, R pnorm reference values, and tail limits', () => {
      // Closed form: F(mu; mu, sigma) = 0.5
      assertApproxEqual(jStat.normal.cdf(0, 0, 1), 0.5, 1e-12);
      assertApproxEqual(jStat.normal.cdf(10, 10, 3), 0.5, 1e-12);

      // Reference: R pnorm(q, mean, sd)
      assertApproxEqual(jStat.normal.cdf(1, 0, 1), 0.8413447460685429, 1e-7);
      assertApproxEqual(jStat.normal.cdf(-1.96, 0, 1), 0.024997895148220435, 1e-7);
      assertApproxEqual(jStat.normal.cdf(5, 10, 3), 0.0477903522728147, 1e-7);

      // Tail limits: lim_{x->-Inf} F(x) = 0, lim_{x->+Inf} F(x) = 1
      assert.equal(jStat.normal.cdf(-Infinity, 0, 1), 0);
      assert.equal(jStat.normal.cdf(Infinity, 0, 1), 1);
    });

    test('is strictly increasing across the real line and bounded in [0, 1]', () => {
      const cases = [
        { params: [0, 1], grid: [-6, -3, -1, 0, 1, 3, 6] },
        { params: [10, 3], grid: [1, 4, 10, 16, 19] },
      ];
      for (const { params, grid } of cases) {
        let prev = -1;
        for (const x of grid) {
          const val = jStat.normal.cdf(x, ...params);
          assert.ok(val >= 0 && val <= 1, `cdf(${x}) out of [0, 1]: ${val}`);
          assert.ok(val > prev, `expected strictly increasing cdf at x=${x}: ${val} <= ${prev}`);
          prev = val;
        }
      }
    });
  });

  describe('static sf', () => {
    test('evaluates cancellation-free upper tails, complements cdf, and validates domain', () => {
      assertApproxEqual(jStat.normal.sf(0, 0, 1), 0.5, 1e-12);
      assertApproxEqual(jStat.normal.sf(10, 10, 3), 0.5, 1e-12);
      for (const [mu, sigma] of [[0, 1], [10, 3], [-2, 0.5]]) {
        for (const x of [-4, -1, 0, 2, 5]) {
          assertApproxEqual(
            jStat.normal.cdf(x, mu, sigma) + jStat.normal.sf(x, mu, sigma),
            1,
            1e-12
          );
        }
      }

      // Extreme upper tail where 1 - cdf cancels to 0
      assert.equal(1 - jStat.normal.cdf(25, 0, 1), 0);
      assertRelativeEqual(jStat.normal.sf(25, 0, 1), 3.056696706382561e-138, 1e-12);
      assertRelativeEqual(jStat.normal.sf(2e200, 0, 1e200), jStat.normal.sf(2, 0, 1), 1e-12);

      assert.equal(jStat.normal.sf(-Infinity, 0, 1), 1);
      assert.equal(jStat.normal.sf(Infinity, 0, 1), 0);
      assert.ok(Number.isNaN(jStat.normal.sf(0, 0, 0)));
      assert.ok(Number.isNaN(jStat.normal.sf(0, 0, -1)));
      assert.ok(Number.isNaN(jStat.normal.sf(NaN, 0, 1)));
      assert.ok(Number.isNaN(jStat.normal.sf(0, NaN, 1)));
    });
  });

  describe('static logpdf', () => {
    test('evaluates direct log-density without underflow, endpoints, and invalid params', () => {
      for (const [mu, sigma] of [[0, 1], [10, 3], [-2, 0.5]]) {
        for (const x of [-2, 0, 3, 10]) {
          assertRelativeEqual(
            Math.exp(jStat.normal.logpdf(x, mu, sigma)),
            jStat.normal.pdf(x, mu, sigma),
            1e-12
          );
        }
      }

      assert.equal(jStat.normal.pdf(100, 0, 1), 0);
      assertApproxEqual(jStat.normal.logpdf(100, 0, 1), -5000.918938533205, 1e-10);
      assert.ok(Number.isFinite(jStat.normal.logpdf(0, 0, 1e-200)));

      assert.equal(jStat.normal.logpdf(-Infinity, 0, 1), -Infinity);
      assert.equal(jStat.normal.logpdf(Infinity, 0, 1), -Infinity);
      assert.ok(Number.isNaN(jStat.normal.logpdf(0, 0, 0)));
      assert.ok(Number.isNaN(jStat.normal.logpdf(0, 0, -1)));
      assert.ok(Number.isNaN(jStat.normal.logpdf(NaN, 0, 1)));
      assert.ok(Number.isNaN(jStat.normal.logpdf(0, NaN, 1)));
    });
  });

  describe('static inv', () => {
    test('matches R qnorm reference values and closed-form median', () => {
      // Reference: R qnorm(p, mean, sd)
      const tol = 1e-6;
      assertApproxEqual(jStat.normal.inv(0.3989423, 0, 1.0), -0.2560858, tol);
      assertApproxEqual(jStat.normal.inv(0.05, 10, 3.0), 5.065439, tol);
      assertApproxEqual(jStat.normal.inv(0.65, -2, 0.5), -1.80734, tol);

      // Closed form: F^{-1}(0.5; mu, sigma) = mu
      assertApproxEqual(jStat.normal.inv(0.5, 10, 3), 10, 1e-12);
    });

    test('round-trips cdf(inv(p)) close to p', () => {
      for (const [mu, sigma] of [[0, 1], [10, 3]]) {
        for (const p of ROUND_TRIP_PROBS) {
          const x = jStat.normal.inv(p, mu, sigma);
          assertApproxEqual(jStat.normal.cdf(x, mu, sigma), p, 1e-7);
        }
      }
    });
  });

  describe('static moments', () => {
    test('matches closed forms for mean, median, mode, and variance', () => {
      // Closed forms: mean = median = mode = mu, variance = sigma^2
      const cases = [
        [0, 1],
        [10, 3],
        [-2, 0.5],
      ];
      for (const [mu, sigma] of cases) {
        assert.equal(jStat.normal.mean(mu, sigma), mu);
        assert.equal(jStat.normal.median(mu, sigma), mu);
        assert.equal(jStat.normal.mode(mu, sigma), mu);
        assertApproxEqual(jStat.normal.variance(mu, sigma), sigma * sigma, 1e-12);
      }
    });
  });

  describe('static sample', () => {
    test('is repeatable for a fixed seed and differs across seeds', () => {
      const drawBatch = () => Array.from({ length: 8 }, () => jStat.normal.sample(4, 2.5));
      const first = withSeededRandom(101, drawBatch);
      const second = withSeededRandom(101, drawBatch);
      const other = withSeededRandom(202, drawBatch);

      assert.deepEqual(first, second);
      assert.notDeepEqual(first, other);
    });

    test('matches theoretical mean within 5 CLT standard errors', () => {
      const n = 10000;
      const mu = 4;
      const sigma = 2.5;
      const expectedVariance = sigma * sigma;
      // 5 * SE(sample mean) = 5 * sqrt(variance / n); P(|Z| > 5) < 6e-7
      const tol = 5 * Math.sqrt(expectedVariance / n);

      const sampleMean = withSeededRandom(101, () => {
        let sum = 0;
        for (let i = 0; i < n; i += 1) {
          const x = jStat.normal.sample(mu, sigma);
          assert.ok(Number.isFinite(x), `expected finite sample, got ${x}`);
          sum += x;
        }
        return sum / n;
      });

      assertApproxEqual(sampleMean, mu, tol);
    });
  });

  describe('instance and data-bound forms', () => {
    const mu = 2;
    const sigma = 3;
    const vec = [-1, 0, 2, 5];
    const mat = [[-1, 0], [2, 5]];
    const pVec = [0.1, 0.5, 0.9];
    const pMat = [[0.1, 0.25], [0.75, 0.9]];

    test('constructs with and without new and matches static scalars and moments', () => {
      const d1 = jStat.normal(mu, sigma);
      const d2 = new jStat.normal(mu, sigma);

      assert.ok(d1 instanceof jStat.normal);
      assert.ok(d2 instanceof jStat.normal);

      for (const x of vec) {
        assert.equal(typeof d1.pdf(x), 'number');
        assertApproxEqual(d1.pdf(x), jStat.normal.pdf(x, mu, sigma), 0);
        assertApproxEqual(d2.pdf(x), jStat.normal.pdf(x, mu, sigma), 0);

        assert.equal(typeof d1.logpdf(x), 'number');
        assertApproxEqual(d1.logpdf(x), jStat.normal.logpdf(x, mu, sigma), 0);
        assertApproxEqual(d2.logpdf(x), jStat.normal.logpdf(x, mu, sigma), 0);

        assert.equal(typeof d1.cdf(x), 'number');
        assertApproxEqual(d1.cdf(x), jStat.normal.cdf(x, mu, sigma), 0);
        assertApproxEqual(d2.cdf(x), jStat.normal.cdf(x, mu, sigma), 0);

        assert.equal(typeof d1.sf(x), 'number');
        assertApproxEqual(d1.sf(x), jStat.normal.sf(x, mu, sigma), 0);
        assertApproxEqual(d2.sf(x), jStat.normal.sf(x, mu, sigma), 0);
      }

      for (const p of pVec) {
        assert.equal(typeof d1.inv(p), 'number');
        assertApproxEqual(d1.inv(p), jStat.normal.inv(p, mu, sigma), 0);
        assertApproxEqual(d2.inv(p), jStat.normal.inv(p, mu, sigma), 0);
      }

      for (const method of ['mean', 'median', 'mode', 'variance']) {
        assert.equal(d1[method](), jStat.normal[method](mu, sigma));
        assert.equal(d2[method](), jStat.normal[method](mu, sigma));
      }
    });

    test('maps pdf, logpdf, cdf, sf, and inv over vectors and matrices returning jStat instances', () => {
      const d1 = jStat.normal(mu, sigma);
      const d2 = new jStat.normal(mu, sigma);

      const expectedPdfVec = vec.map((x) => jStat.normal.pdf(x, mu, sigma));
      const expectedPdfMat = mat.map((row) => row.map((x) => jStat.normal.pdf(x, mu, sigma)));
      const expectedLogpdfVec = vec.map((x) => jStat.normal.logpdf(x, mu, sigma));
      const expectedLogpdfMat = mat.map((row) => row.map((x) => jStat.normal.logpdf(x, mu, sigma)));
      const expectedCdfVec = vec.map((x) => jStat.normal.cdf(x, mu, sigma));
      const expectedCdfMat = mat.map((row) => row.map((x) => jStat.normal.cdf(x, mu, sigma)));
      const expectedSfVec = vec.map((x) => jStat.normal.sf(x, mu, sigma));
      const expectedSfMat = mat.map((row) => row.map((x) => jStat.normal.sf(x, mu, sigma)));
      const expectedInvVec = pVec.map((p) => jStat.normal.inv(p, mu, sigma));
      const expectedInvMat = pMat.map((row) => row.map((p) => jStat.normal.inv(p, mu, sigma)));

      const pdfVecRes = d1.pdf(vec);
      const pdfMatRes = d2.pdf(mat);
      assert.ok(pdfVecRes instanceof jStat);
      assert.ok(pdfMatRes instanceof jStat);
      assertApproxDeepEqual(pdfVecRes.toArray(), expectedPdfVec, 1e-12);
      assertApproxDeepEqual(pdfMatRes.toArray(), expectedPdfMat, 1e-12);

      const logpdfVecRes = d1.logpdf(vec);
      const logpdfMatRes = d2.logpdf(mat);
      assert.ok(logpdfVecRes instanceof jStat);
      assert.ok(logpdfMatRes instanceof jStat);
      assertApproxDeepEqual(logpdfVecRes.toArray(), expectedLogpdfVec, 1e-12);
      assertApproxDeepEqual(logpdfMatRes.toArray(), expectedLogpdfMat, 1e-12);

      const cdfVecRes = d1.cdf(vec);
      const cdfMatRes = d2.cdf(mat);
      assert.ok(cdfVecRes instanceof jStat);
      assert.ok(cdfMatRes instanceof jStat);
      assertApproxDeepEqual(cdfVecRes.toArray(), expectedCdfVec, 1e-12);
      assertApproxDeepEqual(cdfMatRes.toArray(), expectedCdfMat, 1e-12);

      const sfVecRes = d1.sf(vec);
      const sfMatRes = d2.sf(mat);
      assert.ok(sfVecRes instanceof jStat);
      assert.ok(sfMatRes instanceof jStat);
      assertApproxDeepEqual(sfVecRes.toArray(), expectedSfVec, 1e-12);
      assertApproxDeepEqual(sfMatRes.toArray(), expectedSfMat, 1e-12);

      const invVecRes = d1.inv(pVec);
      const invMatRes = d2.inv(pMat);
      assert.ok(invVecRes instanceof jStat);
      assert.ok(invMatRes instanceof jStat);
      assertApproxDeepEqual(invVecRes.toArray(), expectedInvVec, 1e-12);
      assertApproxDeepEqual(invMatRes.toArray(), expectedInvMat, 1e-12);
    });

    test('uses bound jStat data when x is omitted and preserves explicit 0 override', () => {
      const boundVec = jStat(vec).normal(mu, sigma);
      const boundMat = jStat(mat).normal(mu, sigma);
      const boundProbVec = jStat(pVec).normal(mu, sigma);
      const boundProbMat = jStat(pMat).normal(mu, sigma);

      const cdfVec = boundVec.cdf();
      const cdfMat = boundMat.cdf();
      assert.ok(cdfVec instanceof jStat);
      assert.ok(cdfMat instanceof jStat);
      assertApproxDeepEqual(cdfVec.toArray(), vec.map((x) => jStat.normal.cdf(x, mu, sigma)), 1e-12);
      assertApproxDeepEqual(
        cdfMat.toArray(),
        mat.map((row) => row.map((x) => jStat.normal.cdf(x, mu, sigma))),
        1e-12
      );

      const pdfVec = boundVec.pdf();
      const pdfMat = boundMat.pdf();
      assert.ok(pdfVec instanceof jStat);
      assert.ok(pdfMat instanceof jStat);
      assertApproxDeepEqual(pdfVec.toArray(), vec.map((x) => jStat.normal.pdf(x, mu, sigma)), 1e-12);
      assertApproxDeepEqual(
        pdfMat.toArray(),
        mat.map((row) => row.map((x) => jStat.normal.pdf(x, mu, sigma))),
        1e-12
      );

      const logpdfVec = boundVec.logpdf();
      const logpdfMat = boundMat.logpdf();
      assert.ok(logpdfVec instanceof jStat);
      assert.ok(logpdfMat instanceof jStat);
      assertApproxDeepEqual(
        logpdfVec.toArray(),
        vec.map((x) => jStat.normal.logpdf(x, mu, sigma)),
        1e-12
      );
      assertApproxDeepEqual(
        logpdfMat.toArray(),
        mat.map((row) => row.map((x) => jStat.normal.logpdf(x, mu, sigma))),
        1e-12
      );

      const sfVec = boundVec.sf();
      const sfMat = boundMat.sf();
      assert.ok(sfVec instanceof jStat);
      assert.ok(sfMat instanceof jStat);
      assertApproxDeepEqual(sfVec.toArray(), vec.map((x) => jStat.normal.sf(x, mu, sigma)), 1e-12);
      assertApproxDeepEqual(
        sfMat.toArray(),
        mat.map((row) => row.map((x) => jStat.normal.sf(x, mu, sigma))),
        1e-12
      );

      const invVec = boundProbVec.inv();
      const invMat = boundProbMat.inv();
      assert.ok(invVec instanceof jStat);
      assert.ok(invMat instanceof jStat);
      assertApproxDeepEqual(invVec.toArray(), pVec.map((p) => jStat.normal.inv(p, mu, sigma)), 1e-12);
      assertApproxDeepEqual(
        invMat.toArray(),
        pMat.map((row) => row.map((p) => jStat.normal.inv(p, mu, sigma))),
        1e-12
      );

      // Explicit scalar 0 and NaN (for sf/logpdf) must not fall back to bound data
      assert.equal(typeof boundVec.cdf(0), 'number');
      assertApproxEqual(boundVec.cdf(0), jStat.normal.cdf(0, mu, sigma), 0);
      assert.equal(typeof boundVec.sf(0), 'number');
      assertApproxEqual(boundVec.sf(0), jStat.normal.sf(0, mu, sigma), 0);
      assert.equal(typeof boundVec.pdf(0), 'number');
      assertApproxEqual(boundVec.pdf(0), jStat.normal.pdf(0, mu, sigma), 0);
      assert.equal(typeof boundVec.logpdf(0), 'number');
      assertApproxEqual(boundVec.logpdf(0), jStat.normal.logpdf(0, mu, sigma), 0);
      assert.equal(typeof boundVec.sf(NaN), 'number');
      assert.ok(Number.isNaN(boundVec.sf(NaN)));
      assert.equal(typeof boundVec.logpdf(NaN), 'number');
      assert.ok(Number.isNaN(boundVec.logpdf(NaN)));
      assert.equal(typeof jStat.normal(mu, sigma).sf(NaN), 'number');
      assert.ok(Number.isNaN(jStat.normal(mu, sigma).sf(NaN)));
      assert.equal(typeof jStat.normal(mu, sigma).logpdf(NaN), 'number');
      assert.ok(Number.isNaN(jStat.normal(mu, sigma).logpdf(NaN)));
    });

    test('samples scalar numbers and fills vectors and matrices in place', () => {
      const d1 = jStat.normal(mu, sigma);
      const d2 = new jStat.normal(mu, sigma);

      const scalar = withSeededRandom(301, () => d1.sample());
      assert.equal(typeof scalar, 'number');
      assert.ok(Number.isFinite(scalar));

      const expectedVec = withSeededRandom(302, () => [d1.sample(), d1.sample(), d1.sample()]);
      const vecBuf = [0, 0, 0];
      const vecRet = withSeededRandom(302, () => d2.sample(vecBuf));
      assert.equal(vecRet, vecBuf);
      assert.deepEqual(vecBuf, expectedVec);

      const expectedMat = withSeededRandom(303, () => [
        [d1.sample(), d1.sample()],
        [d1.sample(), d1.sample()],
      ]);
      const matBuf = [[0, 0], [0, 0]];
      const matRet = withSeededRandom(303, () => d2.sample(matBuf));
      assert.equal(matRet, matBuf);
      assert.deepEqual(matBuf, expectedMat);
    });
  });
});
