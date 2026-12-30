'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const {
  jStat,
  assertApproxEqual,
  assertApproxDeepEqual,
} = require('../helpers.js');

const TOL = 1e-12;

describe('jStat.negbin', () => {
  test('pdf matches reference value, geometric special case, boundaries, and invalid k', () => {
    assertApproxEqual(jStat.negbin.pdf(10, 5, 0.25), 0.05504866037517786, TOL);

    // Geometric special case (r = 1): P(X = k) = (1 - p)^k * p
    for (const k of [0, 1, 3, 5]) {
      assertApproxEqual(jStat.negbin.pdf(k, 1, 0.4), Math.pow(0.6, k) * 0.4, TOL);
    }

    assertApproxEqual(jStat.negbin.pdf(0, 3, 0.5), 0.125, TOL);
    assert.equal(jStat.negbin.pdf(0, 3, 1), 1);
    assert.equal(jStat.negbin.pdf(1, 3, 1), 0);

    assert.equal(jStat.negbin.pdf(-1, 5, 0.25), false);
    assert.equal(jStat.negbin.pdf(1.5, 5, 0.25), false);
  });

  test('cdf matches reference value, geometric special case, boundaries, and flooring', () => {
    assertApproxEqual(jStat.negbin.cdf(10, 5, 0.25), 0.3135140584781766, TOL);
    assertApproxEqual(jStat.negbin.cdf(3, 1, 0.4), 1 - Math.pow(0.6, 4), TOL);

    assert.equal(jStat.negbin.cdf(-1, 5, 0.25), 0);
    assert.equal(jStat.negbin.cdf(0, 3, 1), 1);
    assert.equal(jStat.negbin.cdf(2.7, 3, 0.6), jStat.negbin.cdf(2, 3, 0.6));
  });

  test('PMF sums to 1 over finite/truncated support and CDF matches running PDF sum', () => {
    // Degenerate finite support at p = 1
    assert.equal(jStat.negbin.pdf(0, 3, 1), 1);
    assert.equal(jStat.negbin.pdf(1, 3, 1), 0);
    assert.equal(jStat.negbin.cdf(0, 3, 1), 1);

    // Truncated support where tail probability P(X > 80) < 1e-20
    let runningSum = 0;
    for (let k = 0; k <= 80; k += 1) {
      runningSum += jStat.negbin.pdf(k, 3, 0.5);
      assertApproxEqual(
        jStat.negbin.cdf(k, 3, 0.5),
        runningSum,
        TOL,
        `negbin(3, 0.5) cdf at k=${k}`
      );
    }
    assertApproxEqual(runningSum, 1, TOL);
  });

  describe('negbin instance and data-bound forms', () => {
    test('supports factory, new, scalar, vector, matrix, and data-bound pdf and cdf', () => {
      const inst = jStat.negbin(5, 0.25);
      const instNew = new jStat.negbin(5, 0.25);
      assert.ok(inst instanceof jStat.negbin);
      assert.ok(instNew instanceof jStat.negbin);

      assertApproxEqual(inst.pdf(10), jStat.negbin.pdf(10, 5, 0.25), TOL);
      assertApproxEqual(instNew.cdf(10), jStat.negbin.cdf(10, 5, 0.25), TOL);

      const vec = [2, 5, 10];
      const mat = [[1, 3], [6, 10]];
      const boundVec = jStat(vec).negbin(5, 0.25);
      const boundMat = jStat(mat).negbin(5, 0.25);
      assert.ok(boundVec instanceof jStat.negbin);
      assert.ok(boundMat instanceof jStat.negbin);

      const expectedVecPdf = vec.map((k) => jStat.negbin.pdf(k, 5, 0.25));
      const expectedMatPdf = mat.map((row) => row.map((k) => jStat.negbin.pdf(k, 5, 0.25)));
      const expectedVecCdf = vec.map((k) => jStat.negbin.cdf(k, 5, 0.25));
      const expectedMatCdf = mat.map((row) => row.map((k) => jStat.negbin.cdf(k, 5, 0.25)));

      const vecPdf = inst.pdf(vec);
      assert.ok(vecPdf instanceof jStat);
      assertApproxDeepEqual(vecPdf.toArray(), expectedVecPdf, TOL);

      const matPdf = inst.pdf(mat);
      assert.ok(matPdf instanceof jStat);
      assertApproxDeepEqual(matPdf.toArray(), expectedMatPdf, TOL);

      const vecCdf = inst.cdf(vec);
      assert.ok(vecCdf instanceof jStat);
      assertApproxDeepEqual(vecCdf.toArray(), expectedVecCdf, TOL);

      const matCdf = inst.cdf(mat);
      assert.ok(matCdf instanceof jStat);
      assertApproxDeepEqual(matCdf.toArray(), expectedMatCdf, TOL);

      const boundVecPdf = boundVec.pdf();
      assert.ok(boundVecPdf instanceof jStat);
      assertApproxDeepEqual(boundVecPdf.toArray(), expectedVecPdf, TOL);

      const boundMatPdf = boundMat.pdf();
      assert.ok(boundMatPdf instanceof jStat);
      assertApproxDeepEqual(boundMatPdf.toArray(), expectedMatPdf, TOL);

      const boundVecCdf = boundVec.cdf();
      assert.ok(boundVecCdf instanceof jStat);
      assertApproxDeepEqual(boundVecCdf.toArray(), expectedVecCdf, TOL);

      const boundMatCdf = boundMat.cdf();
      assert.ok(boundMatCdf instanceof jStat);
      assertApproxDeepEqual(boundMatCdf.toArray(), expectedMatCdf, TOL);

      // Explicit 0 evaluates at scalar 0 rather than mapping bound data
      assertApproxEqual(boundVec.pdf(0), jStat.negbin.pdf(0, 5, 0.25), TOL);
      assertApproxEqual(boundVec.cdf(0), jStat.negbin.cdf(0, 5, 0.25), TOL);
    });
  });
});
