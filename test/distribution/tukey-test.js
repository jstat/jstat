'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const {
  jStat,
  assertApproxEqual,
  assertApproxDeepEqual,
} = require('../helpers.js');

const CDF_TOL = 1e-7;
const INV_TOL = 1e-4;

describe('jStat.tukey', () => {
  test('cdf matches R ptukey() reference values', () => {
    const q = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
    const k2v2 = [
      0.0000000, 0.4472266, 0.7071328, 0.8320894, 0.8944794,
      0.9285421, 0.9487620, 0.9616160, 0.9702482, 0.9763065,
    ];
    const k2v100 = [
      0.0000000, 0.5188553, 0.8395949, 0.9636331, 0.9943478,
      0.9993817, 0.9999506, 0.9999970, 0.9999999, 1.0000000,
    ];
    const k100v100 = [
      0.000000e+00, 0.000000e+00, 0.000000e+00, 5.654157e-05, 5.078565e-02,
      5.034959e-01, 9.022779e-01, 9.906062e-01, 9.994254e-01, 9.999738e-01,
    ];
    const k100v500 = [
      0.000000e+00, 0.000000e+00, 0.000000e+00, 7.227379e-06, 3.438621e-02,
      5.170646e-01, 9.304461e-01, 9.960479e-01, 9.998819e-01, 9.999979e-01,
    ];

    for (let i = 0; i < q.length; i += 1) {
      assertApproxEqual(jStat.tukey.cdf(q[i], 2, 2), k2v2[i], CDF_TOL);
      assertApproxEqual(jStat.tukey.cdf(q[i], 2, 100), k2v100[i], CDF_TOL);
      assertApproxEqual(jStat.tukey.cdf(q[i], 100, 100), k100v100[i], CDF_TOL);
      assertApproxEqual(jStat.tukey.cdf(q[i], 100, 500), k100v500[i], CDF_TOL);
    }
  });

  test('cdf handles q <= 0, infinite q, invalid parameters, and large df branches', () => {
    assert.equal(jStat.tukey.cdf(-1, 2, 10), 0);
    assert.equal(jStat.tukey.cdf(0, 5, 20), 0);

    assert.equal(jStat.tukey.cdf(Infinity, 2, 10), 1);
    assert.equal(jStat.tukey.cdf(Infinity, 5, 30000), 1);

    assert.ok(Number.isNaN(jStat.tukey.cdf(2, 1, 10)));
    assert.ok(Number.isNaN(jStat.tukey.cdf(2, 2, 1)));
    assert.ok(Number.isNaN(jStat.tukey.cdf(2, 1, 1)));

    // Exact Studentized-range identity for nmeans = 2 across ulen tiers (df = 500, 2000, 10000)
    for (const df of [500, 2000, 10000]) {
      const expected = 2 * jStat.studentt.cdf(3 / Math.SQRT2, df) - 1;
      assertApproxEqual(jStat.tukey.cdf(3, 2, df), expected, CDF_TOL, `nmeans=2, df=${df}`);
    }

    // Large df (> 25000) and infinite df use asymptotic range distribution
    const asympExpected = jStat.erf(3 / 2);
    const cdf30k = jStat.tukey.cdf(3, 2, 30000);
    const cdfInf = jStat.tukey.cdf(3, 2, Infinity);
    assertApproxEqual(cdf30k, asympExpected, CDF_TOL);
    assertApproxEqual(cdfInf, asympExpected, CDF_TOL);
    assert.equal(cdf30k, cdfInf);

    const cdf5Large = jStat.tukey.cdf(4, 5, 30000);
    assert.equal(cdf5Large, jStat.tukey.cdf(4, 5, Infinity));
    assert.ok(cdf5Large > 0.9 && cdf5Large < 1, `expected cdf(4, 5, 30000) in (0.9, 1), got ${cdf5Large}`);

    // tukeyWprob short-circuits to 1 when q >= 16
    assert.equal(jStat.tukey.cdf(16, 5, 30000), 1);
    assert.equal(jStat.tukey.cdf(16, 5, Infinity), 1);
  });

  test('sf complements cdf across references, boundaries, invalid params, and omits logpdf', () => {
    assert.equal(jStat.tukey.logpdf, undefined);

    assert.equal(jStat.tukey.sf(-1, 2, 10), 1);
    assert.equal(jStat.tukey.sf(0, 5, 20), 1);
    assert.equal(jStat.tukey.sf(Infinity, 2, 10), 0);
    assert.equal(jStat.tukey.sf(Infinity, 5, 30000), 0);
    assert.ok(Number.isNaN(jStat.tukey.sf(2, 1, 10)));
    assert.ok(Number.isNaN(jStat.tukey.sf(2, 2, 1)));

    for (const [q, nmeans, df, expectedCdf] of [
      [1, 2, 2, 0.4472266],
      [3, 2, 100, 0.9636331],
      [5, 100, 100, 0.5034959],
      [6, 100, 500, 0.9304461],
    ]) {
      const sfVal = jStat.tukey.sf(q, nmeans, df);
      assertApproxEqual(sfVal, 1 - expectedCdf, CDF_TOL);
      assert.equal(jStat.tukey.cdf(q, nmeans, df) + sfVal, 1);
    }

    assertApproxEqual(jStat.tukey.sf(3, 2, 30000), jStat.erfc(3 / 2), CDF_TOL);
    assert.equal(jStat.tukey.sf(3, 2, 30000), jStat.tukey.sf(3, 2, Infinity));
  });

  test('inv matches R qtukey() references, boundaries, invalid inputs, and cdf(inv(p)) round-trip', () => {
    const pVals = [0.9, 0.95, 0.997, 0.9995];
    const k2v2 = [4.128183, 6.079637, 24.226336, 40.514830];
    const k2v100 = [2.347926, 2.805759, 4.302286, 5.088820];
    const k100v100 = [5.988671, 6.312643, 7.424273, 8.046847];
    const k100v500 = [5.848500, 6.130686, 7.084854, 7.607542];

    for (let i = 0; i < pVals.length; i += 1) {
      assertApproxEqual(jStat.tukey.inv(pVals[i], 2, 2), k2v2[i], INV_TOL);
      assertApproxEqual(jStat.tukey.inv(pVals[i], 2, 100), k2v100[i], INV_TOL);
      assertApproxEqual(jStat.tukey.inv(pVals[i], 100, 100), k100v100[i], INV_TOL);
      assertApproxEqual(jStat.tukey.inv(pVals[i], 100, 500), k100v500[i], INV_TOL);
    }

    assert.equal(jStat.tukey.inv(0, 3, 10), 0);
    assert.equal(jStat.tukey.inv(1, 3, 10), Infinity);
    assert.ok(Number.isNaN(jStat.tukey.inv(-0.1, 3, 10)));
    assert.ok(Number.isNaN(jStat.tukey.inv(1.1, 3, 10)));
    assert.ok(Number.isNaN(jStat.tukey.inv(0.5, 1, 10)));
    assert.ok(Number.isNaN(jStat.tukey.inv(0.5, 3, 1)));

    const configs = [[2, 5], [2, 100], [5, 20], [10, 50], [5, 30000]];
    const probs = [0.1, 0.5, 0.9, 0.95, 0.99];
    for (const [nmeans, df] of configs) {
      for (const p of probs) {
        const q = jStat.tukey.inv(p, nmeans, df);
        assertApproxEqual(
          jStat.tukey.cdf(q, nmeans, df),
          p,
          INV_TOL,
          `tukey(${nmeans}, ${df}) at p=${p}`
        );
      }
    }
  });

  describe('tukey instance and data-bound forms', () => {
    test('supports factory, new, scalar, vector, matrix, and data-bound cdf, sf, and inv', () => {
      const inst = jStat.tukey(2, 100);
      const instNew = new jStat.tukey(2, 100);
      assert.ok(inst instanceof jStat.tukey);
      assert.ok(instNew instanceof jStat.tukey);

      assertApproxEqual(inst.cdf(2), jStat.tukey.cdf(2, 2, 100), CDF_TOL);
      assertApproxEqual(inst.sf(2), jStat.tukey.sf(2, 2, 100), CDF_TOL);
      assertApproxEqual(instNew.sf(2), jStat.tukey.sf(2, 2, 100), CDF_TOL);
      assertApproxEqual(instNew.inv(0.95), jStat.tukey.inv(0.95, 2, 100), INV_TOL);

      const qVec = [1, 2, 3];
      const qMat = [[1, 2], [3, 4]];
      const pVec = [0.5, 0.9, 0.95];
      const pMat = [[0.5, 0.9], [0.95, 0.99]];

      const vecCdf = inst.cdf(qVec);
      assert.ok(vecCdf instanceof jStat);
      assertApproxDeepEqual(
        vecCdf.toArray(),
        qVec.map((q) => jStat.tukey.cdf(q, 2, 100)),
        CDF_TOL
      );

      const matCdf = inst.cdf(qMat);
      assert.ok(matCdf instanceof jStat);
      assertApproxDeepEqual(
        matCdf.toArray(),
        qMat.map((row) => row.map((q) => jStat.tukey.cdf(q, 2, 100))),
        CDF_TOL
      );

      const vecSf = inst.sf(qVec);
      assert.ok(vecSf instanceof jStat);
      assertApproxDeepEqual(
        vecSf.toArray(),
        qVec.map((q) => jStat.tukey.sf(q, 2, 100)),
        CDF_TOL
      );

      const matSf = inst.sf(qMat);
      assert.ok(matSf instanceof jStat);
      assertApproxDeepEqual(
        matSf.toArray(),
        qMat.map((row) => row.map((q) => jStat.tukey.sf(q, 2, 100))),
        CDF_TOL
      );

      const vecInv = inst.inv(pVec);
      assert.ok(vecInv instanceof jStat);
      assertApproxDeepEqual(
        vecInv.toArray(),
        pVec.map((p) => jStat.tukey.inv(p, 2, 100)),
        INV_TOL
      );

      const matInv = inst.inv(pMat);
      assert.ok(matInv instanceof jStat);
      assertApproxDeepEqual(
        matInv.toArray(),
        pMat.map((row) => row.map((p) => jStat.tukey.inv(p, 2, 100))),
        INV_TOL
      );

      const boundQ = jStat(qVec).tukey(2, 100);
      const boundQMatInst = jStat(qMat).tukey(2, 100);
      const boundP = jStat(pVec).tukey(2, 100);
      const boundPMatInst = jStat(pMat).tukey(2, 100);
      assert.ok(boundQ instanceof jStat.tukey);
      assert.ok(boundQMatInst instanceof jStat.tukey);
      assert.ok(boundP instanceof jStat.tukey);
      assert.ok(boundPMatInst instanceof jStat.tukey);

      const boundQCdf = boundQ.cdf();
      assert.ok(boundQCdf instanceof jStat);
      assertApproxDeepEqual(
        boundQCdf.toArray(),
        qVec.map((q) => jStat.tukey.cdf(q, 2, 100)),
        CDF_TOL
      );

      const boundQMat = boundQMatInst.cdf();
      assert.ok(boundQMat instanceof jStat);
      assertApproxDeepEqual(
        boundQMat.toArray(),
        qMat.map((row) => row.map((q) => jStat.tukey.cdf(q, 2, 100))),
        CDF_TOL
      );

      const boundQSf = boundQ.sf();
      assert.ok(boundQSf instanceof jStat);
      assertApproxDeepEqual(
        boundQSf.toArray(),
        qVec.map((q) => jStat.tukey.sf(q, 2, 100)),
        CDF_TOL
      );

      const boundQMatSf = boundQMatInst.sf();
      assert.ok(boundQMatSf instanceof jStat);
      assertApproxDeepEqual(
        boundQMatSf.toArray(),
        qMat.map((row) => row.map((q) => jStat.tukey.sf(q, 2, 100))),
        CDF_TOL
      );

      const boundPInv = boundP.inv();
      assert.ok(boundPInv instanceof jStat);
      assertApproxDeepEqual(
        boundPInv.toArray(),
        pVec.map((p) => jStat.tukey.inv(p, 2, 100)),
        INV_TOL
      );

      const boundPMat = boundPMatInst.inv();
      assert.ok(boundPMat instanceof jStat);
      assertApproxDeepEqual(
        boundPMat.toArray(),
        pMat.map((row) => row.map((p) => jStat.tukey.inv(p, 2, 100))),
        INV_TOL
      );

      // Explicit 0 evaluates at scalar 0 rather than mapping bound data
      assert.equal(boundQ.cdf(0), jStat.tukey.cdf(0, 2, 100));
      assert.equal(boundQ.sf(0), jStat.tukey.sf(0, 2, 100));
      assert.equal(boundP.inv(0), jStat.tukey.inv(0, 2, 100));
    });
  });
});
