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

describe('jStat.lognormal', () => {
  describe('static pdf', () => {
    test('matches R dlnorm reference values, support boundaries, and closed forms', () => {
      // Reference: R dlnorm(c(-2, 0, 4), meanlog = 4, sdlog = 5)
      assert.equal(jStat.lognormal.pdf(-2, 4, 5), 0);
      assert.equal(jStat.lognormal.pdf(0, 4, 5), 0);
      assertApproxEqual(jStat.lognormal.pdf(4, 4, 5), 0.01739974114, 1e-7);

      // Closed form: f(x; mu, sigma) = exp(-(ln(x) - mu)^2 / (2*sigma^2)) / (x * sigma * sqrt(2*pi))
      assertApproxEqual(jStat.lognormal.pdf(1, 0, 1), 1 / Math.sqrt(2 * Math.PI), 1e-12);
      assertApproxEqual(
        jStat.lognormal.pdf(Math.E, 0, 1),
        Math.exp(-1.5) / Math.sqrt(2 * Math.PI),
        1e-12
      );
      assert.equal(jStat.lognormal.pdf(-0.5, 0, 1), 0);
      assert.equal(jStat.lognormal.pdf(0, 0, 1), 0);
    });
  });

  describe('static cdf', () => {
    test('matches R plnorm reference values, support boundaries, and closed forms', () => {
      // Reference: R plnorm(c(-2, 0, 4), meanlog = 4, sdlog = 5)
      assert.equal(jStat.lognormal.cdf(-2, 4, 5), 0);
      assert.equal(jStat.lognormal.cdf(0, 4, 5), 0);
      assertApproxEqual(jStat.lognormal.cdf(4, 4, 5), 0.3005772067, 1e-7);

      // Closed form: F(1; 0, 1) = Phi(0) = 0.5; F(e; 0, 1) = Phi(1) (R pnorm(1))
      assertApproxEqual(jStat.lognormal.cdf(1, 0, 1), 0.5, 1e-12);
      assertApproxEqual(jStat.lognormal.cdf(Math.E, 0, 1), 0.8413447460685429, 1e-7);
      assert.equal(jStat.lognormal.cdf(-0.5, 0, 1), 0);
      assert.equal(jStat.lognormal.cdf(0, 0, 1), 0);
    });

    test('is monotone non-decreasing across [-1, 20] and strictly increasing for x > 0', () => {
      const grid = [-1, 0, 0.1, 0.5, 1, 2, 5, 20];
      for (const params of [[0, 1], [0.5, 0.4]]) {
        let prev = -1;
        for (const x of grid) {
          const val = jStat.lognormal.cdf(x, ...params);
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
    test('evaluates cancellation-free upper tails, support boundaries, and validates domain', () => {
      assert.equal(jStat.lognormal.sf(-1, 0, 1), 1);
      assert.equal(jStat.lognormal.sf(0, 0, 1), 1);
      assert.equal(jStat.lognormal.sf(Infinity, 0, 1), 0);

      for (const [mu, sigma] of [[0, 1], [0.5, 0.4]]) {
        for (const x of [0.25, 1, 2, 5]) {
          assertApproxEqual(
            jStat.lognormal.cdf(x, mu, sigma) + jStat.lognormal.sf(x, mu, sigma),
            1,
            1e-12
          );
        }
      }

      assert.equal(1 - jStat.lognormal.cdf(Math.exp(25), 0, 1), 0);
      assertRelativeEqual(jStat.lognormal.sf(Math.exp(25), 0, 1), 3.056696706382561e-138, 1e-12);

      assert.ok(Number.isNaN(jStat.lognormal.sf(1, 0, 0)));
      assert.ok(Number.isNaN(jStat.lognormal.sf(1, 0, -1)));
      assert.ok(Number.isNaN(jStat.lognormal.sf(NaN, 0, 1)));
      assert.ok(Number.isNaN(jStat.lognormal.sf(1, NaN, 1)));
    });
  });

  describe('static logpdf', () => {
    test('evaluates direct log-density in extreme tails, boundaries, and invalid params', () => {
      assert.equal(jStat.lognormal.logpdf(-1, 0, 1), -Infinity);
      assert.equal(jStat.lognormal.logpdf(0, 0, 1), -Infinity);
      assert.equal(jStat.lognormal.logpdf(Infinity, 0, 1), -Infinity);

      for (const [mu, sigma] of [[0, 1], [0.5, 0.4]]) {
        for (const x of [0.25, 1, 2, 5]) {
          assertRelativeEqual(
            Math.exp(jStat.lognormal.logpdf(x, mu, sigma)),
            jStat.lognormal.pdf(x, mu, sigma),
            1e-12
          );
        }
      }

      assert.equal(jStat.lognormal.pdf(Math.exp(100), 0, 1), 0);
      assertApproxEqual(jStat.lognormal.logpdf(Math.exp(100), 0, 1), -5100.918938533205, 1e-10);

      assert.ok(Number.isNaN(jStat.lognormal.logpdf(1, 0, 0)));
      assert.ok(Number.isNaN(jStat.lognormal.logpdf(1, 0, -1)));
      assert.ok(Number.isNaN(jStat.lognormal.logpdf(NaN, 0, 1)));
      assert.ok(Number.isNaN(jStat.lognormal.logpdf(1, NaN, 1)));
    });
  });

  describe('static inv', () => {
    test('matches closed-form and R reference quantiles', () => {
      // Closed form: F^{-1}(0.5; mu, sigma) = exp(mu)
      assertApproxEqual(jStat.lognormal.inv(0.5, 0.5, 0.4), Math.exp(0.5), 1e-12);
      // Closed form: F^{-1}(Phi(1); 0, 1) = e
      assertApproxEqual(jStat.lognormal.inv(0.8413447460685429, 0, 1), Math.E, 1e-7);
      // Reference: R qlnorm(0.3005772067, 4, 5) = 4
      assertApproxEqual(jStat.lognormal.inv(0.3005772067, 4, 5), 4, 1e-5);
    });

    test('round-trips cdf(inv(p)) close to p', () => {
      for (const [mu, sigma] of [[0, 1], [0.5, 0.4]]) {
        for (const p of ROUND_TRIP_PROBS) {
          const x = jStat.lognormal.inv(p, mu, sigma);
          assertApproxEqual(jStat.lognormal.cdf(x, mu, sigma), p, 1e-7);
        }
      }
    });
  });

  describe('static moments', () => {
    test('matches closed forms for mean, median, mode, and variance', () => {
      // Closed forms:
      // mean = exp(mu + sigma^2 / 2), median = exp(mu), mode = exp(mu - sigma^2),
      // variance = (exp(sigma^2) - 1) * exp(2 * mu + sigma^2)
      for (const [mu, sigma] of [[0, 1], [0.5, 0.4]]) {
        const s2 = sigma * sigma;
        assertApproxEqual(jStat.lognormal.mean(mu, sigma), Math.exp(mu + s2 / 2), 1e-12);
        assertApproxEqual(jStat.lognormal.median(mu, sigma), Math.exp(mu), 1e-12);
        assertApproxEqual(jStat.lognormal.mode(mu, sigma), Math.exp(mu - s2), 1e-12);
        assertApproxEqual(
          jStat.lognormal.variance(mu, sigma),
          (Math.exp(s2) - 1) * Math.exp(2 * mu + s2),
          1e-12
        );
      }
    });
  });

  describe('static sample', () => {
    test('is repeatable for a fixed seed and differs across seeds', () => {
      const drawBatch = () => Array.from({ length: 8 }, () => jStat.lognormal.sample(0.5, 0.4));
      const first = withSeededRandom(104, drawBatch);
      const second = withSeededRandom(104, drawBatch);
      const other = withSeededRandom(205, drawBatch);

      assert.deepEqual(first, second);
      assert.notDeepEqual(first, other);
    });

    test('produces strictly positive draws matching theoretical mean within 5 CLT SEs', () => {
      const n = 10000;
      const mu = 0.5;
      const sigma = 0.4;
      const expectedMean = Math.exp(mu + (sigma * sigma) / 2);
      const expectedVariance = (Math.exp(sigma * sigma) - 1) * Math.exp(2 * mu + sigma * sigma);
      // 5 * SE(sample mean) = 5 * sqrt(variance / n); P(|Z| > 5) < 6e-7
      const tol = 5 * Math.sqrt(expectedVariance / n);

      const sampleMean = withSeededRandom(104, () => {
        let sum = 0;
        for (let i = 0; i < n; i += 1) {
          const x = jStat.lognormal.sample(mu, sigma);
          assert.ok(Number.isFinite(x) && x > 0, `expected positive finite sample, got ${x}`);
          sum += x;
        }
        return sum / n;
      });

      assertApproxEqual(sampleMean, expectedMean, tol);
    });
  });

  describe('instance and data-bound forms', () => {
    const mu = 0.5;
    const sigma = 0.4;
    const vec = [0.5, 1, 2, 4];
    const mat = [[0.5, 1], [2, 4]];
    const pVec = [0.1, 0.5, 0.9];
    const pMat = [[0.1, 0.25], [0.75, 0.9]];

    test('constructs with and without new and matches static scalars and moments', () => {
      const d1 = jStat.lognormal(mu, sigma);
      const d2 = new jStat.lognormal(mu, sigma);

      assert.ok(d1 instanceof jStat.lognormal);
      assert.ok(d2 instanceof jStat.lognormal);

      for (const x of [-1, 0, ...vec]) {
        assert.equal(typeof d1.pdf(x), 'number');
        assertApproxEqual(d1.pdf(x), jStat.lognormal.pdf(x, mu, sigma), 0);
        assertApproxEqual(d2.pdf(x), jStat.lognormal.pdf(x, mu, sigma), 0);

        assert.equal(typeof d1.logpdf(x), 'number');
        assertApproxEqual(d1.logpdf(x), jStat.lognormal.logpdf(x, mu, sigma), 0);
        assertApproxEqual(d2.logpdf(x), jStat.lognormal.logpdf(x, mu, sigma), 0);

        assert.equal(typeof d1.cdf(x), 'number');
        assertApproxEqual(d1.cdf(x), jStat.lognormal.cdf(x, mu, sigma), 0);
        assertApproxEqual(d2.cdf(x), jStat.lognormal.cdf(x, mu, sigma), 0);

        assert.equal(typeof d1.sf(x), 'number');
        assertApproxEqual(d1.sf(x), jStat.lognormal.sf(x, mu, sigma), 0);
        assertApproxEqual(d2.sf(x), jStat.lognormal.sf(x, mu, sigma), 0);
      }

      for (const p of pVec) {
        assert.equal(typeof d1.inv(p), 'number');
        assertApproxEqual(d1.inv(p), jStat.lognormal.inv(p, mu, sigma), 0);
        assertApproxEqual(d2.inv(p), jStat.lognormal.inv(p, mu, sigma), 0);
      }

      for (const method of ['mean', 'median', 'mode', 'variance']) {
        assert.equal(d1[method](), jStat.lognormal[method](mu, sigma));
        assert.equal(d2[method](), jStat.lognormal[method](mu, sigma));
      }
    });

    test('maps pdf, logpdf, cdf, sf, and inv over vectors and matrices returning jStat instances', () => {
      const d1 = jStat.lognormal(mu, sigma);
      const d2 = new jStat.lognormal(mu, sigma);

      const pdfVecRes = d1.pdf(vec);
      const pdfMatRes = d2.pdf(mat);
      assert.ok(pdfVecRes instanceof jStat);
      assert.ok(pdfMatRes instanceof jStat);
      assertApproxDeepEqual(pdfVecRes.toArray(), vec.map((x) => jStat.lognormal.pdf(x, mu, sigma)), 1e-12);
      assertApproxDeepEqual(
        pdfMatRes.toArray(),
        mat.map((row) => row.map((x) => jStat.lognormal.pdf(x, mu, sigma))),
        1e-12
      );

      const logpdfVecRes = d1.logpdf(vec);
      const logpdfMatRes = d2.logpdf(mat);
      assert.ok(logpdfVecRes instanceof jStat);
      assert.ok(logpdfMatRes instanceof jStat);
      assertApproxDeepEqual(
        logpdfVecRes.toArray(),
        vec.map((x) => jStat.lognormal.logpdf(x, mu, sigma)),
        1e-12
      );
      assertApproxDeepEqual(
        logpdfMatRes.toArray(),
        mat.map((row) => row.map((x) => jStat.lognormal.logpdf(x, mu, sigma))),
        1e-12
      );

      const cdfVecRes = d1.cdf(vec);
      const cdfMatRes = d2.cdf(mat);
      assert.ok(cdfVecRes instanceof jStat);
      assert.ok(cdfMatRes instanceof jStat);
      assertApproxDeepEqual(cdfVecRes.toArray(), vec.map((x) => jStat.lognormal.cdf(x, mu, sigma)), 1e-12);
      assertApproxDeepEqual(
        cdfMatRes.toArray(),
        mat.map((row) => row.map((x) => jStat.lognormal.cdf(x, mu, sigma))),
        1e-12
      );

      const sfVecRes = d1.sf(vec);
      const sfMatRes = d2.sf(mat);
      assert.ok(sfVecRes instanceof jStat);
      assert.ok(sfMatRes instanceof jStat);
      assertApproxDeepEqual(sfVecRes.toArray(), vec.map((x) => jStat.lognormal.sf(x, mu, sigma)), 1e-12);
      assertApproxDeepEqual(
        sfMatRes.toArray(),
        mat.map((row) => row.map((x) => jStat.lognormal.sf(x, mu, sigma))),
        1e-12
      );

      const invVecRes = d1.inv(pVec);
      const invMatRes = d2.inv(pMat);
      assert.ok(invVecRes instanceof jStat);
      assert.ok(invMatRes instanceof jStat);
      assertApproxDeepEqual(invVecRes.toArray(), pVec.map((p) => jStat.lognormal.inv(p, mu, sigma)), 1e-12);
      assertApproxDeepEqual(
        invMatRes.toArray(),
        pMat.map((row) => row.map((p) => jStat.lognormal.inv(p, mu, sigma))),
        1e-12
      );
    });

    test('uses bound jStat data when x is omitted and preserves explicit 0 override', () => {
      const boundVec = jStat(vec).lognormal(mu, sigma);
      const boundMat = jStat(mat).lognormal(mu, sigma);
      const boundProbVec = jStat(pVec).lognormal(mu, sigma);
      const boundProbMat = jStat(pMat).lognormal(mu, sigma);

      const cdfVec = boundVec.cdf();
      const cdfMat = boundMat.cdf();
      assert.ok(cdfVec instanceof jStat);
      assert.ok(cdfMat instanceof jStat);
      assertApproxDeepEqual(cdfVec.toArray(), vec.map((x) => jStat.lognormal.cdf(x, mu, sigma)), 1e-12);
      assertApproxDeepEqual(
        cdfMat.toArray(),
        mat.map((row) => row.map((x) => jStat.lognormal.cdf(x, mu, sigma))),
        1e-12
      );

      const pdfVec = boundVec.pdf();
      const pdfMat = boundMat.pdf();
      assert.ok(pdfVec instanceof jStat);
      assert.ok(pdfMat instanceof jStat);
      assertApproxDeepEqual(pdfVec.toArray(), vec.map((x) => jStat.lognormal.pdf(x, mu, sigma)), 1e-12);
      assertApproxDeepEqual(
        pdfMat.toArray(),
        mat.map((row) => row.map((x) => jStat.lognormal.pdf(x, mu, sigma))),
        1e-12
      );

      const logpdfVec = boundVec.logpdf();
      const logpdfMat = boundMat.logpdf();
      assert.ok(logpdfVec instanceof jStat);
      assert.ok(logpdfMat instanceof jStat);
      assertApproxDeepEqual(
        logpdfVec.toArray(),
        vec.map((x) => jStat.lognormal.logpdf(x, mu, sigma)),
        1e-12
      );
      assertApproxDeepEqual(
        logpdfMat.toArray(),
        mat.map((row) => row.map((x) => jStat.lognormal.logpdf(x, mu, sigma))),
        1e-12
      );

      const sfVec = boundVec.sf();
      const sfMat = boundMat.sf();
      assert.ok(sfVec instanceof jStat);
      assert.ok(sfMat instanceof jStat);
      assertApproxDeepEqual(sfVec.toArray(), vec.map((x) => jStat.lognormal.sf(x, mu, sigma)), 1e-12);
      assertApproxDeepEqual(
        sfMat.toArray(),
        mat.map((row) => row.map((x) => jStat.lognormal.sf(x, mu, sigma))),
        1e-12
      );

      const invVec = boundProbVec.inv();
      const invMat = boundProbMat.inv();
      assert.ok(invVec instanceof jStat);
      assert.ok(invMat instanceof jStat);
      assertApproxDeepEqual(invVec.toArray(), pVec.map((p) => jStat.lognormal.inv(p, mu, sigma)), 1e-12);
      assertApproxDeepEqual(
        invMat.toArray(),
        pMat.map((row) => row.map((p) => jStat.lognormal.inv(p, mu, sigma))),
        1e-12
      );

      assert.equal(typeof boundVec.cdf(0), 'number');
      assert.equal(boundVec.cdf(0), 0);
      assert.equal(typeof boundVec.sf(0), 'number');
      assert.equal(boundVec.sf(0), jStat.lognormal.sf(0, mu, sigma));
      assert.equal(typeof boundVec.pdf(0), 'number');
      assert.equal(boundVec.pdf(0), 0);
      assert.equal(typeof boundVec.logpdf(0), 'number');
      assert.equal(boundVec.logpdf(0), jStat.lognormal.logpdf(0, mu, sigma));
    });

    test('samples scalar numbers and fills vectors and matrices in place', () => {
      const d1 = jStat.lognormal(mu, sigma);
      const d2 = new jStat.lognormal(mu, sigma);

      const scalar = withSeededRandom(310, () => d1.sample());
      assert.equal(typeof scalar, 'number');
      assert.ok(Number.isFinite(scalar) && scalar > 0);

      const expectedVec = withSeededRandom(311, () => [d1.sample(), d1.sample(), d1.sample()]);
      const vecBuf = [0, 0, 0];
      const vecRet = withSeededRandom(311, () => d2.sample(vecBuf));
      assert.equal(vecRet, vecBuf);
      assert.deepEqual(vecBuf, expectedVec);

      const expectedMat = withSeededRandom(312, () => [
        [d1.sample(), d1.sample()],
        [d1.sample(), d1.sample()],
      ]);
      const matBuf = [[0, 0], [0, 0]];
      const matRet = withSeededRandom(312, () => d2.sample(matBuf));
      assert.equal(matRet, matBuf);
      assert.deepEqual(matBuf, expectedMat);
    });
  });
});
