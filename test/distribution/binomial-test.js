'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const {
  jStat,
  assertApproxEqual,
  assertApproxDeepEqual,
  assertRelativeEqual,
} = require('../helpers.js');

const TOL = 1e-7;

describe('jStat.binomial', () => {
  test('pdf matches R dbinom() references, boundaries, and degenerate p', () => {
    // Checked against R's dbinom(k, n, p)
    assertApproxEqual(jStat.binomial.pdf(10, 25, 0.5), 0.09741664, TOL);
    assertApproxEqual(jStat.binomial.pdf(50, 1000, 0.05), 0.05778798, TOL);

    assertApproxEqual(jStat.binomial.pdf(0, 5, 0.5), 0.03125, TOL);
    assertApproxEqual(jStat.binomial.pdf(5, 5, 0.5), 0.03125, TOL);

    assert.equal(jStat.binomial.pdf(0, 5, 0), 1);
    assert.equal(jStat.binomial.pdf(1, 5, 0), 0);
    assert.equal(jStat.binomial.pdf(5, 5, 1), 1);
    assert.equal(jStat.binomial.pdf(4, 5, 1), 0);
  });

  test('cdf matches R pbinom() references, boundaries, invalid p, and flooring', () => {
    // Checked against R's pbinom(k, n, p)
    assertApproxEqual(jStat.binomial.cdf(10, 25, 0.5), 0.2121781, TOL);
    assertApproxEqual(jStat.binomial.cdf(50, 1000, 0.05), 0.537529, TOL);
    assertApproxEqual(
      jStat.binomial.cdf(101073, 101184, 0.9988219676207195),
      0.7857313651,
      TOL
    );

    assert.ok(Number.isNaN(jStat.binomial.cdf(10, 12, -1)));
    assert.ok(Number.isNaN(jStat.binomial.cdf(10, 12, 2)));
    assert.equal(jStat.binomial.cdf(12, 10, 0.5), 1);
    assert.equal(jStat.binomial.cdf(12, -1, 0.5), 1);

    assert.equal(jStat.binomial.cdf(-1, 5, 0.4), 0);
    assert.equal(jStat.binomial.cdf(5, 5, 0.4), 1);
    assert.equal(jStat.binomial.cdf(0, 5, 0), 1);
    assert.equal(jStat.binomial.cdf(-1, 5, 0), 0);
    assert.equal(jStat.binomial.cdf(4, 5, 1), 0);
    assert.equal(jStat.binomial.cdf(5, 5, 1), 1);
    assertApproxEqual(jStat.binomial.cdf(2.7, 5, 0.4), jStat.binomial.cdf(2, 5, 0.4), 1e-12);
  });

  test('PMF sums to 1 over finite support and CDF matches running PDF sum', () => {
    const configs = [[5, 0.5], [10, 0.3], [15, 0.7]];
    for (const [n, p] of configs) {
      let runningSum = 0;
      for (let k = 0; k <= n; k += 1) {
        runningSum += jStat.binomial.pdf(k, n, p);
        assertApproxEqual(
          jStat.binomial.cdf(k, n, p),
          runningSum,
          TOL,
          `binomial(${n}, ${p}) cdf at k=${k}`
        );
      }
      assertApproxEqual(runningSum, 1, TOL, `binomial(${n}, ${p}) PMF sum`);
    }
  });

  test('sf computes cancellation-free upper tails, complement identity, boundaries, and invalid NaN', () => {
    for (const [n, p] of [[5, 0.5], [10, 0.3], [25, 0.5]]) {
      for (let k = 0; k <= n; k += 1) {
        assertApproxEqual(
          jStat.binomial.sf(k, n, p) + jStat.binomial.cdf(k, n, p),
          1,
          1e-9,
          `binomial(${n}, ${p}) sf + cdf at k=${k}`
        );
      }
    }

    // Extreme upper tail where 1 - cdf would cancel to 0
    assertRelativeEqual(jStat.binomial.sf(99, 100, 0.5), Math.pow(0.5, 100), 1e-12);
    assertRelativeEqual(jStat.binomial.sf(0, 1e15, 1e-15), -Math.expm1(-1), 1e-12);

    assert.equal(jStat.binomial.sf(-1, 5, 0.4), 1);
    assert.equal(jStat.binomial.sf(5, 5, 0.4), 0);
    assert.equal(jStat.binomial.sf(Infinity, 10, 0.5), 0);
    assert.equal(jStat.binomial.sf(0, 5, 0), 0);
    assert.equal(jStat.binomial.sf(-1, 5, 0), 1);
    assert.equal(jStat.binomial.sf(4, 5, 1), 1);
    assert.equal(jStat.binomial.sf(5, 5, 1), 0);
    assert.equal(jStat.binomial.sf(2.7, 5, 0.4), jStat.binomial.sf(2, 5, 0.4));

    assert.ok(Number.isNaN(jStat.binomial.sf(2, 5, -0.1)));
    assert.ok(Number.isNaN(jStat.binomial.sf(2, 5, 1.1)));
    assert.ok(Number.isNaN(jStat.binomial.sf(2, 0, 0.5)));
    assert.ok(Number.isNaN(jStat.binomial.sf(2, -1, 0.5)));
    assert.ok(Number.isNaN(jStat.binomial.sf(NaN, 5, 0.5)));
  });

  test('logpdf computes direct log-PMF for large n, boundaries, out-of-support, and invalid params', () => {
    for (const [k, n, p] of [[0, 5, 0.5], [3, 10, 0.3], [10, 25, 0.5], [50, 1000, 0.05]]) {
      assertApproxEqual(
        Math.exp(jStat.binomial.logpdf(k, n, p)),
        jStat.binomial.pdf(k, n, p),
        1e-12,
        `exp(logpdf(${k}, ${n}, ${p}))`
      );
    }

    assertApproxEqual(jStat.binomial.logpdf(5000, 10000, 0.5), -4.830986538647267, 1e-10);
    const binomRare = jStat.binomial.logpdf(1, 1e15, 1e-15);
    assert.ok(binomRare < 0, 'binomial.logpdf(1, 1e15, 1e-15) must be negative');
    assertApproxEqual(binomRare, (1e15 - 1) * Math.log1p(-1e-15), 1e-12);
    assert.equal(jStat.binomial.logpdf(0, 0, 0.5), 0);
    assert.equal(jStat.binomial.logpdf(0, 5, 0), 0);
    assert.equal(jStat.binomial.logpdf(1, 5, 0), -Infinity);
    assert.equal(jStat.binomial.logpdf(5, 5, 1), 0);
    assert.equal(jStat.binomial.logpdf(4, 5, 1), -Infinity);

    assert.equal(jStat.binomial.logpdf(-1, 5, 0.5), -Infinity);
    assert.equal(jStat.binomial.logpdf(6, 5, 0.5), -Infinity);
    assert.equal(jStat.binomial.logpdf(1.5, 5, 0.5), -Infinity);
    assert.equal(jStat.binomial.logpdf(2, 5.5, 0.5), -Infinity);

    assert.ok(Number.isNaN(jStat.binomial.logpdf(2, 5, -0.1)));
    assert.ok(Number.isNaN(jStat.binomial.logpdf(2, 5, 1.1)));
    assert.ok(Number.isNaN(jStat.binomial.logpdf(2, -1, 0.5)));
    assert.ok(Number.isNaN(jStat.binomial.logpdf(NaN, 5, 0.5)));
  });

  test('inv matches R qbinom checkpoints, exact jump points, large-n precision, boundaries, and NaN', () => {
    // Issue #198 checkpoint
    assert.equal(jStat.binomial.inv(0.016462853, 200, 0.3), 46);

    // Exact representable CDF jump points for Bin(3, 0.5): F = [0.125, 0.5, 0.875, 1]
    assert.equal(jStat.binomial.inv(0.125, 3, 0.5), 0);
    assert.equal(jStat.binomial.inv(0.5, 3, 0.5), 1);
    assert.equal(jStat.binomial.inv(0.875, 3, 0.5), 2);
    assert.equal(jStat.binomial.inv(0.125 + 1e-9, 3, 0.5), 1);
    assert.equal(jStat.binomial.inv(0.875 + 1e-9, 3, 0.5), 3);

    // Large-n k=0 log1p precision regression and large-n median jump points
    assert.equal(jStat.binomial.inv(9.31559988354e-14, 100000, 0.0003), 1);
    assert.equal(jStat.binomial.inv(0.49873843689, 100000, 0.5), 49999);
    assert.equal(jStat.binomial.inv(0.498738436895, 100000, 0.5), 50000);
    assert.equal(jStat.binomial.inv(1 - 1e-15, 100, 0.5), 87);
    const qHugeUpper = jStat.binomial.inv(0.99, 1e20, 0.5);
    assert.ok(Number.isFinite(qHugeUpper) && qHugeUpper > 5e19 && qHugeUpper <= 1e20);

    // Boundaries and degenerate supports
    assert.equal(jStat.binomial.inv(0, 5, 0.4), 0);
    assert.equal(jStat.binomial.inv(1, 5, 0.4), 5);
    assert.equal(jStat.binomial.inv(1, 0, 0.5), 0);
    assert.equal(jStat.binomial.inv(0, 5, 1), 0);
    assert.equal(jStat.binomial.inv(0.5, 5, 1), 5);
    assert.equal(jStat.binomial.inv(1, 5, 0), 0);
    assert.equal(jStat.binomial.inv(0.5, 5, 0), 0);

    // Invalid inputs
    assert.ok(Number.isNaN(jStat.binomial.inv(-0.1, 5, 0.5)));
    assert.ok(Number.isNaN(jStat.binomial.inv(1.1, 5, 0.5)));
    assert.ok(Number.isNaN(jStat.binomial.inv(0.5, 5, -0.1)));
    assert.ok(Number.isNaN(jStat.binomial.inv(0.5, 5, 1.1)));
    assert.ok(Number.isNaN(jStat.binomial.inv(0.5, -1, 0.5)));
    assert.ok(Number.isNaN(jStat.binomial.inv(0.5, 5.5, 0.5)));
    assert.ok(Number.isNaN(jStat.binomial.inv(NaN, 5, 0.5)));
  });

  describe('binomial instance and data-bound forms', () => {
    test('supports factory, new, scalar, vector, matrix, and data-bound pdf, logpdf, cdf, sf, and inv', () => {
      const inst = jStat.binomial(10, 0.3);
      const instNew = new jStat.binomial(10, 0.3);
      assert.ok(inst instanceof jStat.binomial);
      assert.ok(instNew instanceof jStat.binomial);

      assertApproxEqual(inst.pdf(3), jStat.binomial.pdf(3, 10, 0.3), TOL);
      assertApproxEqual(inst.logpdf(3), jStat.binomial.logpdf(3, 10, 0.3), TOL);
      assertApproxEqual(instNew.cdf(3), jStat.binomial.cdf(3, 10, 0.3), TOL);
      assertApproxEqual(instNew.sf(3), jStat.binomial.sf(3, 10, 0.3), TOL);
      assert.equal(inst.inv(0.5), jStat.binomial.inv(0.5, 10, 0.3));
      assert.equal(jStat.binomial(200, 0.3).inv(0.016462853), 46);

      const vec = [1, 3, 5];
      const mat = [[1, 2], [4, 6]];
      const pVec = [0.1, 0.5, 0.9];
      const pMat = [[0.05, 0.25], [0.75, 0.95]];
      const boundVec = jStat(vec).binomial(10, 0.3);
      const boundMat = jStat(mat).binomial(10, 0.3);
      const boundPVec = jStat(pVec).binomial(10, 0.3);
      const boundPMat = jStat(pMat).binomial(10, 0.3);
      assert.ok(boundVec instanceof jStat.binomial);
      assert.ok(boundMat instanceof jStat.binomial);

      const expectedVecPdf = vec.map((k) => jStat.binomial.pdf(k, 10, 0.3));
      const expectedMatPdf = mat.map((row) => row.map((k) => jStat.binomial.pdf(k, 10, 0.3)));
      const expectedVecLogpdf = vec.map((k) => jStat.binomial.logpdf(k, 10, 0.3));
      const expectedMatLogpdf = mat.map((row) => row.map((k) => jStat.binomial.logpdf(k, 10, 0.3)));
      const expectedVecCdf = vec.map((k) => jStat.binomial.cdf(k, 10, 0.3));
      const expectedMatCdf = mat.map((row) => row.map((k) => jStat.binomial.cdf(k, 10, 0.3)));
      const expectedVecSf = vec.map((k) => jStat.binomial.sf(k, 10, 0.3));
      const expectedMatSf = mat.map((row) => row.map((k) => jStat.binomial.sf(k, 10, 0.3)));
      const expectedVecInv = pVec.map((q) => jStat.binomial.inv(q, 10, 0.3));
      const expectedMatInv = pMat.map((row) => row.map((q) => jStat.binomial.inv(q, 10, 0.3)));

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

      const vecInv = inst.inv(pVec);
      assert.ok(vecInv instanceof jStat);
      assert.deepEqual(vecInv.toArray(), expectedVecInv);

      const matInv = instNew.inv(pMat);
      assert.ok(matInv instanceof jStat);
      assert.deepEqual(matInv.toArray(), expectedMatInv);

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

      const boundVecInv = boundPVec.inv();
      assert.ok(boundVecInv instanceof jStat);
      assert.deepEqual(boundVecInv.toArray(), expectedVecInv);

      const boundMatInv = boundPMat.inv();
      assert.ok(boundMatInv instanceof jStat);
      assert.deepEqual(boundMatInv.toArray(), expectedMatInv);

      // Explicit 0 evaluates at scalar 0 rather than mapping bound data
      assertApproxEqual(boundVec.pdf(0), jStat.binomial.pdf(0, 10, 0.3), TOL);
      assertApproxEqual(boundVec.logpdf(0), jStat.binomial.logpdf(0, 10, 0.3), TOL);
      assertApproxEqual(boundVec.cdf(0), jStat.binomial.cdf(0, 10, 0.3), TOL);
      assertApproxEqual(boundVec.sf(0), jStat.binomial.sf(0, 10, 0.3), TOL);
      assert.equal(boundPVec.inv(0), 0);
    });
  });
});
