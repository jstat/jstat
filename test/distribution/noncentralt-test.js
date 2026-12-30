'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const {
  jStat,
  assertApproxEqual,
  assertApproxDeepEqual,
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

  describe('instance and data-bound forms', () => {
    const dof = 3;
    const ncp = 2;
    const vec = [-0.5, 0, 0.5, 7];
    const mat = [[-0.5, 0], [0.5, 7]];

    test('constructs with and without new and matches static pdf and cdf scalars', () => {
      const d1 = jStat.noncentralt(dof, ncp);
      const d2 = new jStat.noncentralt(dof, ncp);

      assert.ok(d1 instanceof jStat.noncentralt);
      assert.ok(d2 instanceof jStat.noncentralt);

      for (const x of vec) {
        assert.equal(typeof d1.pdf(x), 'number');
        assertApproxEqual(d1.pdf(x), jStat.noncentralt.pdf(x, dof, ncp), 0);
        assertApproxEqual(d2.pdf(x), jStat.noncentralt.pdf(x, dof, ncp), 0);

        assert.equal(typeof d1.cdf(x), 'number');
        assertApproxEqual(d1.cdf(x), jStat.noncentralt.cdf(x, dof, ncp), 0);
        assertApproxEqual(d2.cdf(x), jStat.noncentralt.cdf(x, dof, ncp), 0);
      }
    });

    test('maps pdf and cdf over vectors and matrices returning jStat instances', () => {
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
    });

    test('uses bound jStat data when x is omitted and preserves explicit 0 override', () => {
      const boundVec = jStat(vec).noncentralt(dof, ncp);
      const boundMat = jStat(mat).noncentralt(dof, ncp);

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

      assert.equal(typeof boundVec.cdf(0), 'number');
      assertApproxEqual(boundVec.cdf(0), jStat.noncentralt.cdf(0, dof, ncp), 0);
      assert.equal(typeof boundVec.pdf(0), 'number');
      assertApproxEqual(boundVec.pdf(0), jStat.noncentralt.pdf(0, dof, ncp), 0);
    });
  });
});
