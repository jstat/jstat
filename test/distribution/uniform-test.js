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

describe('jStat.uniform', () => {
  test('pdf matches reference values, support boundaries, and negative intervals', () => {
    assertApproxEqual(jStat.uniform.pdf(10.5, 10, 11), 1.0, TOL);
    assertApproxEqual(jStat.uniform.pdf(6, 0, 10), 0.1, TOL);

    assert.equal(jStat.uniform.pdf(-0.1, 0, 10), 0);
    assertApproxEqual(jStat.uniform.pdf(0, 0, 10), 0.1, TOL);
    assertApproxEqual(jStat.uniform.pdf(10, 0, 10), 0.1, TOL);
    assert.equal(jStat.uniform.pdf(10.1, 0, 10), 0);

    assertApproxEqual(jStat.uniform.pdf(-2, -4, 0), 0.25, TOL);
    assert.equal(jStat.uniform.pdf(-5, -4, 0), 0);
    assert.equal(jStat.uniform.pdf(1, -4, 0), 0);
  });

  test('cdf matches reference values, support boundaries, and negative intervals', () => {
    assertApproxEqual(jStat.uniform.cdf(7, 0, 10), 0.7, TOL);
    assertApproxEqual(jStat.uniform.cdf(10.5, 10, 11), 0.5, TOL);

    assert.equal(jStat.uniform.cdf(-1, 0, 10), 0);
    assert.equal(jStat.uniform.cdf(0, 0, 10), 0);
    assert.equal(jStat.uniform.cdf(10, 0, 10), 1);
    assert.equal(jStat.uniform.cdf(12, 0, 10), 1);
    assertApproxEqual(jStat.uniform.cdf(-2, -4, 0), 0.5, TOL);
  });

  test('sf is cancellation-free in upper tails, complements cdf, and validates parameters', () => {
    assert.equal(jStat.uniform.sf(-1, 0, 10), 1);
    assert.equal(jStat.uniform.sf(0, 0, 10), 1);
    assert.equal(jStat.uniform.sf(10, 0, 10), 0);
    assert.equal(jStat.uniform.sf(12, 0, 10), 0);

    for (const [a, b] of [
      [0, 1],
      [0, 10],
      [-4, 0],
    ]) {
      for (const frac of [0.1, 0.25, 0.5, 0.75, 0.9]) {
        const x = a + frac * (b - a);
        assertApproxEqual(jStat.uniform.cdf(x, a, b) + jStat.uniform.sf(x, a, b), 1, 1e-12);
      }
    }

    assertRelativeEqual(
      jStat.uniform.sf(3 - Math.pow(2, -50), 0, 3),
      Math.pow(2, -50) / 3,
      1e-12
    );

    assert.ok(Number.isNaN(jStat.uniform.sf(0.5, 2, 2)));
    assert.ok(Number.isNaN(jStat.uniform.sf(0.5, 5, 2)));
    assert.ok(Number.isNaN(jStat.uniform.sf(NaN, 0, 1)));
    assert.ok(Number.isNaN(jStat.uniform.sf(-5, 5, 2)));
  });

  test('logpdf matches log(pdf), returns -Infinity outside [a, b], and validates parameters', () => {
    assert.equal(Object.is(jStat.uniform.logpdf(0.5, 0, 1), 0), true);
    assertApproxEqual(jStat.uniform.logpdf(5, 0, 10), -Math.log(10), 1e-12);
    assert.equal(jStat.uniform.logpdf(-0.1, 0, 10), -Infinity);
    assert.equal(jStat.uniform.logpdf(10.1, 0, 10), -Infinity);

    for (const [a, b] of [
      [0, 1],
      [0, 10],
      [-4, 0],
    ]) {
      for (const frac of [0, 0.25, 0.5, 0.75, 1]) {
        const x = a + frac * (b - a);
        assertRelativeEqual(
          Math.exp(jStat.uniform.logpdf(x, a, b)),
          jStat.uniform.pdf(x, a, b),
          1e-12
        );
      }
    }

    assert.ok(Number.isNaN(jStat.uniform.logpdf(0.5, 2, 2)));
    assert.ok(Number.isNaN(jStat.uniform.logpdf(0.5, 5, 2)));
    assert.ok(Number.isNaN(jStat.uniform.logpdf(NaN, 0, 1)));
    assert.ok(Number.isNaN(jStat.uniform.logpdf(-5, 5, 2)));
  });

  test('inv matches references, endpoints, and cdf(inv(p)) round-trip', () => {
    assertApproxEqual(jStat.uniform.inv(0.5, 10, 11), 10.5, TOL);
    assertApproxEqual(jStat.uniform.inv(0.7, 0, 10), 7.0, TOL);
    assert.equal(jStat.uniform.inv(0, -3, 5), -3);
    assert.equal(jStat.uniform.inv(1, -3, 5), 5);

    const intervals = [[-3, 5], [10, 11]];
    const probs = [0, 0.1, 0.25, 0.5, 0.75, 0.9, 1];
    for (const [a, b] of intervals) {
      for (const p of probs) {
        const x = jStat.uniform.inv(p, a, b);
        assertApproxEqual(jStat.uniform.cdf(x, a, b), p, TOL, `uniform(${a}, ${b}) at p=${p}`);
      }
    }
  });

  test('mean and variance match closed forms', () => {
    assert.equal(jStat.uniform.mean(0, 10), 5);
    assert.equal(jStat.uniform.mean(-3, 5), 1);
    assert.equal(jStat.uniform.mean(10, 11), 10.5);

    assert.equal(jStat.uniform.variance(0, 12), 12);
    assertApproxEqual(jStat.uniform.variance(10, 11), 1 / 12, TOL);
    assertApproxEqual(jStat.uniform.variance(-3, 5), 64 / 12, TOL);
  });

  v1Test('uniform.median returns NaN on 1.x (static and instance)', () => {
    assert.ok(Number.isNaN(jStat.uniform.median(0, 10)));
    assert.ok(Number.isNaN(jStat.uniform(0, 10).median()));
  });

  v1Test('uniform.mode throws not-implemented error on 1.x (static and instance)', () => {
    assert.throws(() => jStat.uniform.mode(0, 10), /mode is not yet implemented/);
    assert.throws(() => jStat.uniform(0, 10).mode(), /mode is not yet implemented/);
  });

  test('sample is seeded, within [a, b], matches empirical mean, and is deterministic', () => {
    const n = 5000;
    withSeededRandom(42, () => {
      let sum = 0;
      for (let i = 0; i < n; i += 1) {
        const s = jStat.uniform.sample(-3, 5);
        assert.ok(Number.isFinite(s) && s >= -3 && s <= 5, `sample ${s} out of [-3, 5]`);
        sum += s;
      }
      assertApproxEqual(sum / n, 1, 0.05);

      for (let i = 0; i < 200; i += 1) {
        const s = jStat.uniform.sample(10, 11);
        assert.ok(Number.isFinite(s) && s >= 10 && s <= 11, `sample ${s} out of [10, 11]`);
      }
    });

    const run1 = withSeededRandom(99, () =>
      Array.from({ length: 20 }, () => jStat.uniform.sample(-3, 5))
    );
    const run2 = withSeededRandom(99, () =>
      Array.from({ length: 20 }, () => jStat.uniform.sample(-3, 5))
    );
    assert.deepEqual(run1, run2);
  });

  describe('uniform instance and data-bound forms', () => {
    test('supports factory, new, scalar, vector, matrix, data-bound, and moment calls', () => {
      const inst = jStat.uniform(0, 10);
      const instNew = new jStat.uniform(0, 10);
      assert.ok(inst instanceof jStat.uniform);
      assert.ok(instNew instanceof jStat.uniform);

      assertApproxEqual(inst.pdf(4), jStat.uniform.pdf(4, 0, 10), TOL);
      assertApproxEqual(inst.logpdf(4), jStat.uniform.logpdf(4, 0, 10), TOL);
      assertApproxEqual(instNew.cdf(4), jStat.uniform.cdf(4, 0, 10), TOL);
      assertApproxEqual(instNew.sf(4), jStat.uniform.sf(4, 0, 10), TOL);
      assertApproxEqual(inst.inv(0.4), jStat.uniform.inv(0.4, 0, 10), TOL);

      const vec = [2, 5, 8];
      const mat = [[1, 3], [6, 9]];
      const probs = [0.2, 0.5, 0.8];
      const probMat = [[0.1, 0.4], [0.6, 0.9]];

      const boundVec = jStat(vec).uniform(0, 10);
      const boundMat = jStat(mat).uniform(0, 10);
      const boundProbs = jStat(probs).uniform(0, 10);
      const boundProbMat = jStat(probMat).uniform(0, 10);
      assert.ok(boundVec instanceof jStat.uniform);
      assert.ok(boundMat instanceof jStat.uniform);
      assert.ok(boundProbs instanceof jStat.uniform);
      assert.ok(boundProbMat instanceof jStat.uniform);

      const expectedVecPdf = vec.map((x) => jStat.uniform.pdf(x, 0, 10));
      const expectedMatPdf = mat.map((row) => row.map((x) => jStat.uniform.pdf(x, 0, 10)));
      const expectedVecLogpdf = vec.map((x) => jStat.uniform.logpdf(x, 0, 10));
      const expectedMatLogpdf = mat.map((row) => row.map((x) => jStat.uniform.logpdf(x, 0, 10)));
      const expectedVecCdf = vec.map((x) => jStat.uniform.cdf(x, 0, 10));
      const expectedMatCdf = mat.map((row) => row.map((x) => jStat.uniform.cdf(x, 0, 10)));
      const expectedVecSf = vec.map((x) => jStat.uniform.sf(x, 0, 10));
      const expectedMatSf = mat.map((row) => row.map((x) => jStat.uniform.sf(x, 0, 10)));
      const expectedVecInv = probs.map((p) => jStat.uniform.inv(p, 0, 10));
      const expectedMatInv = probMat.map((row) => row.map((p) => jStat.uniform.inv(p, 0, 10)));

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
      assertApproxEqual(boundVec.pdf(0), jStat.uniform.pdf(0, 0, 10), TOL);
      assertApproxEqual(boundVec.logpdf(0), jStat.uniform.logpdf(0, 0, 10), TOL);
      assert.equal(boundVec.cdf(0), jStat.uniform.cdf(0, 0, 10));
      assert.equal(boundVec.sf(0), jStat.uniform.sf(0, 0, 10));
      assert.equal(boundProbs.inv(0), jStat.uniform.inv(0, 0, 10));

      assert.equal(inst.mean(), jStat.uniform.mean(0, 10));
      assertApproxEqual(inst.variance(), jStat.uniform.variance(0, 10), TOL);
    });

    test('supports seeded scalar, vector, and matrix instance sample()', () => {
      const inst = jStat.uniform(0, 10);
      const staticScalar = withSeededRandom(123, () => jStat.uniform.sample(0, 10));
      const instScalar = withSeededRandom(123, () => inst.sample());
      assert.equal(instScalar, staticScalar);

      withSeededRandom(123, () => {
        const vec = [-1, -1, -1, -1];
        const vecRes = inst.sample(vec);
        assert.strictEqual(vecRes, vec);
        for (const v of vec) {
          assert.ok(Number.isFinite(v) && v >= 0 && v <= 10);
        }

        const mat = [[-1, -1], [-1, -1]];
        const matRes = inst.sample(mat);
        assert.strictEqual(matRes, mat);
        for (const row of mat) {
          for (const v of row) {
            assert.ok(Number.isFinite(v) && v >= 0 && v <= 10);
          }
        }
      });
    });
  });
});
