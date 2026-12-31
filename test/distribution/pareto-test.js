'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const {
  jStat,
  assertApproxEqual,
  assertApproxDeepEqual,
  assertRelativeEqual,
  v1Test,
} = require('../helpers.js');

const TOL = 1e-7;

describe('jStat.pareto', () => {
  // Reference values checked against R's dpareto, ppareto, qpareto in package VGAM
  test('pdf matches R VGAM references and support boundaries', () => {
    assertApproxEqual(jStat.pareto.pdf(0, 1, 1), 0, TOL);
    assertApproxEqual(jStat.pareto.pdf(1, 1, 1), 1, TOL);
    assertApproxEqual(jStat.pareto.pdf(2, 1, 1), 0.25, TOL);

    assertApproxEqual(jStat.pareto.pdf(-1, 1, 2), 0, TOL);
    assertApproxEqual(jStat.pareto.pdf(1, 1, 2), 2, TOL);
    assertApproxEqual(jStat.pareto.pdf(4, 1, 2), 0.03125, TOL);

    assertApproxEqual(jStat.pareto.pdf(1, 2, 2), 0, TOL);
    assertApproxEqual(jStat.pareto.pdf(2, 2, 2), 1, TOL);
    assertApproxEqual(jStat.pareto.pdf(10, 2, 2), 0.008, TOL);
  });

  test('cdf matches R VGAM references and support boundaries', () => {
    assertApproxEqual(jStat.pareto.cdf(0, 1, 1), 0, TOL);
    assertApproxEqual(jStat.pareto.cdf(1, 1, 1), 0, TOL);
    assertApproxEqual(jStat.pareto.cdf(2, 1, 1), 0.5, TOL);

    assertApproxEqual(jStat.pareto.cdf(-1, 1, 2), 0, TOL);
    assertApproxEqual(jStat.pareto.cdf(1, 1, 2), 0, TOL);
    assertApproxEqual(jStat.pareto.cdf(4, 1, 2), 0.9375, TOL);

    assertApproxEqual(jStat.pareto.cdf(1, 2, 2), 0, TOL);
    assertApproxEqual(jStat.pareto.cdf(2, 2, 2), 0, TOL);
    assertApproxEqual(jStat.pareto.cdf(10, 2, 2), 0.96, TOL);
  });

  test('sf is cancellation-free in far tails, complements cdf, and validates parameters', () => {
    assert.equal(jStat.pareto.sf(0, 1, 2), 1);
    assert.equal(jStat.pareto.sf(2, 2, 3), 1);
    assert.equal(jStat.pareto.sf(Infinity, 2, 3), 0);

    for (const [scale, shape] of [
      [1, 1],
      [1, 2],
      [2, 3],
    ]) {
      for (const mult of [1, 1.5, 4, 10]) {
        const x = scale * mult;
        assertApproxEqual(
          jStat.pareto.cdf(x, scale, shape) + jStat.pareto.sf(x, scale, shape),
          1,
          1e-12
        );
      }
    }

    assertRelativeEqual(jStat.pareto.sf(1e10, 1, 2), 1e-20, 1e-12);
    assertRelativeEqual(jStat.pareto.sf(1e200, 1e-200, 0.5), 1e-200, 1e-12);

    assert.ok(Number.isNaN(jStat.pareto.sf(2, 0, 2)));
    assert.ok(Number.isNaN(jStat.pareto.sf(2, 2, -1)));
    assert.ok(Number.isNaN(jStat.pareto.sf(NaN, 2, 3)));
    assert.ok(Number.isNaN(jStat.pareto.sf(0, 0, 2)));
  });

  test('logpdf matches log(pdf), stays finite at extreme scales, and validates parameters', () => {
    assert.equal(jStat.pareto.logpdf(0.5, 1, 2), -Infinity);
    assert.equal(jStat.pareto.logpdf(-Infinity, 1, 2), -Infinity);
    assert.equal(jStat.pareto.logpdf(Infinity, 1, 2), -Infinity);

    for (const [scale, shape] of [
      [1, 1],
      [1, 2],
      [2, 3],
    ]) {
      for (const mult of [1, 1.5, 4, 10]) {
        const x = scale * mult;
        assertRelativeEqual(
          Math.exp(jStat.pareto.logpdf(x, scale, shape)),
          jStat.pareto.pdf(x, scale, shape),
          1e-12
        );
      }
    }

    assertApproxEqual(
      jStat.pareto.logpdf(100000, 100000, 65),
      Math.log(65) - Math.log(100000),
      1e-12
    );
    assert.ok(Number.isFinite(jStat.pareto.logpdf(1e200, 1e-200, 2)));

    assert.ok(Number.isNaN(jStat.pareto.logpdf(2, 0, 2)));
    assert.ok(Number.isNaN(jStat.pareto.logpdf(2, 2, -1)));
    assert.ok(Number.isNaN(jStat.pareto.logpdf(NaN, 2, 3)));
    assert.ok(Number.isNaN(jStat.pareto.logpdf(0, 0, 2)));
  });

  test('inv matches R VGAM references, endpoints, and cdf(inv(p)) round-trip', () => {
    assertApproxEqual(jStat.pareto.inv(0, 1, 1), 1, TOL);
    assertApproxEqual(jStat.pareto.inv(0.5, 1, 1), 2, TOL);
    assert.equal(jStat.pareto.inv(1, 1, 1), Infinity);

    assertApproxEqual(jStat.pareto.inv(0, 1, 2), 1, TOL);
    assertApproxEqual(jStat.pareto.inv(0.5, 1, 2), 1.414213562, TOL);
    assert.equal(jStat.pareto.inv(1, 1, 2), Infinity);

    assertApproxEqual(jStat.pareto.inv(0, 2, 2), 2, TOL);
    assertApproxEqual(jStat.pareto.inv(0.5, 2, 2), 2.828427125, TOL);
    assert.equal(jStat.pareto.inv(1, 2, 2), Infinity);

    const params = [[1, 1], [1, 2], [2, 2], [3, 4]];
    const probs = [0, 0.1, 0.25, 0.5, 0.75, 0.9, 0.99];
    for (const [scale, shape] of params) {
      for (const p of probs) {
        const x = jStat.pareto.inv(p, scale, shape);
        assertApproxEqual(
          jStat.pareto.cdf(x, scale, shape),
          p,
          TOL,
          `pareto(${scale}, ${shape}) at p=${p}`
        );
      }
    }
  });

  test('mean (scale 1 and shape <= 1), mode, and variance match closed forms', () => {
    assertApproxEqual(jStat.pareto.mean(1, 2), 2, TOL);
    assertApproxEqual(jStat.pareto.mean(1, 3), 1.5, TOL);
    assertApproxEqual(jStat.pareto.mean(1, 5), 1.25, TOL);
    assert.equal(jStat.pareto.mean(1, 1), undefined);
    assert.equal(jStat.pareto.mean(1, 0.5), undefined);
    assert.equal(jStat.pareto.mean(2, 1), undefined);
    assert.equal(jStat.pareto.mean(2, 0.5), undefined);

    assert.equal(jStat.pareto.mode(1, 1), 1);
    assert.equal(jStat.pareto.mode(2, 3), 2);
    assert.equal(jStat.pareto.mode(5.5, 0.5), 5.5);

    assert.equal(jStat.pareto.variance(1, 1), undefined);
    assert.equal(jStat.pareto.variance(1, 2), undefined);
    assert.equal(jStat.pareto.variance(2, 2), undefined);
    assert.equal(jStat.pareto.variance(2, 1.5), undefined);
    assertApproxEqual(jStat.pareto.variance(1, 3), 0.75, TOL);
    assertApproxEqual(jStat.pareto.variance(2, 3), 3, TOL);
    assertApproxEqual(jStat.pareto.variance(3, 4), 2, TOL);
  });

  v1Test('pareto.mean uses 1.x scale^shape formula when scale !== 1 and shape > 1 (static and instance)', () => {
    assertApproxEqual(jStat.pareto.mean(2, 3), 12, TOL);
    assertApproxEqual(jStat.pareto.mean(3, 2), 18, TOL);
    assertApproxEqual(jStat.pareto(2, 3).mean(), 12, TOL);
  });

  v1Test('pareto.median uses 1.x scale * shape * SQRT2 formula (static and instance)', () => {
    assertApproxEqual(jStat.pareto.median(1, 1), Math.SQRT2, TOL);
    assertApproxEqual(jStat.pareto.median(1, 2), 2 * Math.SQRT2, TOL);
    assertApproxEqual(jStat.pareto(2, 3).median(), 6 * Math.SQRT2, TOL);
  });

  describe('pareto instance and data-bound forms', () => {
    test('supports factory, new, scalar, vector, matrix, data-bound, and moment calls', () => {
      const inst = jStat.pareto(1, 3);
      const instNew = new jStat.pareto(1, 3);
      assert.ok(inst instanceof jStat.pareto);
      assert.ok(instNew instanceof jStat.pareto);

      assertApproxEqual(inst.pdf(2), jStat.pareto.pdf(2, 1, 3), TOL);
      assertApproxEqual(inst.logpdf(2), jStat.pareto.logpdf(2, 1, 3), TOL);
      assertApproxEqual(instNew.cdf(2), jStat.pareto.cdf(2, 1, 3), TOL);
      assertApproxEqual(instNew.sf(2), jStat.pareto.sf(2, 1, 3), TOL);
      assertApproxEqual(inst.inv(0.5), jStat.pareto.inv(0.5, 1, 3), TOL);

      const vec = [1, 2, 4];
      const mat = [[1, 2], [3, 5]];
      const probs = [0.2, 0.5, 0.8];
      const probMat = [[0.1, 0.4], [0.6, 0.9]];

      const boundVec = jStat(vec).pareto(1, 3);
      const boundMat = jStat(mat).pareto(1, 3);
      const boundProbs = jStat(probs).pareto(1, 3);
      const boundProbMat = jStat(probMat).pareto(1, 3);
      assert.ok(boundVec instanceof jStat.pareto);
      assert.ok(boundMat instanceof jStat.pareto);
      assert.ok(boundProbs instanceof jStat.pareto);
      assert.ok(boundProbMat instanceof jStat.pareto);

      const expectedVecPdf = vec.map((x) => jStat.pareto.pdf(x, 1, 3));
      const expectedMatPdf = mat.map((row) => row.map((x) => jStat.pareto.pdf(x, 1, 3)));
      const expectedVecLogpdf = vec.map((x) => jStat.pareto.logpdf(x, 1, 3));
      const expectedMatLogpdf = mat.map((row) => row.map((x) => jStat.pareto.logpdf(x, 1, 3)));
      const expectedVecCdf = vec.map((x) => jStat.pareto.cdf(x, 1, 3));
      const expectedMatCdf = mat.map((row) => row.map((x) => jStat.pareto.cdf(x, 1, 3)));
      const expectedVecSf = vec.map((x) => jStat.pareto.sf(x, 1, 3));
      const expectedMatSf = mat.map((row) => row.map((x) => jStat.pareto.sf(x, 1, 3)));
      const expectedVecInv = probs.map((p) => jStat.pareto.inv(p, 1, 3));
      const expectedMatInv = probMat.map((row) => row.map((p) => jStat.pareto.inv(p, 1, 3)));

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

      const vecInv = inst.inv(probs);
      assert.ok(vecInv instanceof jStat);
      assertApproxDeepEqual(vecInv.toArray(), expectedVecInv, TOL);

      const matInv = inst.inv(probMat);
      assert.ok(matInv instanceof jStat);
      assertApproxDeepEqual(matInv.toArray(), expectedMatInv, TOL);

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

      const boundVecInv = boundProbs.inv();
      assert.ok(boundVecInv instanceof jStat);
      assertApproxDeepEqual(boundVecInv.toArray(), expectedVecInv, TOL);

      const boundMatInv = boundProbMat.inv();
      assert.ok(boundMatInv instanceof jStat);
      assertApproxDeepEqual(boundMatInv.toArray(), expectedMatInv, TOL);

      // Explicit 0 evaluates at scalar 0 rather than mapping bound data
      assert.equal(boundVec.pdf(0), jStat.pareto.pdf(0, 1, 3));
      assert.equal(boundVec.logpdf(0), jStat.pareto.logpdf(0, 1, 3));
      assert.equal(boundVec.cdf(0), jStat.pareto.cdf(0, 1, 3));
      assert.equal(boundVec.sf(0), jStat.pareto.sf(0, 1, 3));
      assert.equal(boundProbs.inv(0), jStat.pareto.inv(0, 1, 3));

      assertApproxEqual(inst.mean(), jStat.pareto.mean(1, 3), TOL);
      assert.equal(inst.mode(), jStat.pareto.mode(1, 3));
      assertApproxEqual(inst.variance(), jStat.pareto.variance(1, 3), TOL);
    });
  });
});
