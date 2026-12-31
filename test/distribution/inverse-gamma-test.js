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

describe('jStat.invgamma', () => {
  describe('static pdf', () => {
    test('matches R pscl::densigamma reference values, support boundaries, and shape = 1 closed form', () => {
      // Reference: R pscl::densigamma(x, alpha, beta)
      const tol = 1e-6;
      assertApproxEqual(jStat.invgamma.pdf(0.5, 1, 1), 0.5413411329, tol);
      assertApproxEqual(jStat.invgamma.pdf(0.25, 10, 2), 3.970461353, tol);
      assertApproxEqual(jStat.invgamma.pdf(0.95, 18, 10), 0.1998306597, tol);
      assert.equal(jStat.invgamma.pdf(-5, 2, 4), 0);

      // Support boundaries x <= 0
      assert.equal(jStat.invgamma.pdf(0, 2, 4), 0);
      assert.equal(jStat.invgamma.pdf(-1, 2, 4), 0);

      // Closed form for shape = 1: f(x; 1, scale) = (scale / x^2) * exp(-scale / x)
      assertApproxEqual(jStat.invgamma.pdf(1, 1, 2), 2 * Math.exp(-2), 1e-7);
    });
  });

  describe('static cdf', () => {
    test('matches R pscl::pigamma reference values, support boundaries, and shape = 1 closed form', () => {
      // Reference: R pscl::pigamma(q, alpha, beta)
      const tol = 1e-6;
      assertApproxEqual(jStat.invgamma.cdf(0.5, 1, 1), 0.1353353, tol);
      assertApproxEqual(jStat.invgamma.cdf(0.25, 10, 2), 0.7166243, tol);
      assertApproxEqual(jStat.invgamma.cdf(0.95, 18, 10), 0.9776673, tol);
      assert.equal(jStat.invgamma.cdf(-5, 5, 20), 0);

      // Support boundaries x <= 0
      assert.equal(jStat.invgamma.cdf(0, 2, 4), 0);
      assert.equal(jStat.invgamma.cdf(-1, 2, 4), 0);

      // Closed form for shape = 1: F(x; 1, scale) = exp(-scale / x)
      assertApproxEqual(jStat.invgamma.cdf(1, 1, 2), Math.exp(-2), 1e-7);
    });

    test('is monotone non-decreasing across [-1, 20] and strictly increasing for x > 0', () => {
      const grid = [-1, 0, 0.1, 0.25, 0.5, 1, 2, 5, 20];
      for (const params of [[3, 2], [1, 1]]) {
        let prev = -1;
        for (const x of grid) {
          const val = jStat.invgamma.cdf(x, ...params);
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
      assert.equal(jStat.invgamma.sf(-1, 3, 2), 1);
      assert.equal(jStat.invgamma.sf(0, 3, 2), 1);
      assert.equal(jStat.invgamma.sf(Infinity, 3, 2), 0);

      for (const [shape, scale] of [[1, 1], [3, 2], [10, 2]]) {
        for (const x of [0.25, 0.5, 1, 2, 5]) {
          assertApproxEqual(
            jStat.invgamma.cdf(x, shape, scale) + jStat.invgamma.sf(x, shape, scale),
            1,
            1e-12
          );
        }
      }

      assert.equal(1 - jStat.invgamma.cdf(1e10, 5, 2), 0);
      assertRelativeEqual(jStat.invgamma.sf(1e10, 5, 2), 2.666666666222214e-51, 1e-12);
      assertRelativeEqual(jStat.invgamma.sf(1e300, 0.25, 1e-100), 1.103262651320828e-100, 1e-12);
      assert.ok(jStat.invgamma.sf(2, 1e-15, 1) <= 1);
      assertApproxEqual(jStat.invgamma.sf(2, 1e-15, 1), 1 - 5.59773594776161e-16, 1e-15);

      assert.ok(Number.isNaN(jStat.invgamma.sf(1, 0, 2)));
      assert.ok(Number.isNaN(jStat.invgamma.sf(1, 3, -1)));
      assert.ok(Number.isNaN(jStat.invgamma.sf(NaN, 3, 2)));
      assert.ok(Number.isNaN(jStat.invgamma.sf(0, 0, 2)));
    });
  });

  describe('static logpdf', () => {
    test('handles extreme tails, boundaries, +Infinity, and invalid parameters', () => {
      assert.equal(jStat.invgamma.logpdf(-1, 3, 2), -Infinity);
      assert.equal(jStat.invgamma.logpdf(0, 3, 2), -Infinity);
      assert.equal(jStat.invgamma.logpdf(Infinity, 3, 2), -Infinity);
      assert.equal(jStat.invgamma.logpdf(Infinity, Infinity, 2), -Infinity);

      for (const [shape, scale] of [[1, 1], [3, 2], [10, 2]]) {
        for (const x of [0.25, 0.5, 1, 2, 5]) {
          assertRelativeEqual(
            Math.exp(jStat.invgamma.logpdf(x, shape, scale)),
            jStat.invgamma.pdf(x, shape, scale),
            1e-12
          );
        }
      }

      assert.equal(jStat.invgamma.pdf(1e300, 2, 1), 0);
      assertApproxEqual(jStat.invgamma.logpdf(1e300, 2, 1), -2072.326583694641, 1e-9);

      assert.ok(Number.isNaN(jStat.invgamma.logpdf(1, 0, 2)));
      assert.ok(Number.isNaN(jStat.invgamma.logpdf(1, 3, -1)));
      assert.ok(Number.isNaN(jStat.invgamma.logpdf(NaN, 3, 2)));
      assert.ok(Number.isNaN(jStat.invgamma.logpdf(Infinity, 0, 2)));
    });
  });

  describe('static inv', () => {
    test('matches R pscl::qigamma reference values and shape = 1 closed form', () => {
      // Reference: R pscl::qigamma(p, alpha, beta)
      const tol = 1e-5;
      assertApproxEqual(jStat.invgamma.inv(0.135, 1, 1), 0.4993806, tol);
      assertApproxEqual(jStat.invgamma.inv(0.716, 10, 2), 0.2498429, tol);

      // Closed form for shape = 1: F^{-1}(p; 1, scale) = -scale / ln(p)
      assertApproxEqual(jStat.invgamma.inv(Math.exp(-2), 1, 2), 1, 1e-7);
    });

    test('round-trips cdf(inv(p)) close to p', () => {
      for (const [shape, scale] of [[3, 2], [1, 1]]) {
        for (const p of ROUND_TRIP_PROBS) {
          const x = jStat.invgamma.inv(p, shape, scale);
          assertApproxEqual(jStat.invgamma.cdf(x, shape, scale), p, 1e-7);
        }
      }
    });
  });

  describe('static moments', () => {
    test('matches closed forms for mean, mode, and ungated variance including undefined boundaries', () => {
      // Closed form mean: scale / (shape - 1) for shape > 1, undefined for shape <= 1
      assert.equal(jStat.invgamma.mean(0.5, 2), undefined);
      assert.equal(jStat.invgamma.mean(1, 2), undefined);
      assertApproxEqual(jStat.invgamma.mean(3, 2), 1, 1e-12);
      assertApproxEqual(jStat.invgamma.mean(5, 4), 1, 1e-12);

      // Closed form mode: scale / (shape + 1)
      assertApproxEqual(jStat.invgamma.mode(1, 1), 0.5, 1e-12);
      assertApproxEqual(jStat.invgamma.mode(3, 2), 0.5, 1e-12);
      assertApproxEqual(jStat.invgamma.mode(0.5, 3), 2, 1e-12);

      // Closed form variance (ungated per ADR-001):
      // scale^2 / ((shape - 1)^2 * (shape - 2)) for shape > 2, undefined for shape <= 2
      assert.equal(jStat.invgamma.variance(0.5, 2), undefined);
      assert.equal(jStat.invgamma.variance(1, 2), undefined);
      assert.equal(jStat.invgamma.variance(1.5, 2), undefined);
      assert.equal(jStat.invgamma.variance(2, 2), undefined);
      assertApproxEqual(jStat.invgamma.variance(3, 2), 1, 1e-12);
      assertApproxEqual(jStat.invgamma.variance(5, 4), 1 / 3, 1e-12);
    });
  });

  describe('static sample', () => {
    test('is repeatable for a fixed seed and differs across seeds', () => {
      const drawBatch = () => Array.from({ length: 8 }, () => jStat.invgamma.sample(5, 4));
      const first = withSeededRandom(108, drawBatch);
      const second = withSeededRandom(108, drawBatch);
      const other = withSeededRandom(208, drawBatch);

      assert.deepEqual(first, second);
      assert.notDeepEqual(first, other);
    });

    test('produces strictly positive draws matching theoretical mean within 5 CLT SEs', () => {
      const n = 10000;
      const shape = 5;
      const scale = 4;
      const expectedMean = scale / (shape - 1);
      const expectedVariance = (scale * scale) / ((shape - 1) * (shape - 1) * (shape - 2));
      // 5 * SE(sample mean) = 5 * sqrt(variance / n); P(|Z| > 5) < 6e-7
      const tol = 5 * Math.sqrt(expectedVariance / n);

      const sampleMean = withSeededRandom(108, () => {
        let sum = 0;
        for (let i = 0; i < n; i += 1) {
          const x = jStat.invgamma.sample(shape, scale);
          assert.ok(Number.isFinite(x) && x > 0, `expected positive finite sample, got ${x}`);
          sum += x;
        }
        return sum / n;
      });

      assertApproxEqual(sampleMean, expectedMean, tol);
    });
  });

  describe('instance and data-bound forms', () => {
    const shape = 3;
    const scale = 2;
    const vec = [0.25, 0.5, 1, 2];
    const mat = [[0.25, 0.5], [1, 2]];
    const pVec = [0.1, 0.5, 0.9];
    const pMat = [[0.1, 0.25], [0.75, 0.9]];

    test('constructs with and without new and matches static scalars and defined moments', () => {
      const d1 = jStat.invgamma(shape, scale);
      const d2 = new jStat.invgamma(shape, scale);

      assert.ok(d1 instanceof jStat.invgamma);
      assert.ok(d2 instanceof jStat.invgamma);

      for (const x of [-1, 0, ...vec]) {
        assert.equal(typeof d1.pdf(x), 'number');
        assertApproxEqual(d1.pdf(x), jStat.invgamma.pdf(x, shape, scale), 0);
        assertApproxEqual(d2.pdf(x), jStat.invgamma.pdf(x, shape, scale), 0);

        assert.equal(typeof d1.logpdf(x), 'number');
        assertApproxEqual(d1.logpdf(x), jStat.invgamma.logpdf(x, shape, scale), 0);
        assertApproxEqual(d2.logpdf(x), jStat.invgamma.logpdf(x, shape, scale), 0);

        assert.equal(typeof d1.cdf(x), 'number');
        assertApproxEqual(d1.cdf(x), jStat.invgamma.cdf(x, shape, scale), 0);
        assertApproxEqual(d2.cdf(x), jStat.invgamma.cdf(x, shape, scale), 0);

        assert.equal(typeof d1.sf(x), 'number');
        assertApproxEqual(d1.sf(x), jStat.invgamma.sf(x, shape, scale), 0);
        assertApproxEqual(d2.sf(x), jStat.invgamma.sf(x, shape, scale), 0);
      }

      for (const p of pVec) {
        assert.equal(typeof d1.inv(p), 'number');
        assertApproxEqual(d1.inv(p), jStat.invgamma.inv(p, shape, scale), 0);
        assertApproxEqual(d2.inv(p), jStat.invgamma.inv(p, shape, scale), 0);
      }

      for (const method of ['mean', 'mode', 'variance']) {
        assert.equal(d1[method](), jStat.invgamma[method](shape, scale));
        assert.equal(d2[method](), jStat.invgamma[method](shape, scale));
      }

      assert.equal(jStat.invgamma(1, 2).mean(), undefined);
      assert.equal(new jStat.invgamma(0.5, 2).mean(), undefined);
      assert.equal(jStat.invgamma(2, 4).variance(), undefined);
    });

    test('maps pdf, logpdf, cdf, sf, and inv over vectors and matrices returning jStat instances', () => {
      const d1 = jStat.invgamma(shape, scale);
      const d2 = new jStat.invgamma(shape, scale);

      const pdfVecRes = d1.pdf(vec);
      const pdfMatRes = d2.pdf(mat);
      assert.ok(pdfVecRes instanceof jStat);
      assert.ok(pdfMatRes instanceof jStat);
      assertApproxDeepEqual(pdfVecRes.toArray(), vec.map((x) => jStat.invgamma.pdf(x, shape, scale)), 1e-12);
      assertApproxDeepEqual(
        pdfMatRes.toArray(),
        mat.map((row) => row.map((x) => jStat.invgamma.pdf(x, shape, scale))),
        1e-12
      );

      const logpdfVecRes = d1.logpdf(vec);
      const logpdfMatRes = d2.logpdf(mat);
      assert.ok(logpdfVecRes instanceof jStat);
      assert.ok(logpdfMatRes instanceof jStat);
      assertApproxDeepEqual(
        logpdfVecRes.toArray(),
        vec.map((x) => jStat.invgamma.logpdf(x, shape, scale)),
        1e-12
      );
      assertApproxDeepEqual(
        logpdfMatRes.toArray(),
        mat.map((row) => row.map((x) => jStat.invgamma.logpdf(x, shape, scale))),
        1e-12
      );

      const cdfVecRes = d1.cdf(vec);
      const cdfMatRes = d2.cdf(mat);
      assert.ok(cdfVecRes instanceof jStat);
      assert.ok(cdfMatRes instanceof jStat);
      assertApproxDeepEqual(cdfVecRes.toArray(), vec.map((x) => jStat.invgamma.cdf(x, shape, scale)), 1e-12);
      assertApproxDeepEqual(
        cdfMatRes.toArray(),
        mat.map((row) => row.map((x) => jStat.invgamma.cdf(x, shape, scale))),
        1e-12
      );

      const sfVecRes = d1.sf(vec);
      const sfMatRes = d2.sf(mat);
      assert.ok(sfVecRes instanceof jStat);
      assert.ok(sfMatRes instanceof jStat);
      assertApproxDeepEqual(sfVecRes.toArray(), vec.map((x) => jStat.invgamma.sf(x, shape, scale)), 1e-12);
      assertApproxDeepEqual(
        sfMatRes.toArray(),
        mat.map((row) => row.map((x) => jStat.invgamma.sf(x, shape, scale))),
        1e-12
      );

      const invVecRes = d1.inv(pVec);
      const invMatRes = d2.inv(pMat);
      assert.ok(invVecRes instanceof jStat);
      assert.ok(invMatRes instanceof jStat);
      assertApproxDeepEqual(invVecRes.toArray(), pVec.map((p) => jStat.invgamma.inv(p, shape, scale)), 1e-12);
      assertApproxDeepEqual(
        invMatRes.toArray(),
        pMat.map((row) => row.map((p) => jStat.invgamma.inv(p, shape, scale))),
        1e-12
      );
    });

    test('uses bound jStat data when x is omitted and preserves explicit 0 override', () => {
      const boundVec = jStat(vec).invgamma(shape, scale);
      const boundMat = jStat(mat).invgamma(shape, scale);
      const boundProbVec = jStat(pVec).invgamma(shape, scale);
      const boundProbMat = jStat(pMat).invgamma(shape, scale);

      const cdfVec = boundVec.cdf();
      const cdfMat = boundMat.cdf();
      assert.ok(cdfVec instanceof jStat);
      assert.ok(cdfMat instanceof jStat);
      assertApproxDeepEqual(cdfVec.toArray(), vec.map((x) => jStat.invgamma.cdf(x, shape, scale)), 1e-12);
      assertApproxDeepEqual(
        cdfMat.toArray(),
        mat.map((row) => row.map((x) => jStat.invgamma.cdf(x, shape, scale))),
        1e-12
      );

      const pdfVec = boundVec.pdf();
      const pdfMat = boundMat.pdf();
      assert.ok(pdfVec instanceof jStat);
      assert.ok(pdfMat instanceof jStat);
      assertApproxDeepEqual(pdfVec.toArray(), vec.map((x) => jStat.invgamma.pdf(x, shape, scale)), 1e-12);
      assertApproxDeepEqual(
        pdfMat.toArray(),
        mat.map((row) => row.map((x) => jStat.invgamma.pdf(x, shape, scale))),
        1e-12
      );

      const logpdfVec = boundVec.logpdf();
      const logpdfMat = boundMat.logpdf();
      assert.ok(logpdfVec instanceof jStat);
      assert.ok(logpdfMat instanceof jStat);
      assertApproxDeepEqual(
        logpdfVec.toArray(),
        vec.map((x) => jStat.invgamma.logpdf(x, shape, scale)),
        1e-12
      );
      assertApproxDeepEqual(
        logpdfMat.toArray(),
        mat.map((row) => row.map((x) => jStat.invgamma.logpdf(x, shape, scale))),
        1e-12
      );

      const sfVec = boundVec.sf();
      const sfMat = boundMat.sf();
      assert.ok(sfVec instanceof jStat);
      assert.ok(sfMat instanceof jStat);
      assertApproxDeepEqual(sfVec.toArray(), vec.map((x) => jStat.invgamma.sf(x, shape, scale)), 1e-12);
      assertApproxDeepEqual(
        sfMat.toArray(),
        mat.map((row) => row.map((x) => jStat.invgamma.sf(x, shape, scale))),
        1e-12
      );

      const invVec = boundProbVec.inv();
      const invMat = boundProbMat.inv();
      assert.ok(invVec instanceof jStat);
      assert.ok(invMat instanceof jStat);
      assertApproxDeepEqual(invVec.toArray(), pVec.map((p) => jStat.invgamma.inv(p, shape, scale)), 1e-12);
      assertApproxDeepEqual(
        invMat.toArray(),
        pMat.map((row) => row.map((p) => jStat.invgamma.inv(p, shape, scale))),
        1e-12
      );

      assert.equal(typeof boundVec.cdf(0), 'number');
      assert.equal(boundVec.cdf(0), 0);
      assert.equal(typeof boundVec.sf(0), 'number');
      assert.equal(boundVec.sf(0), jStat.invgamma.sf(0, shape, scale));
      assert.equal(typeof boundVec.pdf(0), 'number');
      assert.equal(boundVec.pdf(0), 0);
      assert.equal(typeof boundVec.logpdf(0), 'number');
      assert.equal(boundVec.logpdf(0), jStat.invgamma.logpdf(0, shape, scale));
    });

    test('samples scalar numbers and fills vectors and matrices in place', () => {
      const d1 = jStat.invgamma(shape, scale);
      const d2 = new jStat.invgamma(shape, scale);

      const scalar = withSeededRandom(319, () => d1.sample());
      assert.equal(typeof scalar, 'number');
      assert.ok(Number.isFinite(scalar) && scalar > 0);

      const expectedVec = withSeededRandom(320, () => [d1.sample(), d1.sample(), d1.sample()]);
      const vecBuf = [0, 0, 0];
      const vecRet = withSeededRandom(320, () => d2.sample(vecBuf));
      assert.equal(vecRet, vecBuf);
      assert.deepEqual(vecBuf, expectedVec);

      const expectedMat = withSeededRandom(321, () => [
        [d1.sample(), d1.sample()],
        [d1.sample(), d1.sample()],
      ]);
      const matBuf = [[0, 0], [0, 0]];
      const matRet = withSeededRandom(321, () => d2.sample(matBuf));
      assert.equal(matRet, matBuf);
      assert.deepEqual(matBuf, expectedMat);
    });
  });
});
