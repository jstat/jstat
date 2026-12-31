'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const {
  jStat,
  assertApproxEqual,
  assertApproxDeepEqual,
  assertRelativeEqual,
  withSeededRandom,
  v1Test,
} = require('../helpers.js');

const TOL = 1e-7;

describe('jStat.arcsine', () => {
  // Reference values checked against scipy.stats.arcsine
  test('pdf matches SciPy references, support boundaries, and invalid parameters', () => {
    assertApproxEqual(jStat.arcsine.pdf(0, 0, 1), 0.0, TOL);
    assertApproxEqual(jStat.arcsine.pdf(1, 0, 1), 0.0, TOL);
    assertApproxEqual(jStat.arcsine.pdf(0.001, 0, 1), 10.070879119947094, TOL);
    assertApproxEqual(jStat.arcsine.pdf(1 - 0.001, 0, 1), 10.07087911994709, TOL);
    assertApproxEqual(jStat.arcsine.pdf(3, 2, 6), 0.1837762984739307, TOL);
    assertApproxEqual(jStat.arcsine.pdf(4, 2, 6), 0.15915494309189535, TOL);
    assertApproxEqual(jStat.arcsine.pdf(6, 2, 6), 0.0, TOL);
    assertApproxEqual(jStat.arcsine.pdf(10, 2, 6), 0.0, TOL);
    assertApproxEqual(jStat.arcsine.pdf(-10, 2, 6), 0.0, TOL);
    assertApproxEqual(jStat.arcsine.pdf(-2, -2, 0), 0.0, TOL);
    assertApproxEqual(jStat.arcsine.pdf(-1, -2, 0), 0.31830988618379069, TOL);

    assert.ok(Number.isNaN(jStat.arcsine.pdf(0, -2, -2)));
    assert.ok(Number.isNaN(jStat.arcsine.pdf(0, 1, 0)));
    assert.ok(Number.isNaN(jStat.arcsine.pdf(0, 2, 0)));
  });

  test('cdf matches SciPy references and support boundaries', () => {
    assertApproxEqual(jStat.arcsine.cdf(1, 0, 2), 0.50000000000000011, TOL);
    assertApproxEqual(jStat.arcsine.cdf(2, 0, 2), 1.0, TOL);
    assertApproxEqual(jStat.arcsine.cdf(0, 0, 2), 0.0, TOL);
    assertApproxEqual(jStat.arcsine.cdf(0, -1, 0), 1.0, TOL);
    assertApproxEqual(jStat.arcsine.cdf(-3, -1, 0), 0.0, TOL);
    assertApproxEqual(jStat.arcsine.cdf(3, -1, 0), 1.0, TOL);
    assertApproxEqual(jStat.arcsine.cdf(7, 5, 9), 0.50000000000000011, TOL);
    assertApproxEqual(jStat.arcsine.cdf(8, 5, 9), 0.66666666666666663, TOL);
    assertApproxEqual(jStat.arcsine.cdf(6, 5, 9), 0.33333333333333337, TOL);
    assertApproxEqual(jStat.arcsine.cdf(5.1, 5, 9), 0.10108262410425969, TOL);
    assertApproxEqual(jStat.arcsine.cdf(5.01, 5, 9), 0.031844266473320351, TOL);
  });

  test('sf is cancellation-free in upper tails, complements cdf, and validates parameters', () => {
    assert.equal(jStat.arcsine.sf(-1, 0, 1), 1);
    assert.equal(jStat.arcsine.sf(0, 0, 1), 1);
    assert.equal(jStat.arcsine.sf(1, 0, 1), 0);
    assert.equal(jStat.arcsine.sf(2, 0, 1), 0);
    assertApproxEqual(jStat.arcsine.sf(1, 0, 2), 0.5, 1e-12);

    for (const [a, b] of [
      [0, 1],
      [2, 6],
      [5, 9],
    ]) {
      for (const frac of [0.1, 0.25, 0.5, 0.75, 0.9]) {
        const x = a + frac * (b - a);
        assertApproxEqual(jStat.arcsine.cdf(x, a, b) + jStat.arcsine.sf(x, a, b), 1, 1e-12);
      }
    }

    assertRelativeEqual(
      jStat.arcsine.sf(1 - Math.pow(2, -52), 0, 1),
      (2 / Math.PI) * Math.asin(Math.pow(2, -26)),
      1e-12
    );
    assertRelativeEqual(jStat.arcsine.sf(-1e-200, -1e200, 0), (2 / Math.PI) * 1e-200, 1e-12);

    assert.ok(Number.isNaN(jStat.arcsine.sf(0.5, 2, 2)));
    assert.ok(Number.isNaN(jStat.arcsine.sf(0.5, 5, 2)));
    assert.ok(Number.isNaN(jStat.arcsine.sf(NaN, 0, 1)));
    assert.ok(Number.isNaN(jStat.arcsine.sf(0.5, NaN, 1)));
    assert.ok(Number.isNaN(jStat.arcsine.sf(0.5, 0, NaN)));
  });

  test('logpdf matches log(pdf), returns -Infinity outside open support, and validates parameters', () => {
    assert.equal(jStat.arcsine.logpdf(-1, 0, 1), -Infinity);
    assert.equal(jStat.arcsine.logpdf(0, 0, 1), -Infinity);
    assert.equal(jStat.arcsine.logpdf(1, 0, 1), -Infinity);
    assert.equal(jStat.arcsine.logpdf(2, 0, 1), -Infinity);

    for (const [a, b] of [
      [0, 1],
      [2, 6],
      [-2, 0],
    ]) {
      for (const frac of [0.1, 0.25, 0.5, 0.75, 0.9]) {
        const x = a + frac * (b - a);
        assertRelativeEqual(
          Math.exp(jStat.arcsine.logpdf(x, a, b)),
          jStat.arcsine.pdf(x, a, b),
          1e-12
        );
      }
    }

    assertRelativeEqual(
      jStat.arcsine.logpdf(5e200, 0, 1e201),
      -Math.log(Math.PI) - Math.log(5e200),
      1e-12
    );

    assert.ok(Number.isNaN(jStat.arcsine.logpdf(0.5, 2, 2)));
    assert.ok(Number.isNaN(jStat.arcsine.logpdf(0.5, 5, 2)));
    assert.ok(Number.isNaN(jStat.arcsine.logpdf(NaN, 0, 1)));
    assert.ok(Number.isNaN(jStat.arcsine.logpdf(0.5, NaN, 1)));
    assert.ok(Number.isNaN(jStat.arcsine.logpdf(0.5, 0, NaN)));
  });

  test('inv matches SciPy references and cdf(inv(p)) round-trip', () => {
    assertApproxEqual(jStat.arcsine.inv(0.50000000000000011, 0, 2), 1, TOL);
    assertApproxEqual(jStat.arcsine.inv(1.0, 0, 2), 2, TOL);
    assertApproxEqual(jStat.arcsine.inv(0.0, 0, 2), 0, TOL);
    assertApproxEqual(jStat.arcsine.inv(0.0, -1, 0), -1, TOL);
    assertApproxEqual(jStat.arcsine.inv(1.0, -1, 0), 0, TOL);
    assertApproxEqual(jStat.arcsine.inv(0.50000000000000011, 5, 9), 7, TOL);
    assertApproxEqual(jStat.arcsine.inv(0.66666666666666663, 5, 9), 8, TOL);
    assertApproxEqual(jStat.arcsine.inv(0.33333333333333337, 5, 9), 6, TOL);
    assertApproxEqual(jStat.arcsine.inv(0.10108262410425969, 5, 9), 5.1, TOL);
    assertApproxEqual(jStat.arcsine.inv(0.031844266473320351, 5, 9), 5.01, TOL);

    const intervals = [[0, 1], [-3, 5], [5, 9]];
    const probs = [0, 0.1, 0.25, 0.5, 0.75, 0.9, 1];
    for (const [a, b] of intervals) {
      for (const p of probs) {
        const x = jStat.arcsine.inv(p, a, b);
        assertApproxEqual(jStat.arcsine.cdf(x, a, b), p, TOL, `arcsine(${a}, ${b}) at p=${p}`);
      }
    }
  });

  test('mean, median, and variance match closed forms and return NaN when b <= a', () => {
    assert.ok(Number.isNaN(jStat.arcsine.mean(0, -1)));
    assert.ok(Number.isNaN(jStat.arcsine.mean(2, 2)));
    assertApproxEqual(jStat.arcsine.mean(2, 6), 4.0, TOL);
    assert.equal(jStat.arcsine.mean(-4, 2), -1);

    assert.ok(Number.isNaN(jStat.arcsine.median(0, -1)));
    assert.ok(Number.isNaN(jStat.arcsine.median(2, 2)));
    assertApproxEqual(jStat.arcsine.median(2, 6), 3.9999999999999996, TOL);
    assert.equal(jStat.arcsine.median(-4, 2), -1);

    assertApproxEqual(jStat.arcsine.variance(0, 1), 0.125, TOL);
    assertApproxEqual(jStat.arcsine.variance(0, 2), 0.5, TOL);
    assertApproxEqual(jStat.arcsine.variance(0, 10), 12.5, TOL);
    assertApproxEqual(jStat.arcsine.variance(2, 12), 12.5, TOL);
    assertApproxEqual(jStat.arcsine.variance(-10, -8), 0.5, TOL);
    assert.ok(Number.isNaN(jStat.arcsine.variance(-10, -12)));
    assert.ok(Number.isNaN(jStat.arcsine.variance(2, 2)));
  });

  v1Test('arcsine.mode throws not-implemented error on 1.x (static and instance)', () => {
    assert.throws(() => jStat.arcsine.mode(0, 1), /mode is not yet implemented/);
    assert.throws(() => jStat.arcsine(0, 1).mode(), /mode is not yet implemented/);
  });

  test('sample is seeded, within [a, b], matches empirical mean, and is deterministic', () => {
    const n = 5000;
    withSeededRandom(42, () => {
      let sum = 0;
      for (let i = 0; i < n; i += 1) {
        const s = jStat.arcsine.sample(2, 6);
        assert.ok(Number.isFinite(s) && s >= 2 && s <= 6, `sample ${s} out of [2, 6]`);
        sum += s;
      }
      assertApproxEqual(sum / n, 4, 0.05);
    });

    const run1 = withSeededRandom(99, () =>
      Array.from({ length: 20 }, () => jStat.arcsine.sample(2, 6))
    );
    const run2 = withSeededRandom(99, () =>
      Array.from({ length: 20 }, () => jStat.arcsine.sample(2, 6))
    );
    assert.deepEqual(run1, run2);
  });

  describe('arcsine instance and data-bound forms', () => {
    test('supports factory, new, scalar, vector, matrix, data-bound, and moment calls', () => {
      const inst = jStat.arcsine(2, 6);
      const instNew = new jStat.arcsine(2, 6);
      assert.ok(inst instanceof jStat.arcsine);
      assert.ok(instNew instanceof jStat.arcsine);

      assertApproxEqual(inst.pdf(3), jStat.arcsine.pdf(3, 2, 6), TOL);
      assertApproxEqual(inst.logpdf(3), jStat.arcsine.logpdf(3, 2, 6), TOL);
      assertApproxEqual(instNew.cdf(4), jStat.arcsine.cdf(4, 2, 6), TOL);
      assertApproxEqual(instNew.sf(4), jStat.arcsine.sf(4, 2, 6), TOL);
      assertApproxEqual(inst.inv(0.5), jStat.arcsine.inv(0.5, 2, 6), TOL);

      const vec = [3, 4, 5];
      const mat = [[2.5, 3.5], [4.5, 5.5]];
      const probs = [0.25, 0.5, 0.75];
      const probMat = [[0.1, 0.4], [0.6, 0.9]];

      const boundVec = jStat(vec).arcsine(2, 6);
      const boundMat = jStat(mat).arcsine(2, 6);
      const boundProbs = jStat(probs).arcsine(2, 6);
      const boundProbMat = jStat(probMat).arcsine(2, 6);
      assert.ok(boundVec instanceof jStat.arcsine);
      assert.ok(boundMat instanceof jStat.arcsine);
      assert.ok(boundProbs instanceof jStat.arcsine);
      assert.ok(boundProbMat instanceof jStat.arcsine);

      const expectedVecPdf = vec.map((x) => jStat.arcsine.pdf(x, 2, 6));
      const expectedMatPdf = mat.map((row) => row.map((x) => jStat.arcsine.pdf(x, 2, 6)));
      const expectedVecLogpdf = vec.map((x) => jStat.arcsine.logpdf(x, 2, 6));
      const expectedMatLogpdf = mat.map((row) => row.map((x) => jStat.arcsine.logpdf(x, 2, 6)));
      const expectedVecCdf = vec.map((x) => jStat.arcsine.cdf(x, 2, 6));
      const expectedMatCdf = mat.map((row) => row.map((x) => jStat.arcsine.cdf(x, 2, 6)));
      const expectedVecSf = vec.map((x) => jStat.arcsine.sf(x, 2, 6));
      const expectedMatSf = mat.map((row) => row.map((x) => jStat.arcsine.sf(x, 2, 6)));
      const expectedVecInv = probs.map((p) => jStat.arcsine.inv(p, 2, 6));
      const expectedMatInv = probMat.map((row) => row.map((p) => jStat.arcsine.inv(p, 2, 6)));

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
      const boundZero = jStat([0.5, 1.5]).arcsine(0, 2);
      assert.equal(boundZero.pdf(0), jStat.arcsine.pdf(0, 0, 2));
      assert.equal(boundZero.logpdf(0), jStat.arcsine.logpdf(0, 0, 2));
      assert.equal(boundZero.cdf(0), jStat.arcsine.cdf(0, 0, 2));
      assert.equal(boundZero.sf(0), jStat.arcsine.sf(0, 0, 2));
      assert.equal(boundZero.inv(0), jStat.arcsine.inv(0, 0, 2));

      assertApproxEqual(inst.mean(), jStat.arcsine.mean(2, 6), TOL);
      assertApproxEqual(inst.median(), jStat.arcsine.median(2, 6), TOL);
      assertApproxEqual(inst.variance(), jStat.arcsine.variance(2, 6), TOL);
    });

    test('supports seeded scalar, vector, and matrix instance sample()', () => {
      const inst = jStat.arcsine(2, 6);
      const staticScalar = withSeededRandom(123, () => jStat.arcsine.sample(2, 6));
      const instScalar = withSeededRandom(123, () => inst.sample());
      assert.equal(instScalar, staticScalar);

      withSeededRandom(123, () => {
        const vec = [-1, -1, -1, -1];
        const vecRes = inst.sample(vec);
        assert.strictEqual(vecRes, vec);
        for (const v of vec) {
          assert.ok(Number.isFinite(v) && v >= 2 && v <= 6);
        }

        const mat = [[-1, -1], [-1, -1]];
        const matRes = inst.sample(mat);
        assert.strictEqual(matRes, mat);
        for (const row of mat) {
          for (const v of row) {
            assert.ok(Number.isFinite(v) && v >= 2 && v <= 6);
          }
        }
      });
    });
  });
});
