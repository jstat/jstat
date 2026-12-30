'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const {
  jStat,
  assertApproxEqual,
  assertApproxDeepEqual,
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

  describe('binomial instance and data-bound forms', () => {
    test('supports factory, new, scalar, vector, matrix, and data-bound pdf and cdf', () => {
      const inst = jStat.binomial(10, 0.3);
      const instNew = new jStat.binomial(10, 0.3);
      assert.ok(inst instanceof jStat.binomial);
      assert.ok(instNew instanceof jStat.binomial);

      assertApproxEqual(inst.pdf(3), jStat.binomial.pdf(3, 10, 0.3), TOL);
      assertApproxEqual(instNew.cdf(3), jStat.binomial.cdf(3, 10, 0.3), TOL);

      const vec = [1, 3, 5];
      const mat = [[1, 2], [4, 6]];
      const boundVec = jStat(vec).binomial(10, 0.3);
      const boundMat = jStat(mat).binomial(10, 0.3);
      assert.ok(boundVec instanceof jStat.binomial);
      assert.ok(boundMat instanceof jStat.binomial);

      const expectedVecPdf = vec.map((k) => jStat.binomial.pdf(k, 10, 0.3));
      const expectedMatPdf = mat.map((row) => row.map((k) => jStat.binomial.pdf(k, 10, 0.3)));
      const expectedVecCdf = vec.map((k) => jStat.binomial.cdf(k, 10, 0.3));
      const expectedMatCdf = mat.map((row) => row.map((k) => jStat.binomial.cdf(k, 10, 0.3)));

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
      assertApproxEqual(boundVec.pdf(0), jStat.binomial.pdf(0, 10, 0.3), TOL);
      assertApproxEqual(boundVec.cdf(0), jStat.binomial.cdf(0, 10, 0.3), TOL);
    });
  });
});
