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

const TOL = 1e-11;
const ROUND_TRIP_PROBS = [0.01, 0.1, 0.25, 0.5, 0.75, 0.9, 0.99];

const SCIPY_CHECKPOINTS = [
  {
    label: '(5, 10, 0)',
    params: [5, 10, 0],
    x: 2,
    pdf: 0.162005742180115,
    logpdf: -1.82012349882167,
    cdf: 0.835805049100261,
    sf: 0.164194950899739,
    inv95: 3.32583453041301,
    mean: 1.25,
    variance: 1.35416666666667,
  },
  {
    label: '(5, 10, 4)',
    params: [5, 10, 4],
    x: 2,
    pdf: 0.263462910821591,
    logpdf: -1.33384267680305,
    cdf: 0.576412027886179,
    sf: 0.423587972113822,
    inv95: 5.75751279705231,
    mean: 2.25,
    variance: 3.85416666666667,
  },
  {
    label: '(3, 20, 12)',
    params: [3, 20, 12],
    x: 2,
    pdf: 0.110890538984665,
    logpdf: -2.19921169949438,
    cdf: 0.0980569147347107,
    sf: 0.901943085265289,
    inv95: 12.1132375364087,
    mean: 5.55555555555556,
    variance: 12.1913580246914,
  },
  {
    label: '(10, 30, 80)',
    params: [10, 30, 80],
    x: 2,
    pdf: 3.22759150295169e-5,
    logpdf: -10.3411892706027,
    cdf: 5.42982260092013e-6,
    sf: 0.999994570177399,
    inv95: 15.8938465793581,
    mean: 9.64285714285714,
    variance: 11.3559654631083,
  },
];

