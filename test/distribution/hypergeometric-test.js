'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const {
  jStat,
  assertApproxEqual,
  assertApproxDeepEqual,
} = require('../helpers.js');

const LEGACY_TOL = 1e-7;
const EXACT_TOL = 1e-12;

function comb(n, k) {
  if (k < 0 || k > n) {
    return 0;
  }
  const r = Math.min(k, n - k);
  let result = 1;
  for (let i = 1; i <= r; i += 1) {
    result = (result * (n - r + i)) / i;
  }
  return result;
}

describe('jStat.hypgeom', () => {
  test('pdf matches legacy GeneProf references and rejects NaN k', () => {
    const cases = [
      [10, 100, 20, 15, 0.000017532028090435493],
      [16, 3589, 16, 2290, 0.0007404996809672229],
    ];
    for (const [k, N, m, n, expected] of cases) {
      const actual = jStat.hypgeom.pdf(k, N, m, n);
      assert.equal(Number.isNaN(actual), false);
      assertApproxEqual(actual, expected, LEGACY_TOL);
    }

    assert.equal(jStat.hypgeom.pdf(NaN, 20, 8, 5), false);
  });

  test('pdf and cdf match exact combinatorics across all reflection and swap branches', () => {
    const branchCases = [
      ['base (2m <= N, 2n <= N, m >= n)', 20, 8, 5],
      ['swap (2m <= N, 2n <= N, m < n)', 20, 4, 7],
      ['more than half successes (2m > N, 2n <= N)', 20, 14, 6],
      ['more than half sampled (2m <= N, 2n > N)', 20, 6, 14],
      ['both > half (2m > N, 2n > N)', 20, 14, 15],
    ];

    for (const [label, N, m, n] of branchCases) {
      const lo = Math.max(0, m + n - N);
      const hi = Math.min(m, n);
      const denom = comb(N, n);

      assert.equal(jStat.hypgeom.pdf(lo - 1, N, m, n), 0, `${label}: pdf below support`);
      assert.equal(jStat.hypgeom.cdf(lo - 1, N, m, n), 0, `${label}: cdf below support`);
      assert.equal(jStat.hypgeom.pdf(hi + 1, N, m, n), 0, `${label}: pdf above support`);
      assert.equal(jStat.hypgeom.cdf(hi + 1, N, m, n), 1, `${label}: cdf above support`);

      let runningSum = 0;
      for (let k = lo; k <= hi; k += 1) {
        const expectedPdf = (comb(m, k) * comb(N - m, n - k)) / denom;
        const actualPdf = jStat.hypgeom.pdf(k, N, m, n);
        assertApproxEqual(actualPdf, expectedPdf, EXACT_TOL, `${label}: pdf(${k})`);
        runningSum += actualPdf;
        assertApproxEqual(jStat.hypgeom.cdf(k, N, m, n), runningSum, EXACT_TOL, `${label}: cdf(${k})`);
      }
      assertApproxEqual(runningSum, 1, EXACT_TOL, `${label}: PMF sum`);
    }
  });

  test('pdf and cdf remain normalized and consistent for larger partial-normalization inputs', () => {
    const configs = [
      [100, 40, 30],
      [100, 70, 60],
    ];

    for (const [N, m, n] of configs) {
      const lo = Math.max(0, m + n - N);
      const hi = Math.min(m, n);

      assert.equal(jStat.hypgeom.pdf(lo - 1, N, m, n), 0);
      assert.equal(jStat.hypgeom.cdf(lo - 1, N, m, n), 0);
      assert.equal(jStat.hypgeom.pdf(hi + 1, N, m, n), 0);
      assert.equal(jStat.hypgeom.cdf(hi + 1, N, m, n), 1);

      let runningSum = 0;
      for (let k = lo; k <= hi; k += 1) {
        runningSum += jStat.hypgeom.pdf(k, N, m, n);
        assertApproxEqual(
          jStat.hypgeom.cdf(k, N, m, n),
          runningSum,
          EXACT_TOL,
          `hypgeom(${N}, ${m}, ${n}) cdf at k=${k}`
        );
      }
      assertApproxEqual(runningSum, 1, EXACT_TOL, `hypgeom(${N}, ${m}, ${n}) PMF sum`);
    }
  });

  describe('hypgeom instance and data-bound forms', () => {
    test('supports 3-parameter factory, new, scalar, vector, matrix, and data-bound pdf and cdf', () => {
      const inst = jStat.hypgeom(20, 8, 5);
      const instNew = new jStat.hypgeom(20, 8, 5);
      assert.ok(inst instanceof jStat.hypgeom);
      assert.ok(instNew instanceof jStat.hypgeom);

      assertApproxEqual(inst.pdf(2), jStat.hypgeom.pdf(2, 20, 8, 5), EXACT_TOL);
      assertApproxEqual(instNew.cdf(2), jStat.hypgeom.cdf(2, 20, 8, 5), EXACT_TOL);

      const vec = [1, 2, 3];
      const mat = [[0, 1], [2, 4]];
      const boundVec = jStat(vec).hypgeom(20, 8, 5);
      const boundMat = jStat(mat).hypgeom(20, 8, 5);
      assert.ok(boundVec instanceof jStat.hypgeom);
      assert.ok(boundMat instanceof jStat.hypgeom);

      const expectedVecPdf = vec.map((k) => jStat.hypgeom.pdf(k, 20, 8, 5));
      const expectedMatPdf = mat.map((row) => row.map((k) => jStat.hypgeom.pdf(k, 20, 8, 5)));
      const expectedVecCdf = vec.map((k) => jStat.hypgeom.cdf(k, 20, 8, 5));
      const expectedMatCdf = mat.map((row) => row.map((k) => jStat.hypgeom.cdf(k, 20, 8, 5)));

      const vecPdf = inst.pdf(vec);
      assert.ok(vecPdf instanceof jStat);
      assertApproxDeepEqual(vecPdf.toArray(), expectedVecPdf, EXACT_TOL);

      const matPdf = inst.pdf(mat);
      assert.ok(matPdf instanceof jStat);
      assertApproxDeepEqual(matPdf.toArray(), expectedMatPdf, EXACT_TOL);

      const vecCdf = inst.cdf(vec);
      assert.ok(vecCdf instanceof jStat);
      assertApproxDeepEqual(vecCdf.toArray(), expectedVecCdf, EXACT_TOL);

      const matCdf = inst.cdf(mat);
      assert.ok(matCdf instanceof jStat);
      assertApproxDeepEqual(matCdf.toArray(), expectedMatCdf, EXACT_TOL);

      const boundVecPdf = boundVec.pdf();
      assert.ok(boundVecPdf instanceof jStat);
      assertApproxDeepEqual(boundVecPdf.toArray(), expectedVecPdf, EXACT_TOL);

      const boundMatPdf = boundMat.pdf();
      assert.ok(boundMatPdf instanceof jStat);
      assertApproxDeepEqual(boundMatPdf.toArray(), expectedMatPdf, EXACT_TOL);

      const boundVecCdf = boundVec.cdf();
      assert.ok(boundVecCdf instanceof jStat);
      assertApproxDeepEqual(boundVecCdf.toArray(), expectedVecCdf, EXACT_TOL);

      const boundMatCdf = boundMat.cdf();
      assert.ok(boundMatCdf instanceof jStat);
      assertApproxDeepEqual(boundMatCdf.toArray(), expectedMatCdf, EXACT_TOL);

      // Explicit 0 evaluates at scalar 0 rather than mapping bound data
      assertApproxEqual(boundVec.pdf(0), jStat.hypgeom.pdf(0, 20, 8, 5), EXACT_TOL);
      assertApproxEqual(boundVec.cdf(0), jStat.hypgeom.cdf(0, 20, 8, 5), EXACT_TOL);
    });
  });
});
