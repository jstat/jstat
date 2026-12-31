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

describe('jStat.cauchy', () => {
  describe('static pdf', () => {
    test('matches closed-form pdf values, invalid scale handling, and tail decay', () => {
      // Closed form: f(x; x0, gamma) = gamma / (pi * ((x - x0)^2 + gamma^2))
      const tol = 1e-7;
      const { pdf } = jStat.cauchy;

      assertApproxEqual(pdf(1, 0, 1), 1 / (2 * Math.PI), tol);
      assertApproxEqual(pdf(3, 0, 1), 1 / (10 * Math.PI), tol);
      assertApproxEqual(pdf(-2, 0, 1), 1 / (5 * Math.PI), tol);

      // Location parameter
      assertApproxEqual(pdf(1, 1, 1), 1 / Math.PI, tol);
      assertApproxEqual(pdf(0, -3, 1), 1 / (10 * Math.PI), tol);

      // Scale parameter
      assertApproxEqual(pdf(0, 1, 3), 1 / ((10 / 3) * Math.PI), tol);
      assertApproxEqual(pdf(0, 1, 0.5), 1 / (2.5 * Math.PI), tol);

      // Invalid negative scale returns 0
      assert.equal(pdf(0, 0, -3), 0);

      // Tail limits on full real-line support (-Infinity, Infinity)
      assert.equal(pdf(-Infinity, 0, 1), 0);
      assert.equal(pdf(Infinity, 0, 1), 0);
      assert.ok(pdf(-1e6, 0, 1) < 1e-12);
      assert.ok(pdf(1e6, 0, 1) < 1e-12);
    });
  });

  describe('static cdf', () => {
    test('matches closed-form cdf values and tail limits', () => {
      // Closed form: F(x; x0, gamma) = atan((x - x0) / gamma) / pi + 0.5
      const tol = 1e-7;
      const { cdf } = jStat.cauchy;

      assertApproxEqual(cdf(0, 0, 1), 0.5, tol);
      assertApproxEqual(cdf(3, 0, 1), Math.atan(3) / Math.PI + 0.5, tol);

      assertApproxEqual(cdf(0, 1, 1), Math.atan(-1) / Math.PI + 0.5, tol);
      assertApproxEqual(cdf(3, 1, 1), Math.atan(2) / Math.PI + 0.5, tol);

      assertApproxEqual(cdf(0, 1, 2), Math.atan(-0.5) / Math.PI + 0.5, tol);
      assertApproxEqual(cdf(1, 0, 0.5), Math.atan(2) / Math.PI + 0.5, tol);

      // Tail limits
      assert.equal(cdf(-Infinity, 0, 1), 0);
      assert.equal(cdf(Infinity, 0, 1), 1);
    });

    test('is strictly increasing across the real line and bounded in [0, 1]', () => {
      const grid = [-20, -5, -1, 0, 1, 5, 20];
      for (const params of [[0, 1], [-2, 3]]) {
        let prev = -1;
        for (const x of grid) {
          const val = jStat.cauchy.cdf(x, ...params);
          assert.ok(val >= 0 && val <= 1, `cdf(${x}) out of [0, 1]: ${val}`);
          assert.ok(val > prev, `expected strictly increasing cdf at x=${x}: ${val} <= ${prev}`);
          prev = val;
        }
      }
    });
  });

  describe('static sf', () => {
    test('evaluates cancellation-free upper tails across all z branches and validates domain', () => {
      assertApproxEqual(jStat.cauchy.sf(0, 0, 1), 0.5, 1e-12);
      for (const [local, scale] of [[0, 1], [-2, 3]]) {
        for (const x of [-20, -2, 0, 2, 20]) {
          assertApproxEqual(
            jStat.cauchy.cdf(x, local, scale) + jStat.cauchy.sf(x, local, scale),
            1,
            1e-12
          );
        }
      }

      // Deep tail where 1 - cdf loses precision and representable subnormal tails when z overflows
      assertRelativeEqual(jStat.cauchy.sf(1e12, 0, 1), 1 / (Math.PI * 1e12), 1e-12);
      assertRelativeEqual(jStat.cauchy.sf(1e16, 0, 1), 1 / (Math.PI * 1e16), 1e-12);
      const subnormalTail = jStat.cauchy.sf(1e300, 0, 1e-10);
      assert.ok(subnormalTail > 0, `expected positive subnormal tail, got ${subnormalTail}`);
      assertRelativeEqual(subnormalTail, 1e-310 / Math.PI, 1e-10);
      assertRelativeEqual(jStat.cauchy.sf(1e308, -1e308, 1e-2), 5e-311 / Math.PI, 1e-10);
      assertApproxEqual(jStat.cauchy.sf(-10, 0, 1), 1 - Math.atan(0.1) / Math.PI, 1e-12);

      assert.equal(jStat.cauchy.sf(-Infinity, 0, 1), 1);
      assert.equal(jStat.cauchy.sf(Infinity, 0, 1), 0);
      assert.ok(Number.isNaN(jStat.cauchy.sf(0, 0, 0)));
      assert.ok(Number.isNaN(jStat.cauchy.sf(0, 0, -1)));
      assert.ok(Number.isNaN(jStat.cauchy.sf(NaN, 0, 1)));
      assert.ok(Number.isNaN(jStat.cauchy.sf(0, NaN, 1)));
    });
  });

  describe('static logpdf', () => {
    test('evaluates overflow-safe log-density for z > 1e8, interior, endpoints, and invalid params', () => {
      for (const [local, scale] of [[0, 1], [-2, 3]]) {
        for (const x of [-10, 0, 1, 5]) {
          assertRelativeEqual(
            Math.exp(jStat.cauchy.logpdf(x, local, scale)),
            jStat.cauchy.pdf(x, local, scale),
            1e-12
          );
        }
      }

      // Overflow-safe z > 1e8 branch
      assertApproxEqual(
        jStat.cauchy.logpdf(1e200, 0, 1),
        -Math.log(Math.PI) - 2 * Math.log(1e200),
        1e-12
      );
      assertApproxEqual(
        jStat.cauchy.logpdf(1e10, 0, 1),
        -Math.log(Math.PI) - 2 * Math.log(1e10) - Math.log1p(1e-20),
        1e-12
      );
      assert.ok(Number.isFinite(jStat.cauchy.logpdf(1e300, 0, 1e-100)));

      assert.equal(jStat.cauchy.logpdf(-Infinity, 0, 1), -Infinity);
      assert.equal(jStat.cauchy.logpdf(Infinity, 0, 1), -Infinity);
      assert.ok(Number.isNaN(jStat.cauchy.logpdf(0, 0, 0)));
      assert.ok(Number.isNaN(jStat.cauchy.logpdf(0, 0, -1)));
      assert.ok(Number.isNaN(jStat.cauchy.logpdf(NaN, 0, 1)));
      assert.ok(Number.isNaN(jStat.cauchy.logpdf(0, NaN, 1)));
    });
  });

  describe('static inv', () => {
    test('matches closed-form quantiles', () => {
      // Closed form: F^{-1}(p; x0, gamma) = x0 + gamma * tan(pi * (p - 0.5))
      assertApproxEqual(jStat.cauchy.inv(0.5, 2, 3), 2, 1e-12);
      assertApproxEqual(jStat.cauchy.inv(0.75, 2, 3), 5, 1e-12);
      assertApproxEqual(jStat.cauchy.inv(0.25, 2, 3), -1, 1e-12);
    });

    test('round-trips cdf(inv(p)) close to p', () => {
      for (const [local, scale] of [[0, 1], [-2, 3]]) {
        for (const p of ROUND_TRIP_PROBS) {
          const x = jStat.cauchy.inv(p, local, scale);
          assertApproxEqual(jStat.cauchy.cdf(x, local, scale), p, 1e-7);
        }
      }
    });
  });

  describe('static moments', () => {
    test('matches closed forms for median and mode', () => {
      // Closed form: median = mode = x0 (mean and variance are undefined and absent in 1.x)
      const cases = [
        [0, 1, 0],
        [0, 4, 0],
        [-2, 1, -2],
      ];
      for (const [local, scale, expected] of cases) {
        assert.equal(jStat.cauchy.median(local, scale), expected);
        assert.equal(jStat.cauchy.mode(local, scale), expected);
      }
    });
  });

  describe('static sample', () => {
    test('is repeatable for a fixed seed and differs across seeds', () => {
      const drawBatch = () => Array.from({ length: 8 }, () => jStat.cauchy.sample(3, 2));
      const first = withSeededRandom(102, drawBatch);
      const second = withSeededRandom(102, drawBatch);
      const other = withSeededRandom(203, drawBatch);

      assert.deepEqual(first, second);
      assert.notDeepEqual(first, other);
    });

    test('matches theoretical median within 5 asymptotic standard errors', () => {
      const n = 10000;
      const local = 3;
      const scale = 2;
      // Cauchy has no finite mean; sample median has asymptotic SE = pi * scale / (2 * sqrt(n))
      // 5 * SE gives P(|Z| > 5) < 6e-7
      const tol = (5 * Math.PI * scale) / (2 * Math.sqrt(n));

      const samples = withSeededRandom(102, () => {
        const out = new Array(n);
        for (let i = 0; i < n; i += 1) {
          const x = jStat.cauchy.sample(local, scale);
          assert.ok(Number.isFinite(x), `expected finite sample, got ${x}`);
          out[i] = x;
        }
        return out;
      });

      samples.sort((a, b) => a - b);
      const sampleMedian = (samples[n / 2 - 1] + samples[n / 2]) / 2;
      assertApproxEqual(sampleMedian, local, tol);
    });
  });

  describe('instance and data-bound forms', () => {
    const local = 1;
    const scale = 2;
    const vec = [-3, 0, 1, 5];
    const mat = [[-3, 0], [1, 5]];
    const pVec = [0.1, 0.5, 0.9];
    const pMat = [[0.1, 0.25], [0.75, 0.9]];

    test('constructs with and without new and matches static scalars and defined moments', () => {
      const d1 = jStat.cauchy(local, scale);
      const d2 = new jStat.cauchy(local, scale);

      assert.ok(d1 instanceof jStat.cauchy);
      assert.ok(d2 instanceof jStat.cauchy);

      for (const x of vec) {
        assert.equal(typeof d1.pdf(x), 'number');
        assertApproxEqual(d1.pdf(x), jStat.cauchy.pdf(x, local, scale), 0);
        assertApproxEqual(d2.pdf(x), jStat.cauchy.pdf(x, local, scale), 0);

        assert.equal(typeof d1.logpdf(x), 'number');
        assertApproxEqual(d1.logpdf(x), jStat.cauchy.logpdf(x, local, scale), 0);
        assertApproxEqual(d2.logpdf(x), jStat.cauchy.logpdf(x, local, scale), 0);

        assert.equal(typeof d1.cdf(x), 'number');
        assertApproxEqual(d1.cdf(x), jStat.cauchy.cdf(x, local, scale), 0);
        assertApproxEqual(d2.cdf(x), jStat.cauchy.cdf(x, local, scale), 0);

        assert.equal(typeof d1.sf(x), 'number');
        assertApproxEqual(d1.sf(x), jStat.cauchy.sf(x, local, scale), 0);
        assertApproxEqual(d2.sf(x), jStat.cauchy.sf(x, local, scale), 0);
      }

      for (const p of pVec) {
        assert.equal(typeof d1.inv(p), 'number');
        assertApproxEqual(d1.inv(p), jStat.cauchy.inv(p, local, scale), 0);
        assertApproxEqual(d2.inv(p), jStat.cauchy.inv(p, local, scale), 0);
      }

      for (const method of ['median', 'mode']) {
        assert.equal(d1[method](), jStat.cauchy[method](local, scale));
        assert.equal(d2[method](), jStat.cauchy[method](local, scale));
      }
    });

    test('maps pdf, logpdf, cdf, sf, and inv over vectors and matrices returning jStat instances', () => {
      const d1 = jStat.cauchy(local, scale);
      const d2 = new jStat.cauchy(local, scale);

      const pdfVecRes = d1.pdf(vec);
      const pdfMatRes = d2.pdf(mat);
      assert.ok(pdfVecRes instanceof jStat);
      assert.ok(pdfMatRes instanceof jStat);
      assertApproxDeepEqual(pdfVecRes.toArray(), vec.map((x) => jStat.cauchy.pdf(x, local, scale)), 1e-12);
      assertApproxDeepEqual(
        pdfMatRes.toArray(),
        mat.map((row) => row.map((x) => jStat.cauchy.pdf(x, local, scale))),
        1e-12
      );

      const logpdfVecRes = d1.logpdf(vec);
      const logpdfMatRes = d2.logpdf(mat);
      assert.ok(logpdfVecRes instanceof jStat);
      assert.ok(logpdfMatRes instanceof jStat);
      assertApproxDeepEqual(
        logpdfVecRes.toArray(),
        vec.map((x) => jStat.cauchy.logpdf(x, local, scale)),
        1e-12
      );
      assertApproxDeepEqual(
        logpdfMatRes.toArray(),
        mat.map((row) => row.map((x) => jStat.cauchy.logpdf(x, local, scale))),
        1e-12
      );

      const cdfVecRes = d1.cdf(vec);
      const cdfMatRes = d2.cdf(mat);
      assert.ok(cdfVecRes instanceof jStat);
      assert.ok(cdfMatRes instanceof jStat);
      assertApproxDeepEqual(cdfVecRes.toArray(), vec.map((x) => jStat.cauchy.cdf(x, local, scale)), 1e-12);
      assertApproxDeepEqual(
        cdfMatRes.toArray(),
        mat.map((row) => row.map((x) => jStat.cauchy.cdf(x, local, scale))),
        1e-12
      );

      const sfVecRes = d1.sf(vec);
      const sfMatRes = d2.sf(mat);
      assert.ok(sfVecRes instanceof jStat);
      assert.ok(sfMatRes instanceof jStat);
      assertApproxDeepEqual(sfVecRes.toArray(), vec.map((x) => jStat.cauchy.sf(x, local, scale)), 1e-12);
      assertApproxDeepEqual(
        sfMatRes.toArray(),
        mat.map((row) => row.map((x) => jStat.cauchy.sf(x, local, scale))),
        1e-12
      );

      const invVecRes = d1.inv(pVec);
      const invMatRes = d2.inv(pMat);
      assert.ok(invVecRes instanceof jStat);
      assert.ok(invMatRes instanceof jStat);
      assertApproxDeepEqual(invVecRes.toArray(), pVec.map((p) => jStat.cauchy.inv(p, local, scale)), 1e-12);
      assertApproxDeepEqual(
        invMatRes.toArray(),
        pMat.map((row) => row.map((p) => jStat.cauchy.inv(p, local, scale))),
        1e-12
      );
    });

    test('uses bound jStat data when x is omitted and preserves explicit 0 override', () => {
      const boundVec = jStat(vec).cauchy(local, scale);
      const boundMat = jStat(mat).cauchy(local, scale);
      const boundProbVec = jStat(pVec).cauchy(local, scale);
      const boundProbMat = jStat(pMat).cauchy(local, scale);

      const cdfVec = boundVec.cdf();
      const cdfMat = boundMat.cdf();
      assert.ok(cdfVec instanceof jStat);
      assert.ok(cdfMat instanceof jStat);
      assertApproxDeepEqual(cdfVec.toArray(), vec.map((x) => jStat.cauchy.cdf(x, local, scale)), 1e-12);
      assertApproxDeepEqual(
        cdfMat.toArray(),
        mat.map((row) => row.map((x) => jStat.cauchy.cdf(x, local, scale))),
        1e-12
      );

      const pdfVec = boundVec.pdf();
      const pdfMat = boundMat.pdf();
      assert.ok(pdfVec instanceof jStat);
      assert.ok(pdfMat instanceof jStat);
      assertApproxDeepEqual(pdfVec.toArray(), vec.map((x) => jStat.cauchy.pdf(x, local, scale)), 1e-12);
      assertApproxDeepEqual(
        pdfMat.toArray(),
        mat.map((row) => row.map((x) => jStat.cauchy.pdf(x, local, scale))),
        1e-12
      );

      const logpdfVec = boundVec.logpdf();
      const logpdfMat = boundMat.logpdf();
      assert.ok(logpdfVec instanceof jStat);
      assert.ok(logpdfMat instanceof jStat);
      assertApproxDeepEqual(
        logpdfVec.toArray(),
        vec.map((x) => jStat.cauchy.logpdf(x, local, scale)),
        1e-12
      );
      assertApproxDeepEqual(
        logpdfMat.toArray(),
        mat.map((row) => row.map((x) => jStat.cauchy.logpdf(x, local, scale))),
        1e-12
      );

      const sfVec = boundVec.sf();
      const sfMat = boundMat.sf();
      assert.ok(sfVec instanceof jStat);
      assert.ok(sfMat instanceof jStat);
      assertApproxDeepEqual(sfVec.toArray(), vec.map((x) => jStat.cauchy.sf(x, local, scale)), 1e-12);
      assertApproxDeepEqual(
        sfMat.toArray(),
        mat.map((row) => row.map((x) => jStat.cauchy.sf(x, local, scale))),
        1e-12
      );

      const invVec = boundProbVec.inv();
      const invMat = boundProbMat.inv();
      assert.ok(invVec instanceof jStat);
      assert.ok(invMat instanceof jStat);
      assertApproxDeepEqual(invVec.toArray(), pVec.map((p) => jStat.cauchy.inv(p, local, scale)), 1e-12);
      assertApproxDeepEqual(
        invMat.toArray(),
        pMat.map((row) => row.map((p) => jStat.cauchy.inv(p, local, scale))),
        1e-12
      );

      assert.equal(typeof boundVec.cdf(0), 'number');
      assertApproxEqual(boundVec.cdf(0), jStat.cauchy.cdf(0, local, scale), 0);
      assert.equal(typeof boundVec.sf(0), 'number');
      assertApproxEqual(boundVec.sf(0), jStat.cauchy.sf(0, local, scale), 0);
      assert.equal(typeof boundVec.pdf(0), 'number');
      assertApproxEqual(boundVec.pdf(0), jStat.cauchy.pdf(0, local, scale), 0);
      assert.equal(typeof boundVec.logpdf(0), 'number');
      assertApproxEqual(boundVec.logpdf(0), jStat.cauchy.logpdf(0, local, scale), 0);
    });

    test('samples scalar numbers and fills vectors and matrices in place', () => {
      const d1 = jStat.cauchy(local, scale);
      const d2 = new jStat.cauchy(local, scale);

      const scalar = withSeededRandom(304, () => d1.sample());
      assert.equal(typeof scalar, 'number');
      assert.ok(Number.isFinite(scalar));

      const expectedVec = withSeededRandom(305, () => [d1.sample(), d1.sample(), d1.sample()]);
      const vecBuf = [0, 0, 0];
      const vecRet = withSeededRandom(305, () => d2.sample(vecBuf));
      assert.equal(vecRet, vecBuf);
      assert.deepEqual(vecBuf, expectedVec);

      const expectedMat = withSeededRandom(306, () => [
        [d1.sample(), d1.sample()],
        [d1.sample(), d1.sample()],
      ]);
      const matBuf = [[0, 0], [0, 0]];
      const matRet = withSeededRandom(306, () => d2.sample(matBuf));
      assert.equal(matRet, matBuf);
      assert.deepEqual(matBuf, expectedMat);
    });
  });
});
