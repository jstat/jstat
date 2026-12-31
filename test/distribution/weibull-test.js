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

describe('jStat.weibull', () => {
  describe('static pdf', () => {
    test('matches closed-form pdf values, invalid parameters, and x = 0 shape branches', () => {
      // Closed form (scale-first parameter order: weibull(scale, shape)):
      // f(x; lambda, k) = (k / lambda) * (x / lambda)^(k - 1) * exp(-(x / lambda)^k)
      const tol = 1e-7;
      const { pdf } = jStat.weibull;

      assertApproxEqual(pdf(1, 1, 1), Math.exp(-1), tol);
      assertApproxEqual(pdf(3, 1, 1), Math.exp(-3), tol);

      // Scale parameter
      assertApproxEqual(pdf(1, 2, 1), 0.5 * Math.exp(-0.5), tol);
      assertApproxEqual(pdf(1, 10, 1), 0.1 * Math.exp(-0.1), tol);

      // Shape parameter
      assertApproxEqual(pdf(1, 1, 4), 4 * Math.exp(-1), tol);
      assertApproxEqual(pdf(2, 1, 2), 4 * Math.exp(-4), tol);

      // Outside support or negative parameters return 0
      assert.equal(pdf(-1, 1, 1), 0);
      assert.equal(pdf(1, -1, 1), 0);
      assert.equal(pdf(1, 1, -1), 0);

      // x = 0 branches: shape < 1 -> Infinity, shape === 1 -> 1 / scale, shape > 1 -> 0
      assert.equal(pdf(0, 2, 0.5), Infinity);
      assertApproxEqual(pdf(0, 2, 1), 0.5, 1e-12);
      assert.equal(pdf(0, 2, 2), 0);
    });
  });

  describe('static cdf', () => {
    test('matches closed-form cdf values and support boundaries', () => {
      // Closed form: F(x; lambda, k) = 1 - exp(-(x / lambda)^k) for x >= 0, 0 for x < 0
      const tol = 1e-7;
      const { cdf } = jStat.weibull;

      assertApproxEqual(cdf(1, 1, 1), 1 - Math.exp(-1), tol);
      assertApproxEqual(cdf(2, 1, 1), 1 - Math.exp(-2), tol);
      assertApproxEqual(cdf(1, 2, 1), 1 - Math.exp(-0.5), tol);
      assertApproxEqual(cdf(2, 1, 2), 1 - Math.exp(-4), tol);

      assert.equal(cdf(-1, 2, 1.5), 0);
      assert.equal(cdf(0, 2, 1.5), 0);
    });

    test('is monotone non-decreasing across [-1, 8] and strictly increasing for x > 0', () => {
      const grid = [-1, 0, 0.25, 0.5, 1, 2, 4, 8];
      for (const params of [[2, 1.5], [1, 0.5]]) {
        let prev = -1;
        for (const x of grid) {
          const val = jStat.weibull.cdf(x, ...params);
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
    test('is cancellation-free, preserves scale-first order, complements cdf, and validates domain', () => {
      assert.equal(jStat.weibull.sf(-1, 2, 1.5), 1);
      assert.equal(jStat.weibull.sf(0, 2, 1.5), 1);
      assert.equal(jStat.weibull.sf(Infinity, 2, 1.5), 0);

      for (const [scale, shape] of [[1, 0.5], [2, 1], [2, 1.5], [1, 2]]) {
        for (const x of [0.25, 1, 2, 4]) {
          assertApproxEqual(
            jStat.weibull.cdf(x, scale, shape) + jStat.weibull.sf(x, scale, shape),
            1,
            1e-12
          );
        }
      }

      assert.notEqual(jStat.weibull.sf(2, 2, 1), jStat.weibull.sf(2, 1, 2));
      assert.equal(1 - jStat.weibull.cdf(10, 1, 2), 0);
      assertRelativeEqual(jStat.weibull.sf(10, 1, 2), Math.exp(-100), 1e-12);
      assertRelativeEqual(jStat.weibull.sf(1e200, 1e-200, 0.001), 0.08111507678432228, 1e-12);

      assert.ok(Number.isNaN(jStat.weibull.sf(1, 0, 1.5)));
      assert.ok(Number.isNaN(jStat.weibull.sf(1, 2, -1)));
      assert.ok(Number.isNaN(jStat.weibull.sf(NaN, 2, 1.5)));
      assert.ok(Number.isNaN(jStat.weibull.sf(-1, 0, 1.5)));
    });
  });

  describe('static logpdf', () => {
    test('handles extreme tails, poles, scale-first order, +Infinity, and invalid parameters', () => {
      assert.equal(jStat.weibull.logpdf(-1, 2, 1.5), -Infinity);
      assert.equal(jStat.weibull.logpdf(0, 2, 0.5), Infinity);
      assert.equal(Object.is(jStat.weibull.logpdf(0, 1, 1), 0), true);
      assertApproxEqual(jStat.weibull.logpdf(0, 2, 1), -Math.log(2), 1e-12);
      assert.equal(jStat.weibull.logpdf(0, 2, 2), -Infinity);
      assert.equal(jStat.weibull.logpdf(Infinity, 2, 2), -Infinity);

      for (const [scale, shape] of [[1, 0.5], [2, 1], [2, 1.5], [1, 2]]) {
        for (const x of [0.25, 1, 2, 4]) {
          assertRelativeEqual(
            Math.exp(jStat.weibull.logpdf(x, scale, shape)),
            jStat.weibull.pdf(x, scale, shape),
            1e-12
          );
        }
      }

      assert.notEqual(jStat.weibull.logpdf(2, 2, 1), jStat.weibull.logpdf(2, 1, 2));
      assert.equal(jStat.weibull.pdf(100, 1, 2), 0);
      assertApproxEqual(jStat.weibull.logpdf(100, 1, 2), -9994.701682633451, 1e-9);
      assertApproxEqual(
        jStat.weibull.logpdf(1e-200, 1e200, 0.001),
        196.6 * Math.LN10 - Math.pow(10, -0.4),
        1e-11
      );

      assert.ok(Number.isNaN(jStat.weibull.logpdf(1, 0, 1.5)));
      assert.ok(Number.isNaN(jStat.weibull.logpdf(1, 2, -1)));
      assert.ok(Number.isNaN(jStat.weibull.logpdf(NaN, 2, 1.5)));
      assert.ok(Number.isNaN(jStat.weibull.logpdf(Infinity, 0, 1.5)));
    });
  });

  describe('static inv', () => {
    test('matches closed-form quantiles', () => {
      // Closed form: F^{-1}(p; lambda, k) = lambda * (-ln(1 - p))^(1 / k)
      assertApproxEqual(jStat.weibull.inv(0, 2, 1.5), 0, 0);
      assertApproxEqual(jStat.weibull.inv(0.5, 2, 1.5), 2 * Math.pow(Math.log(2), 1 / 1.5), 1e-12);
      assertApproxEqual(jStat.weibull.inv(1 - Math.exp(-4), 1, 2), 2, 1e-12);
    });

    test('round-trips cdf(inv(p)) close to p', () => {
      for (const [scale, shape] of [[2, 1.5], [1.5, 0.5]]) {
        for (const p of ROUND_TRIP_PROBS) {
          const x = jStat.weibull.inv(p, scale, shape);
          assertApproxEqual(jStat.weibull.cdf(x, scale, shape), p, 1e-7);
        }
      }
    });
  });

  describe('static moments', () => {
    test('matches exact closed forms for mean, median, mode, and variance', () => {
      const tol = 1e-7;

      // Closed form mean: scale * Gamma(1 + 1 / shape)
      // Gamma(2) = 1, Gamma(3/2) = sqrt(pi) / 2
      assertApproxEqual(jStat.weibull.mean(1, 1), 1, tol);
      assertApproxEqual(jStat.weibull.mean(2, 1), 2, tol);
      assertApproxEqual(jStat.weibull.mean(1, 2), Math.sqrt(Math.PI) / 2, tol);

      // Closed form median: scale * (ln 2)^(1 / shape)
      assertApproxEqual(jStat.weibull.median(1, 1), Math.log(2), tol);
      assertApproxEqual(jStat.weibull.median(1, 2), Math.sqrt(Math.log(2)), tol);
      assertApproxEqual(jStat.weibull.median(2, 1), 2 * Math.log(2), tol);

      // Closed form mode: 0 for shape <= 1, scale * ((shape - 1) / shape)^(1 / shape) for shape > 1
      assert.equal(jStat.weibull.mode(2, 0.5), 0);
      assert.equal(jStat.weibull.mode(1, 1), 0);
      assertApproxEqual(jStat.weibull.mode(1, 2), Math.sqrt(0.5), tol);
      assertApproxEqual(jStat.weibull.mode(3, 2), 3 * Math.sqrt(0.5), tol);

      // Closed form variance: scale^2 * (Gamma(1 + 2 / shape) - Gamma(1 + 1 / shape)^2)
      // shape = 1: Gamma(3) - Gamma(2)^2 = 2 - 1 = 1
      // shape = 2: Gamma(2) - Gamma(3/2)^2 = 1 - pi / 4
      assertApproxEqual(jStat.weibull.variance(1, 1), 1, tol);
      assertApproxEqual(jStat.weibull.variance(1, 2), 1 - Math.PI / 4, tol);
      assertApproxEqual(jStat.weibull.variance(3, 2), 9 * (1 - Math.PI / 4), tol);
    });
  });

  describe('static sample', () => {
    test('is repeatable for a fixed seed and differs across seeds', () => {
      const drawBatch = () => Array.from({ length: 8 }, () => jStat.weibull.sample(2, 2));
      const first = withSeededRandom(111, drawBatch);
      const second = withSeededRandom(111, drawBatch);
      const other = withSeededRandom(211, drawBatch);

      assert.deepEqual(first, second);
      assert.notDeepEqual(first, other);
    });

    test('produces non-negative draws matching theoretical mean within 5 CLT SEs', () => {
      const n = 10000;
      const scale = 2;
      const shape = 2;
      // Closed form for scale = 2, shape = 2: mean = 2 * sqrt(pi)/2 = sqrt(pi), var = 4 * (1 - pi/4)
      const expectedMean = Math.sqrt(Math.PI);
      const expectedVariance = 4 * (1 - Math.PI / 4);
      // 5 * SE(sample mean) = 5 * sqrt(variance / n); P(|Z| > 5) < 6e-7
      const tol = 5 * Math.sqrt(expectedVariance / n);

      const sampleMean = withSeededRandom(111, () => {
        let sum = 0;
        for (let i = 0; i < n; i += 1) {
          const x = jStat.weibull.sample(scale, shape);
          assert.ok(Number.isFinite(x) && x >= 0, `expected non-negative finite sample, got ${x}`);
          sum += x;
        }
        return sum / n;
      });

      assertApproxEqual(sampleMean, expectedMean, tol);
    });
  });

  describe('instance and data-bound forms', () => {
    const scale = 2;
    const shape = 1.5;
    const vec = [0.5, 1, 2, 4];
    const mat = [[0.5, 1], [2, 4]];
    const pVec = [0.1, 0.5, 0.9];
    const pMat = [[0.1, 0.25], [0.75, 0.9]];

    test('constructs with and without new and matches static scalars and moments', () => {
      const d1 = jStat.weibull(scale, shape);
      const d2 = new jStat.weibull(scale, shape);

      assert.ok(d1 instanceof jStat.weibull);
      assert.ok(d2 instanceof jStat.weibull);

      for (const x of [-1, 0, ...vec]) {
        assert.equal(typeof d1.pdf(x), 'number');
        assertApproxEqual(d1.pdf(x), jStat.weibull.pdf(x, scale, shape), 0);
        assertApproxEqual(d2.pdf(x), jStat.weibull.pdf(x, scale, shape), 0);

        assert.equal(typeof d1.logpdf(x), 'number');
        assertApproxEqual(d1.logpdf(x), jStat.weibull.logpdf(x, scale, shape), 0);
        assertApproxEqual(d2.logpdf(x), jStat.weibull.logpdf(x, scale, shape), 0);

        assert.equal(typeof d1.cdf(x), 'number');
        assertApproxEqual(d1.cdf(x), jStat.weibull.cdf(x, scale, shape), 0);
        assertApproxEqual(d2.cdf(x), jStat.weibull.cdf(x, scale, shape), 0);

        assert.equal(typeof d1.sf(x), 'number');
        assertApproxEqual(d1.sf(x), jStat.weibull.sf(x, scale, shape), 0);
        assertApproxEqual(d2.sf(x), jStat.weibull.sf(x, scale, shape), 0);
      }

      for (const p of pVec) {
        assert.equal(typeof d1.inv(p), 'number');
        assertApproxEqual(d1.inv(p), jStat.weibull.inv(p, scale, shape), 0);
        assertApproxEqual(d2.inv(p), jStat.weibull.inv(p, scale, shape), 0);
      }

      for (const method of ['mean', 'median', 'mode', 'variance']) {
        assert.equal(d1[method](), jStat.weibull[method](scale, shape));
        assert.equal(d2[method](), jStat.weibull[method](scale, shape));
      }
    });

    test('maps pdf, logpdf, cdf, sf, and inv over vectors and matrices returning jStat instances', () => {
      const d1 = jStat.weibull(scale, shape);
      const d2 = new jStat.weibull(scale, shape);

      const pdfVecRes = d1.pdf(vec);
      const pdfMatRes = d2.pdf(mat);
      assert.ok(pdfVecRes instanceof jStat);
      assert.ok(pdfMatRes instanceof jStat);
      assertApproxDeepEqual(pdfVecRes.toArray(), vec.map((x) => jStat.weibull.pdf(x, scale, shape)), 1e-12);
      assertApproxDeepEqual(
        pdfMatRes.toArray(),
        mat.map((row) => row.map((x) => jStat.weibull.pdf(x, scale, shape))),
        1e-12
      );

      const logpdfVecRes = d1.logpdf(vec);
      const logpdfMatRes = d2.logpdf(mat);
      assert.ok(logpdfVecRes instanceof jStat);
      assert.ok(logpdfMatRes instanceof jStat);
      assertApproxDeepEqual(
        logpdfVecRes.toArray(),
        vec.map((x) => jStat.weibull.logpdf(x, scale, shape)),
        1e-12
      );
      assertApproxDeepEqual(
        logpdfMatRes.toArray(),
        mat.map((row) => row.map((x) => jStat.weibull.logpdf(x, scale, shape))),
        1e-12
      );

      const cdfVecRes = d1.cdf(vec);
      const cdfMatRes = d2.cdf(mat);
      assert.ok(cdfVecRes instanceof jStat);
      assert.ok(cdfMatRes instanceof jStat);
      assertApproxDeepEqual(cdfVecRes.toArray(), vec.map((x) => jStat.weibull.cdf(x, scale, shape)), 1e-12);
      assertApproxDeepEqual(
        cdfMatRes.toArray(),
        mat.map((row) => row.map((x) => jStat.weibull.cdf(x, scale, shape))),
        1e-12
      );

      const sfVecRes = d1.sf(vec);
      const sfMatRes = d2.sf(mat);
      assert.ok(sfVecRes instanceof jStat);
      assert.ok(sfMatRes instanceof jStat);
      assertApproxDeepEqual(sfVecRes.toArray(), vec.map((x) => jStat.weibull.sf(x, scale, shape)), 1e-12);
      assertApproxDeepEqual(
        sfMatRes.toArray(),
        mat.map((row) => row.map((x) => jStat.weibull.sf(x, scale, shape))),
        1e-12
      );

      const invVecRes = d1.inv(pVec);
      const invMatRes = d2.inv(pMat);
      assert.ok(invVecRes instanceof jStat);
      assert.ok(invMatRes instanceof jStat);
      assertApproxDeepEqual(invVecRes.toArray(), pVec.map((p) => jStat.weibull.inv(p, scale, shape)), 1e-12);
      assertApproxDeepEqual(
        invMatRes.toArray(),
        pMat.map((row) => row.map((p) => jStat.weibull.inv(p, scale, shape))),
        1e-12
      );
    });

    test('uses bound jStat data when x is omitted and preserves explicit 0 override', () => {
      const boundVec = jStat(vec).weibull(scale, shape);
      const boundMat = jStat(mat).weibull(scale, shape);
      const boundProbVec = jStat(pVec).weibull(scale, shape);
      const boundProbMat = jStat(pMat).weibull(scale, shape);

      const cdfVec = boundVec.cdf();
      const cdfMat = boundMat.cdf();
      assert.ok(cdfVec instanceof jStat);
      assert.ok(cdfMat instanceof jStat);
      assertApproxDeepEqual(cdfVec.toArray(), vec.map((x) => jStat.weibull.cdf(x, scale, shape)), 1e-12);
      assertApproxDeepEqual(
        cdfMat.toArray(),
        mat.map((row) => row.map((x) => jStat.weibull.cdf(x, scale, shape))),
        1e-12
      );

      const pdfVec = boundVec.pdf();
      const pdfMat = boundMat.pdf();
      assert.ok(pdfVec instanceof jStat);
      assert.ok(pdfMat instanceof jStat);
      assertApproxDeepEqual(pdfVec.toArray(), vec.map((x) => jStat.weibull.pdf(x, scale, shape)), 1e-12);
      assertApproxDeepEqual(
        pdfMat.toArray(),
        mat.map((row) => row.map((x) => jStat.weibull.pdf(x, scale, shape))),
        1e-12
      );

      const logpdfVec = boundVec.logpdf();
      const logpdfMat = boundMat.logpdf();
      assert.ok(logpdfVec instanceof jStat);
      assert.ok(logpdfMat instanceof jStat);
      assertApproxDeepEqual(
        logpdfVec.toArray(),
        vec.map((x) => jStat.weibull.logpdf(x, scale, shape)),
        1e-12
      );
      assertApproxDeepEqual(
        logpdfMat.toArray(),
        mat.map((row) => row.map((x) => jStat.weibull.logpdf(x, scale, shape))),
        1e-12
      );

      const sfVec = boundVec.sf();
      const sfMat = boundMat.sf();
      assert.ok(sfVec instanceof jStat);
      assert.ok(sfMat instanceof jStat);
      assertApproxDeepEqual(sfVec.toArray(), vec.map((x) => jStat.weibull.sf(x, scale, shape)), 1e-12);
      assertApproxDeepEqual(
        sfMat.toArray(),
        mat.map((row) => row.map((x) => jStat.weibull.sf(x, scale, shape))),
        1e-12
      );

      const invVec = boundProbVec.inv();
      const invMat = boundProbMat.inv();
      assert.ok(invVec instanceof jStat);
      assert.ok(invMat instanceof jStat);
      assertApproxDeepEqual(invVec.toArray(), pVec.map((p) => jStat.weibull.inv(p, scale, shape)), 1e-12);
      assertApproxDeepEqual(
        invMat.toArray(),
        pMat.map((row) => row.map((p) => jStat.weibull.inv(p, scale, shape))),
        1e-12
      );

      assert.equal(typeof boundVec.cdf(0), 'number');
      assert.equal(boundVec.cdf(0), 0);
      assert.equal(typeof boundVec.sf(0), 'number');
      assert.equal(boundVec.sf(0), jStat.weibull.sf(0, scale, shape));
      assert.equal(typeof boundVec.pdf(0), 'number');
      assert.equal(boundVec.pdf(0), 0);
      assert.equal(typeof boundVec.logpdf(0), 'number');
      assert.equal(boundVec.logpdf(0), jStat.weibull.logpdf(0, scale, shape));
    });

    test('samples scalar numbers and fills vectors and matrices in place', () => {
      const d1 = jStat.weibull(scale, shape);
      const d2 = new jStat.weibull(scale, shape);

      const scalar = withSeededRandom(328, () => d1.sample());
      assert.equal(typeof scalar, 'number');
      assert.ok(Number.isFinite(scalar) && scalar >= 0);

      const expectedVec = withSeededRandom(329, () => [d1.sample(), d1.sample(), d1.sample()]);
      const vecBuf = [0, 0, 0];
      const vecRet = withSeededRandom(329, () => d2.sample(vecBuf));
      assert.equal(vecRet, vecBuf);
      assert.deepEqual(vecBuf, expectedVec);

      const expectedMat = withSeededRandom(330, () => [
        [d1.sample(), d1.sample()],
        [d1.sample(), d1.sample()],
      ]);
      const matBuf = [[0, 0], [0, 0]];
      const matRet = withSeededRandom(330, () => d2.sample(matBuf));
      assert.equal(matRet, matBuf);
      assert.deepEqual(matBuf, expectedMat);
    });
  });
});