describe('jStat.noncentralF', () => {
  describe('static SciPy/mpmath checkpoints and ncp === 0 reduction', () => {
    test('matches all 4 verified SciPy/mpmath checkpoints within <= 1e-11', () => {
      for (const cp of SCIPY_CHECKPOINTS) {
        const [df1, df2, ncp] = cp.params;
        assertRelativeEqual(
          jStat.noncentralF.pdf(cp.x, df1, df2, ncp),
          cp.pdf,
          TOL,
          `${cp.label} pdf`
        );
        assertRelativeEqual(
          jStat.noncentralF.logpdf(cp.x, df1, df2, ncp),
          cp.logpdf,
          TOL,
          `${cp.label} logpdf`
        );
        assertRelativeEqual(
          jStat.noncentralF.cdf(cp.x, df1, df2, ncp),
          cp.cdf,
          TOL,
          `${cp.label} cdf`
        );
        assertRelativeEqual(
          jStat.noncentralF.sf(cp.x, df1, df2, ncp),
          cp.sf,
          TOL,
          `${cp.label} sf`
        );
        assertRelativeEqual(
          jStat.noncentralF.inv(0.95, df1, df2, ncp),
          cp.inv95,
          TOL,
          `${cp.label} inv(0.95)`
        );
        assertRelativeEqual(
          jStat.noncentralF.mean(df1, df2, ncp),
          cp.mean,
          TOL,
          `${cp.label} mean`
        );
        assertRelativeEqual(
          jStat.noncentralF.variance(df1, df2, ncp),
          cp.variance,
          TOL,
          `${cp.label} variance`
        );
      }
    });

    test('reduces to centralF when ncp === 0 across delegated methods and moments', () => {
      for (const [df1, df2] of [
        [1, 3],
        [2, 10],
        [3, 10],
        [5, 10],
      ]) {
        for (const x of [0.25, 1, 2, 5]) {
          assert.equal(jStat.noncentralF.pdf(x, df1, df2, 0), jStat.centralF.pdf(x, df1, df2));
          assert.equal(
            jStat.noncentralF.logpdf(x, df1, df2, 0),
            jStat.centralF.logpdf(x, df1, df2)
          );
          assert.equal(jStat.noncentralF.cdf(x, df1, df2, 0), jStat.centralF.cdf(x, df1, df2));
          assert.equal(jStat.noncentralF.sf(x, df1, df2, 0), jStat.centralF.sf(x, df1, df2));
        }
        for (const p of ROUND_TRIP_PROBS) {
          assert.equal(jStat.noncentralF.inv(p, df1, df2, 0), jStat.centralF.inv(p, df1, df2));
        }
        if (df2 > 2) {
          assertRelativeEqual(
            jStat.noncentralF.mean(df1, df2, 0),
            jStat.centralF.mean(df1, df2),
            1e-12
          );
        }
        if (df2 > 4) {
          assertRelativeEqual(
            jStat.noncentralF.variance(df1, df2, 0),
            jStat.centralF.variance(df1, df2),
            1e-12
          );
        }
      }
    });
  });

  describe('static large ncp, overflow tails, boundaries, round-trips, and invalid guards', () => {
    test('handles large ncp (500, 1000), FA-f000ddb10f3e overflow tails, x === 0 regimes, and boundaries', () => {
      assertRelativeEqual(jStat.noncentralF.cdf(51, 10, 30, 500), 0.4711702385366389, TOL);
      assertRelativeEqual(jStat.noncentralF.sf(51, 10, 30, 500), 0.5288297614633609, TOL);
      assertRelativeEqual(jStat.noncentralF.cdf(101, 10, 30, 1000), 0.4685596317888728, TOL);
      assertRelativeEqual(jStat.noncentralF.sf(101, 10, 30, 1000), 0.5314403682111275, TOL);
      assertRelativeEqual(jStat.noncentralF.cdf(5, 10, 30, 1000), 9.05503563031408e-65, TOL);
      assertRelativeEqual(jStat.noncentralF.logpdf(5, 10, 30, 1000), -144.3264304493076, TOL);
      assertRelativeEqual(jStat.noncentralF.inv(0.95, 10, 30, 1000), 165.3629515288862, TOL);

      // FA-f000ddb10f3e overflow-safe scaled ratio
      assertRelativeEqual(jStat.noncentralF.sf(1e308, 4, 2, 4), 2e-308, TOL);
      assertRelativeEqual(jStat.noncentralF.logpdf(1e308, 4, 2, 4), -1417.6992701037723, TOL);

      // Support boundaries: x < 0, x === Infinity, x === 0 across df1 regimes
      assert.equal(jStat.noncentralF.pdf(-1, 5, 10, 4), 0);
      assert.equal(jStat.noncentralF.logpdf(-1, 5, 10, 4), -Infinity);
      assert.equal(jStat.noncentralF.cdf(-1, 5, 10, 4), 0);
      assert.equal(jStat.noncentralF.sf(-1, 5, 10, 4), 1);

      assert.equal(jStat.noncentralF.pdf(Infinity, 5, 10, 4), 0);
      assert.equal(jStat.noncentralF.logpdf(Infinity, 5, 10, 4), -Infinity);
      assert.equal(jStat.noncentralF.cdf(Infinity, 5, 10, 4), 1);
      assert.equal(jStat.noncentralF.sf(Infinity, 5, 10, 4), 0);

      assert.equal(jStat.noncentralF.cdf(0, 1, 10, 4), 0);
      assert.equal(jStat.noncentralF.sf(0, 1, 10, 4), 1);
      assert.equal(jStat.noncentralF.pdf(0, 1, 10, 4), Infinity);
      assert.equal(jStat.noncentralF.logpdf(0, 1, 10, 4), Infinity);
      assertRelativeEqual(jStat.noncentralF.pdf(0, 2, 10, 4), Math.exp(-2), 1e-15);
      assert.equal(jStat.noncentralF.logpdf(0, 2, 10, 4), -2);
      assert.equal(jStat.noncentralF.pdf(0, 5, 10, 4), 0);
      assert.equal(jStat.noncentralF.logpdf(0, 5, 10, 4), -Infinity);

      // Moment undefined thresholds
      assert.equal(jStat.noncentralF.mean(5, 2, 4), undefined);
      assert.equal(jStat.noncentralF.variance(5, 4, 4), undefined);

      // inv boundaries and round-trips
      assert.equal(jStat.noncentralF.inv(0, 5, 10, 4), 0);
      assert.equal(jStat.noncentralF.inv(1, 5, 10, 4), Infinity);
      for (const [df1, df2, ncp] of [
        [5, 10, 4],
        [3, 20, 12],
      ]) {
        for (const p of ROUND_TRIP_PROBS) {
          const x = jStat.noncentralF.inv(p, df1, df2, ncp);
          assertApproxEqual(jStat.noncentralF.cdf(x, df1, df2, ncp), p, TOL);
          assertApproxEqual(
            jStat.noncentralF.cdf(x, df1, df2, ncp) + jStat.noncentralF.sf(x, df1, df2, ncp),
            1,
            TOL
          );
        }
      }
    });

    test('returns NaN for invalid parameters and invalid inputs across all 8 static methods', () => {
      const invalidSets = [
        [0, 10, 4],
        [-2, 10, 4],
        [5, 0, 4],
        [5, -3, 4],
        [5, 10, -1],
        [Infinity, 10, 4],
        [5, Infinity, 4],
        [5, 10, Infinity],
        [NaN, 10, 4],
      ];
      for (const [df1, df2, ncp] of invalidSets) {
        assert.ok(Number.isNaN(jStat.noncentralF.pdf(2, df1, df2, ncp)));
        assert.ok(Number.isNaN(jStat.noncentralF.logpdf(2, df1, df2, ncp)));
        assert.ok(Number.isNaN(jStat.noncentralF.cdf(2, df1, df2, ncp)));
        assert.ok(Number.isNaN(jStat.noncentralF.sf(2, df1, df2, ncp)));
        assert.ok(Number.isNaN(jStat.noncentralF.inv(0.5, df1, df2, ncp)));
        assert.ok(Number.isNaN(jStat.noncentralF.mean(df1, df2, ncp)));
        assert.ok(Number.isNaN(jStat.noncentralF.variance(df1, df2, ncp)));
        assert.ok(Number.isNaN(jStat.noncentralF.sample(df1, df2, ncp)));
      }
      assert.ok(Number.isNaN(jStat.noncentralF.pdf(NaN, 5, 10, 4)));
      assert.ok(Number.isNaN(jStat.noncentralF.logpdf(NaN, 5, 10, 4)));
      assert.ok(Number.isNaN(jStat.noncentralF.cdf(NaN, 5, 10, 4)));
      assert.ok(Number.isNaN(jStat.noncentralF.sf(NaN, 5, 10, 4)));
      assert.ok(Number.isNaN(jStat.noncentralF.inv(-0.1, 5, 10, 4)));
      assert.ok(Number.isNaN(jStat.noncentralF.inv(1.1, 5, 10, 4)));
      assert.ok(Number.isNaN(jStat.noncentralF.inv(NaN, 5, 10, 4)));
    });
  });

  describe('static sample', () => {
    test('is repeatable for a fixed seed, diverges across seeds, and matches CLT mean for df1 > 1 and df1 <= 1', () => {
      for (const [df1, df2, ncp, seedBase] of [
        [5, 20, 4, 601],
        [0.5, 20, 4, 611],
      ]) {
        const drawBatch = () =>
          Array.from({ length: 10 }, () => jStat.noncentralF.sample(df1, df2, ncp));
        const first = withSeededRandom(seedBase, drawBatch);
        const second = withSeededRandom(seedBase, drawBatch);
        const other = withSeededRandom(seedBase + 1, drawBatch);
        assert.deepEqual(first, second);
        assert.notDeepEqual(first, other);

        const n = 10000;
        const expectedMean = jStat.noncentralF.mean(df1, df2, ncp);
        const expectedVar = jStat.noncentralF.variance(df1, df2, ncp);
        const tol = 5 * Math.sqrt(expectedVar / n);
        const sampleMean = withSeededRandom(seedBase + 2, () => {
          let sum = 0;
          for (let i = 0; i < n; i += 1) {
            const x = jStat.noncentralF.sample(df1, df2, ncp);
            assert.ok(Number.isFinite(x) && x >= 0, `expected non-negative finite sample, got ${x}`);
            sum += x;
          }
          return sum / n;
        });
        assertApproxEqual(sampleMean, expectedMean, tol);
      }
    });
  });

  describe('instance and data-bound forms', () => {
    const df1 = 5;
    const df2 = 10;
    const ncp = 4;
    const vec = [0.5, 1, 2, 5];
    const mat = [
      [0.5, 1],
      [2, 5],
    ];
    const pVec = [0.1, 0.5, 0.9];
    const pMat = [
      [0.1, 0.25],
      [0.75, 0.9],
    ];

    test('constructs with and without new and matches all 8 backed static methods on scalars and moments', () => {
      const d1 = jStat.noncentralF(df1, df2, ncp);
      const d2 = new jStat.noncentralF(df1, df2, ncp);

      assert.ok(d1 instanceof jStat.noncentralF);
      assert.ok(d2 instanceof jStat.noncentralF);

      for (const x of vec) {
        assert.equal(d1.pdf(x), jStat.noncentralF.pdf(x, df1, df2, ncp));
        assert.equal(d2.pdf(x), jStat.noncentralF.pdf(x, df1, df2, ncp));
        assert.equal(d1.logpdf(x), jStat.noncentralF.logpdf(x, df1, df2, ncp));
        assert.equal(d2.logpdf(x), jStat.noncentralF.logpdf(x, df1, df2, ncp));
        assert.equal(d1.cdf(x), jStat.noncentralF.cdf(x, df1, df2, ncp));
        assert.equal(d2.cdf(x), jStat.noncentralF.cdf(x, df1, df2, ncp));
        assert.equal(d1.sf(x), jStat.noncentralF.sf(x, df1, df2, ncp));
        assert.equal(d2.sf(x), jStat.noncentralF.sf(x, df1, df2, ncp));
      }

      for (const p of pVec) {
        assert.equal(d1.inv(p), jStat.noncentralF.inv(p, df1, df2, ncp));
        assert.equal(d2.inv(p), jStat.noncentralF.inv(p, df1, df2, ncp));
      }

      assert.equal(d1.mean(), jStat.noncentralF.mean(df1, df2, ncp));
      assert.equal(d2.mean(), jStat.noncentralF.mean(df1, df2, ncp));
      assert.equal(d1.variance(), jStat.noncentralF.variance(df1, df2, ncp));
      assert.equal(d2.variance(), jStat.noncentralF.variance(df1, df2, ncp));

      assert.equal(jStat.noncentralF(5, 2, 4).mean(), undefined);
      assert.equal(new jStat.noncentralF(5, 4, 4).variance(), undefined);
    });

    test('maps pdf, logpdf, cdf, sf, and inv over vectors, matrices, and bound jStat instances', () => {
      const d1 = jStat.noncentralF(df1, df2, ncp);
      const d2 = new jStat.noncentralF(df1, df2, ncp);
      const boundVec = jStat(vec).noncentralF(df1, df2, ncp);
      const boundMat = jStat(mat).noncentralF(df1, df2, ncp);
      const boundPVec = jStat(pVec).noncentralF(df1, df2, ncp);
      const boundPMat = jStat(pMat).noncentralF(df1, df2, ncp);

      assert.ok(boundVec instanceof jStat.noncentralF);
      assert.ok(boundMat instanceof jStat.noncentralF);

      const expectedPdfVec = vec.map((x) => jStat.noncentralF.pdf(x, df1, df2, ncp));
      const expectedPdfMat = mat.map((row) =>
        row.map((x) => jStat.noncentralF.pdf(x, df1, df2, ncp))
      );
      const expectedLogpdfVec = vec.map((x) => jStat.noncentralF.logpdf(x, df1, df2, ncp));
      const expectedLogpdfMat = mat.map((row) =>
        row.map((x) => jStat.noncentralF.logpdf(x, df1, df2, ncp))
      );
      const expectedCdfVec = vec.map((x) => jStat.noncentralF.cdf(x, df1, df2, ncp));
      const expectedCdfMat = mat.map((row) =>
        row.map((x) => jStat.noncentralF.cdf(x, df1, df2, ncp))
      );
      const expectedSfVec = vec.map((x) => jStat.noncentralF.sf(x, df1, df2, ncp));
      const expectedSfMat = mat.map((row) =>
        row.map((x) => jStat.noncentralF.sf(x, df1, df2, ncp))
      );
      const expectedInvVec = pVec.map((p) => jStat.noncentralF.inv(p, df1, df2, ncp));
      const expectedInvMat = pMat.map((row) =>
        row.map((p) => jStat.noncentralF.inv(p, df1, df2, ncp))
      );

      for (const res of [d1.pdf(vec), boundVec.pdf()]) {
        assert.ok(res instanceof jStat);
        assertApproxDeepEqual(res.toArray(), expectedPdfVec, TOL);
      }
      for (const res of [d2.pdf(mat), boundMat.pdf()]) {
        assert.ok(res instanceof jStat);
        assertApproxDeepEqual(res.toArray(), expectedPdfMat, TOL);
      }
      for (const res of [d1.logpdf(vec), boundVec.logpdf()]) {
        assert.ok(res instanceof jStat);
        assertApproxDeepEqual(res.toArray(), expectedLogpdfVec, TOL);
      }
      for (const res of [d2.logpdf(mat), boundMat.logpdf()]) {
        assert.ok(res instanceof jStat);
        assertApproxDeepEqual(res.toArray(), expectedLogpdfMat, TOL);
      }
      for (const res of [d1.cdf(vec), boundVec.cdf()]) {
        assert.ok(res instanceof jStat);
        assertApproxDeepEqual(res.toArray(), expectedCdfVec, TOL);
      }
      for (const res of [d2.cdf(mat), boundMat.cdf()]) {
        assert.ok(res instanceof jStat);
        assertApproxDeepEqual(res.toArray(), expectedCdfMat, TOL);
      }
      for (const res of [d1.sf(vec), boundVec.sf()]) {
        assert.ok(res instanceof jStat);
        assertApproxDeepEqual(res.toArray(), expectedSfVec, TOL);
      }
      for (const res of [d2.sf(mat), boundMat.sf()]) {
        assert.ok(res instanceof jStat);
        assertApproxDeepEqual(res.toArray(), expectedSfMat, TOL);
      }
      for (const res of [d1.inv(pVec), boundPVec.inv()]) {
        assert.ok(res instanceof jStat);
        assertApproxDeepEqual(res.toArray(), expectedInvVec, TOL);
      }
      for (const res of [d2.inv(pMat), boundPMat.inv()]) {
        assert.ok(res instanceof jStat);
        assertApproxDeepEqual(res.toArray(), expectedInvMat, TOL);
      }

      // Explicit scalar 0, -0, and NaN (for sf/logpdf) override bound data
      assert.equal(boundVec.pdf(0), 0);
      assert.equal(boundVec.pdf(-0), 0);
      assert.equal(boundVec.logpdf(0), -Infinity);
      assert.equal(boundVec.cdf(0), 0);
      assert.equal(boundVec.sf(0), 1);
      assert.equal(boundPVec.inv(0), 0);
      assert.ok(Number.isNaN(boundVec.sf(NaN)));
      assert.ok(Number.isNaN(boundVec.logpdf(NaN)));
      assert.ok(Number.isNaN(d1.sf(NaN)));
      assert.ok(Number.isNaN(d1.logpdf(NaN)));
    });

    test('samples scalar numbers and fills 1D and 2D buffers in place', () => {
      const d1 = jStat.noncentralF(df1, df2, ncp);
      const d2 = new jStat.noncentralF(df1, df2, ncp);

      const staticScalar = withSeededRandom(701, () =>
        jStat.noncentralF.sample(df1, df2, ncp)
      );
      const instScalar = withSeededRandom(701, () => d1.sample());
      assert.equal(instScalar, staticScalar);

      const expectedVec = withSeededRandom(702, () => [d1.sample(), d1.sample(), d1.sample()]);
      const vecBuf = [0, 0, 0];
      const vecRet = withSeededRandom(702, () => d2.sample(vecBuf));
      assert.strictEqual(vecRet, vecBuf);
      assert.deepEqual(vecBuf, expectedVec);

      const expectedMat = withSeededRandom(703, () => [
        [d1.sample(), d1.sample()],
        [d1.sample(), d1.sample()],
      ]);
      const matBuf = [
        [0, 0],
        [0, 0],
      ];
      const matRet = withSeededRandom(703, () => d2.sample(matBuf));
      assert.strictEqual(matRet, matBuf);
      assert.deepEqual(matBuf, expectedMat);
    });
  });
});
