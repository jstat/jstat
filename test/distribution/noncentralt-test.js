'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const {
  jStat,
  assertApproxEqual,
  assertApproxDeepEqual,
  assertRelativeEqual,
} = require('../helpers.js');

describe('jStat.noncentralt', () => {
  describe('static pdf', () => {
    test('matches R dt(x, df, ncp) reference values', () => {
      // Reference: R dt(x, df, ncp)
      const tol = 1e-7;
      assertApproxEqual(jStat.noncentralt.pdf(-0.5, 3, 2), 0.0159905834194889, tol);
      assertApproxEqual(jStat.noncentralt.pdf(0.5, 3, 2), 0.1296653879954894, tol);
      assertApproxEqual(jStat.noncentralt.pdf(7, 3, 2), 0.01796331192039574, tol);

      assertApproxEqual(jStat.noncentralt.pdf(23, 8, 25), 0.06329514733502346, tol);
      assertApproxEqual(jStat.noncentralt.pdf(30, 8, 25), 0.04088472607966773, tol);

      assertApproxEqual(jStat.noncentralt.pdf(2, 28, 5), 0.006044279465609167, tol);
      assertApproxEqual(jStat.noncentralt.pdf(8, 28, 5), 0.02883829067311495, tol);
    });

    test('matches studentt.pdf when ncp = 0', () => {
      for (const dof of [3, 10]) {
        for (const x of [-2, -0.5, 0, 0.5, 2]) {
          assertApproxEqual(
            jStat.noncentralt.pdf(x, dof, 0),
            jStat.studentt.pdf(x, dof),
            1e-12
          );
        }
      }
    });

    test('matches x = 0 closed forms, reflection symmetry, and tail decay', () => {
      // Closed form at x = 0:
      // f(0; dof, ncp) = Gamma((dof + 1)/2) / (sqrt(pi * dof) * Gamma(dof/2)) * exp(-ncp^2 / 2)
      // For dof = 1: exp(-ncp^2 / 2) / pi; for dof = 2: exp(-ncp^2 / 2) / (2 * sqrt(2))
      assertApproxEqual(jStat.noncentralt.pdf(0, 1, 2), Math.exp(-2) / Math.PI, 1e-7);
      assertApproxEqual(jStat.noncentralt.pdf(0, 1, -1.5), Math.exp(-1.125) / Math.PI, 1e-7);
      assertApproxEqual(jStat.noncentralt.pdf(0, 2, 2), Math.exp(-2) / (2 * Math.SQRT2), 1e-7);

      // Reflection symmetry: f(-x; dof, -ncp) = f(x; dof, ncp)
      assertApproxEqual(
        jStat.noncentralt.pdf(-1.5, 5, -2),
        jStat.noncentralt.pdf(1.5, 5, 2),
        1e-7
      );

      // Tail decay on full real-line support (-Infinity, Infinity)
      assert.ok(jStat.noncentralt.pdf(-20, 5, 2) < 1e-7);
      assert.ok(jStat.noncentralt.pdf(30, 5, 2) < 1e-5);
    });
  });

  describe('static cdf', () => {
    test('matches R pt(x, df, ncp) reference values', () => {
      // Reference: R pt(x, df, ncp)
      const tol = 1e-7;
      assertApproxEqual(jStat.noncentralt.cdf(-0.5, 3, 2), 0.007800301076444027, tol);
      assertApproxEqual(jStat.noncentralt.cdf(0.5, 3, 2), 0.06547898556460677, tol);
      assertApproxEqual(jStat.noncentralt.cdf(7, 3, 2), 0.9527511310481739, tol);

      assertApproxEqual(jStat.noncentralt.cdf(23, 8, 25), 0.3084615014611897, tol);
      assertApproxEqual(jStat.noncentralt.cdf(30, 8, 25), 0.695466162732754, tol);

      assertApproxEqual(jStat.noncentralt.cdf(2, 28, 5), 0.001787373536766708, tol);
      assertApproxEqual(jStat.noncentralt.cdf(8, 28, 5), 0.9790186262147481, tol);
    });

    test('matches studentt.cdf when ncp = 0', () => {
      for (const dof of [3, 10]) {
        for (const x of [-2, -0.5, 0, 0.5, 2]) {
          assertApproxEqual(
            jStat.noncentralt.cdf(x, dof, 0),
            jStat.studentt.cdf(x, dof),
            1e-12
          );
        }
      }
    });

    test('matches x = 0 closed form, reflection symmetry, and tail decay', () => {
      // Closed form at x = 0: P(T <= 0) = P(Z + ncp <= 0) = Phi(-ncp)
      // Reference: R pnorm(-2) = 0.02275013194817921, R pnorm(1) = 0.8413447460685429
      assertApproxEqual(jStat.noncentralt.cdf(0, 5, 2), 0.02275013194817921, 1e-7);
      assertApproxEqual(jStat.noncentralt.cdf(0, 5, -1), 0.8413447460685429, 1e-7);

      // Reflection symmetry: F(-x; dof, -ncp) = 1 - F(x; dof, ncp)
      assertApproxEqual(
        jStat.noncentralt.cdf(-1.5, 5, -2),
        1 - jStat.noncentralt.cdf(1.5, 5, 2),
        1e-7
      );

      // Tail decay
      assert.ok(jStat.noncentralt.cdf(-20, 5, 2) < 1e-7);
      assert.ok(jStat.noncentralt.cdf(30, 5, 2) > 0.9999);
    });

    test('is strictly increasing across the real line and bounded in [0, 1]', () => {
      const cases = [
        { params: [3, 2], grid: [-5, -1, 0, 1, 2, 4, 8, 15] },
        { params: [5, -2], grid: [-10, -4, -1, 0, 1, 4] },
      ];
      for (const { params, grid } of cases) {
        let prev = -1;
        for (const x of grid) {
          const val = jStat.noncentralt.cdf(x, ...params);
          assert.ok(val >= 0 && val <= 1, `cdf(${x}) out of [0, 1]: ${val}`);
          assert.ok(val > prev, `expected strictly increasing cdf at x=${x}: ${val} <= ${prev}`);
          prev = val;
        }
      }
    });
  });

  describe('static sf', () => {
    test('enforces exact sign-flip symmetry, cancellation-free tails, and domain validation', () => {
      for (const [x, dof, ncp] of [
        [0, 5, 0],
        [2, 5, 0],
        [-2, 5, 0],
        [0.5, 3, 2],
        [-0.5, 3, 2],
        [7, 3, 2],
        [-7, 3, -2],
        [23, 8, 25],
        [60, 1e6, 40],
        [1e6, 2, 1e6],
      ]) {
        assert.equal(
          Object.is(jStat.noncentralt.sf(x, dof, ncp), jStat.noncentralt.cdf(-x, dof, -ncp)),
          true,
          `exact symmetry at (${x}, ${dof}, ${ncp})`
        );
      }

      assertRelativeEqual(jStat.noncentralt.sf(60, 1e6, 40), 3.948731238512362e-89, 1e-10);
      assertRelativeEqual(jStat.noncentralt.sf(1e200, 1, 2), 1.602543722134024e-200, 1e-10);
      assertRelativeEqual(jStat.noncentralt.sf(1e6, 2, 1e6), 0.6321205588281898, 1e-12);
      assert.ok(jStat.noncentralt.sf(1e-8, 5, 2) < jStat.noncentralt.sf(0, 5, 2));

      // CR2 continuity check across large-dof center where y crosses 1e-8
      const cA = jStat.noncentralt.cdf(100, 1e12, 100);
      const cB = jStat.noncentralt.cdf(100.000001, 1e12, 100);
      assertRelativeEqual(cB - cA, jStat.noncentralt.pdf(100.0000005, 1e12, 100) * 1e-6, 1e-6);

      assert.equal(jStat.noncentralt.sf(-Infinity, 5, 2), 1);
      assert.equal(jStat.noncentralt.sf(Infinity, 5, 2), 0);
      assert.ok(Number.isNaN(jStat.noncentralt.sf(1, 0, 2)));
      assert.ok(Number.isNaN(jStat.noncentralt.sf(1, 5, Infinity)));
      assert.ok(Number.isNaN(jStat.noncentralt.sf(NaN, 5, 2)));
    });
  });

  describe('static logpdf', () => {
    test('evaluates direct log-space density in same-sign, opposite-sign, and large-ncp regimes', () => {
      for (const [x, dof, ncp] of [
        [0, 5, 2],
        [0.5, 3, 2],
        [-0.5, 3, 2],
        [23, 8, 25],
        [2, 28, 5],
      ]) {
        assertRelativeEqual(
          Math.exp(jStat.noncentralt.logpdf(x, dof, ncp)),
          jStat.noncentralt.pdf(x, dof, ncp),
          1e-12
        );
      }

      assert.equal(jStat.noncentralt.pdf(-40, 5, 40), 0);
      assertApproxEqual(jStat.noncentralt.logpdf(-40, 5, 40), -837.7119137138968, 1e-9);
      assertApproxEqual(jStat.noncentralt.logpdf(2.5, 1e6, 2), -1.043940267576523, 1e-10);
      assertApproxEqual(jStat.noncentralt.logpdf(1e6, 2, 1e6), -14.122363377406328, 1e-10);
      assertRelativeEqual(jStat.noncentralt.logpdf(3000, 1e8, 1000), -1914665.854293074, 1e-12);

      assert.equal(jStat.noncentralt.logpdf(-Infinity, 5, 2), -Infinity);
      assert.equal(jStat.noncentralt.logpdf(Infinity, 5, 2), -Infinity);
      assert.ok(Number.isNaN(jStat.noncentralt.logpdf(1, 0, 2)));
      assert.ok(Number.isNaN(jStat.noncentralt.logpdf(1, 5, NaN)));
      assert.ok(Number.isNaN(jStat.noncentralt.logpdf(NaN, 5, 2)));
    });
  });

  describe('static inv', () => {
    test('matches all 6 SciPy nct.ppf checkpoints within relative error 1e-10 and handles boundaries', () => {
      const checkpoints = [
        [0.5, 10, 2, 2.05369115111849],
        [0.95, 10, 2, 4.3574751786644],
        [0.05, 5, -3, -7.09988837557594],
        [0.5, 10, 30, 31.0330643828744],
        [0.99, 10, 40, 79.2432286178877],
        [1e-6, 15, 2, -3.59834763012498],
      ];
      for (const [p, dof, ncp, expected] of checkpoints) {
        const q = jStat.noncentralt.inv(p, dof, ncp);
        assertRelativeEqual(q, expected, 1e-10, `noncentralt.inv(${p}, ${dof}, ${ncp})`);
      }

      // CR1 fractional-dof quartile round-trip and CDF + SF complement consistency
      const q25 = jStat.noncentralt.inv(0.25, 0.02, 2);
      assertRelativeEqual(q25, 131566.7375845174, 1e-10);
      assertApproxEqual(jStat.noncentralt.cdf(q25, 0.02, 2), 0.25, 1e-12);
      assertApproxEqual(
        jStat.noncentralt.cdf(q25, 0.02, 2) + jStat.noncentralt.sf(q25, 0.02, 2),
        1,
        1e-12
      );

      assert.equal(jStat.noncentralt.inv(0, 10, 2), -Infinity);
      assert.equal(jStat.noncentralt.inv(1, 10, 2), Infinity);
      assert.equal(
        Object.is(jStat.noncentralt.inv(0.75, 10, 0), jStat.studentt.inv(0.75, 10)),
        true
      );
      assert.ok(Number.isNaN(jStat.noncentralt.inv(-0.1, 10, 2)));
      assert.ok(Number.isNaN(jStat.noncentralt.inv(1.1, 10, 2)));
      assert.ok(Number.isNaN(jStat.noncentralt.inv(0.5, 0, 2)));
      assert.ok(Number.isNaN(jStat.noncentralt.inv(NaN, 10, 2)));
    });
  });

  describe('instance and data-bound forms', () => {
    const dof = 3;
    const ncp = 2;
    const vec = [-0.5, 0, 0.5, 7];
    const mat = [[-0.5, 0], [0.5, 7]];
    const pVec = [0.1, 0.5, 0.9];
    const pMat = [[0.1, 0.25], [0.75, 0.9]];

    test('constructs with and without new and matches static pdf, logpdf, cdf, sf, and inv scalars', () => {
      const d1 = jStat.noncentralt(dof, ncp);
      const d2 = new jStat.noncentralt(dof, ncp);

      assert.ok(d1 instanceof jStat.noncentralt);
      assert.ok(d2 instanceof jStat.noncentralt);

      for (const x of vec) {
        assert.equal(typeof d1.pdf(x), 'number');
        assertApproxEqual(d1.pdf(x), jStat.noncentralt.pdf(x, dof, ncp), 0);
        assertApproxEqual(d2.pdf(x), jStat.noncentralt.pdf(x, dof, ncp), 0);

        assert.equal(typeof d1.logpdf(x), 'number');
        assertApproxEqual(d1.logpdf(x), jStat.noncentralt.logpdf(x, dof, ncp), 0);
        assertApproxEqual(d2.logpdf(x), jStat.noncentralt.logpdf(x, dof, ncp), 0);

        assert.equal(typeof d1.cdf(x), 'number');
        assertApproxEqual(d1.cdf(x), jStat.noncentralt.cdf(x, dof, ncp), 0);
        assertApproxEqual(d2.cdf(x), jStat.noncentralt.cdf(x, dof, ncp), 0);

        assert.equal(typeof d1.sf(x), 'number');
        assertApproxEqual(d1.sf(x), jStat.noncentralt.sf(x, dof, ncp), 0);
        assertApproxEqual(d2.sf(x), jStat.noncentralt.sf(x, dof, ncp), 0);
      }

      for (const p of pVec) {
        assert.equal(typeof d1.inv(p), 'number');
        assertApproxEqual(d1.inv(p), jStat.noncentralt.inv(p, dof, ncp), 0);
        assertApproxEqual(d2.inv(p), jStat.noncentralt.inv(p, dof, ncp), 0);
      }
    });

    test('maps pdf, logpdf, cdf, sf, and inv over vectors and matrices returning jStat instances', () => {
      const d1 = jStat.noncentralt(dof, ncp);
      const d2 = new jStat.noncentralt(dof, ncp);

      const pdfVecRes = d1.pdf(vec);
      const pdfMatRes = d2.pdf(mat);
      assert.ok(pdfVecRes instanceof jStat);
      assert.ok(pdfMatRes instanceof jStat);
      assertApproxDeepEqual(
        pdfVecRes.toArray(),
        vec.map((x) => jStat.noncentralt.pdf(x, dof, ncp)),
        1e-12
      );
      assertApproxDeepEqual(
        pdfMatRes.toArray(),
        mat.map((row) => row.map((x) => jStat.noncentralt.pdf(x, dof, ncp))),
        1e-12
      );

      const logpdfVecRes = d1.logpdf(vec);
      const logpdfMatRes = d2.logpdf(mat);
      assert.ok(logpdfVecRes instanceof jStat);
      assert.ok(logpdfMatRes instanceof jStat);
      assertApproxDeepEqual(
        logpdfVecRes.toArray(),
        vec.map((x) => jStat.noncentralt.logpdf(x, dof, ncp)),
        1e-12
      );
      assertApproxDeepEqual(
        logpdfMatRes.toArray(),
        mat.map((row) => row.map((x) => jStat.noncentralt.logpdf(x, dof, ncp))),
        1e-12
      );

      const cdfVecRes = d1.cdf(vec);
      const cdfMatRes = d2.cdf(mat);
      assert.ok(cdfVecRes instanceof jStat);
      assert.ok(cdfMatRes instanceof jStat);
      assertApproxDeepEqual(
        cdfVecRes.toArray(),
        vec.map((x) => jStat.noncentralt.cdf(x, dof, ncp)),
        1e-12
      );
      assertApproxDeepEqual(
        cdfMatRes.toArray(),
        mat.map((row) => row.map((x) => jStat.noncentralt.cdf(x, dof, ncp))),
        1e-12
      );

      const sfVecRes = d1.sf(vec);
      const sfMatRes = d2.sf(mat);
      assert.ok(sfVecRes instanceof jStat);
      assert.ok(sfMatRes instanceof jStat);
      assertApproxDeepEqual(
        sfVecRes.toArray(),
        vec.map((x) => jStat.noncentralt.sf(x, dof, ncp)),
        1e-12
      );
      assertApproxDeepEqual(
        sfMatRes.toArray(),
        mat.map((row) => row.map((x) => jStat.noncentralt.sf(x, dof, ncp))),
        1e-12
      );

      const invVecRes = d1.inv(pVec);
      const invMatRes = d2.inv(pMat);
      assert.ok(invVecRes instanceof jStat);
      assert.ok(invMatRes instanceof jStat);
      assertApproxDeepEqual(
        invVecRes.toArray(),
        pVec.map((p) => jStat.noncentralt.inv(p, dof, ncp)),
        1e-12
      );
      assertApproxDeepEqual(
        invMatRes.toArray(),
        pMat.map((row) => row.map((p) => jStat.noncentralt.inv(p, dof, ncp))),
        1e-12
      );
    });

    test('uses bound jStat data when x or p is omitted and preserves explicit 0 override', () => {
      const boundVec = jStat(vec).noncentralt(dof, ncp);
      const boundMat = jStat(mat).noncentralt(dof, ncp);
      const boundProbVec = jStat(pVec).noncentralt(dof, ncp);
      const boundProbMat = jStat(pMat).noncentralt(dof, ncp);

      const cdfVec = boundVec.cdf();
      const cdfMat = boundMat.cdf();
      assert.ok(cdfVec instanceof jStat);
      assert.ok(cdfMat instanceof jStat);
      assertApproxDeepEqual(
        cdfVec.toArray(),
        vec.map((x) => jStat.noncentralt.cdf(x, dof, ncp)),
        1e-12
      );
      assertApproxDeepEqual(
        cdfMat.toArray(),
        mat.map((row) => row.map((x) => jStat.noncentralt.cdf(x, dof, ncp))),
        1e-12
      );

      const pdfVec = boundVec.pdf();
      const pdfMat = boundMat.pdf();
      assert.ok(pdfVec instanceof jStat);
      assert.ok(pdfMat instanceof jStat);
      assertApproxDeepEqual(
        pdfVec.toArray(),
        vec.map((x) => jStat.noncentralt.pdf(x, dof, ncp)),
        1e-12
      );
      assertApproxDeepEqual(
        pdfMat.toArray(),
        mat.map((row) => row.map((x) => jStat.noncentralt.pdf(x, dof, ncp))),
        1e-12
      );

      const logpdfVec = boundVec.logpdf();
      const logpdfMat = boundMat.logpdf();
      assert.ok(logpdfVec instanceof jStat);
      assert.ok(logpdfMat instanceof jStat);
      assertApproxDeepEqual(
        logpdfVec.toArray(),
        vec.map((x) => jStat.noncentralt.logpdf(x, dof, ncp)),
        1e-12
      );
      assertApproxDeepEqual(
        logpdfMat.toArray(),
        mat.map((row) => row.map((x) => jStat.noncentralt.logpdf(x, dof, ncp))),
        1e-12
      );

      const sfVec = boundVec.sf();
      const sfMat = boundMat.sf();
      assert.ok(sfVec instanceof jStat);
      assert.ok(sfMat instanceof jStat);
      assertApproxDeepEqual(
        sfVec.toArray(),
        vec.map((x) => jStat.noncentralt.sf(x, dof, ncp)),
        1e-12
      );
      assertApproxDeepEqual(
        sfMat.toArray(),
        mat.map((row) => row.map((x) => jStat.noncentralt.sf(x, dof, ncp))),
        1e-12
      );

      const invVec = boundProbVec.inv();
      const invMat = boundProbMat.inv();
      assert.ok(invVec instanceof jStat);
      assert.ok(invMat instanceof jStat);
      assertApproxDeepEqual(
        invVec.toArray(),
        pVec.map((p) => jStat.noncentralt.inv(p, dof, ncp)),
        1e-12
      );
      assertApproxDeepEqual(
        invMat.toArray(),
        pMat.map((row) => row.map((p) => jStat.noncentralt.inv(p, dof, ncp))),
        1e-12
      );

      assert.equal(typeof boundVec.cdf(0), 'number');
      assertApproxEqual(boundVec.cdf(0), jStat.noncentralt.cdf(0, dof, ncp), 0);
      assert.equal(typeof boundVec.sf(0), 'number');
      assertApproxEqual(boundVec.sf(0), jStat.noncentralt.sf(0, dof, ncp), 0);
      assert.equal(typeof boundVec.pdf(0), 'number');
      assertApproxEqual(boundVec.pdf(0), jStat.noncentralt.pdf(0, dof, ncp), 0);
      assert.equal(typeof boundVec.logpdf(0), 'number');
      assertApproxEqual(boundVec.logpdf(0), jStat.noncentralt.logpdf(0, dof, ncp), 0);
      assert.equal(boundProbVec.inv(0), -Infinity);
    });
  });
});
