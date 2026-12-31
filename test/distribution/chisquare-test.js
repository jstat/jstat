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

describe('jStat.chisquare', () => {
  describe('static pdf', () => {
    test('matches R dchisq reference values, x <= 0 boundaries, and dof = 2 closed form', () => {
      // Reference: R dchisq(x, df)
      const tol = 1e-7;
      assertApproxEqual(jStat.chisquare.pdf(3.5, 10), 0.03395437, tol);
      assert.equal(jStat.chisquare.pdf(0.0, 5), 0);
      assertApproxEqual(jStat.chisquare.pdf(0.0, 2), 0.5, tol);
      assert.equal(jStat.chisquare.pdf(0.0, 1), Infinity);
      assert.equal(jStat.chisquare.pdf(-10, 8), 0);

      // Closed form for dof = 2 (exponential with rate = 0.5): f(x; 2) = 0.5 * exp(-x / 2)
      assertApproxEqual(jStat.chisquare.pdf(2, 2), 0.5 * Math.exp(-1), tol);
    });
  });

  describe('static cdf', () => {
    test('matches R pchisq reference values, x <= 0 boundaries, and dof = 2 closed form', () => {
      // Reference: R pchisq(q, df)
      const tol = 1e-7;
      assertApproxEqual(jStat.chisquare.cdf(2.5, 8), 0.03826905, tol);
      assert.equal(jStat.chisquare.cdf(-5, 21), 0);

      // Boundary at x = 0
      assert.equal(jStat.chisquare.cdf(0, 1), 0);
      assert.equal(jStat.chisquare.cdf(0, 2), 0);
      assert.equal(jStat.chisquare.cdf(0, 5), 0);

      // Closed form for dof = 2: F(x; 2) = 1 - exp(-x / 2)
      assertApproxEqual(jStat.chisquare.cdf(2, 2), 1 - Math.exp(-1), tol);
    });

    test('is monotone non-decreasing across [-1, 40] and strictly increasing for x > 0', () => {
      const grid = [-1, 0, 0.5, 1, 2, 5, 10, 20, 40];
      for (const dof of [1, 5]) {
        let prev = -1;
        for (const x of grid) {
          const val = jStat.chisquare.cdf(x, dof);
          assert.ok(val >= 0 && val <= 1, `cdf(${x}, ${dof}) out of [0, 1]: ${val}`);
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
    test('passes Issue #182 extreme tail, complements cdf, and validates domain', () => {
      assert.equal(jStat.chisquare.sf(-1, 4), 1);
      assert.equal(jStat.chisquare.sf(0, 4), 1);
      assert.equal(jStat.chisquare.sf(Infinity, 4), 0);

      for (const dof of [1, 2, 4, 10]) {
        for (const x of [0.25, 1, 2.5, 8, 20]) {
          assertApproxEqual(jStat.chisquare.cdf(x, dof) + jStat.chisquare.sf(x, dof), 1, 1e-12);
        }
      }

      // Issue #182 checkpoint where 1 - cdf cancels to 0
      assert.equal(1 - jStat.chisquare.cdf(161.1336015828745, 4), 0);
      assertRelativeEqual(jStat.chisquare.sf(161.1336015828745, 4), 8.352114133839941e-34, 1e-13);
      assert.ok(jStat.chisquare.sf(1, 2e-15) > 0);
      assertRelativeEqual(jStat.chisquare.sf(1, 2e-15), 5.59773594776161e-16, 1e-12);

      assert.ok(Number.isNaN(jStat.chisquare.sf(1, 0)));
      assert.ok(Number.isNaN(jStat.chisquare.sf(1, -2)));
      assert.ok(Number.isNaN(jStat.chisquare.sf(NaN, 4)));
      assert.ok(Number.isNaN(jStat.chisquare.sf(-1, 0)));
    });
  });

  describe('static logpdf', () => {
    test('handles extreme tails, poles, boundaries, +Infinity, and invalid parameters', () => {
      assert.equal(jStat.chisquare.logpdf(-1, 4), -Infinity);
      assert.equal(jStat.chisquare.logpdf(0, 1), Infinity);
      assertApproxEqual(jStat.chisquare.logpdf(0, 2), -Math.LN2, 1e-12);
      assert.equal(jStat.chisquare.logpdf(0, 4), -Infinity);
      assert.equal(jStat.chisquare.logpdf(Infinity, 4), -Infinity);

      for (const dof of [1, 2, 4, 10]) {
        for (const x of [0.25, 1, 2.5, 8, 20]) {
          assertRelativeEqual(
            Math.exp(jStat.chisquare.logpdf(x, dof)),
            jStat.chisquare.pdf(x, dof),
            1e-12
          );
        }
      }

      assertApproxEqual(jStat.chisquare.logpdf(1000, 4), -494.4785390821378, 1e-9);
      assertRelativeEqual(
        Math.exp(jStat.chisquare.logpdf(1000, 4)),
        jStat.chisquare.pdf(1000, 4),
        1e-12
      );
      assert.equal(jStat.chisquare.pdf(2000, 4), 0);
      assertApproxEqual(jStat.chisquare.logpdf(2000, 4), -993.7853919015778, 1e-9);

      assert.ok(Number.isNaN(jStat.chisquare.logpdf(1, 0)));
      assert.ok(Number.isNaN(jStat.chisquare.logpdf(1, -2)));
      assert.ok(Number.isNaN(jStat.chisquare.logpdf(NaN, 4)));
      assert.ok(Number.isNaN(jStat.chisquare.logpdf(Infinity, 0)));
    });
  });

  describe('static inv', () => {
    test('matches R qchisq reference values and dof = 2 closed form', () => {
      // Reference: R qchisq(p, df)
      const tol = 1e-5;
      assertApproxEqual(jStat.chisquare.inv(0.95, 10), 18.30704, tol);
      assertApproxEqual(jStat.chisquare.inv(0.85, 10), 14.53394, tol);

      // Closed form for dof = 2: F^{-1}(0.5; 2) = 2 * ln(2)
      assertApproxEqual(jStat.chisquare.inv(0.5, 2), 2 * Math.log(2), 1e-7);
    });

    test('round-trips cdf(inv(p)) close to p', () => {
      for (const dof of [1, 8]) {
        for (const p of ROUND_TRIP_PROBS) {
          const x = jStat.chisquare.inv(p, dof);
          assertApproxEqual(jStat.chisquare.cdf(x, dof), p, 1e-7);
        }
      }
    });
  });

  describe('static moments', () => {
    test('matches closed forms for mean, mode, variance, and Wilson-Hilferty median', () => {
      // Closed forms: mean = dof, variance = 2 * dof, mode = max(dof - 2, 0)
      for (const dof of [1, 2, 5, 10]) {
        assert.equal(jStat.chisquare.mean(dof), dof);
        assert.equal(jStat.chisquare.variance(dof), 2 * dof);
      }

      assert.equal(jStat.chisquare.mode(1), 0);
      assert.equal(jStat.chisquare.mode(2), 0);
      assert.equal(jStat.chisquare.mode(5), 3);
      assert.equal(jStat.chisquare.mode(10), 8);

      // Preserved 1.x oracle formula: Wilson-Hilferty cube-root approximation
      // median(dof) = dof * (1 - 2 / (9 * dof))^3
      for (const dof of [1, 5, 10]) {
        const expectedMedian = dof * Math.pow(1 - 2 / (9 * dof), 3);
        assertApproxEqual(jStat.chisquare.median(dof), expectedMedian, 1e-12);
      }
    });
  });

  describe('static sample', () => {
    test('is repeatable for a fixed seed and differs across seeds', () => {
      const drawBatch = () => Array.from({ length: 8 }, () => jStat.chisquare.sample(8));
      const first = withSeededRandom(109, drawBatch);
      const second = withSeededRandom(109, drawBatch);
      const other = withSeededRandom(209, drawBatch);

      assert.deepEqual(first, second);
      assert.notDeepEqual(first, other);
    });

    test('produces non-negative draws matching theoretical mean within 5 CLT SEs', () => {
      const n = 10000;
      const dof = 8;
      const expectedMean = dof;
      const expectedVariance = 2 * dof;
      // 5 * SE(sample mean) = 5 * sqrt(variance / n); P(|Z| > 5) < 6e-7
      const tol = 5 * Math.sqrt(expectedVariance / n);

      const sampleMean = withSeededRandom(109, () => {
        let sum = 0;
        for (let i = 0; i < n; i += 1) {
          const x = jStat.chisquare.sample(dof);
          assert.ok(Number.isFinite(x) && x >= 0, `expected non-negative finite sample, got ${x}`);
          sum += x;
        }
        return sum / n;
      });

      assertApproxEqual(sampleMean, expectedMean, tol);
    });
  });

  describe('instance and data-bound forms', () => {
    const dof = 8;
    const vec = [1, 3.5, 8, 15];
    const mat = [[1, 3.5], [8, 15]];
    const pVec = [0.1, 0.5, 0.9];
    const pMat = [[0.1, 0.25], [0.75, 0.9]];

    test('constructs with and without new and matches static scalars and moments', () => {
      const d1 = jStat.chisquare(dof);
      const d2 = new jStat.chisquare(dof);

      assert.ok(d1 instanceof jStat.chisquare);
      assert.ok(d2 instanceof jStat.chisquare);

      for (const x of [-1, 0, ...vec]) {
        assert.equal(typeof d1.pdf(x), 'number');
        assertApproxEqual(d1.pdf(x), jStat.chisquare.pdf(x, dof), 0);
        assertApproxEqual(d2.pdf(x), jStat.chisquare.pdf(x, dof), 0);

        assert.equal(typeof d1.logpdf(x), 'number');
        assertApproxEqual(d1.logpdf(x), jStat.chisquare.logpdf(x, dof), 0);
        assertApproxEqual(d2.logpdf(x), jStat.chisquare.logpdf(x, dof), 0);

        assert.equal(typeof d1.cdf(x), 'number');
        assertApproxEqual(d1.cdf(x), jStat.chisquare.cdf(x, dof), 0);
        assertApproxEqual(d2.cdf(x), jStat.chisquare.cdf(x, dof), 0);

        assert.equal(typeof d1.sf(x), 'number');
        assertApproxEqual(d1.sf(x), jStat.chisquare.sf(x, dof), 0);
        assertApproxEqual(d2.sf(x), jStat.chisquare.sf(x, dof), 0);
      }

      for (const p of pVec) {
        assert.equal(typeof d1.inv(p), 'number');
        assertApproxEqual(d1.inv(p), jStat.chisquare.inv(p, dof), 0);
        assertApproxEqual(d2.inv(p), jStat.chisquare.inv(p, dof), 0);
      }

      for (const method of ['mean', 'median', 'mode', 'variance']) {
        assert.equal(d1[method](), jStat.chisquare[method](dof));
        assert.equal(d2[method](), jStat.chisquare[method](dof));
      }
    });

    test('maps pdf, logpdf, cdf, sf, and inv over vectors and matrices returning jStat instances', () => {
      const d1 = jStat.chisquare(dof);
      const d2 = new jStat.chisquare(dof);

      const pdfVecRes = d1.pdf(vec);
      const pdfMatRes = d2.pdf(mat);
      assert.ok(pdfVecRes instanceof jStat);
      assert.ok(pdfMatRes instanceof jStat);
      assertApproxDeepEqual(pdfVecRes.toArray(), vec.map((x) => jStat.chisquare.pdf(x, dof)), 1e-12);
      assertApproxDeepEqual(
        pdfMatRes.toArray(),
        mat.map((row) => row.map((x) => jStat.chisquare.pdf(x, dof))),
        1e-12
      );

      const logpdfVecRes = d1.logpdf(vec);
      const logpdfMatRes = d2.logpdf(mat);
      assert.ok(logpdfVecRes instanceof jStat);
      assert.ok(logpdfMatRes instanceof jStat);
      assertApproxDeepEqual(
        logpdfVecRes.toArray(),
        vec.map((x) => jStat.chisquare.logpdf(x, dof)),
        1e-12
      );
      assertApproxDeepEqual(
        logpdfMatRes.toArray(),
        mat.map((row) => row.map((x) => jStat.chisquare.logpdf(x, dof))),
        1e-12
      );

      const cdfVecRes = d1.cdf(vec);
      const cdfMatRes = d2.cdf(mat);
      assert.ok(cdfVecRes instanceof jStat);
      assert.ok(cdfMatRes instanceof jStat);
      assertApproxDeepEqual(cdfVecRes.toArray(), vec.map((x) => jStat.chisquare.cdf(x, dof)), 1e-12);
      assertApproxDeepEqual(
        cdfMatRes.toArray(),
        mat.map((row) => row.map((x) => jStat.chisquare.cdf(x, dof))),
        1e-12
      );

      const sfVecRes = d1.sf(vec);
      const sfMatRes = d2.sf(mat);
      assert.ok(sfVecRes instanceof jStat);
      assert.ok(sfMatRes instanceof jStat);
      assertApproxDeepEqual(sfVecRes.toArray(), vec.map((x) => jStat.chisquare.sf(x, dof)), 1e-12);
      assertApproxDeepEqual(
        sfMatRes.toArray(),
        mat.map((row) => row.map((x) => jStat.chisquare.sf(x, dof))),
        1e-12
      );

      const invVecRes = d1.inv(pVec);
      const invMatRes = d2.inv(pMat);
      assert.ok(invVecRes instanceof jStat);
      assert.ok(invMatRes instanceof jStat);
      assertApproxDeepEqual(invVecRes.toArray(), pVec.map((p) => jStat.chisquare.inv(p, dof)), 1e-12);
      assertApproxDeepEqual(
        invMatRes.toArray(),
        pMat.map((row) => row.map((p) => jStat.chisquare.inv(p, dof))),
        1e-12
      );
    });

    test('uses bound jStat data when x is omitted and preserves explicit 0 override', () => {
      const boundVec = jStat(vec).chisquare(dof);
      const boundMat = jStat(mat).chisquare(dof);
      const boundProbVec = jStat(pVec).chisquare(dof);
      const boundProbMat = jStat(pMat).chisquare(dof);

      const cdfVec = boundVec.cdf();
      const cdfMat = boundMat.cdf();
      assert.ok(cdfVec instanceof jStat);
      assert.ok(cdfMat instanceof jStat);
      assertApproxDeepEqual(cdfVec.toArray(), vec.map((x) => jStat.chisquare.cdf(x, dof)), 1e-12);
      assertApproxDeepEqual(
        cdfMat.toArray(),
        mat.map((row) => row.map((x) => jStat.chisquare.cdf(x, dof))),
        1e-12
      );

      const pdfVec = boundVec.pdf();
      const pdfMat = boundMat.pdf();
      assert.ok(pdfVec instanceof jStat);
      assert.ok(pdfMat instanceof jStat);
      assertApproxDeepEqual(pdfVec.toArray(), vec.map((x) => jStat.chisquare.pdf(x, dof)), 1e-12);
      assertApproxDeepEqual(
        pdfMat.toArray(),
        mat.map((row) => row.map((x) => jStat.chisquare.pdf(x, dof))),
        1e-12
      );

      const logpdfVec = boundVec.logpdf();
      const logpdfMat = boundMat.logpdf();
      assert.ok(logpdfVec instanceof jStat);
      assert.ok(logpdfMat instanceof jStat);
      assertApproxDeepEqual(
        logpdfVec.toArray(),
        vec.map((x) => jStat.chisquare.logpdf(x, dof)),
        1e-12
      );
      assertApproxDeepEqual(
        logpdfMat.toArray(),
        mat.map((row) => row.map((x) => jStat.chisquare.logpdf(x, dof))),
        1e-12
      );

      const sfVec = boundVec.sf();
      const sfMat = boundMat.sf();
      assert.ok(sfVec instanceof jStat);
      assert.ok(sfMat instanceof jStat);
      assertApproxDeepEqual(sfVec.toArray(), vec.map((x) => jStat.chisquare.sf(x, dof)), 1e-12);
      assertApproxDeepEqual(
        sfMat.toArray(),
        mat.map((row) => row.map((x) => jStat.chisquare.sf(x, dof))),
        1e-12
      );

      const invVec = boundProbVec.inv();
      const invMat = boundProbMat.inv();
      assert.ok(invVec instanceof jStat);
      assert.ok(invMat instanceof jStat);
      assertApproxDeepEqual(invVec.toArray(), pVec.map((p) => jStat.chisquare.inv(p, dof)), 1e-12);
      assertApproxDeepEqual(
        invMat.toArray(),
        pMat.map((row) => row.map((p) => jStat.chisquare.inv(p, dof))),
        1e-12
      );

      assert.equal(typeof boundVec.cdf(0), 'number');
      assert.equal(boundVec.cdf(0), 0);
      assert.equal(typeof boundVec.sf(0), 'number');
      assert.equal(boundVec.sf(0), jStat.chisquare.sf(0, dof));
      assert.equal(typeof boundVec.pdf(0), 'number');
      assert.equal(boundVec.pdf(0), 0);
      assert.equal(typeof boundVec.logpdf(0), 'number');
      assert.equal(boundVec.logpdf(0), jStat.chisquare.logpdf(0, dof));
    });

    test('samples scalar numbers and fills vectors and matrices in place', () => {
      const d1 = jStat.chisquare(dof);
      const d2 = new jStat.chisquare(dof);

      const scalar = withSeededRandom(322, () => d1.sample());
      assert.equal(typeof scalar, 'number');
      assert.ok(Number.isFinite(scalar) && scalar >= 0);

      const expectedVec = withSeededRandom(323, () => [d1.sample(), d1.sample(), d1.sample()]);
      const vecBuf = [0, 0, 0];
      const vecRet = withSeededRandom(323, () => d2.sample(vecBuf));
      assert.equal(vecRet, vecBuf);
      assert.deepEqual(vecBuf, expectedVec);

      const expectedMat = withSeededRandom(324, () => [
        [d1.sample(), d1.sample()],
        [d1.sample(), d1.sample()],
      ]);
      const matBuf = [[0, 0], [0, 0]];
      const matRet = withSeededRandom(324, () => d2.sample(matBuf));
      assert.equal(matRet, matBuf);
      assert.deepEqual(matBuf, expectedMat);
    });
  });
});
