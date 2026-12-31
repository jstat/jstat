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

describe('jStat.exponential', () => {
  describe('static pdf', () => {
    test('matches closed-form pdf values and support boundaries', () => {
      // Closed form: f(x; rate) = rate * exp(-rate * x) for x >= 0, 0 for x < 0
      assert.equal(jStat.exponential.pdf(-1, 1), 0);
      assert.equal(jStat.exponential.pdf(-0.001, 2.5), 0);

      assert.equal(jStat.exponential.pdf(0, 1), 1);
      assert.equal(jStat.exponential.pdf(0, 2.5), 2.5);

      assertApproxEqual(jStat.exponential.pdf(1, 1), Math.exp(-1), 1e-12);
      assertApproxEqual(jStat.exponential.pdf(2, 0.5), 0.5 * Math.exp(-1), 1e-12);
      assertApproxEqual(jStat.exponential.pdf(1.5, 2), 2 * Math.exp(-3), 1e-12);
    });
  });

  describe('static cdf', () => {
    test('matches closed-form cdf values and support boundaries', () => {
      // Closed form: F(x; rate) = 1 - exp(-rate * x) for x >= 0, 0 for x < 0
      assert.equal(jStat.exponential.cdf(-1, 1), 0);
      assert.equal(jStat.exponential.cdf(0, 2.5), 0);

      assertApproxEqual(jStat.exponential.cdf(1, 1), 1 - Math.exp(-1), 1e-12);
      assertApproxEqual(jStat.exponential.cdf(Math.log(2) / 2, 2), 0.5, 1e-12);
      assertApproxEqual(jStat.exponential.cdf(1.5, 2), 1 - Math.exp(-3), 1e-12);
    });

    test('is monotone non-decreasing across [-2, 10] and strictly increasing for x > 0', () => {
      const grid = [-2, 0, 0.1, 0.5, 1, 2, 5, 10];
      for (const rate of [0.5, 1.5]) {
        let prev = -1;
        for (const x of grid) {
          const val = jStat.exponential.cdf(x, rate);
          assert.ok(val >= 0 && val <= 1, `cdf(${x}, ${rate}) out of [0, 1]: ${val}`);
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
      assert.equal(jStat.exponential.sf(-1, 2), 1);
      assert.equal(jStat.exponential.sf(0, 2), 1);
      assert.equal(jStat.exponential.sf(Infinity, 2), 0);

      for (const rate of [0.5, 1, 2.5]) {
        for (const x of [0, 0.25, 1, 2, 5]) {
          assertApproxEqual(
            jStat.exponential.cdf(x, rate) + jStat.exponential.sf(x, rate),
            1,
            1e-12
          );
        }
      }

      assert.equal(1 - jStat.exponential.cdf(500, 1), 0);
      assertRelativeEqual(jStat.exponential.sf(500, 1), Math.exp(-500), 1e-12);

      assert.ok(Number.isNaN(jStat.exponential.sf(1, 0)));
      assert.ok(Number.isNaN(jStat.exponential.sf(1, -2)));
      assert.ok(Number.isNaN(jStat.exponential.sf(NaN, 2)));
      assert.ok(Number.isNaN(jStat.exponential.sf(-1, 0)));
    });
  });

  describe('static logpdf', () => {
    test('handles extreme tails, boundaries, +Infinity, and invalid parameters', () => {
      assert.equal(jStat.exponential.logpdf(-1, 2), -Infinity);
      assert.equal(Object.is(jStat.exponential.logpdf(0, 1), 0), true);
      assertApproxEqual(jStat.exponential.logpdf(0, 2.5), Math.log(2.5), 1e-12);
      assert.equal(jStat.exponential.logpdf(Infinity, 2), -Infinity);
      assert.equal(jStat.exponential.logpdf(Infinity, Infinity), -Infinity);

      for (const rate of [0.5, 1, 2.5]) {
        for (const x of [0, 0.25, 1, 2, 5]) {
          assertRelativeEqual(
            Math.exp(jStat.exponential.logpdf(x, rate)),
            jStat.exponential.pdf(x, rate),
            1e-12
          );
        }
      }

      assert.equal(jStat.exponential.pdf(1000, 1), 0);
      assert.equal(jStat.exponential.logpdf(1000, 1), -1000);

      assert.ok(Number.isNaN(jStat.exponential.logpdf(1, 0)));
      assert.ok(Number.isNaN(jStat.exponential.logpdf(1, -2)));
      assert.ok(Number.isNaN(jStat.exponential.logpdf(NaN, 2)));
      assert.ok(Number.isNaN(jStat.exponential.logpdf(Infinity, 0)));
    });
  });

  describe('static inv', () => {
    test('matches closed-form quantiles', () => {
      // Closed form: F^{-1}(p; rate) = -ln(1 - p) / rate
      // assertApproxEqual handles -0 returned at p = 0
      assertApproxEqual(jStat.exponential.inv(0, 2), 0, 0);
      assertApproxEqual(jStat.exponential.inv(0.5, 2), Math.log(2) / 2, 1e-12);
      assertApproxEqual(jStat.exponential.inv(1 - Math.exp(-3), 2), 1.5, 1e-12);
    });

    test('round-trips cdf(inv(p)) close to p', () => {
      for (const rate of [1, 2.5]) {
        for (const p of ROUND_TRIP_PROBS) {
          const x = jStat.exponential.inv(p, rate);
          assertApproxEqual(jStat.exponential.cdf(x, rate), p, 1e-7);
        }
      }
    });
  });

  describe('static moments', () => {
    test('matches closed forms for mean, median, mode, and variance', () => {
      // Closed forms: mean = 1 / rate, median = ln(2) / rate, mode = 0, variance = 1 / rate^2
      for (const rate of [0.5, 1, 2, 5]) {
        assertApproxEqual(jStat.exponential.mean(rate), 1 / rate, 1e-12);
        assertApproxEqual(jStat.exponential.median(rate), Math.log(2) / rate, 1e-12);
        assert.equal(jStat.exponential.mode(rate), 0);
        assertApproxEqual(jStat.exponential.variance(rate), 1 / (rate * rate), 1e-12);
      }
    });
  });

  describe('static sample', () => {
    test('is repeatable for a fixed seed and differs across seeds', () => {
      const drawBatch = () => Array.from({ length: 8 }, () => jStat.exponential.sample(2));
      const first = withSeededRandom(110, drawBatch);
      const second = withSeededRandom(110, drawBatch);
      const other = withSeededRandom(210, drawBatch);

      assert.deepEqual(first, second);
      assert.notDeepEqual(first, other);
    });

    test('produces non-negative draws matching theoretical mean within 5 CLT SEs', () => {
      const n = 10000;
      const rate = 2;
      const expectedMean = 1 / rate;
      const expectedVariance = 1 / (rate * rate);
      // 5 * SE(sample mean) = 5 * sqrt(variance / n); P(|Z| > 5) < 6e-7
      const tol = 5 * Math.sqrt(expectedVariance / n);

      const sampleMean = withSeededRandom(110, () => {
        let sum = 0;
        for (let i = 0; i < n; i += 1) {
          const x = jStat.exponential.sample(rate);
          assert.ok(Number.isFinite(x) && x >= 0, `expected non-negative finite sample, got ${x}`);
          sum += x;
        }
        return sum / n;
      });

      assertApproxEqual(sampleMean, expectedMean, tol);
    });
  });

  describe('instance and data-bound forms', () => {
    const rate = 2;
    const vec = [0, 0.5, 1, 2];
    const mat = [[0, 0.5], [1, 2]];
    const pVec = [0.1, 0.5, 0.9];
    const pMat = [[0.1, 0.25], [0.75, 0.9]];

    test('constructs with and without new and matches static scalars and moments', () => {
      const d1 = jStat.exponential(rate);
      const d2 = new jStat.exponential(rate);

      assert.ok(d1 instanceof jStat.exponential);
      assert.ok(d2 instanceof jStat.exponential);

      for (const x of [-1, ...vec]) {
        assert.equal(typeof d1.pdf(x), 'number');
        assertApproxEqual(d1.pdf(x), jStat.exponential.pdf(x, rate), 0);
        assertApproxEqual(d2.pdf(x), jStat.exponential.pdf(x, rate), 0);

        assert.equal(typeof d1.logpdf(x), 'number');
        assertApproxEqual(d1.logpdf(x), jStat.exponential.logpdf(x, rate), 0);
        assertApproxEqual(d2.logpdf(x), jStat.exponential.logpdf(x, rate), 0);

        assert.equal(typeof d1.cdf(x), 'number');
        assertApproxEqual(d1.cdf(x), jStat.exponential.cdf(x, rate), 0);
        assertApproxEqual(d2.cdf(x), jStat.exponential.cdf(x, rate), 0);

        assert.equal(typeof d1.sf(x), 'number');
        assertApproxEqual(d1.sf(x), jStat.exponential.sf(x, rate), 0);
        assertApproxEqual(d2.sf(x), jStat.exponential.sf(x, rate), 0);
      }

      for (const p of [0, ...pVec]) {
        assert.equal(typeof d1.inv(p), 'number');
        assertApproxEqual(d1.inv(p), jStat.exponential.inv(p, rate), 0);
        assertApproxEqual(d2.inv(p), jStat.exponential.inv(p, rate), 0);
      }

      for (const method of ['mean', 'median', 'mode', 'variance']) {
        assert.equal(d1[method](), jStat.exponential[method](rate));
        assert.equal(d2[method](), jStat.exponential[method](rate));
      }
    });

    test('maps pdf, logpdf, cdf, sf, and inv over vectors and matrices returning jStat instances', () => {
      const d1 = jStat.exponential(rate);
      const d2 = new jStat.exponential(rate);

      const pdfVecRes = d1.pdf(vec);
      const pdfMatRes = d2.pdf(mat);
      assert.ok(pdfVecRes instanceof jStat);
      assert.ok(pdfMatRes instanceof jStat);
      assertApproxDeepEqual(pdfVecRes.toArray(), vec.map((x) => jStat.exponential.pdf(x, rate)), 1e-12);
      assertApproxDeepEqual(
        pdfMatRes.toArray(),
        mat.map((row) => row.map((x) => jStat.exponential.pdf(x, rate))),
        1e-12
      );

      const logpdfVecRes = d1.logpdf(vec);
      const logpdfMatRes = d2.logpdf(mat);
      assert.ok(logpdfVecRes instanceof jStat);
      assert.ok(logpdfMatRes instanceof jStat);
      assertApproxDeepEqual(
        logpdfVecRes.toArray(),
        vec.map((x) => jStat.exponential.logpdf(x, rate)),
        1e-12
      );
      assertApproxDeepEqual(
        logpdfMatRes.toArray(),
        mat.map((row) => row.map((x) => jStat.exponential.logpdf(x, rate))),
        1e-12
      );

      const cdfVecRes = d1.cdf(vec);
      const cdfMatRes = d2.cdf(mat);
      assert.ok(cdfVecRes instanceof jStat);
      assert.ok(cdfMatRes instanceof jStat);
      assertApproxDeepEqual(cdfVecRes.toArray(), vec.map((x) => jStat.exponential.cdf(x, rate)), 1e-12);
      assertApproxDeepEqual(
        cdfMatRes.toArray(),
        mat.map((row) => row.map((x) => jStat.exponential.cdf(x, rate))),
        1e-12
      );

      const sfVecRes = d1.sf(vec);
      const sfMatRes = d2.sf(mat);
      assert.ok(sfVecRes instanceof jStat);
      assert.ok(sfMatRes instanceof jStat);
      assertApproxDeepEqual(sfVecRes.toArray(), vec.map((x) => jStat.exponential.sf(x, rate)), 1e-12);
      assertApproxDeepEqual(
        sfMatRes.toArray(),
        mat.map((row) => row.map((x) => jStat.exponential.sf(x, rate))),
        1e-12
      );

      const invVecRes = d1.inv(pVec);
      const invMatRes = d2.inv(pMat);
      assert.ok(invVecRes instanceof jStat);
      assert.ok(invMatRes instanceof jStat);
      assertApproxDeepEqual(invVecRes.toArray(), pVec.map((p) => jStat.exponential.inv(p, rate)), 1e-12);
      assertApproxDeepEqual(
        invMatRes.toArray(),
        pMat.map((row) => row.map((p) => jStat.exponential.inv(p, rate))),
        1e-12
      );
    });

    test('uses bound jStat data when x is omitted and preserves explicit 0 override', () => {
      const boundVec = jStat(vec).exponential(rate);
      const boundMat = jStat(mat).exponential(rate);
      const boundProbVec = jStat(pVec).exponential(rate);
      const boundProbMat = jStat(pMat).exponential(rate);

      const cdfVec = boundVec.cdf();
      const cdfMat = boundMat.cdf();
      assert.ok(cdfVec instanceof jStat);
      assert.ok(cdfMat instanceof jStat);
      assertApproxDeepEqual(cdfVec.toArray(), vec.map((x) => jStat.exponential.cdf(x, rate)), 1e-12);
      assertApproxDeepEqual(
        cdfMat.toArray(),
        mat.map((row) => row.map((x) => jStat.exponential.cdf(x, rate))),
        1e-12
      );

      const pdfVec = boundVec.pdf();
      const pdfMat = boundMat.pdf();
      assert.ok(pdfVec instanceof jStat);
      assert.ok(pdfMat instanceof jStat);
      assertApproxDeepEqual(pdfVec.toArray(), vec.map((x) => jStat.exponential.pdf(x, rate)), 1e-12);
      assertApproxDeepEqual(
        pdfMat.toArray(),
        mat.map((row) => row.map((x) => jStat.exponential.pdf(x, rate))),
        1e-12
      );

      const logpdfVec = boundVec.logpdf();
      const logpdfMat = boundMat.logpdf();
      assert.ok(logpdfVec instanceof jStat);
      assert.ok(logpdfMat instanceof jStat);
      assertApproxDeepEqual(
        logpdfVec.toArray(),
        vec.map((x) => jStat.exponential.logpdf(x, rate)),
        1e-12
      );
      assertApproxDeepEqual(
        logpdfMat.toArray(),
        mat.map((row) => row.map((x) => jStat.exponential.logpdf(x, rate))),
        1e-12
      );

      const sfVec = boundVec.sf();
      const sfMat = boundMat.sf();
      assert.ok(sfVec instanceof jStat);
      assert.ok(sfMat instanceof jStat);
      assertApproxDeepEqual(sfVec.toArray(), vec.map((x) => jStat.exponential.sf(x, rate)), 1e-12);
      assertApproxDeepEqual(
        sfMat.toArray(),
        mat.map((row) => row.map((x) => jStat.exponential.sf(x, rate))),
        1e-12
      );

      const invVec = boundProbVec.inv();
      const invMat = boundProbMat.inv();
      assert.ok(invVec instanceof jStat);
      assert.ok(invMat instanceof jStat);
      assertApproxDeepEqual(invVec.toArray(), pVec.map((p) => jStat.exponential.inv(p, rate)), 1e-12);
      assertApproxDeepEqual(
        invMat.toArray(),
        pMat.map((row) => row.map((p) => jStat.exponential.inv(p, rate))),
        1e-12
      );

      assert.equal(typeof boundVec.cdf(0), 'number');
      assert.equal(boundVec.cdf(0), 0);
      assert.equal(typeof boundVec.sf(0), 'number');
      assert.equal(boundVec.sf(0), jStat.exponential.sf(0, rate));
      assert.equal(typeof boundVec.pdf(0), 'number');
      assert.equal(boundVec.pdf(0), rate);
      assert.equal(typeof boundVec.logpdf(0), 'number');
      assertApproxEqual(boundVec.logpdf(0), jStat.exponential.logpdf(0, rate), 0);
    });

    test('samples scalar numbers and fills vectors and matrices in place', () => {
      const d1 = jStat.exponential(rate);
      const d2 = new jStat.exponential(rate);

      const scalar = withSeededRandom(325, () => d1.sample());
      assert.equal(typeof scalar, 'number');
      assert.ok(Number.isFinite(scalar) && scalar >= 0);

      const expectedVec = withSeededRandom(326, () => [d1.sample(), d1.sample(), d1.sample()]);
      const vecBuf = [0, 0, 0];
      const vecRet = withSeededRandom(326, () => d2.sample(vecBuf));
      assert.equal(vecRet, vecBuf);
      assert.deepEqual(vecBuf, expectedVec);

      const expectedMat = withSeededRandom(327, () => [
        [d1.sample(), d1.sample()],
        [d1.sample(), d1.sample()],
      ]);
      const matBuf = [[0, 0], [0, 0]];
      const matRet = withSeededRandom(327, () => d2.sample(matBuf));
      assert.equal(matRet, matBuf);
      assert.deepEqual(matBuf, expectedMat);
    });
  });
});
