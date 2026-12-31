'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const {
  jStat,
  assertApproxEqual,
  assertApproxDeepEqual,
  assertRelativeEqual,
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

  test('sf computes O(1) cancellation-free tails, fractional r, boundaries, and invalid NaN', () => {
    for (const [k, r, p] of [[0, 5, 0.25], [10, 5, 0.25], [3, 1, 0.4], [15, 3, 0.5]]) {
      assertApproxEqual(
        jStat.negbin.sf(k, r, p) + jStat.negbin.cdf(k, r, p),
        1,
        TOL,
        `negbin(${r}, ${p}) sf + cdf at k=${k}`
      );
    }

    // Geometric special case (r = 1): P(X > k) = (1 - p)^(k + 1)
    assertRelativeEqual(jStat.negbin.sf(3, 1, 0.4), Math.pow(0.6, 4), 1e-12);
    // O(1) large-x evaluation
    assertApproxEqual(jStat.negbin.sf(1000, 1000, 0.5), 1 - 0.5089195055728136, 1e-12);
    // Cancellation-free fractional r and tiny p (including across x=199, 200)
    assertRelativeEqual(jStat.negbin.sf(1, 1e-10, 0.25), 6.362943611277721e-11, 1e-12);
    assertRelativeEqual(jStat.negbin.sf(1, 0.01, 1e-20), 0.3627330820750048, 1e-12);
    const sf199e5 = jStat.negbin.sf(199, 1e-18, 1e-5);
    const sf200e5 = jStat.negbin.sf(200, 1e-18, 1e-5);
    assertRelativeEqual(sf199e5, 5.641883532229859e-18, 1e-12);
    assertRelativeEqual(sf200e5, 5.636893522286422e-18, 1e-12);
    assert.ok(sf200e5 > 0 && sf200e5 < sf199e5);
    const sf199e6 = jStat.negbin.sf(199, 1e-18, 1e-6);
    const sf200e6 = jStat.negbin.sf(200, 1e-18, 1e-6);
    assertRelativeEqual(sf199e6, 7.942678599992761e-18, 1e-12);
    assertRelativeEqual(sf200e6, 7.937679599893267e-18, 1e-12);
    assert.ok(sf200e6 > 0 && sf200e6 < sf199e6);

    assert.equal(jStat.negbin.sf(-1, 5, 0.25), 1);
    assert.equal(jStat.negbin.sf(Infinity, 5, 0.25), 0);
    assert.equal(jStat.negbin.sf(5, 5, 0), 1);
    assert.equal(jStat.negbin.sf(0, 5, 1), 0);
    assert.equal(jStat.negbin.sf(2.7, 3, 0.6), jStat.negbin.sf(2, 3, 0.6));

    assert.ok(Number.isNaN(jStat.negbin.sf(2, 5, -0.1)));
    assert.ok(Number.isNaN(jStat.negbin.sf(2, 5, 1.1)));
    assert.ok(Number.isNaN(jStat.negbin.sf(2, 0, 0.5)));
    assert.ok(Number.isNaN(jStat.negbin.sf(2, Infinity, 0.5)));
    assert.ok(Number.isNaN(jStat.negbin.sf(NaN, 5, 0.5)));
  });

  test('logpdf computes direct log-PMF including fractional r, boundaries, and invalid NaN', () => {
    for (const [k, r, p] of [[0, 3, 0.5], [10, 5, 0.25], [3, 1, 0.4]]) {
      assertApproxEqual(
        Math.exp(jStat.negbin.logpdf(k, r, p)),
        jStat.negbin.pdf(k, r, p),
        TOL,
        `exp(negbin.logpdf(${k}, ${r}, ${p}))`
      );
    }

    // Valid fractional 0 < r < 1 must return finite log-PMF, not NaN
    assertApproxEqual(jStat.negbin.logpdf(3, 0.5, 0.4), -3.1537730470407292, 1e-12);
    assert.ok(Number.isFinite(jStat.negbin.logpdf(5000, 5000, 0.5)));
    const pNearOne = 1 - 1e-15;
    const nbLargeRare = jStat.negbin.logpdf(1, 1e15, pNearOne);
    assert.ok(nbLargeRare < 0, 'negbin.logpdf(1, 1e15, 1 - 1e-15) must be negative');
    assertApproxEqual(
      nbLargeRare,
      Math.log(1e15 * (1 - pNearOne)) + 1e15 * Math.log1p(pNearOne - 1),
      1e-12
    );

    assert.equal(jStat.negbin.logpdf(0, 5, 1), 0);
    assert.equal(jStat.negbin.logpdf(1, 5, 1), -Infinity);
    assert.equal(jStat.negbin.logpdf(0, 5, 0), -Infinity);
    assert.equal(jStat.negbin.logpdf(-1, 5, 0.25), -Infinity);
    assert.equal(jStat.negbin.logpdf(1.5, 5, 0.25), -Infinity);

    assert.ok(Number.isNaN(jStat.negbin.logpdf(2, 5, -0.1)));
    assert.ok(Number.isNaN(jStat.negbin.logpdf(2, 5, 1.1)));
    assert.ok(Number.isNaN(jStat.negbin.logpdf(2, 0, 0.5)));
    assert.ok(Number.isNaN(jStat.negbin.logpdf(2, Infinity, 0.5)));
    assert.ok(Number.isNaN(jStat.negbin.logpdf(NaN, 5, 0.5)));
  });

  describe('negbin instance and data-bound forms', () => {
    test('supports factory, new, scalar, vector, matrix, and data-bound pdf, logpdf, cdf, and sf', () => {
      const inst = jStat.negbin(5, 0.25);
      const instNew = new jStat.negbin(5, 0.25);
      assert.ok(inst instanceof jStat.negbin);
      assert.ok(instNew instanceof jStat.negbin);

      assertApproxEqual(inst.pdf(10), jStat.negbin.pdf(10, 5, 0.25), TOL);
      assertApproxEqual(inst.logpdf(10), jStat.negbin.logpdf(10, 5, 0.25), TOL);
      assertApproxEqual(instNew.cdf(10), jStat.negbin.cdf(10, 5, 0.25), TOL);
      assertApproxEqual(instNew.sf(10), jStat.negbin.sf(10, 5, 0.25), TOL);

      const vec = [2, 5, 10];
      const mat = [[1, 3], [6, 10]];
      const boundVec = jStat(vec).negbin(5, 0.25);
      const boundMat = jStat(mat).negbin(5, 0.25);
      assert.ok(boundVec instanceof jStat.negbin);
      assert.ok(boundMat instanceof jStat.negbin);

      const expectedVecPdf = vec.map((k) => jStat.negbin.pdf(k, 5, 0.25));
      const expectedMatPdf = mat.map((row) => row.map((k) => jStat.negbin.pdf(k, 5, 0.25)));
      const expectedVecLogpdf = vec.map((k) => jStat.negbin.logpdf(k, 5, 0.25));
      const expectedMatLogpdf = mat.map((row) => row.map((k) => jStat.negbin.logpdf(k, 5, 0.25)));
      const expectedVecCdf = vec.map((k) => jStat.negbin.cdf(k, 5, 0.25));
      const expectedMatCdf = mat.map((row) => row.map((k) => jStat.negbin.cdf(k, 5, 0.25)));
      const expectedVecSf = vec.map((k) => jStat.negbin.sf(k, 5, 0.25));
      const expectedMatSf = mat.map((row) => row.map((k) => jStat.negbin.sf(k, 5, 0.25)));

      const vecPdf = inst.pdf(vec);
      assert.ok(vecPdf instanceof jStat);
      assertApproxDeepEqual(vecPdf.toArray(), expectedVecPdf, TOL);

      const matPdf = inst.pdf(mat);
      assert.ok(matPdf instanceof jStat);
      assertApproxDeepEqual(matPdf.toArray(), expectedMatPdf, TOL);

      const vecLogpdf = inst.logpdf(vec);
      assert.ok(vecLogpdf instanceof jStat);
      assertApproxDeepEqual(vecLogpdf.toArray(), expectedVecLogpdf, TOL);

      const matLogpdf = inst.logpdf(mat);
      assert.ok(matLogpdf instanceof jStat);
      assertApproxDeepEqual(matLogpdf.toArray(), expectedMatLogpdf, TOL);

      const vecCdf = inst.cdf(vec);
      assert.ok(vecCdf instanceof jStat);
      assertApproxDeepEqual(vecCdf.toArray(), expectedVecCdf, TOL);

      const matCdf = inst.cdf(mat);
      assert.ok(matCdf instanceof jStat);
      assertApproxDeepEqual(matCdf.toArray(), expectedMatCdf, TOL);

      const vecSf = inst.sf(vec);
      assert.ok(vecSf instanceof jStat);
      assertApproxDeepEqual(vecSf.toArray(), expectedVecSf, TOL);

      const matSf = inst.sf(mat);
      assert.ok(matSf instanceof jStat);
      assertApproxDeepEqual(matSf.toArray(), expectedMatSf, TOL);

      const boundVecPdf = boundVec.pdf();
      assert.ok(boundVecPdf instanceof jStat);
      assertApproxDeepEqual(boundVecPdf.toArray(), expectedVecPdf, TOL);

      const boundMatPdf = boundMat.pdf();
      assert.ok(boundMatPdf instanceof jStat);
      assertApproxDeepEqual(boundMatPdf.toArray(), expectedMatPdf, TOL);

      const boundVecLogpdf = boundVec.logpdf();
      assert.ok(boundVecLogpdf instanceof jStat);
      assertApproxDeepEqual(boundVecLogpdf.toArray(), expectedVecLogpdf, TOL);

      const boundMatLogpdf = boundMat.logpdf();
      assert.ok(boundMatLogpdf instanceof jStat);
      assertApproxDeepEqual(boundMatLogpdf.toArray(), expectedMatLogpdf, TOL);

      const boundVecCdf = boundVec.cdf();
      assert.ok(boundVecCdf instanceof jStat);
      assertApproxDeepEqual(boundVecCdf.toArray(), expectedVecCdf, TOL);

      const boundMatCdf = boundMat.cdf();
      assert.ok(boundMatCdf instanceof jStat);
      assertApproxDeepEqual(boundMatCdf.toArray(), expectedMatCdf, TOL);

      const boundVecSf = boundVec.sf();
      assert.ok(boundVecSf instanceof jStat);
      assertApproxDeepEqual(boundVecSf.toArray(), expectedVecSf, TOL);

      const boundMatSf = boundMat.sf();
      assert.ok(boundMatSf instanceof jStat);
      assertApproxDeepEqual(boundMatSf.toArray(), expectedMatSf, TOL);

      // Explicit 0 evaluates at scalar 0 rather than mapping bound data
      assertApproxEqual(boundVec.pdf(0), jStat.negbin.pdf(0, 5, 0.25), TOL);
      assertApproxEqual(boundVec.logpdf(0), jStat.negbin.logpdf(0, 5, 0.25), TOL);
      assertApproxEqual(boundVec.cdf(0), jStat.negbin.cdf(0, 5, 0.25), TOL);
      assertApproxEqual(boundVec.sf(0), jStat.negbin.sf(0, 5, 0.25), TOL);
    });
  });
});
