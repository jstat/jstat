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

describe('jStat.studentt', () => {
  describe('static pdf', () => {
    test('matches R dt(x, df) reference values including large degrees of freedom', () => {
      // Reference: R dt(x, df)
      const tol = 1e-7;
      assertApproxEqual(jStat.studentt.pdf(0.5, 40), 0.3489195, tol);
      assertApproxEqual(jStat.studentt.pdf(-1.0, 20), 0.2360456, tol);
      assertApproxEqual(jStat.studentt.pdf(0.45, 400), 0.3602198, tol);
      assertApproxEqual(jStat.studentt.pdf(2.95, 525), 0.005283244, tol);
    });

    test('matches closed forms for dof = 1, symmetry, and tail decay', () => {
      // Closed form: studentt(dof = 1) is standard Cauchy, f(x; 1) = 1 / (pi * (1 + x^2))
      assertApproxEqual(jStat.studentt.pdf(0, 1), 1 / Math.PI, 1e-7);
      assertApproxEqual(jStat.studentt.pdf(1, 1), 1 / (2 * Math.PI), 1e-7);

      // Even symmetry: f(-x; dof) = f(x; dof)
      assertApproxEqual(jStat.studentt.pdf(-2, 5), jStat.studentt.pdf(2, 5), 1e-12);

      // Tail decay on full real-line support (-Infinity, Infinity)
      assert.ok(jStat.studentt.pdf(-1000, 5) < 1e-10);
      assert.ok(jStat.studentt.pdf(1000, 5) < 1e-10);
    });
  });

  describe('static cdf', () => {
    test('matches R pt(x, df) reference values, closed forms, and tail decay', () => {
      // Reference: R pt(0.5, 40)
      assertApproxEqual(jStat.studentt.cdf(0.5, 40), 0.6900926, 1e-7);

      // Closed forms:
      // dof = 1 (standard Cauchy): F(1; 1) = atan(1)/pi + 0.5 = 0.75
      // dof = 2: F(x; 2) = 0.5 + x / (2 * sqrt(x^2 + 2)) => F(2; 2) = 0.5 + 1 / sqrt(6)
      // Symmetry at 0: F(0; dof) = 0.5
      assertApproxEqual(jStat.studentt.cdf(1, 1), 0.75, 1e-7);
      assertApproxEqual(jStat.studentt.cdf(2, 2), 0.5 + 1 / Math.sqrt(6), 1e-7);
      assertApproxEqual(jStat.studentt.cdf(0, 5), 0.5, 1e-7);

      // Tail decay and cancellation-free small lower tail
      assert.ok(jStat.studentt.cdf(-1000, 5) < 1e-10);
      assert.ok(jStat.studentt.cdf(1000, 5) > 1 - 1e-10);
      assertRelativeEqual(jStat.studentt.cdf(-1e9, 2), 5e-19, 1e-10);
      assertRelativeEqual(jStat.studentt.cdf(-10, 400), 1.8317732047783824e-21, 1e-12);
    });

    test('is strictly increasing across the real line and bounded in [0, 1]', () => {
      const grid = [-10, -3, -1, 0, 1, 3, 10];
      for (const dof of [1, 5]) {
        let prev = -1;
        for (const x of grid) {
          const val = jStat.studentt.cdf(x, dof);
          assert.ok(val >= 0 && val <= 1, `cdf(${x}, ${dof}) out of [0, 1]: ${val}`);
          assert.ok(val > prev, `expected strictly increasing cdf at x=${x}: ${val} <= ${prev}`);
          prev = val;
        }
      }
    });
  });

  describe('static sf', () => {
    test('evaluates cancellation-free upper tails, complements cdf, and validates domain', () => {
      assertApproxEqual(jStat.studentt.sf(0, 5), 0.5, 1e-12);
      for (const dof of [1, 2, 5, 40]) {
        for (const x of [-5, -0.25, 0, 0.25, 5]) {
          assertApproxEqual(jStat.studentt.cdf(x, dof) + jStat.studentt.sf(x, dof), 1, 1e-12);
        }
      }

      // Deep cancellation-free upper tails and fractional-dof direct tail guard
      assertRelativeEqual(jStat.studentt.sf(10, 400), 1.8317732047783824e-21, 1e-12);
      assertApproxEqual(jStat.studentt.sf(0.25, 1e-20), 0.5, 1e-12);
      assertApproxEqual(jStat.studentt.cdf(-0.25, 1e-20), 0.5, 1e-12);
      assertRelativeEqual(jStat.studentt.sf(1e6, 2), 5e-13, 1e-10);
      assertRelativeEqual(jStat.studentt.sf(1e200, 1), 1 / (Math.PI * 1e200), 1e-12);
      assertRelativeEqual(jStat.studentt.sf(10, 1e16), jStat.normal.sf(10, 0, 1), 1e-12);

      assert.equal(jStat.studentt.sf(-Infinity, 5), 1);
      assert.equal(jStat.studentt.sf(Infinity, 5), 0);
      assert.ok(Number.isNaN(jStat.studentt.sf(0, 0)));
      assert.ok(Number.isNaN(jStat.studentt.sf(0, -5)));
      assert.ok(Number.isNaN(jStat.studentt.sf(NaN, 5)));
    });
  });

  describe('static logpdf', () => {
    test('evaluates direct log-density in extreme tails, Stirling regime, and invalid params', () => {
      for (const dof of [1, 5, 40, 2000]) {
        for (const x of [-3, 0, 1.5, 4]) {
          assertRelativeEqual(
            Math.exp(jStat.studentt.logpdf(x, dof)),
            jStat.studentt.pdf(x, dof),
            1e-12
          );
        }
      }

      assertApproxEqual(jStat.studentt.logpdf(100, 10000), -3467.001439923211, 1e-9);
      assert.ok(Number.isFinite(jStat.studentt.logpdf(1e100, 5)));
      assert.ok(Number.isFinite(jStat.studentt.logpdf(1e10, 1e100)));

      assert.equal(jStat.studentt.logpdf(-Infinity, 5), -Infinity);
      assert.equal(jStat.studentt.logpdf(Infinity, 5), -Infinity);
      assert.ok(Number.isNaN(jStat.studentt.logpdf(0, 0)));
      assert.ok(Number.isNaN(jStat.studentt.logpdf(0, -5)));
      assert.ok(Number.isNaN(jStat.studentt.logpdf(NaN, 5)));
    });
  });

  describe('static inv', () => {
    test('matches R qt(p, df) reference values and closed form at dof = 1', () => {
      // Reference: R qt(p, df); assertApproxEqual tolerates -0 at p = 0.5
      assertApproxEqual(jStat.studentt.inv(0.5, 40), 0, 1e-7);
      assertApproxEqual(jStat.studentt.inv(0.7, 20), 0.5328628, 1e-7);
      assertApproxEqual(jStat.studentt.inv(0.2, 10), -0.8790578, 1e-7);

      // Closed form: studentt(1) = Cauchy(0, 1) => F^{-1}(0.75; 1) = tan(pi / 4) = 1
      assertApproxEqual(jStat.studentt.inv(0.75, 1), 1, 1e-6);
    });

    test('round-trips cdf(inv(p)) close to p', () => {
      // Tolerance 1e-6 reflects ibetainv EPS = 1e-8 and betacf 3e-7
      for (const dof of [5, 40]) {
        for (const p of ROUND_TRIP_PROBS) {
          const x = jStat.studentt.inv(p, dof);
          assertApproxEqual(jStat.studentt.cdf(x, dof), p, 1e-6);
        }
      }
    });
  });

  describe('static moments', () => {
    test('matches closed forms including undefined and infinite low-dof regimes', () => {
      // Closed forms:
      // mean: undefined for dof <= 1, 0 for dof > 1
      assert.equal(jStat.studentt.mean(0.5), undefined);
      assert.equal(jStat.studentt.mean(1), undefined);
      assert.equal(jStat.studentt.mean(1.5), 0);
      assert.equal(jStat.studentt.mean(5), 0);

      // median and mode: 0 for all dof > 0
      for (const dof of [0.5, 1, 10]) {
        assert.equal(jStat.studentt.median(dof), 0);
        assert.equal(jStat.studentt.mode(dof), 0);
      }

      // variance: undefined for dof <= 1, Infinity for 1 < dof <= 2, dof / (dof - 2) for dof > 2
      assert.equal(jStat.studentt.variance(0.5), undefined);
      assert.equal(jStat.studentt.variance(1), undefined);
      assert.equal(jStat.studentt.variance(1.5), Infinity);
      assert.equal(jStat.studentt.variance(2), Infinity);
      assertApproxEqual(jStat.studentt.variance(3), 3, 1e-12);
      assertApproxEqual(jStat.studentt.variance(10), 1.25, 1e-12);
    });
  });

  describe('static sample', () => {
    test('is repeatable for a fixed seed and differs across seeds', () => {
      const drawBatch = () => Array.from({ length: 8 }, () => jStat.studentt.sample(10));
      const first = withSeededRandom(105, drawBatch);
      const second = withSeededRandom(105, drawBatch);
      const other = withSeededRandom(206, drawBatch);

      assert.deepEqual(first, second);
      assert.notDeepEqual(first, other);
    });

    test('matches theoretical mean within 5 CLT standard errors', () => {
      const n = 10000;
      const dof = 10;
      const expectedMean = 0;
      const expectedVariance = dof / (dof - 2);
      // 5 * SE(sample mean) = 5 * sqrt(variance / n); P(|Z| > 5) < 6e-7
      const tol = 5 * Math.sqrt(expectedVariance / n);

      const sampleMean = withSeededRandom(105, () => {
        let sum = 0;
        for (let i = 0; i < n; i += 1) {
          const x = jStat.studentt.sample(dof);
          assert.ok(Number.isFinite(x), `expected finite sample, got ${x}`);
          sum += x;
        }
        return sum / n;
      });

      assertApproxEqual(sampleMean, expectedMean, tol);
    });
  });

  describe('instance and data-bound forms', () => {
    const dof = 10;
    const vec = [-2, 0, 0.5, 2.5];
    const mat = [[-2, 0], [0.5, 2.5]];
    const pVec = [0.1, 0.5, 0.9];
    const pMat = [[0.1, 0.25], [0.75, 0.9]];

    test('constructs with and without new and matches static scalars and moments', () => {
      const d1 = jStat.studentt(dof);
      const d2 = new jStat.studentt(dof);

      assert.ok(d1 instanceof jStat.studentt);
      assert.ok(d2 instanceof jStat.studentt);

      for (const x of vec) {
        assert.equal(typeof d1.pdf(x), 'number');
        assertApproxEqual(d1.pdf(x), jStat.studentt.pdf(x, dof), 0);
        assertApproxEqual(d2.pdf(x), jStat.studentt.pdf(x, dof), 0);

        assert.equal(typeof d1.logpdf(x), 'number');
        assertApproxEqual(d1.logpdf(x), jStat.studentt.logpdf(x, dof), 0);
        assertApproxEqual(d2.logpdf(x), jStat.studentt.logpdf(x, dof), 0);

        assert.equal(typeof d1.cdf(x), 'number');
        assertApproxEqual(d1.cdf(x), jStat.studentt.cdf(x, dof), 0);
        assertApproxEqual(d2.cdf(x), jStat.studentt.cdf(x, dof), 0);

        assert.equal(typeof d1.sf(x), 'number');
        assertApproxEqual(d1.sf(x), jStat.studentt.sf(x, dof), 0);
        assertApproxEqual(d2.sf(x), jStat.studentt.sf(x, dof), 0);
      }

      for (const p of pVec) {
        assert.equal(typeof d1.inv(p), 'number');
        assertApproxEqual(d1.inv(p), jStat.studentt.inv(p, dof), 0);
        assertApproxEqual(d2.inv(p), jStat.studentt.inv(p, dof), 0);
      }

      for (const method of ['mean', 'median', 'mode', 'variance']) {
        assert.equal(d1[method](), jStat.studentt[method](dof));
        assert.equal(d2[method](), jStat.studentt[method](dof));
      }

      // Low-dof boundary moments via instances
      assert.equal(jStat.studentt(1).mean(), undefined);
      assert.equal(new jStat.studentt(1).variance(), undefined);
      assert.equal(jStat.studentt(2).variance(), Infinity);
    });

    test('maps pdf, logpdf, cdf, sf, and inv over vectors and matrices returning jStat instances', () => {
      const d1 = jStat.studentt(dof);
      const d2 = new jStat.studentt(dof);

      const pdfVecRes = d1.pdf(vec);
      const pdfMatRes = d2.pdf(mat);
      assert.ok(pdfVecRes instanceof jStat);
      assert.ok(pdfMatRes instanceof jStat);
      assertApproxDeepEqual(pdfVecRes.toArray(), vec.map((x) => jStat.studentt.pdf(x, dof)), 1e-12);
      assertApproxDeepEqual(
        pdfMatRes.toArray(),
        mat.map((row) => row.map((x) => jStat.studentt.pdf(x, dof))),
        1e-12
      );

      const logpdfVecRes = d1.logpdf(vec);
      const logpdfMatRes = d2.logpdf(mat);
      assert.ok(logpdfVecRes instanceof jStat);
      assert.ok(logpdfMatRes instanceof jStat);
      assertApproxDeepEqual(
        logpdfVecRes.toArray(),
        vec.map((x) => jStat.studentt.logpdf(x, dof)),
        1e-12
      );
      assertApproxDeepEqual(
        logpdfMatRes.toArray(),
        mat.map((row) => row.map((x) => jStat.studentt.logpdf(x, dof))),
        1e-12
      );

      const cdfVecRes = d1.cdf(vec);
      const cdfMatRes = d2.cdf(mat);
      assert.ok(cdfVecRes instanceof jStat);
      assert.ok(cdfMatRes instanceof jStat);
      assertApproxDeepEqual(cdfVecRes.toArray(), vec.map((x) => jStat.studentt.cdf(x, dof)), 1e-12);
      assertApproxDeepEqual(
        cdfMatRes.toArray(),
        mat.map((row) => row.map((x) => jStat.studentt.cdf(x, dof))),
        1e-12
      );

      const sfVecRes = d1.sf(vec);
      const sfMatRes = d2.sf(mat);
      assert.ok(sfVecRes instanceof jStat);
      assert.ok(sfMatRes instanceof jStat);
      assertApproxDeepEqual(sfVecRes.toArray(), vec.map((x) => jStat.studentt.sf(x, dof)), 1e-12);
      assertApproxDeepEqual(
        sfMatRes.toArray(),
        mat.map((row) => row.map((x) => jStat.studentt.sf(x, dof))),
        1e-12
      );

      const invVecRes = d1.inv(pVec);
      const invMatRes = d2.inv(pMat);
      assert.ok(invVecRes instanceof jStat);
      assert.ok(invMatRes instanceof jStat);
      assertApproxDeepEqual(invVecRes.toArray(), pVec.map((p) => jStat.studentt.inv(p, dof)), 1e-12);
      assertApproxDeepEqual(
        invMatRes.toArray(),
        pMat.map((row) => row.map((p) => jStat.studentt.inv(p, dof))),
        1e-12
      );
    });

    test('uses bound jStat data when x is omitted and preserves explicit 0 override', () => {
      const boundVec = jStat(vec).studentt(dof);
      const boundMat = jStat(mat).studentt(dof);
      const boundProbVec = jStat(pVec).studentt(dof);
      const boundProbMat = jStat(pMat).studentt(dof);

      const cdfVec = boundVec.cdf();
      const cdfMat = boundMat.cdf();
      assert.ok(cdfVec instanceof jStat);
      assert.ok(cdfMat instanceof jStat);
      assertApproxDeepEqual(cdfVec.toArray(), vec.map((x) => jStat.studentt.cdf(x, dof)), 1e-12);
      assertApproxDeepEqual(
        cdfMat.toArray(),
        mat.map((row) => row.map((x) => jStat.studentt.cdf(x, dof))),
        1e-12
      );

      const pdfVec = boundVec.pdf();
      const pdfMat = boundMat.pdf();
      assert.ok(pdfVec instanceof jStat);
      assert.ok(pdfMat instanceof jStat);
      assertApproxDeepEqual(pdfVec.toArray(), vec.map((x) => jStat.studentt.pdf(x, dof)), 1e-12);
      assertApproxDeepEqual(
        pdfMat.toArray(),
        mat.map((row) => row.map((x) => jStat.studentt.pdf(x, dof))),
        1e-12
      );

      const logpdfVec = boundVec.logpdf();
      const logpdfMat = boundMat.logpdf();
      assert.ok(logpdfVec instanceof jStat);
      assert.ok(logpdfMat instanceof jStat);
      assertApproxDeepEqual(
        logpdfVec.toArray(),
        vec.map((x) => jStat.studentt.logpdf(x, dof)),
        1e-12
      );
      assertApproxDeepEqual(
        logpdfMat.toArray(),
        mat.map((row) => row.map((x) => jStat.studentt.logpdf(x, dof))),
        1e-12
      );

      const sfVec = boundVec.sf();
      const sfMat = boundMat.sf();
      assert.ok(sfVec instanceof jStat);
      assert.ok(sfMat instanceof jStat);
      assertApproxDeepEqual(sfVec.toArray(), vec.map((x) => jStat.studentt.sf(x, dof)), 1e-12);
      assertApproxDeepEqual(
        sfMat.toArray(),
        mat.map((row) => row.map((x) => jStat.studentt.sf(x, dof))),
        1e-12
      );

      const invVec = boundProbVec.inv();
      const invMat = boundProbMat.inv();
      assert.ok(invVec instanceof jStat);
      assert.ok(invMat instanceof jStat);
      assertApproxDeepEqual(invVec.toArray(), pVec.map((p) => jStat.studentt.inv(p, dof)), 1e-12);
      assertApproxDeepEqual(
        invMat.toArray(),
        pMat.map((row) => row.map((p) => jStat.studentt.inv(p, dof))),
        1e-12
      );

      assert.equal(typeof boundVec.cdf(0), 'number');
      assertApproxEqual(boundVec.cdf(0), jStat.studentt.cdf(0, dof), 0);
      assert.equal(typeof boundVec.sf(0), 'number');
      assertApproxEqual(boundVec.sf(0), jStat.studentt.sf(0, dof), 0);
      assert.equal(typeof boundVec.pdf(0), 'number');
      assertApproxEqual(boundVec.pdf(0), jStat.studentt.pdf(0, dof), 0);
      assert.equal(typeof boundVec.logpdf(0), 'number');
      assertApproxEqual(boundVec.logpdf(0), jStat.studentt.logpdf(0, dof), 0);
    });

    test('samples scalar numbers and fills vectors and matrices in place', () => {
      const d1 = jStat.studentt(dof);
      const d2 = new jStat.studentt(dof);

      const scalar = withSeededRandom(313, () => d1.sample());
      assert.equal(typeof scalar, 'number');
      assert.ok(Number.isFinite(scalar));

      const expectedVec = withSeededRandom(314, () => [d1.sample(), d1.sample(), d1.sample()]);
      const vecBuf = [0, 0, 0];
      const vecRet = withSeededRandom(314, () => d2.sample(vecBuf));
      assert.equal(vecRet, vecBuf);
      assert.deepEqual(vecBuf, expectedVec);

      const expectedMat = withSeededRandom(315, () => [
        [d1.sample(), d1.sample()],
        [d1.sample(), d1.sample()],
      ]);
      const matBuf = [[0, 0], [0, 0]];
      const matRet = withSeededRandom(315, () => d2.sample(matBuf));
      assert.equal(matRet, matBuf);
      assert.deepEqual(matBuf, expectedMat);
    });
  });
});
