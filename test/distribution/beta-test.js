'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const {
  jStat,
  assertApproxEqual,
  assertApproxDeepEqual,
  assertRelativeEqual,
  withSeededRandom,
} = require('../helpers.js');

const TOL = 1e-7;

// Non-log form of the Beta pdf preserved from legacy suite for comparison
function nonLogBetaPdf(x, alpha, beta) {
  if (x > 1 || x < 0) {
    return 0;
  }
  return (Math.pow(x, alpha - 1) * Math.pow(1 - x, beta - 1)) /
    jStat.betafn(alpha, beta);
}

describe('jStat.beta', () => {
  test('pdf matches non-log form, handles large parameters, and respects support boundaries', () => {
    const args = [0, 0.1, 0.3, 0.5, 0.7, 0.9, 1];
    for (const arg of args) {
      assertApproxEqual(jStat.beta.pdf(arg, 0.1, 0.1), nonLogBetaPdf(arg, 0.1, 0.1), TOL);
      assertApproxEqual(jStat.beta.pdf(arg, 1, 1), nonLogBetaPdf(arg, 1, 1), TOL);
      assertApproxEqual(jStat.beta.pdf(arg, 10, 50), nonLogBetaPdf(arg, 10, 50), TOL);

      // Log form avoids NaN overflow/underflow for large parameters
      assert.equal(
        Number.isNaN(jStat.beta.pdf(arg, 1000, 5000)),
        false,
        `beta.pdf(${arg}, 1000, 5000) should not be NaN`
      );
      assert.equal(
        Number.isNaN(nonLogBetaPdf(arg, 1000, 5000)),
        true,
        `non-log beta pdf(${arg}, 1000, 5000) should be NaN`
      );
    }

    assertApproxEqual(jStat.beta.pdf(999 / 5998, 1000, 5000), 82.93357993379672, TOL);
    assert.equal(jStat.beta.pdf(0, 1000, 5000), 0);
    assert.equal(jStat.beta.pdf(1, 1000, 5000), 0);

    assert.equal(jStat.beta.pdf(0, 1, 4), 4);
    assert.equal(jStat.beta.pdf(1, 4, 1), 4);
    assert.equal(jStat.beta.pdf(0.5, 200, 4000), 0);

    assert.equal(jStat.beta.pdf(-0.1, 2, 3), 0);
    assert.equal(jStat.beta.pdf(1.1, 2, 3), 0);
    assert.equal(jStat.beta.pdf(0, 2, 3), 0);
    assert.equal(jStat.beta.pdf(1, 2, 3), 0);
    assert.equal(jStat.beta.pdf(0, 0.5, 0.5), Infinity);
    assert.equal(jStat.beta.pdf(1, 0.5, 0.5), Infinity);
  });

  test('cdf matches closed forms and support boundaries', () => {
    assert.equal(jStat.beta.cdf(-0.1, 2, 3), 0);
    assert.equal(jStat.beta.cdf(0, 2, 3), 0);
    assert.equal(jStat.beta.cdf(1, 2, 3), 1);
    assert.equal(jStat.beta.cdf(1.1, 2, 3), 1);

    assertApproxEqual(jStat.beta.cdf(0.5, 1, 1), 0.5, TOL);
    assertApproxEqual(jStat.beta.cdf(0.5, 2, 1), 0.25, TOL);
    assertApproxEqual(jStat.beta.cdf(0.5, 1, 3), 0.875, TOL);
    assertApproxEqual(jStat.beta.cdf(0.5, 2, 3), 0.6875, TOL);
  });

  test('sf is cancellation-free in extreme upper tails, complements cdf, and validates domain', () => {
    assert.equal(jStat.beta.sf(-0.1, 2, 3), 1);
    assert.equal(jStat.beta.sf(0, 2, 3), 1);
    assert.equal(jStat.beta.sf(1, 2, 3), 0);
    assert.equal(jStat.beta.sf(1.1, 2, 3), 0);

    for (const [a, b] of [
      [0.5, 0.5],
      [1, 1],
      [2, 5],
      [5, 2],
      [10, 20],
    ]) {
      for (const x of [0.1, 0.3, 0.5, 0.7, 0.9]) {
        assertApproxEqual(jStat.beta.cdf(x, a, b) + jStat.beta.sf(x, a, b), 1, 1e-12);
      }
    }

    assertRelativeEqual(
      jStat.beta.sf(0.99, 2, 10),
      Math.pow(1 - 0.99, 10) * (1 + 10 * 0.99),
      1e-12
    );

    const smallXSf = jStat.beta.sf(1e-20, 0.01, 1);
    assertRelativeEqual(smallXSf, -Math.expm1(0.01 * Math.log(1e-20)), 1e-12);
    assertApproxEqual(jStat.beta.cdf(1e-20, 0.01, 1) + smallXSf, 1, 1e-12);

    assert.ok(Number.isNaN(jStat.beta.sf(0.5, 0, 2)));
    assert.ok(Number.isNaN(jStat.beta.sf(0.5, 2, -1)));
    assert.ok(Number.isNaN(jStat.beta.sf(NaN, 2, 3)));
    assert.ok(Number.isNaN(jStat.beta.sf(-1, 0, 2)));
  });

  test('logpdf handles poles, extreme parameters, boundaries, and invalid parameters', () => {
    assert.equal(jStat.beta.logpdf(-0.1, 2, 3), -Infinity);
    assert.equal(jStat.beta.logpdf(1.1, 2, 3), -Infinity);
    assert.equal(jStat.beta.logpdf(0, 0.5, 2), Infinity);
    assert.equal(jStat.beta.logpdf(1, 2, 0.5), Infinity);
    assertApproxEqual(jStat.beta.logpdf(0, 1, 4), Math.log(4), 1e-12);
    assertApproxEqual(jStat.beta.logpdf(1, 4, 1), Math.log(4), 1e-12);
    assert.equal(jStat.beta.logpdf(0, 2, 3), -Infinity);
    assert.equal(jStat.beta.logpdf(1, 2, 3), -Infinity);
    assert.equal(jStat.beta.logpdf(0.5, 1, 1), 0);

    for (const [a, b] of [
      [0.5, 0.5],
      [2, 5],
      [10, 50],
    ]) {
      for (const x of [0.1, 0.3, 0.5, 0.7, 0.9]) {
        assertRelativeEqual(
          Math.exp(jStat.beta.logpdf(x, a, b)),
          jStat.beta.pdf(x, a, b),
          1e-12
        );
      }
    }

    assert.equal(jStat.beta.pdf(0.5, 1000, 5000), 0);
    assertApproxEqual(jStat.beta.logpdf(0.5, 1000, 5000), -1451.6858435839486, 1e-9);

    assert.ok(Number.isNaN(jStat.beta.logpdf(0.5, 0, 2)));
    assert.ok(Number.isNaN(jStat.beta.logpdf(0.5, 2, -1)));
    assert.ok(Number.isNaN(jStat.beta.logpdf(NaN, 2, 3)));
    assert.ok(Number.isNaN(jStat.beta.logpdf(-1, 0, 2)));
  });

  test('inv matches endpoints, references, and cdf(inv(p)) round-trip', () => {
    assert.equal(jStat.beta.inv(0, 2, 3), 0);
    assert.equal(jStat.beta.inv(1, 2, 3), 1);
    assertApproxEqual(jStat.beta.inv(0.5, 5, 10), 0.3257511553, TOL);

    const shapes = [[0.5, 0.5], [1, 1], [2, 5], [5, 2], [10, 20]];
    const probs = [0.1, 0.25, 0.5, 0.75, 0.9];
    for (const [a, b] of shapes) {
      for (const p of probs) {
        const x = jStat.beta.inv(p, a, b);
        assertApproxEqual(jStat.beta.cdf(x, a, b), p, TOL, `beta(${a}, ${b}) at p=${p}`);
      }
    }
  });

  test('moments match closed forms and R references', () => {
    assertApproxEqual(jStat.beta.mean(2, 3), 0.4, TOL);
    assert.equal(jStat.beta.mean(1, 1), 0.5);
    assertApproxEqual(jStat.beta.mean(5, 10), 1 / 3, TOL);

    // Checked against R's qbeta(0.5, shape1, shape2)
    assertApproxEqual(jStat.beta.median(5, 10), 0.3257511553, TOL);
    assertApproxEqual(jStat.beta.median(2.05, 2), 0.5072797399, TOL);
    assertApproxEqual(jStat.beta.median(3, 3), 0.5, TOL);
    assert.equal(jStat.beta.median(5, 10), jStat.beta.inv(0.5, 5, 10));
    assert.equal(jStat.beta.median(2.05, 2), jStat.beta.inv(0.5, 2.05, 2));

    // Checked against (a - 1) / (a + b - 2)
    assertApproxEqual(jStat.beta.mode(5, 10), 0.3076923077, TOL);
    assertApproxEqual(jStat.beta.mode(2.05, 2), 0.512195122, TOL);
    assertApproxEqual(jStat.beta.mode(3, 3), 0.5, TOL);
    assert.ok(Number.isNaN(jStat.beta.mode(1, 1)));

    assertApproxEqual(jStat.beta.variance(2, 3), 0.04, TOL);
    assertApproxEqual(jStat.beta.variance(1, 1), 1 / 12, TOL);
    assertApproxEqual(jStat.beta.variance(5, 10), 50 / (225 * 16), TOL);
  });

  test('sample is seeded, within [0, 1], matches empirical mean, and is deterministic', () => {
    const n = 5000;
    withSeededRandom(42, () => {
      let sumGt1 = 0;
      for (let i = 0; i < n; i += 1) {
        const s = jStat.beta.sample(2, 5);
        assert.ok(Number.isFinite(s) && s >= 0 && s <= 1, `sample ${s} out of [0, 1]`);
        sumGt1 += s;
      }
      assertApproxEqual(sumGt1 / n, 2 / 7, 0.02);

      let sumLt1 = 0;
      for (let i = 0; i < n; i += 1) {
        const s = jStat.beta.sample(0.5, 0.5);
        assert.ok(Number.isFinite(s) && s >= 0 && s <= 1, `sample ${s} out of [0, 1]`);
        sumLt1 += s;
      }
      assertApproxEqual(sumLt1 / n, 0.5, 0.02);
    });

    const run1 = withSeededRandom(99, () =>
      Array.from({ length: 20 }, () => jStat.beta.sample(2, 5))
    );
    const run2 = withSeededRandom(99, () =>
      Array.from({ length: 20 }, () => jStat.beta.sample(2, 5))
    );
    assert.deepEqual(run1, run2);
  });

  describe('beta instance and data-bound forms', () => {
    test('supports factory, new, scalar, vector, matrix, data-bound, and moment calls', () => {
      const inst = jStat.beta(2, 3);
      const instNew = new jStat.beta(2, 3);
      assert.ok(inst instanceof jStat.beta);
      assert.ok(instNew instanceof jStat.beta);

      assertApproxEqual(inst.pdf(0.4), jStat.beta.pdf(0.4, 2, 3), TOL);
      assertApproxEqual(inst.logpdf(0.4), jStat.beta.logpdf(0.4, 2, 3), TOL);
      assertApproxEqual(instNew.cdf(0.4), jStat.beta.cdf(0.4, 2, 3), TOL);
      assertApproxEqual(instNew.sf(0.4), jStat.beta.sf(0.4, 2, 3), TOL);
      assertApproxEqual(inst.inv(0.5), jStat.beta.inv(0.5, 2, 3), TOL);

      const vec = [0.2, 0.5, 0.8];
      const mat = [[0.2, 0.4], [0.6, 0.8]];
      const boundVec = jStat(vec).beta(2, 3);
      const boundMat = jStat(mat).beta(2, 3);
      assert.ok(boundVec instanceof jStat.beta);
      assert.ok(boundMat instanceof jStat.beta);

      const expectedVecPdf = vec.map((x) => jStat.beta.pdf(x, 2, 3));
      const expectedMatPdf = mat.map((row) => row.map((x) => jStat.beta.pdf(x, 2, 3)));
      const expectedVecLogpdf = vec.map((x) => jStat.beta.logpdf(x, 2, 3));
      const expectedMatLogpdf = mat.map((row) => row.map((x) => jStat.beta.logpdf(x, 2, 3)));
      const expectedVecCdf = vec.map((x) => jStat.beta.cdf(x, 2, 3));
      const expectedMatCdf = mat.map((row) => row.map((x) => jStat.beta.cdf(x, 2, 3)));
      const expectedVecSf = vec.map((x) => jStat.beta.sf(x, 2, 3));
      const expectedMatSf = mat.map((row) => row.map((x) => jStat.beta.sf(x, 2, 3)));
      const expectedVecInv = vec.map((p) => jStat.beta.inv(p, 2, 3));
      const expectedMatInv = mat.map((row) => row.map((p) => jStat.beta.inv(p, 2, 3)));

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
      assert.equal(boundVec.pdf(0), jStat.beta.pdf(0, 2, 3));
      assert.equal(boundVec.logpdf(0), jStat.beta.logpdf(0, 2, 3));
      assert.equal(boundVec.cdf(0), jStat.beta.cdf(0, 2, 3));
      assert.equal(boundVec.sf(0), jStat.beta.sf(0, 2, 3));
      assert.equal(boundVec.inv(0), jStat.beta.inv(0, 2, 3));

      assertApproxEqual(inst.mean(), jStat.beta.mean(2, 3), TOL);
      assertApproxEqual(inst.median(), jStat.beta.median(2, 3), TOL);
      assertApproxEqual(inst.mode(), jStat.beta.mode(2, 3), TOL);
      assertApproxEqual(inst.variance(), jStat.beta.variance(2, 3), TOL);
    });

    test('supports seeded scalar, vector, and matrix instance sample()', () => {
      const inst = jStat.beta(2, 3);
      const staticScalar = withSeededRandom(123, () => jStat.beta.sample(2, 3));
      const instScalar = withSeededRandom(123, () => inst.sample());
      assert.equal(instScalar, staticScalar);

      withSeededRandom(123, () => {
        const vec = [-1, -1, -1, -1];
        const vecRes = inst.sample(vec);
        assert.strictEqual(vecRes, vec);
        for (const v of vec) {
          assert.ok(Number.isFinite(v) && v >= 0 && v <= 1);
        }

        const mat = [[-1, -1], [-1, -1]];
        const matRes = inst.sample(mat);
        assert.strictEqual(matRes, mat);
        for (const row of mat) {
          for (const v of row) {
            assert.ok(Number.isFinite(v) && v >= 0 && v <= 1);
          }
        }
      });
    });
  });
});
