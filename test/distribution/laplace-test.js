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

describe('jStat.laplace', () => {
  describe('static pdf', () => {
    test('matches closed-form pdf values, invalid scale handling, and tail decay', () => {
      // Closed form: f(x; mu, b) = exp(-|x - mu| / b) / (2 * b) for b > 0, else 0
      const tol = 1e-7;
      const { pdf } = jStat.laplace;

      assertApproxEqual(pdf(0, 0, 1), 0.5, tol);
      assertApproxEqual(pdf(2, 0, 1), 0.5 * Math.exp(-2), tol);

      // Location parameter
      assertApproxEqual(pdf(0, 1, 1), 0.5 * Math.exp(-1), tol);
      assertApproxEqual(pdf(0, 3, 1), 0.5 * Math.exp(-3), tol);
      assertApproxEqual(pdf(0, -3, 1), 0.5 * Math.exp(-3), tol);

      // Scale parameter
      assertApproxEqual(pdf(0, 0, 5), 0.1, tol);

      // Zero for invalid non-positive scale
      assert.equal(pdf(0, 0, 0), 0);
      assert.equal(pdf(0, 0, -3), 0);

      // Large parameters
      assertApproxEqual(pdf(0, 400, 500), 0.001 * Math.exp(-0.8), tol);

      // Tail limits on full real-line support (-Infinity, Infinity)
      assert.equal(pdf(-Infinity, 0, 1), 0);
      assert.equal(pdf(Infinity, 0, 1), 0);
    });
  });

  describe('static cdf', () => {
    test('matches closed-form cdf values, invalid scale handling, and tail limits', () => {
      // Closed form: F(x; mu, b) = 0.5 * exp((x - mu)/b) for x < mu,
      //              1 - 0.5 * exp(-(x - mu)/b) for x >= mu (0 for b <= 0)
      const tol = 1e-7;
      const { cdf } = jStat.laplace;

      assertApproxEqual(cdf(0, 0, 1), 0.5, tol);
      assertApproxEqual(cdf(1, 0, 1), 1 - 0.5 * Math.exp(-1), tol);

      // Location parameter
      assertApproxEqual(cdf(0, 2, 1), 0.5 * Math.exp(-2), tol);
      assertApproxEqual(cdf(3, 2, 1), 1 - 0.5 * Math.exp(-1), tol);

      // Scale parameter
      assertApproxEqual(cdf(0, 0, 3), 0.5, tol);
      assertApproxEqual(cdf(3, 0, 3), 1 - 0.5 * Math.exp(-1), tol);
      assertApproxEqual(cdf(-2, 0, 4), 0.5 * Math.exp(-0.5), tol);

      // Zero for invalid non-positive scale
      assert.equal(cdf(1, 1, 0), 0);
      assert.equal(cdf(1, 1, -2), 0);

      // Tail limits
      assert.equal(cdf(-Infinity, 0, 1), 0);
      assert.equal(cdf(Infinity, 0, 1), 1);
    });

    test('is strictly increasing across the real line and bounded in [0, 1]', () => {
      const grid = [-10, -3, -1, 0, 1, 3, 10];
      for (const params of [[0, 1], [2, 1.5]]) {
        let prev = -1;
        for (const x of grid) {
          const val = jStat.laplace.cdf(x, ...params);
          assert.ok(val >= 0 && val <= 1, `cdf(${x}) out of [0, 1]: ${val}`);
          assert.ok(val > prev, `expected strictly increasing cdf at x=${x}: ${val} <= ${prev}`);
          prev = val;
        }
      }
    });
  });

  describe('static sf', () => {
    test('evaluates cancellation-free upper tails, complements cdf, and validates domain', () => {
      assertApproxEqual(jStat.laplace.sf(0, 0, 1), 0.5, 1e-12);
      for (const [mu, b] of [[0, 1], [2, 1.5]]) {
        for (const x of [-5, 0, 2, 7]) {
          assertApproxEqual(jStat.laplace.cdf(x, mu, b) + jStat.laplace.sf(x, mu, b), 1, 1e-12);
        }
      }

      assert.equal(1 - jStat.laplace.cdf(100, 0, 1), 0);
      assertRelativeEqual(jStat.laplace.sf(100, 0, 1), 0.5 * Math.exp(-100), 1e-12);
      assertApproxEqual(jStat.laplace.sf(-2, 0, 4), 1 - 0.5 * Math.exp(-0.5), 1e-12);
      assertRelativeEqual(jStat.laplace.sf(1e308, -1e308, 1e308), 0.5 * Math.exp(-2), 1e-12);
      assertRelativeEqual(jStat.laplace.sf(-1e308, 1e308, 1e308), 1 - 0.5 * Math.exp(-2), 1e-12);

      assert.equal(jStat.laplace.sf(1, 1, 0), 0);
      assert.equal(jStat.laplace.sf(1, 1, -2), 0);
      assert.equal(jStat.laplace.sf(-Infinity, 0, 1), 1);
      assert.equal(jStat.laplace.sf(Infinity, 0, 1), 0);
      assert.ok(Number.isNaN(jStat.laplace.sf(NaN, 0, 1)));
      assert.ok(Number.isNaN(jStat.laplace.sf(0, NaN, 1)));
      assert.ok(Number.isNaN(jStat.laplace.sf(0, 0, NaN)));
    });
  });

  describe('static logpdf', () => {
    test('evaluates direct log-density in extreme tails, large scale, and invalid params', () => {
      for (const [mu, b] of [[0, 1], [2, 1.5]]) {
        for (const x of [-5, 0, 2, 7]) {
          assertRelativeEqual(
            Math.exp(jStat.laplace.logpdf(x, mu, b)),
            jStat.laplace.pdf(x, mu, b),
            1e-12
          );
        }
      }

      assert.equal(jStat.laplace.pdf(1000, 0, 1), 0);
      assertApproxEqual(jStat.laplace.logpdf(1000, 0, 1), -Math.LN2 - 1000, 1e-12);
      assertApproxEqual(jStat.laplace.logpdf(0, 0, 1e308), -Math.LN2 - Math.log(1e308), 1e-12);
      assertApproxEqual(
        jStat.laplace.logpdf(1e308, -1e308, 1e308),
        -Math.LN2 - Math.log(1e308) - 2,
        1e-12
      );
      assertApproxEqual(
        jStat.laplace.logpdf(-1e308, 1e308, 1e308),
        -Math.LN2 - Math.log(1e308) - 2,
        1e-12
      );

      assert.equal(jStat.laplace.logpdf(0, 0, 0), -Infinity);
      assert.equal(jStat.laplace.logpdf(0, 0, -2), -Infinity);
      assert.equal(jStat.laplace.logpdf(-Infinity, 0, 1), -Infinity);
      assert.equal(jStat.laplace.logpdf(Infinity, 0, 1), -Infinity);
      assert.ok(Number.isNaN(jStat.laplace.logpdf(NaN, 0, 1)));
      assert.ok(Number.isNaN(jStat.laplace.logpdf(0, NaN, 1)));
      assert.ok(Number.isNaN(jStat.laplace.logpdf(0, 0, NaN)));
    });
  });

  describe('static inv', () => {
    test('matches PR #290 values, cancellation-free tails, endpoints, and invalid domains', () => {
      assertApproxEqual(jStat.laplace.inv(0.01, 0, 1), -3.912023005428146, 1e-12);
      assertApproxEqual(jStat.laplace.inv(0.05, 0, 1), -2.3025850929940455, 1e-12);
      assertApproxEqual(jStat.laplace.inv(0.95, -1, 2), 3.605170185988091, 1e-12);
      assertApproxEqual(jStat.laplace.inv(0.99, -1, 3), 10.736069016284438, 1e-12);

      // Cancellation-free extreme lower and upper tails
      const qLo = jStat.laplace.inv(1e-100, 0, 1);
      assert.equal(Number.isFinite(qLo), true);
      assertRelativeEqual(qLo, Math.log(2e-100), 1e-12);
      assertRelativeEqual(jStat.laplace.inv(1e-100, -2, 2.5), -2 + 2.5 * Math.log(2e-100), 1e-12);
      assert.equal(Number.isFinite(jStat.laplace.inv(Number.MIN_VALUE, 0, 1)), true);

      const pHi = 1 - 1e-15;
      const qHi = jStat.laplace.inv(pHi, 0, 1);
      assert.equal(Number.isFinite(qHi), true);
      assertRelativeEqual(qHi, -Math.log(2 * (1 - pHi)), 1e-12);
      assertRelativeEqual(jStat.laplace.sf(qHi, 0, 1), 1 - pHi, 1e-12);
      assertRelativeEqual(jStat.laplace.inv(pHi, 3, 1.5), 3 - 1.5 * Math.log(2 * (1 - pHi)), 1e-12);
      assert.equal(Number.isFinite(jStat.laplace.inv(1 - Number.EPSILON / 2, 0, 1)), true);

      // Large finite scale/location where intermediate b * z overflows but mu + b * z is finite
      const qLargeLo = jStat.laplace.inv(0.05, 1e308, 1e308);
      const qLargeHi = jStat.laplace.inv(0.95, -1e308, 1e308);
      assert.equal(Number.isFinite(qLargeLo), true);
      assert.equal(Number.isFinite(qLargeHi), true);
      assertRelativeEqual(qLargeLo, 1e308 * (1 + Math.log(0.1)), 1e-12);
      assertRelativeEqual(qLargeHi, 1e308 * (-1 - Math.log(0.1)), 1e-12);
      assertRelativeEqual(jStat.laplace.sf(qLargeLo, 1e308, 1e308), 0.95, 1e-12);
      assertRelativeEqual(jStat.laplace.sf(qLargeHi, -1e308, 1e308), 0.05, 1e-12);
      assertRelativeEqual(jStat.laplace(1e308, 1e308).inv(0.05), qLargeLo, 1e-12);
      assertRelativeEqual(jStat.laplace(-1e308, 1e308).inv(0.95), qLargeHi, 1e-12);

      // Genuine overflow still yields ±Infinity
      assert.equal(jStat.laplace.inv(0.95, 1e308, 1e308), Infinity);
      assert.equal(jStat.laplace.inv(0.05, -1e308, 1e308), -Infinity);
      assert.equal(jStat.laplace.inv(0.01, 1e308, 1e308), -Infinity);
      assert.equal(jStat.laplace.inv(0.99, -1e308, 1e308), Infinity);
      assert.equal(jStat.laplace.inv(0.9, 1e308, 5e307), Infinity);
      assert.equal(jStat.laplace.inv(0.1, -1e308, 5e307), -Infinity);

      // Exact endpoints and median
      assert.equal(jStat.laplace.inv(0, 0, 1), -Infinity);
      assert.equal(jStat.laplace.inv(-0, 0, 1), -Infinity);
      assert.equal(jStat.laplace.inv(1, 0, 1), Infinity);
      assert.equal(jStat.laplace.inv(0.5, 0, 1), 0);
      assert.equal(jStat.laplace.inv(0.5, -2.5, 3), -2.5);
      assert.equal(Object.is(jStat.laplace.inv(0.5, -0, 1), -0), true);

      // Invalid domains return NaN (including invalid params at endpoint probabilities)
      for (const args of [
        [-0.1, 0, 1],
        [1.1, 0, 1],
        [-Infinity, 0, 1],
        [Infinity, 0, 1],
        [NaN, 0, 1],
        [0.5, 0, 0],
        [0.5, 0, -0],
        [0.5, 0, -2],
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
        assert.equal(
          Number.isNaN(jStat.laplace.inv(...args)),
          true,
          `expected NaN for jStat.laplace.inv(${args.join(', ')})`
        );
      }
    });

    test('round-trips with cdf and is strictly increasing on (0, 1)', () => {
      const probs = [0.01, 0.1, 0.25, 0.5, 0.75, 0.9, 0.99];
      for (const [mu, b] of [[0, 1], [-2, 2.5], [1, 2]]) {
        let prev = -Infinity;
        for (const p of probs) {
          const q = jStat.laplace.inv(p, mu, b);
          assert.ok(q > prev, `expected strictly increasing inv at p=${p}: ${q} <= ${prev}`);
          assertApproxEqual(jStat.laplace.cdf(q, mu, b), p, 1e-12);
          prev = q;
        }
      }
    });
  });

  describe('static moments', () => {
    test('matches closed forms for mean, median, mode, and variance', () => {
      // Closed forms: mean = median = mode = mu, variance = 2 * b^2
      const locationCases = [
        [0, 2, 0],
        [1, 2, 1],
        [-5, 3, -5],
      ];
      for (const [mu, b, expected] of locationCases) {
        assert.equal(jStat.laplace.mean(mu, b), expected);
        assert.equal(jStat.laplace.median(mu, b), expected);
        assert.equal(jStat.laplace.mode(mu, b), expected);
      }

      assertApproxEqual(jStat.laplace.variance(0, 2), 8, 1e-12);
      assertApproxEqual(jStat.laplace.variance(0, 0.25), 0.125, 1e-12);
    });
  });

  describe('static sample', () => {
    test('is repeatable for a fixed seed and differs across seeds', () => {
      const drawBatch = () => Array.from({ length: 8 }, () => jStat.laplace.sample(-2, 1.5));
      const first = withSeededRandom(103, drawBatch);
      const second = withSeededRandom(103, drawBatch);
      const other = withSeededRandom(204, drawBatch);

      assert.deepEqual(first, second);
      assert.notDeepEqual(first, other);
    });

    test('matches theoretical mean within 5 CLT standard errors', () => {
      const n = 10000;
      const mu = -2;
      const b = 1.5;
      const expectedVariance = 2 * b * b;
      // 5 * SE(sample mean) = 5 * sqrt(variance / n); P(|Z| > 5) < 6e-7
      const tol = 5 * Math.sqrt(expectedVariance / n);

      const sampleMean = withSeededRandom(103, () => {
        let sum = 0;
        for (let i = 0; i < n; i += 1) {
          const x = jStat.laplace.sample(mu, b);
          assert.ok(Number.isFinite(x), `expected finite sample, got ${x}`);
          sum += x;
        }
        return sum / n;
      });

      assertApproxEqual(sampleMean, mu, tol);
    });
  });

  describe('instance and data-bound forms', () => {
    const mu = 1;
    const b = 2;
    const vec = [-3, 0, 1, 5];
    const mat = [[-3, 0], [1, 5]];
    const pVec = [0.05, 0.25, 0.5, 0.95];
    const pMat = [[0.05, 0.25], [0.5, 0.95]];

    test('constructs with and without new and matches static scalars and moments', () => {
      const d1 = jStat.laplace(mu, b);
      const d2 = new jStat.laplace(mu, b);

      assert.ok(d1 instanceof jStat.laplace);
      assert.ok(d2 instanceof jStat.laplace);

      for (const x of vec) {
        assert.equal(typeof d1.pdf(x), 'number');
        assertApproxEqual(d1.pdf(x), jStat.laplace.pdf(x, mu, b), 0);
        assertApproxEqual(d2.pdf(x), jStat.laplace.pdf(x, mu, b), 0);

        assert.equal(typeof d1.logpdf(x), 'number');
        assertApproxEqual(d1.logpdf(x), jStat.laplace.logpdf(x, mu, b), 0);
        assertApproxEqual(d2.logpdf(x), jStat.laplace.logpdf(x, mu, b), 0);

        assert.equal(typeof d1.cdf(x), 'number');
        assertApproxEqual(d1.cdf(x), jStat.laplace.cdf(x, mu, b), 0);
        assertApproxEqual(d2.cdf(x), jStat.laplace.cdf(x, mu, b), 0);

        assert.equal(typeof d1.sf(x), 'number');
        assertApproxEqual(d1.sf(x), jStat.laplace.sf(x, mu, b), 0);
        assertApproxEqual(d2.sf(x), jStat.laplace.sf(x, mu, b), 0);
      }

      for (const p of pVec) {
        assert.equal(typeof d1.inv(p), 'number');
        assertApproxEqual(d1.inv(p), jStat.laplace.inv(p, mu, b), 0);
        assertApproxEqual(d2.inv(p), jStat.laplace.inv(p, mu, b), 0);
      }

      for (const method of ['mean', 'median', 'mode', 'variance']) {
        assert.equal(d1[method](), jStat.laplace[method](mu, b));
        assert.equal(d2[method](), jStat.laplace[method](mu, b));
      }
    });

    test('maps pdf, logpdf, cdf, sf, and inv over vectors and matrices returning jStat instances', () => {
      const d1 = jStat.laplace(mu, b);
      const d2 = new jStat.laplace(mu, b);

      const pdfVecRes = d1.pdf(vec);
      const pdfMatRes = d2.pdf(mat);
      assert.ok(pdfVecRes instanceof jStat);
      assert.ok(pdfMatRes instanceof jStat);
      assertApproxDeepEqual(pdfVecRes.toArray(), vec.map((x) => jStat.laplace.pdf(x, mu, b)), 1e-12);
      assertApproxDeepEqual(
        pdfMatRes.toArray(),
        mat.map((row) => row.map((x) => jStat.laplace.pdf(x, mu, b))),
        1e-12
      );

      const logpdfVecRes = d1.logpdf(vec);
      const logpdfMatRes = d2.logpdf(mat);
      assert.ok(logpdfVecRes instanceof jStat);
      assert.ok(logpdfMatRes instanceof jStat);
      assertApproxDeepEqual(
        logpdfVecRes.toArray(),
        vec.map((x) => jStat.laplace.logpdf(x, mu, b)),
        1e-12
      );
      assertApproxDeepEqual(
        logpdfMatRes.toArray(),
        mat.map((row) => row.map((x) => jStat.laplace.logpdf(x, mu, b))),
        1e-12
      );

      const cdfVecRes = d1.cdf(vec);
      const cdfMatRes = d2.cdf(mat);
      assert.ok(cdfVecRes instanceof jStat);
      assert.ok(cdfMatRes instanceof jStat);
      assertApproxDeepEqual(cdfVecRes.toArray(), vec.map((x) => jStat.laplace.cdf(x, mu, b)), 1e-12);
      assertApproxDeepEqual(
        cdfMatRes.toArray(),
        mat.map((row) => row.map((x) => jStat.laplace.cdf(x, mu, b))),
        1e-12
      );

      const sfVecRes = d1.sf(vec);
      const sfMatRes = d2.sf(mat);
      assert.ok(sfVecRes instanceof jStat);
      assert.ok(sfMatRes instanceof jStat);
      assertApproxDeepEqual(sfVecRes.toArray(), vec.map((x) => jStat.laplace.sf(x, mu, b)), 1e-12);
      assertApproxDeepEqual(
        sfMatRes.toArray(),
        mat.map((row) => row.map((x) => jStat.laplace.sf(x, mu, b))),
        1e-12
      );

      const invVecRes = d1.inv(pVec);
      const invMatRes = d2.inv(pMat);
      assert.ok(invVecRes instanceof jStat);
      assert.ok(invMatRes instanceof jStat);
      assertApproxDeepEqual(invVecRes.toArray(), pVec.map((p) => jStat.laplace.inv(p, mu, b)), 1e-12);
      assertApproxDeepEqual(
        invMatRes.toArray(),
        pMat.map((row) => row.map((p) => jStat.laplace.inv(p, mu, b))),
        1e-12
      );
    });

    test('uses bound jStat data when x is omitted and preserves explicit 0 override', () => {
      const boundVec = jStat(vec).laplace(mu, b);
      const boundMat = jStat(mat).laplace(mu, b);

      const cdfVec = boundVec.cdf();
      const cdfMat = boundMat.cdf();
      assert.ok(cdfVec instanceof jStat);
      assert.ok(cdfMat instanceof jStat);
      assertApproxDeepEqual(cdfVec.toArray(), vec.map((x) => jStat.laplace.cdf(x, mu, b)), 1e-12);
      assertApproxDeepEqual(
        cdfMat.toArray(),
        mat.map((row) => row.map((x) => jStat.laplace.cdf(x, mu, b))),
        1e-12
      );

      const pdfVec = boundVec.pdf();
      const pdfMat = boundMat.pdf();
      assert.ok(pdfVec instanceof jStat);
      assert.ok(pdfMat instanceof jStat);
      assertApproxDeepEqual(pdfVec.toArray(), vec.map((x) => jStat.laplace.pdf(x, mu, b)), 1e-12);
      assertApproxDeepEqual(
        pdfMat.toArray(),
        mat.map((row) => row.map((x) => jStat.laplace.pdf(x, mu, b))),
        1e-12
      );

      const logpdfVec = boundVec.logpdf();
      const logpdfMat = boundMat.logpdf();
      assert.ok(logpdfVec instanceof jStat);
      assert.ok(logpdfMat instanceof jStat);
      assertApproxDeepEqual(
        logpdfVec.toArray(),
        vec.map((x) => jStat.laplace.logpdf(x, mu, b)),
        1e-12
      );
      assertApproxDeepEqual(
        logpdfMat.toArray(),
        mat.map((row) => row.map((x) => jStat.laplace.logpdf(x, mu, b))),
        1e-12
      );

      const sfVec = boundVec.sf();
      const sfMat = boundMat.sf();
      assert.ok(sfVec instanceof jStat);
      assert.ok(sfMat instanceof jStat);
      assertApproxDeepEqual(sfVec.toArray(), vec.map((x) => jStat.laplace.sf(x, mu, b)), 1e-12);
      assertApproxDeepEqual(
        sfMat.toArray(),
        mat.map((row) => row.map((x) => jStat.laplace.sf(x, mu, b))),
        1e-12
      );

      assert.equal(typeof boundVec.cdf(0), 'number');
      assertApproxEqual(boundVec.cdf(0), jStat.laplace.cdf(0, mu, b), 0);
      assert.equal(typeof boundVec.sf(0), 'number');
      assertApproxEqual(boundVec.sf(0), jStat.laplace.sf(0, mu, b), 0);
      assert.equal(typeof boundVec.pdf(0), 'number');
      assertApproxEqual(boundVec.pdf(0), jStat.laplace.pdf(0, mu, b), 0);
      assert.equal(typeof boundVec.logpdf(0), 'number');
      assertApproxEqual(boundVec.logpdf(0), jStat.laplace.logpdf(0, mu, b), 0);

      const boundProbs = jStat(pVec).laplace(mu, b);
      const boundProbMat = jStat(pMat).laplace(mu, b);
      const invVec = boundProbs.inv();
      const invMat = boundProbMat.inv();
      assert.ok(invVec instanceof jStat);
      assert.ok(invMat instanceof jStat);
      assertApproxDeepEqual(invVec.toArray(), pVec.map((p) => jStat.laplace.inv(p, mu, b)), 1e-12);
      assertApproxDeepEqual(
        invMat.toArray(),
        pMat.map((row) => row.map((p) => jStat.laplace.inv(p, mu, b))),
        1e-12
      );
      assert.equal(typeof boundProbs.inv(0), 'number');
      assert.equal(boundProbs.inv(0), -Infinity);
      assert.equal(boundProbs.inv(0), jStat.laplace.inv(0, mu, b));
    });

    test('samples scalar numbers and fills vectors and matrices in place', () => {
      const d1 = jStat.laplace(mu, b);
      const d2 = new jStat.laplace(mu, b);

      const scalar = withSeededRandom(307, () => d1.sample());
      assert.equal(typeof scalar, 'number');
      assert.ok(Number.isFinite(scalar));

      const expectedVec = withSeededRandom(308, () => [d1.sample(), d1.sample(), d1.sample()]);
      const vecBuf = [0, 0, 0];
      const vecRet = withSeededRandom(308, () => d2.sample(vecBuf));
      assert.equal(vecRet, vecBuf);
      assert.deepEqual(vecBuf, expectedVec);

      const expectedMat = withSeededRandom(309, () => [
        [d1.sample(), d1.sample()],
        [d1.sample(), d1.sample()],
      ]);
      const matBuf = [[0, 0], [0, 0]];
      const matRet = withSeededRandom(309, () => d2.sample(matBuf));
      assert.equal(matRet, matBuf);
      assert.deepEqual(matBuf, expectedMat);
    });
  });
});
