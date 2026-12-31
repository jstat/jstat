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

describe('jStat.kumaraswamy', () => {
  test('pdf matches R VGAM references across all 10 shapes on [0, 1]', () => {
    // Checked against R's dkumar(x, shape1, shape2, log=FALSE) in package VGAM
    // 'U'-shaped
    assert.equal(jStat.kumaraswamy.pdf(0, 0.5, 0.5), Infinity);
    assertApproxEqual(jStat.kumaraswamy.pdf(0.5, 0.5, 0.5), 0.6532814824, TOL);
    assert.equal(jStat.kumaraswamy.pdf(1, 0.5, 0.5), Infinity);

    // 'L'-shaped
    assert.equal(jStat.kumaraswamy.pdf(0, 0.8, 1), Infinity);
    assertApproxEqual(jStat.kumaraswamy.pdf(0.5, 0.8, 1), 0.918958684, TOL);
    assertApproxEqual(jStat.kumaraswamy.pdf(1, 0.8, 1), 0.8, TOL);

    // reversed-'L'-shaped
    assertApproxEqual(jStat.kumaraswamy.pdf(0, 1, 0.4), 0.4, TOL);
    assertApproxEqual(jStat.kumaraswamy.pdf(0.5, 1, 0.4), 0.6062866266, TOL);
    assert.equal(jStat.kumaraswamy.pdf(1, 1, 0.4), Infinity);

    // sideways-'S'-shaped
    assert.equal(jStat.kumaraswamy.pdf(0, 0.6, 1.2), Infinity);
    assertApproxEqual(jStat.kumaraswamy.pdf(0.5, 0.6, 1.2), 0.7657783992, TOL);
    assertApproxEqual(jStat.kumaraswamy.pdf(1, 0.6, 1.2), 0, TOL);

    // sideways-'Z'-shaped
    assertApproxEqual(jStat.kumaraswamy.pdf(0, 1.3, 0.5), 0, TOL);
    assertApproxEqual(jStat.kumaraswamy.pdf(0.5, 1.3, 0.5), 0.6851052165, TOL);
    assert.equal(jStat.kumaraswamy.pdf(1, 1.3, 0.5), Infinity);

    // flat
    assertApproxEqual(jStat.kumaraswamy.pdf(0, 1, 1), 1, TOL);
    assertApproxEqual(jStat.kumaraswamy.pdf(0.5, 1, 1), 1, TOL);
    assertApproxEqual(jStat.kumaraswamy.pdf(1, 1, 1), 1, TOL);

    // '/'-shaped
    assertApproxEqual(jStat.kumaraswamy.pdf(0, 2, 1), 0, TOL);
    assertApproxEqual(jStat.kumaraswamy.pdf(0.5, 2, 1), 1, TOL);
    assertApproxEqual(jStat.kumaraswamy.pdf(1, 2, 1), 2, TOL);

    // '\'-shaped
    assertApproxEqual(jStat.kumaraswamy.pdf(0, 1, 1.5), 1.5, TOL);
    assertApproxEqual(jStat.kumaraswamy.pdf(0.5, 1, 1.5), 1.060660172, TOL);
    assertApproxEqual(jStat.kumaraswamy.pdf(1, 1, 1.5), 0, TOL);

    // inverted-'U'-shaped
    assertApproxEqual(jStat.kumaraswamy.pdf(0, 1.5, 1.5), 0, TOL);
    assertApproxEqual(jStat.kumaraswamy.pdf(0.5, 1.5, 1.5), 1.279186452, TOL);
    assertApproxEqual(jStat.kumaraswamy.pdf(1, 1.5, 1.5), 0, TOL);

    // peaked
    assertApproxEqual(jStat.kumaraswamy.pdf(0, 7, 25), 0, TOL);
    assertApproxEqual(jStat.kumaraswamy.pdf(0.5, 7, 25), 2.265208101, TOL);
    assertApproxEqual(jStat.kumaraswamy.pdf(1, 7, 25), 0, TOL);
  });

  v1Test('kumaraswamy.pdf returns NaN outside [0, 1] on 1.x', () => {
    assert.ok(Number.isNaN(jStat.kumaraswamy.pdf(-5, 2, 2)));
    assert.ok(Number.isNaN(jStat.kumaraswamy.pdf(5, 2, 2)));
  });

  test('cdf matches R VGAM references across all 10 shapes and outside [0, 1]', () => {
    // Checked against R's pkumar(q, shape1, shape2) in package VGAM
    const cases = [
      [0.5, 0.5, 0.4588038999],
      [0.8, 1, 0.5743491775],
      [1, 0.4, 0.2421417167],
      [0.6, 1.2, 0.7257468009],
      [1.3, 0.5, 0.2293679206],
      [1, 1, 0.5],
      [2, 1, 0.25],
      [1, 1.5, 0.6464466094],
      [1.5, 1.5, 0.4802446206],
      [7, 25, 0.1780530605],
    ];
    for (const [a, b, mid] of cases) {
      assertApproxEqual(jStat.kumaraswamy.cdf(0, a, b), 0, TOL, `cdf(0, ${a}, ${b})`);
      assertApproxEqual(jStat.kumaraswamy.cdf(0.5, a, b), mid, TOL, `cdf(0.5, ${a}, ${b})`);
      assertApproxEqual(jStat.kumaraswamy.cdf(1, a, b), 1, TOL, `cdf(1, ${a}, ${b})`);
    }

    assert.equal(jStat.kumaraswamy.cdf(-5, 2, 2), 0);
    assert.equal(jStat.kumaraswamy.cdf(5, 2, 2), 1);
  });

  test('sf is cancellation-free in upper tails, avoids near-one log1mexp pole, and validates domain', () => {
    assert.equal(jStat.kumaraswamy.sf(-0.5, 2, 3), 1);
    assert.equal(jStat.kumaraswamy.sf(0, 2, 3), 1);
    assert.equal(jStat.kumaraswamy.sf(1, 2, 3), 0);
    assert.equal(jStat.kumaraswamy.sf(1.5, 2, 3), 0);

    for (const [a, b] of [
      [0.5, 0.5],
      [1, 1],
      [2, 3],
      [7, 25],
    ]) {
      for (const x of [0.1, 0.3, 0.5, 0.7, 0.9]) {
        assertApproxEqual(
          jStat.kumaraswamy.cdf(x, a, b) + jStat.kumaraswamy.sf(x, a, b),
          1,
          1e-12
        );
      }
    }

    assertRelativeEqual(jStat.kumaraswamy.sf(0.99, 2, 20), Math.pow(1 - 0.99 * 0.99, 20), 1e-12);
    assertRelativeEqual(
      jStat.kumaraswamy.sf(1 - Number.EPSILON / 2, 0.25, 0.5),
      5.268356063861746e-9,
      1e-12
    );

    assert.ok(Number.isNaN(jStat.kumaraswamy.sf(0.5, 0, 2)));
    assert.ok(Number.isNaN(jStat.kumaraswamy.sf(0.5, 2, -1)));
    assert.ok(Number.isNaN(jStat.kumaraswamy.sf(NaN, 2, 3)));
    assert.ok(Number.isNaN(jStat.kumaraswamy.sf(-1, 0, 2)));
  });

  test('logpdf handles near-one precision, poles, boundaries, and invalid parameters', () => {
    assert.equal(jStat.kumaraswamy.logpdf(-0.1, 2, 3), -Infinity);
    assert.equal(jStat.kumaraswamy.logpdf(1.1, 2, 3), -Infinity);
    assert.equal(jStat.kumaraswamy.logpdf(0, 0.5, 2), Infinity);
    assert.equal(jStat.kumaraswamy.logpdf(1, 2, 0.5), Infinity);
    assertApproxEqual(jStat.kumaraswamy.logpdf(0, 1, 3), Math.log(3), 1e-12);
    assertApproxEqual(jStat.kumaraswamy.logpdf(1, 3, 1), Math.log(3), 1e-12);
    assert.equal(jStat.kumaraswamy.logpdf(0, 2, 3), -Infinity);
    assert.equal(jStat.kumaraswamy.logpdf(1, 2, 3), -Infinity);

    for (const [a, b] of [
      [0.5, 0.5],
      [1, 1],
      [2, 3],
      [7, 25],
    ]) {
      for (const x of [0.1, 0.3, 0.5, 0.7, 0.9]) {
        assertRelativeEqual(
          Math.exp(jStat.kumaraswamy.logpdf(x, a, b)),
          jStat.kumaraswamy.pdf(x, a, b),
          1e-12
        );
      }
    }

    assertRelativeEqual(
      jStat.kumaraswamy.logpdf(1 - Number.EPSILON / 2, 0.25, 0.5),
      16.982105923718663,
      1e-12
    );

    assert.ok(Number.isNaN(jStat.kumaraswamy.logpdf(0.5, 0, 2)));
    assert.ok(Number.isNaN(jStat.kumaraswamy.logpdf(0.5, 2, -1)));
    assert.ok(Number.isNaN(jStat.kumaraswamy.logpdf(NaN, 2, 3)));
    assert.ok(Number.isNaN(jStat.kumaraswamy.logpdf(-1, 0, 2)));
  });

  test('inv matches R VGAM references and cdf(inv(p)) round-trip', () => {
    // Checked against R's qkumar(p, shape1, shape2) in package VGAM
    const cases = [
      [0.5, 0.5, 0.5625],
      [0.8, 1, 0.4204482076],
      [1, 0.4, 0.8232233047],
      [0.6, 1.2, 0.2533532737],
      [1, 1, 0.5],
      [2, 1, 0.7071067812],
      [1.5, 1.5, 0.5154248709],
      [7, 25, 0.5979941923],
    ];
    for (const [a, b, mid] of cases) {
      assertApproxEqual(jStat.kumaraswamy.inv(0, a, b), 0, TOL, `inv(0, ${a}, ${b})`);
      assertApproxEqual(jStat.kumaraswamy.inv(0.5, a, b), mid, TOL, `inv(0.5, ${a}, ${b})`);
      assertApproxEqual(jStat.kumaraswamy.inv(1, a, b), 1, TOL, `inv(1, ${a}, ${b})`);
    }

    const shapes = [[0.5, 0.5], [0.8, 1], [1, 0.4], [1, 1], [1.5, 1.5], [2, 3], [7, 25]];
    const probs = [0, 0.1, 0.25, 0.5, 0.75, 0.9, 1];
    for (const [a, b] of shapes) {
      for (const p of probs) {
        const x = jStat.kumaraswamy.inv(p, a, b);
        assertApproxEqual(
          jStat.kumaraswamy.cdf(x, a, b),
          p,
          TOL,
          `kumaraswamy(${a}, ${b}) at p=${p}`
        );
      }
    }
  });

  test('mean, median, and mode match closed forms and undefined regions', () => {
    assertApproxEqual(jStat.kumaraswamy.mean(1, 1), 0.5, TOL);
    assertApproxEqual(jStat.kumaraswamy.mean(1, 3), 0.25, TOL);
    assertApproxEqual(jStat.kumaraswamy.mean(3, 1), 0.75, TOL);
    assertApproxEqual(jStat.kumaraswamy.mean(2, 3), 16 / 35, TOL);

    for (const [a, b] of [[0.5, 0.5], [1, 1], [2, 3], [7, 25]]) {
      const expected = Math.pow(1 - Math.pow(2, -1 / b), 1 / a);
      assertApproxEqual(jStat.kumaraswamy.median(a, b), expected, TOL);
      assertApproxEqual(jStat.kumaraswamy.median(a, b), jStat.kumaraswamy.inv(0.5, a, b), TOL);
    }

    for (const [a, b] of [[2, 3], [3, 2], [1.5, 1.5]]) {
      const expected = Math.pow((a - 1) / (a * b - 1), 1 / a);
      assertApproxEqual(jStat.kumaraswamy.mode(a, b), expected, TOL);
    }
    assert.equal(jStat.kumaraswamy.mode(1, 1), undefined);
    assert.equal(jStat.kumaraswamy.mode(0.5, 2), undefined);
    assert.equal(jStat.kumaraswamy.mode(2, 0.5), undefined);
  });

  v1Test('kumaraswamy.variance throws not-implemented error on 1.x (static and instance)', () => {
    assert.throws(() => jStat.kumaraswamy.variance(2, 3), /variance not yet implemented/);
    assert.throws(() => jStat.kumaraswamy(2, 3).variance(), /variance not yet implemented/);
  });

  describe('kumaraswamy instance and data-bound forms', () => {
    test('supports factory, new, scalar, vector, matrix, data-bound, and moment calls', () => {
      const inst = jStat.kumaraswamy(2, 3);
      const instNew = new jStat.kumaraswamy(2, 3);
      assert.ok(inst instanceof jStat.kumaraswamy);
      assert.ok(instNew instanceof jStat.kumaraswamy);

      assertApproxEqual(inst.pdf(0.4), jStat.kumaraswamy.pdf(0.4, 2, 3), TOL);
      assertApproxEqual(inst.logpdf(0.4), jStat.kumaraswamy.logpdf(0.4, 2, 3), TOL);
      assertApproxEqual(instNew.cdf(0.4), jStat.kumaraswamy.cdf(0.4, 2, 3), TOL);
      assertApproxEqual(instNew.sf(0.4), jStat.kumaraswamy.sf(0.4, 2, 3), TOL);
      assertApproxEqual(inst.inv(0.5), jStat.kumaraswamy.inv(0.5, 2, 3), TOL);

      const vec = [0.2, 0.5, 0.8];
      const mat = [[0.2, 0.4], [0.6, 0.8]];
      const boundVec = jStat(vec).kumaraswamy(2, 3);
      const boundMat = jStat(mat).kumaraswamy(2, 3);
      assert.ok(boundVec instanceof jStat.kumaraswamy);
      assert.ok(boundMat instanceof jStat.kumaraswamy);

      const expectedVecPdf = vec.map((x) => jStat.kumaraswamy.pdf(x, 2, 3));
      const expectedMatPdf = mat.map((row) => row.map((x) => jStat.kumaraswamy.pdf(x, 2, 3)));
      const expectedVecLogpdf = vec.map((x) => jStat.kumaraswamy.logpdf(x, 2, 3));
      const expectedMatLogpdf = mat.map((row) => row.map((x) => jStat.kumaraswamy.logpdf(x, 2, 3)));
      const expectedVecCdf = vec.map((x) => jStat.kumaraswamy.cdf(x, 2, 3));
      const expectedMatCdf = mat.map((row) => row.map((x) => jStat.kumaraswamy.cdf(x, 2, 3)));
      const expectedVecSf = vec.map((x) => jStat.kumaraswamy.sf(x, 2, 3));
      const expectedMatSf = mat.map((row) => row.map((x) => jStat.kumaraswamy.sf(x, 2, 3)));
      const expectedVecInv = vec.map((p) => jStat.kumaraswamy.inv(p, 2, 3));
      const expectedMatInv = mat.map((row) => row.map((p) => jStat.kumaraswamy.inv(p, 2, 3)));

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

      const vecInv = inst.inv(vec);
      assert.ok(vecInv instanceof jStat);
      assertApproxDeepEqual(vecInv.toArray(), expectedVecInv, TOL);

      const matInv = inst.inv(mat);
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

      const boundVecInv = boundVec.inv();
      assert.ok(boundVecInv instanceof jStat);
      assertApproxDeepEqual(boundVecInv.toArray(), expectedVecInv, TOL);

      const boundMatInv = boundMat.inv();
      assert.ok(boundMatInv instanceof jStat);
      assertApproxDeepEqual(boundMatInv.toArray(), expectedMatInv, TOL);

      // Explicit 0 evaluates at scalar 0 rather than mapping bound data
      assert.equal(boundVec.pdf(0), jStat.kumaraswamy.pdf(0, 2, 3));
      assert.equal(boundVec.logpdf(0), jStat.kumaraswamy.logpdf(0, 2, 3));
      assert.equal(boundVec.cdf(0), jStat.kumaraswamy.cdf(0, 2, 3));
      assert.equal(boundVec.sf(0), jStat.kumaraswamy.sf(0, 2, 3));
      assert.equal(boundVec.inv(0), jStat.kumaraswamy.inv(0, 2, 3));

      assertApproxEqual(inst.mean(), jStat.kumaraswamy.mean(2, 3), TOL);
      assertApproxEqual(inst.median(), jStat.kumaraswamy.median(2, 3), TOL);
      assertApproxEqual(inst.mode(), jStat.kumaraswamy.mode(2, 3), TOL);
    });
  });
});
