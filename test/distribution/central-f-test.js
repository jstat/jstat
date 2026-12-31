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

describe('jStat.centralF', () => {
  describe('static pdf', () => {
    test('covers df1 < 2, df1 === 2, df1 > 2, x = 0, and x < 0 branches against R df', () => {
      // Reference: R df(x, df1, df2)
      const tol = 1e-7;

      // Outside support: x < 0
      assert.equal(jStat.centralF.pdf(-3, 4, 11), 0);

      // Branch df1 < 2 (including x = 0 -> Infinity)
      assert.equal(jStat.centralF.pdf(0.0, 1, 1), Infinity);
      assert.equal(jStat.centralF.pdf(0, 1, 20), Infinity);
      assertApproxEqual(jStat.centralF.pdf(0.2, 1, 3), 0.722349, tol);
      assertApproxEqual(jStat.centralF.pdf(5, 1, 200), 0.0148982, tol);

      // Branch df1 === 2 (including x = 0 -> 1 and closed form (1 + (2/df2)*x)^(-(df2 + 2)/2))
      assert.equal(jStat.centralF.pdf(0.0, 2, 1), 1);
      assert.equal(jStat.centralF.pdf(0, 2, 15), 1);
      assertApproxEqual(jStat.centralF.pdf(0.8, 2, 10), 0.4104423, tol);
      assertApproxEqual(jStat.centralF.pdf(0.8, 2, 10), Math.pow(1 + 0.16, -6), tol);
      assertApproxEqual(jStat.centralF.pdf(4.099, 2, 140), 0.01759074, tol);

      // Branch df1 > 2 (including x = 0 -> 0 and large-df binomial.pdf overflow-avoidance path)
      assert.equal(jStat.centralF.pdf(0.0, 3, 5), 0);
      assertApproxEqual(jStat.centralF.pdf(0.4, 3, 10), 0.6733766, tol);
      assertApproxEqual(jStat.centralF.pdf(1, 100, 100), 1.989731, tol);
      assertApproxEqual(jStat.centralF.pdf(2.5, 50, 200), 0.00003610325, tol);
      assertApproxEqual(jStat.centralF.pdf(10, 300, 10), 8.304129e-05, tol);
    });
  });

  describe('static cdf', () => {
    test('matches R pf(q, df1, df2) reference values and support boundaries', () => {
      // Reference: R pf(q, df1, df2)
      const tol = 1e-7;
      assertApproxEqual(jStat.centralF.cdf(0.2, 1, 3), 0.3149623575, tol);
      assertApproxEqual(jStat.centralF.cdf(1, 100, 100), 0.5, tol);
      assertApproxEqual(jStat.centralF.cdf(2.5, 50, 200), 0.9999962786, tol);
      assertApproxEqual(jStat.centralF.cdf(0.8, 2, 10), 0.5238869846, tol);
      assertApproxEqual(jStat.centralF.cdf(0.4, 3, 10), 0.2439174275, tol);

      // Edge of support (x = 0) and outside support (x < 0)
      assert.equal(jStat.centralF.cdf(0.0, 3, 5), 0);
      assert.equal(jStat.centralF.cdf(0.0, 2, 1), 0);
      assert.equal(jStat.centralF.cdf(0.0, 1, 1), 0);
      assert.equal(jStat.centralF.cdf(-5, 5, 20), 0);
    });

    test('is monotone non-decreasing across [-1, 10] and strictly increasing for x > 0', () => {
      const grid = [-1, 0, 0.2, 0.5, 1, 2, 5, 10];
      for (const params of [[1, 3], [2, 10], [5, 12]]) {
        let prev = -1;
        for (const x of grid) {
          const val = jStat.centralF.cdf(x, ...params);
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
    test('is overflow-safe and cancellation-free in extreme tails, complements cdf, and validates domain', () => {
      assert.equal(jStat.centralF.sf(-1, 5, 10), 1);
      assert.equal(jStat.centralF.sf(0, 5, 10), 1);
      assert.equal(jStat.centralF.sf(Infinity, 5, 10), 0);

      for (const [df1, df2] of [[1, 3], [2, 10], [5, 12]]) {
        for (const x of [0.2, 0.5, 1, 2, 5]) {
          assertApproxEqual(
            jStat.centralF.cdf(x, df1, df2) + jStat.centralF.sf(x, df1, df2),
            1,
            1e-12
          );
        }
      }

      // Overflow-safe scaled ratio (FA-fec745c4cf89), underflow log-space tail (CR1), and small-x guard
      assertRelativeEqual(jStat.centralF.sf(1e308, 4, 2), 1e-308, 1e-12);
      assert.ok(jStat.centralF.sf(1e308, 2, 1e-16) < 1);
      assertApproxEqual(jStat.centralF.sf(1e308, 2, 1e-16), 0.9999999999999627, 1e-15);
      assert.equal(jStat.centralF.sf(1e308, 1e200, 1e-200), 1);
      assertRelativeEqual(
        jStat.centralF.sf(1e-20, 0.02, 2),
        1 - Math.pow((0.02 * 1e-20) / (0.02 * 1e-20 + 2), 0.01),
        1e-12
      );
      assert.equal(1 - jStat.centralF.cdf(50, 10, 1000), 0);
      assertRelativeEqual(jStat.centralF.sf(50, 10, 1000), 3.0003813684080655e-81, 1e-12);

      assert.ok(Number.isNaN(jStat.centralF.sf(1, 0, 5)));
      assert.ok(Number.isNaN(jStat.centralF.sf(1, 4, -2)));
      assert.ok(Number.isNaN(jStat.centralF.sf(NaN, 4, 5)));
      assert.ok(Number.isNaN(jStat.centralF.sf(-1, 0, 5)));
    });
  });

  describe('static logpdf', () => {
    test('handles extreme tails, poles, boundaries, +Infinity, and invalid parameters', () => {
      assert.equal(jStat.centralF.logpdf(-1, 5, 10), -Infinity);
      assert.equal(jStat.centralF.logpdf(0, 1, 5), Infinity);
      assert.equal(Object.is(jStat.centralF.logpdf(0, 2, 10), 0), true);
      assert.equal(jStat.centralF.logpdf(0, 4, 10), -Infinity);
      assert.equal(jStat.centralF.logpdf(Infinity, 4, 2), -Infinity);

      for (const [df1, df2] of [[1, 3], [2, 10], [5, 12]]) {
        for (const x of [0.2, 0.5, 1, 2, 5]) {
          assertRelativeEqual(
            Math.exp(jStat.centralF.logpdf(x, df1, df2)),
            jStat.centralF.pdf(x, df1, df2),
            1e-12
          );
        }
      }

      assertApproxEqual(jStat.centralF.logpdf(1e308, 4, 2), -1418.3924172843322, 1e-9);
      assert.equal(jStat.centralF.pdf(1e100, 10, 20), 0);
      assertApproxEqual(jStat.centralF.logpdf(1e100, 10, 20), -2516.700790615542, 1e-9);

      assert.ok(Number.isNaN(jStat.centralF.logpdf(1, 0, 5)));
      assert.ok(Number.isNaN(jStat.centralF.logpdf(1, 4, -2)));
      assert.ok(Number.isNaN(jStat.centralF.logpdf(NaN, 4, 5)));
      assert.ok(Number.isNaN(jStat.centralF.logpdf(Infinity, 0, 5)));
    });
  });

  describe('static inv', () => {
    test('matches closed-form symmetry and df1 = 2 quantiles', () => {
      // Closed form symmetry: F_{d, d}(1) = 0.5 => inv(0.5, d, d) = 1
      assertApproxEqual(jStat.centralF.inv(0.5, 5, 5), 1, 1e-7);
      assertApproxEqual(jStat.centralF.inv(0.5, 100, 100), 1, 1e-7);

      // Closed form for df1 = 2: F^{-1}(p; 2, df2) = (df2 / 2) * ((1 - p)^(-2 / df2) - 1)
      assertApproxEqual(jStat.centralF.inv(0.75, 2, 4), 2, 1e-7);
      assertApproxEqual(
        jStat.centralF.inv(0.5, 2, 10),
        5 * (Math.pow(2, 0.2) - 1),
        1e-7
      );
    });

    test('round-trips cdf(inv(p)) close to p across df1 regimes', () => {
      for (const [df1, df2] of [[1, 3], [2, 10], [5, 12]]) {
        for (const p of ROUND_TRIP_PROBS) {
          const x = jStat.centralF.inv(p, df1, df2);
          assertApproxEqual(jStat.centralF.cdf(x, df1, df2), p, 1e-7);
        }
      }
    });
  });

  describe('static moments', () => {
    test('matches closed forms for mean, mode, and variance including undefined boundaries', () => {
      // Closed form mean: df2 / (df2 - 2) for df2 > 2, undefined for df2 <= 2
      assert.equal(jStat.centralF.mean(5, 1), undefined);
      assert.equal(jStat.centralF.mean(5, 2), undefined);
      assertApproxEqual(jStat.centralF.mean(5, 4), 2, 1e-12);
      assertApproxEqual(jStat.centralF.mean(10, 20), 10 / 9, 1e-12);

      // Closed form mode: df2 * (df1 - 2) / (df1 * (df2 + 2)) for df1 > 2, undefined for df1 <= 2
      assert.equal(jStat.centralF.mode(1, 10), undefined);
      assert.equal(jStat.centralF.mode(2, 10), undefined);
      assertApproxEqual(jStat.centralF.mode(4, 10), 5 / 12, 1e-12);
      assertApproxEqual(jStat.centralF.mode(10, 20), 8 / 11, 1e-12);

      // Closed form variance:
      // 2 * df2^2 * (df1 + df2 - 2) / (df1 * (df2 - 2)^2 * (df2 - 4)) for df2 > 4, else undefined
      assert.equal(jStat.centralF.variance(5, 2), undefined);
      assert.equal(jStat.centralF.variance(5, 3), undefined);
      assert.equal(jStat.centralF.variance(5, 4), undefined);
      assertApproxEqual(jStat.centralF.variance(5, 6), 4.05, 1e-12);
      assertApproxEqual(jStat.centralF.variance(10, 20), 35 / 81, 1e-12);
    });
  });

  describe('static sample', () => {
    test('is repeatable for a fixed seed and differs across seeds', () => {
      const drawBatch = () => Array.from({ length: 8 }, () => jStat.centralF.sample(10, 20));
      const first = withSeededRandom(112, drawBatch);
      const second = withSeededRandom(112, drawBatch);
      const other = withSeededRandom(212, drawBatch);

      assert.deepEqual(first, second);
      assert.notDeepEqual(first, other);
    });

    test('produces non-negative draws matching theoretical mean within 5 CLT SEs', () => {
      const n = 10000;
      const df1 = 10;
      const df2 = 20;
      const expectedMean = 10 / 9;
      const expectedVariance = 35 / 81;
      // 5 * SE(sample mean) = 5 * sqrt(variance / n); P(|Z| > 5) < 6e-7
      const tol = 5 * Math.sqrt(expectedVariance / n);

      const sampleMean = withSeededRandom(112, () => {
        let sum = 0;
        for (let i = 0; i < n; i += 1) {
          const x = jStat.centralF.sample(df1, df2);
          assert.ok(Number.isFinite(x) && x >= 0, `expected non-negative finite sample, got ${x}`);
          sum += x;
        }
        return sum / n;
      });

      assertApproxEqual(sampleMean, expectedMean, tol);
    });
  });

  describe('instance and data-bound forms', () => {
    const df1 = 5;
    const df2 = 12;
    const vec = [0.25, 0.8, 1.5, 4];
    const mat = [[0.25, 0.8], [1.5, 4]];
    const pVec = [0.1, 0.5, 0.9];
    const pMat = [[0.1, 0.25], [0.75, 0.9]];

    test('constructs with and without new and matches static scalars and defined moments', () => {
      const d1 = jStat.centralF(df1, df2);
      const d2 = new jStat.centralF(df1, df2);

      assert.ok(d1 instanceof jStat.centralF);
      assert.ok(d2 instanceof jStat.centralF);

      for (const x of [-1, 0, ...vec]) {
        assert.equal(typeof d1.pdf(x), 'number');
        assertApproxEqual(d1.pdf(x), jStat.centralF.pdf(x, df1, df2), 0);
        assertApproxEqual(d2.pdf(x), jStat.centralF.pdf(x, df1, df2), 0);

        assert.equal(typeof d1.logpdf(x), 'number');
        assertApproxEqual(d1.logpdf(x), jStat.centralF.logpdf(x, df1, df2), 0);
        assertApproxEqual(d2.logpdf(x), jStat.centralF.logpdf(x, df1, df2), 0);

        assert.equal(typeof d1.cdf(x), 'number');
        assertApproxEqual(d1.cdf(x), jStat.centralF.cdf(x, df1, df2), 0);
        assertApproxEqual(d2.cdf(x), jStat.centralF.cdf(x, df1, df2), 0);

        assert.equal(typeof d1.sf(x), 'number');
        assertApproxEqual(d1.sf(x), jStat.centralF.sf(x, df1, df2), 0);
        assertApproxEqual(d2.sf(x), jStat.centralF.sf(x, df1, df2), 0);
      }

      for (const p of pVec) {
        assert.equal(typeof d1.inv(p), 'number');
        assertApproxEqual(d1.inv(p), jStat.centralF.inv(p, df1, df2), 0);
        assertApproxEqual(d2.inv(p), jStat.centralF.inv(p, df1, df2), 0);
      }

      for (const method of ['mean', 'mode', 'variance']) {
        assert.equal(d1[method](), jStat.centralF[method](df1, df2));
        assert.equal(d2[method](), jStat.centralF[method](df1, df2));
      }

      assert.equal(jStat.centralF(5, 2).mean(), undefined);
      assert.equal(jStat.centralF(2, 10).mode(), undefined);
      assert.equal(new jStat.centralF(5, 4).variance(), undefined);
    });

    test('maps pdf, logpdf, cdf, sf, and inv over vectors and matrices returning jStat instances', () => {
      const d1 = jStat.centralF(df1, df2);
      const d2 = new jStat.centralF(df1, df2);

      const pdfVecRes = d1.pdf(vec);
      const pdfMatRes = d2.pdf(mat);
      assert.ok(pdfVecRes instanceof jStat);
      assert.ok(pdfMatRes instanceof jStat);
      assertApproxDeepEqual(pdfVecRes.toArray(), vec.map((x) => jStat.centralF.pdf(x, df1, df2)), 1e-12);
      assertApproxDeepEqual(
        pdfMatRes.toArray(),
        mat.map((row) => row.map((x) => jStat.centralF.pdf(x, df1, df2))),
        1e-12
      );

      const logpdfVecRes = d1.logpdf(vec);
      const logpdfMatRes = d2.logpdf(mat);
      assert.ok(logpdfVecRes instanceof jStat);
      assert.ok(logpdfMatRes instanceof jStat);
      assertApproxDeepEqual(
        logpdfVecRes.toArray(),
        vec.map((x) => jStat.centralF.logpdf(x, df1, df2)),
        1e-12
      );
      assertApproxDeepEqual(
        logpdfMatRes.toArray(),
        mat.map((row) => row.map((x) => jStat.centralF.logpdf(x, df1, df2))),
        1e-12
      );

      const cdfVecRes = d1.cdf(vec);
      const cdfMatRes = d2.cdf(mat);
      assert.ok(cdfVecRes instanceof jStat);
      assert.ok(cdfMatRes instanceof jStat);
      assertApproxDeepEqual(cdfVecRes.toArray(), vec.map((x) => jStat.centralF.cdf(x, df1, df2)), 1e-12);
      assertApproxDeepEqual(
        cdfMatRes.toArray(),
        mat.map((row) => row.map((x) => jStat.centralF.cdf(x, df1, df2))),
        1e-12
      );

      const sfVecRes = d1.sf(vec);
      const sfMatRes = d2.sf(mat);
      assert.ok(sfVecRes instanceof jStat);
      assert.ok(sfMatRes instanceof jStat);
      assertApproxDeepEqual(sfVecRes.toArray(), vec.map((x) => jStat.centralF.sf(x, df1, df2)), 1e-12);
      assertApproxDeepEqual(
        sfMatRes.toArray(),
        mat.map((row) => row.map((x) => jStat.centralF.sf(x, df1, df2))),
        1e-12
      );

      const invVecRes = d1.inv(pVec);
      const invMatRes = d2.inv(pMat);
      assert.ok(invVecRes instanceof jStat);
      assert.ok(invMatRes instanceof jStat);
      assertApproxDeepEqual(invVecRes.toArray(), pVec.map((p) => jStat.centralF.inv(p, df1, df2)), 1e-12);
      assertApproxDeepEqual(
        invMatRes.toArray(),
        pMat.map((row) => row.map((p) => jStat.centralF.inv(p, df1, df2))),
        1e-12
      );
    });

    test('uses bound jStat data when x is omitted and preserves explicit 0 override', () => {
      const boundVec = jStat(vec).centralF(df1, df2);
      const boundMat = jStat(mat).centralF(df1, df2);
      const boundProbVec = jStat(pVec).centralF(df1, df2);
      const boundProbMat = jStat(pMat).centralF(df1, df2);

      const cdfVec = boundVec.cdf();
      const cdfMat = boundMat.cdf();
      assert.ok(cdfVec instanceof jStat);
      assert.ok(cdfMat instanceof jStat);
      assertApproxDeepEqual(cdfVec.toArray(), vec.map((x) => jStat.centralF.cdf(x, df1, df2)), 1e-12);
      assertApproxDeepEqual(
        cdfMat.toArray(),
        mat.map((row) => row.map((x) => jStat.centralF.cdf(x, df1, df2))),
        1e-12
      );

      const pdfVec = boundVec.pdf();
      const pdfMat = boundMat.pdf();
      assert.ok(pdfVec instanceof jStat);
      assert.ok(pdfMat instanceof jStat);
      assertApproxDeepEqual(pdfVec.toArray(), vec.map((x) => jStat.centralF.pdf(x, df1, df2)), 1e-12);
      assertApproxDeepEqual(
        pdfMat.toArray(),
        mat.map((row) => row.map((x) => jStat.centralF.pdf(x, df1, df2))),
        1e-12
      );

      const logpdfVec = boundVec.logpdf();
      const logpdfMat = boundMat.logpdf();
      assert.ok(logpdfVec instanceof jStat);
      assert.ok(logpdfMat instanceof jStat);
      assertApproxDeepEqual(
        logpdfVec.toArray(),
        vec.map((x) => jStat.centralF.logpdf(x, df1, df2)),
        1e-12
      );
      assertApproxDeepEqual(
        logpdfMat.toArray(),
        mat.map((row) => row.map((x) => jStat.centralF.logpdf(x, df1, df2))),
        1e-12
      );

      const sfVec = boundVec.sf();
      const sfMat = boundMat.sf();
      assert.ok(sfVec instanceof jStat);
      assert.ok(sfMat instanceof jStat);
      assertApproxDeepEqual(sfVec.toArray(), vec.map((x) => jStat.centralF.sf(x, df1, df2)), 1e-12);
      assertApproxDeepEqual(
        sfMat.toArray(),
        mat.map((row) => row.map((x) => jStat.centralF.sf(x, df1, df2))),
        1e-12
      );

      const invVec = boundProbVec.inv();
      const invMat = boundProbMat.inv();
      assert.ok(invVec instanceof jStat);
      assert.ok(invMat instanceof jStat);
      assertApproxDeepEqual(invVec.toArray(), pVec.map((p) => jStat.centralF.inv(p, df1, df2)), 1e-12);
      assertApproxDeepEqual(
        invMat.toArray(),
        pMat.map((row) => row.map((p) => jStat.centralF.inv(p, df1, df2))),
        1e-12
      );

      assert.equal(typeof boundVec.cdf(0), 'number');
      assert.equal(boundVec.cdf(0), 0);
      assert.equal(typeof boundVec.sf(0), 'number');
      assert.equal(boundVec.sf(0), jStat.centralF.sf(0, df1, df2));
      assert.equal(typeof boundVec.pdf(0), 'number');
      assert.equal(boundVec.pdf(0), 0);
      assert.equal(typeof boundVec.logpdf(0), 'number');
      assert.equal(boundVec.logpdf(0), jStat.centralF.logpdf(0, df1, df2));
    });

    test('samples scalar numbers and fills vectors and matrices in place', () => {
      const d1 = jStat.centralF(df1, df2);
      const d2 = new jStat.centralF(df1, df2);

      const scalar = withSeededRandom(331, () => d1.sample());
      assert.equal(typeof scalar, 'number');
      assert.ok(Number.isFinite(scalar) && scalar >= 0);

      const expectedVec = withSeededRandom(332, () => [d1.sample(), d1.sample(), d1.sample()]);
      const vecBuf = [0, 0, 0];
      const vecRet = withSeededRandom(332, () => d2.sample(vecBuf));
      assert.equal(vecRet, vecBuf);
      assert.deepEqual(vecBuf, expectedVec);

      const expectedMat = withSeededRandom(333, () => [
        [d1.sample(), d1.sample()],
        [d1.sample(), d1.sample()],
      ]);
      const matBuf = [[0, 0], [0, 0]];
      const matRet = withSeededRandom(333, () => d2.sample(matBuf));
      assert.equal(matRet, matBuf);
      assert.deepEqual(matBuf, expectedMat);
    });
  });
});
