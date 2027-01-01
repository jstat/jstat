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

describe('jStat.triangular', () => {
  describe('pdf', () => {
    // Checked against R's dtriang(x, min, mode, max, log=FALSE) from package 'mc2d'
    test('when a < c < b', () => {
      assertApproxEqual(jStat.triangular.pdf(0.5, 1, 11, 5), 0, TOL);
      assertApproxEqual(jStat.triangular.pdf(1, 1, 11, 5), 0, TOL);
      assertApproxEqual(jStat.triangular.pdf(2.5, 1, 11, 5), 0.075, TOL);
      assertApproxEqual(jStat.triangular.pdf(5, 1, 11, 5), 0.2, TOL);
      assertApproxEqual(jStat.triangular.pdf(6.5, 1, 11, 5), 0.15, TOL);
      assertApproxEqual(jStat.triangular.pdf(11, 1, 11, 5), 0, TOL);
      assertApproxEqual(jStat.triangular.pdf(20, 1, 11, 5), 0, TOL);
    });

    test('when a = c < b', () => {
      assertApproxEqual(jStat.triangular.pdf(-20, -5, 5, -5), 0, TOL);
      assertApproxEqual(jStat.triangular.pdf(-5, -5, 5, -5), 0.2, TOL);
      assertApproxEqual(jStat.triangular.pdf(-2.5, -5, 5, -5), 0.15, TOL);
      assertApproxEqual(jStat.triangular.pdf(5, -5, 5, -5), 0, TOL);
      assertApproxEqual(jStat.triangular.pdf(10, -5, 5, -5), 0, TOL);
    });

    test('when a < c = b', () => {
      assertApproxEqual(jStat.triangular.pdf(-10, 0, 8, 8), 0, TOL);
      assertApproxEqual(jStat.triangular.pdf(0, 0, 8, 8), 0, TOL);
      assertApproxEqual(jStat.triangular.pdf(4, 0, 8, 8), 0.125, TOL);
      assertApproxEqual(jStat.triangular.pdf(8, 0, 8, 8), 0.25, TOL);
      assertApproxEqual(jStat.triangular.pdf(12, 0, 8, 8), 0, TOL);
    });

    test('returns NaN for invalid parameters (c < a, b < c, a = b, b < a)', () => {
      assert.ok(Number.isNaN(jStat.triangular.pdf(0, 5, 10, 4)));
      assert.ok(Number.isNaN(jStat.triangular.pdf(7, 5, 10, 4)));
      assert.ok(Number.isNaN(jStat.triangular.pdf(12, 5, 10, 4)));

      assert.ok(Number.isNaN(jStat.triangular.pdf(17, 23, 47, 50)));
      assert.ok(Number.isNaN(jStat.triangular.pdf(30, 23, 47, 50)));
      assert.ok(Number.isNaN(jStat.triangular.pdf(88, 23, 47, 50)));

      assert.ok(Number.isNaN(jStat.triangular.pdf(-17, -10, -10, -10)));
      assert.ok(Number.isNaN(jStat.triangular.pdf(-10, -10, -10, -10)));
      assert.ok(Number.isNaN(jStat.triangular.pdf(0, -10, -10, -10)));

      assert.ok(Number.isNaN(jStat.triangular.pdf(3, 5, 2, 3)));
    });
  });

  describe('cdf', () => {
    // Checked against R's ptriang(q, min, mode, max) from package 'mc2d'
    test('when a < c < b', () => {
      assertApproxEqual(jStat.triangular.cdf(0, 1, 11, 5), 0, TOL);
      assertApproxEqual(jStat.triangular.cdf(1, 1, 11, 5), 0, TOL);
      assertApproxEqual(jStat.triangular.cdf(3, 1, 11, 5), 0.1, TOL);
      assertApproxEqual(jStat.triangular.cdf(5, 1, 11, 5), 0.4, TOL);
      assertApproxEqual(jStat.triangular.cdf(7, 1, 11, 5), 0.7333333333, TOL);
      assertApproxEqual(jStat.triangular.cdf(11, 1, 11, 5), 1, TOL);
      assertApproxEqual(jStat.triangular.cdf(13, 1, 11, 5), 1, TOL);
    });

    test('when a = c < b', () => {
      assertApproxEqual(jStat.triangular.cdf(-10, -5, 5, -5), 0, TOL);
      assertApproxEqual(jStat.triangular.cdf(-5, -5, 5, -5), 0, TOL);
      assertApproxEqual(jStat.triangular.cdf(0, -5, 5, -5), 0.75, TOL);
      assertApproxEqual(jStat.triangular.cdf(5, -5, 5, -5), 1, TOL);
      assertApproxEqual(jStat.triangular.cdf(10, -5, 5, -5), 1, TOL);
    });

    test('when a < c = b', () => {
      assertApproxEqual(jStat.triangular.cdf(-1, 0, 8, 8), 0, TOL);
      assertApproxEqual(jStat.triangular.cdf(0, 0, 8, 8), 0, TOL);
      assertApproxEqual(jStat.triangular.cdf(4, 0, 8, 8), 0.25, TOL);
      assertApproxEqual(jStat.triangular.cdf(8, 0, 8, 8), 1, TOL);
      assertApproxEqual(jStat.triangular.cdf(10, 0, 8, 8), 1, TOL);
    });

    test('returns NaN for invalid parameters (c < a, b < c, a = b, b < a)', () => {
      assert.ok(Number.isNaN(jStat.triangular.cdf(6, 5, 10, 4)));
      assert.ok(Number.isNaN(jStat.triangular.cdf(30, 23, 47, 50)));
      assert.ok(Number.isNaN(jStat.triangular.cdf(-10, -10, -10, -10)));
      assert.ok(Number.isNaN(jStat.triangular.cdf(3, 5, 2, 3)));
    });
  });

  test('sf is cancellation-free, scale-safe (FA-d41c80d84520), complements cdf, and validates params', () => {
    assert.equal(jStat.triangular.sf(5e-201, 0, 1e-200, 5e-201), 0.5);
    assert.equal(jStat.triangular.sf(5e200, 0, 1e201, 5e200), 0.5);
    assertRelativeEqual(jStat.triangular.sf(-1e-18, -1, 0, 0), 2e-18, 1e-12);
    assertRelativeEqual(
      jStat.triangular.sf(8 - Math.pow(2, -30), 0, 8, 4),
      Math.pow(2, -65),
      1e-12
    );

    for (const [a, b, c] of [
      [1, 11, 5],
      [-5, 5, -5],
      [0, 8, 8],
    ]) {
      assert.equal(jStat.triangular.sf(a - 1, a, b, c), 1);
      assert.equal(jStat.triangular.sf(a, a, b, c), 1);
      assert.equal(jStat.triangular.sf(b, a, b, c), 0);
      assert.equal(jStat.triangular.sf(b + 1, a, b, c), 0);
      for (const frac of [0.1, 0.25, 0.5, 0.75, 0.9]) {
        const x = a + frac * (b - a);
        assertApproxEqual(
          jStat.triangular.cdf(x, a, b, c) + jStat.triangular.sf(x, a, b, c),
          1,
          1e-12
        );
      }
    }

    assert.ok(Number.isNaN(jStat.triangular.sf(6, 5, 10, 4)));
    assert.ok(Number.isNaN(jStat.triangular.sf(30, 23, 47, 50)));
    assert.ok(Number.isNaN(jStat.triangular.sf(-10, -10, -10, -10)));
    assert.ok(Number.isNaN(jStat.triangular.sf(NaN, 1, 11, 5)));
  });

  test('logpdf matches log(pdf) across interior and degenerate modes and validates params', () => {
    for (const [a, b, c] of [
      [1, 11, 5],
      [-5, 5, -5],
      [0, 8, 8],
    ]) {
      assert.equal(jStat.triangular.logpdf(a - 1, a, b, c), -Infinity);
      assert.equal(jStat.triangular.logpdf(b + 1, a, b, c), -Infinity);
      assertApproxEqual(jStat.triangular.logpdf(c, a, b, c), Math.log(2) - Math.log(b - a), 1e-12);
      for (const frac of [0.1, 0.25, 0.5, 0.75, 0.9]) {
        const x = a + frac * (b - a);
        assertRelativeEqual(
          Math.exp(jStat.triangular.logpdf(x, a, b, c)),
          jStat.triangular.pdf(x, a, b, c),
          1e-12
        );
      }
    }

    assert.equal(jStat.triangular.logpdf(1, 1, 11, 5), -Infinity);
    assert.equal(jStat.triangular.logpdf(11, 1, 11, 5), -Infinity);
    assert.equal(jStat.triangular.logpdf(5, -5, 5, -5), -Infinity);
    assert.equal(jStat.triangular.logpdf(0, 0, 8, 8), -Infinity);

    assert.ok(Number.isNaN(jStat.triangular.logpdf(6, 5, 10, 4)));
    assert.ok(Number.isNaN(jStat.triangular.logpdf(30, 23, 47, 50)));
    assert.ok(Number.isNaN(jStat.triangular.logpdf(-10, -10, -10, -10)));
    assert.ok(Number.isNaN(jStat.triangular.logpdf(NaN, 1, 11, 5)));
  });

  describe('inv', () => {
    // Checked against R's qtriang(p, min, mode, max) from package 'mc2d'
    test('matches reference values across valid shapes and returns NaN on invalid params', () => {
      assertApproxEqual(jStat.triangular.inv(0, 1, 11, 5), 1, TOL);
      assertApproxEqual(jStat.triangular.inv(0.25, 1, 11, 5), 4.162277660, TOL);
      assertApproxEqual(jStat.triangular.inv(0.5, 1, 11, 5), 5.522774425, TOL);
      assertApproxEqual(jStat.triangular.inv(0.75, 1, 11, 5), 7.127016654, TOL);
      assertApproxEqual(jStat.triangular.inv(1, 1, 11, 5), 11, TOL);

      assertApproxEqual(jStat.triangular.inv(0, -5, 5, -5), -5, TOL);
      assertApproxEqual(jStat.triangular.inv(0.5, -5, 5, -5), -2.071067812, TOL);
      assertApproxEqual(jStat.triangular.inv(1, -5, 5, -5), 5, TOL);

      assertApproxEqual(jStat.triangular.inv(0, 0, 8, 8), 0, TOL);
      assertApproxEqual(jStat.triangular.inv(0.5, 0, 8, 8), 5.656854249, TOL);
      assertApproxEqual(jStat.triangular.inv(1, 0, 8, 8), 8, TOL);

      for (const p of [0, 0.5, 1]) {
        assert.ok(Number.isNaN(jStat.triangular.inv(p, 5, 10, 4)));
        assert.ok(Number.isNaN(jStat.triangular.inv(p, 23, 47, 50)));
        assert.ok(Number.isNaN(jStat.triangular.inv(p, -10, -10, -10)));
        assert.ok(Number.isNaN(jStat.triangular.inv(p, 5, 2, 3)));
      }
    });

    test('satisfies cdf(inv(p)) round-trip across shapes', () => {
      const shapes = [[1, 11, 5], [-5, 5, -5], [0, 8, 8]];
      const probs = [0, 0.1, 0.25, 0.4, 0.5, 0.75, 0.9, 1];
      for (const [a, b, c] of shapes) {
        for (const p of probs) {
          const x = jStat.triangular.inv(p, a, b, c);
          assertApproxEqual(
            jStat.triangular.cdf(x, a, b, c),
            p,
            TOL,
            `triangular(${a}, ${b}, ${c}) at p=${p}`
          );
        }
      }
    });
  });

  test('moments match closed forms across all shape branches', () => {
    assertApproxEqual(jStat.triangular.mean(1, 11, 5), 17 / 3, TOL);
    assertApproxEqual(jStat.triangular.mean(-5, 5, -5), -5 / 3, TOL);
    assertApproxEqual(jStat.triangular.mean(0, 8, 8), 16 / 3, TOL);

    // Median across c < (a+b)/2, c > (a+b)/2, c == (a+b)/2, c == a, c == b
    const medianCases = [
      [1, 11, 5, 11 - Math.sqrt(30)],
      [1, 11, 7, 1 + Math.sqrt(30)],
      [-2, 6, 2, 2],
      [-5, 5, -5, 5 - Math.sqrt(50)],
      [0, 8, 8, Math.sqrt(32)],
    ];
    for (const [a, b, c, expected] of medianCases) {
      const med = jStat.triangular.median(a, b, c);
      assertApproxEqual(med, expected, TOL, `median(${a}, ${b}, ${c})`);
      assertApproxEqual(med, jStat.triangular.inv(0.5, a, b, c), TOL);
    }

    assert.equal(jStat.triangular.mode(1, 11, 5), 5);
    assert.equal(jStat.triangular.mode(-5, 5, -5), -5);
    assert.equal(jStat.triangular.mode(0, 8, 8), 8);

    assertApproxEqual(jStat.triangular.variance(1, 11, 5), 76 / 18, TOL);
    assertApproxEqual(jStat.triangular.variance(-5, 5, -5), 100 / 18, TOL);
    assertApproxEqual(jStat.triangular.variance(0, 8, 8), 64 / 18, TOL);

    const largeVar = jStat.triangular.variance(0, 2e154, 1e154);
    assert.equal(Number.isFinite(largeVar), true);
    assertApproxEqual(largeVar / 1e308, 1 / 6, 1e-12);

    const shiftedVar = jStat.triangular.variance(1e10, 1e10 + 2, 1e10 + 1);
    assert.equal(shiftedVar, jStat.triangular.variance(0, 2, 1));
    assertApproxEqual(shiftedVar, 1 / 6, 1e-12);
  });

  test('sample is seeded, within [a, b], exercises both branches, and is deterministic', () => {
    const n = 5000;
    withSeededRandom(42, () => {
      let sum = 0;
      let belowMode = 0;
      let aboveMode = 0;
      for (let i = 0; i < n; i += 1) {
        const s = jStat.triangular.sample(1, 11, 5);
        assert.ok(Number.isFinite(s) && s >= 1 && s <= 11, `sample ${s} out of [1, 11]`);
        if (s < 5) {
          belowMode += 1;
        } else if (s > 5) {
          aboveMode += 1;
        }
        sum += s;
      }
      assert.ok(belowMode > 0 && aboveMode > 0, 'both branches around mode should be sampled');
      assertApproxEqual(sum / n, 17 / 3, 0.05);
    });

    const run1 = withSeededRandom(99, () =>
      Array.from({ length: 20 }, () => jStat.triangular.sample(1, 11, 5))
    );
    const run2 = withSeededRandom(99, () =>
      Array.from({ length: 20 }, () => jStat.triangular.sample(1, 11, 5))
    );
    assert.deepEqual(run1, run2);
  });

  describe('triangular instance and data-bound forms', () => {
    test('supports 3-parameter factory, new, scalar, vector, matrix, data-bound, and moments', () => {
      const inst = jStat.triangular(1, 11, 5);
      const instNew = new jStat.triangular(1, 11, 5);
      assert.ok(inst instanceof jStat.triangular);
      assert.ok(instNew instanceof jStat.triangular);

      assertApproxEqual(inst.pdf(5), jStat.triangular.pdf(5, 1, 11, 5), TOL);
      assertApproxEqual(inst.logpdf(5), jStat.triangular.logpdf(5, 1, 11, 5), TOL);
      assertApproxEqual(instNew.cdf(5), jStat.triangular.cdf(5, 1, 11, 5), TOL);
      assertApproxEqual(instNew.sf(5), jStat.triangular.sf(5, 1, 11, 5), TOL);
      assertApproxEqual(inst.inv(0.5), jStat.triangular.inv(0.5, 1, 11, 5), TOL);

      const vec = [2.5, 5, 7];
      const mat = [[2, 4], [6, 9]];
      const probs = [0.25, 0.5, 0.75];
      const probMat = [[0.1, 0.4], [0.6, 0.9]];

      const boundVec = jStat(vec).triangular(1, 11, 5);
      const boundMat = jStat(mat).triangular(1, 11, 5);
      const boundProbs = jStat(probs).triangular(1, 11, 5);
      const boundProbMat = jStat(probMat).triangular(1, 11, 5);
      assert.ok(boundVec instanceof jStat.triangular);
      assert.ok(boundMat instanceof jStat.triangular);
      assert.ok(boundProbs instanceof jStat.triangular);
      assert.ok(boundProbMat instanceof jStat.triangular);

      const expectedVecPdf = vec.map((x) => jStat.triangular.pdf(x, 1, 11, 5));
      const expectedMatPdf = mat.map((row) => row.map((x) => jStat.triangular.pdf(x, 1, 11, 5)));
      const expectedVecLogpdf = vec.map((x) => jStat.triangular.logpdf(x, 1, 11, 5));
      const expectedMatLogpdf = mat.map((row) => row.map((x) => jStat.triangular.logpdf(x, 1, 11, 5)));
      const expectedVecCdf = vec.map((x) => jStat.triangular.cdf(x, 1, 11, 5));
      const expectedMatCdf = mat.map((row) => row.map((x) => jStat.triangular.cdf(x, 1, 11, 5)));
      const expectedVecSf = vec.map((x) => jStat.triangular.sf(x, 1, 11, 5));
      const expectedMatSf = mat.map((row) => row.map((x) => jStat.triangular.sf(x, 1, 11, 5)));
      const expectedVecInv = probs.map((p) => jStat.triangular.inv(p, 1, 11, 5));
      const expectedMatInv = probMat.map((row) => row.map((p) => jStat.triangular.inv(p, 1, 11, 5)));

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
      const boundZero = jStat([3, 7]).triangular(0, 8, 8);
      assert.equal(boundZero.pdf(0), jStat.triangular.pdf(0, 0, 8, 8));
      assert.equal(boundZero.logpdf(0), jStat.triangular.logpdf(0, 0, 8, 8));
      assert.equal(boundZero.cdf(0), jStat.triangular.cdf(0, 0, 8, 8));
      assert.equal(boundZero.sf(0), jStat.triangular.sf(0, 0, 8, 8));
      assert.equal(boundZero.inv(0), jStat.triangular.inv(0, 0, 8, 8));

      assertApproxEqual(inst.mean(), jStat.triangular.mean(1, 11, 5), TOL);
      assertApproxEqual(inst.median(), jStat.triangular.median(1, 11, 5), TOL);
      assert.equal(inst.mode(), jStat.triangular.mode(1, 11, 5));
      assertApproxEqual(inst.variance(), jStat.triangular.variance(1, 11, 5), TOL);
    });

    test('supports seeded scalar, vector, and matrix instance sample()', () => {
      const inst = jStat.triangular(1, 11, 5);
      const staticScalar = withSeededRandom(123, () => jStat.triangular.sample(1, 11, 5));
      const instScalar = withSeededRandom(123, () => inst.sample());
      assert.equal(instScalar, staticScalar);

      withSeededRandom(123, () => {
        const vec = [-1, -1, -1, -1];
        const vecRes = inst.sample(vec);
        assert.strictEqual(vecRes, vec);
        for (const v of vec) {
          assert.ok(Number.isFinite(v) && v >= 1 && v <= 11);
        }

        const mat = [[-1, -1], [-1, -1]];
        const matRes = inst.sample(mat);
        assert.strictEqual(matRes, mat);
        for (const row of mat) {
          for (const v of row) {
            assert.ok(Number.isFinite(v) && v >= 1 && v <= 11);
          }
        }
      });
    });
  });
});
