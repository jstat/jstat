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

const TOL = 1e-12;
const ROUND_TRIP_PROBS = [0.01, 0.1, 0.25, 0.5, 0.75, 0.9, 0.99];

const SCIPY_CHECKPOINTS = [
  {
    label: '(0, 1, 0)',
    params: [0, 1, 0],
    x: 1,
    pdf: 0.241970724519143,
    logpdf: -1.41893853320467,
    cdf: 0.841344746068543,
    sf: 0.158655253931457,
    inv75: 0.674489750196082,
    mean: 0,
    variance: 1,
    median: 0,
    mode: 0,
  },
  {
    label: '(0, 1, 4)',
    params: [0, 1, 4],
    x: 1,
    pdf: 0.483926122011621,
    logpdf: -0.725823024388105,
    cdf: 0.68269031010612,
    sf: 0.31730968989388,
    inv75: 1.1503492809806,
    mean: 0.774061722644652,
    variance: 0.400828449536394,
    median: 0.674235476565002,
    mode: 0.4169729949738886,
  },
  {
    label: '(2, 3, -2.5)',
    params: [2, 3, -2.5],
    x: 1,
    pdf: 0.200685260154024,
    logpdf: -1.6060174680591,
    cdf: 0.707623498236018,
    sf: 0.292376501763982,
    inv75: 1.21605301670095,
    mean: -0.222451650168049,
    variance: 4.06070866266532,
    median: -0.00224856385982974,
    mode: 0.48887192512397437,
  },
];

describe('jStat.skewnormal', () => {
  describe('static SciPy checkpoints and alpha === 0 normal reduction', () => {
    test('matches all 3 verified SciPy reference checkpoints within <= 1e-12', () => {
      for (const cp of SCIPY_CHECKPOINTS) {
        const [loc, scale, alpha] = cp.params;
        assertRelativeEqual(jStat.skewnormal.pdf(cp.x, loc, scale, alpha), cp.pdf, TOL, `${cp.label} pdf`);
        assertRelativeEqual(
          jStat.skewnormal.logpdf(cp.x, loc, scale, alpha),
          cp.logpdf,
          TOL,
          `${cp.label} logpdf`
        );
        assertRelativeEqual(jStat.skewnormal.cdf(cp.x, loc, scale, alpha), cp.cdf, TOL, `${cp.label} cdf`);
        assertRelativeEqual(jStat.skewnormal.sf(cp.x, loc, scale, alpha), cp.sf, TOL, `${cp.label} sf`);
        assertRelativeEqual(
          jStat.skewnormal.inv(0.75, loc, scale, alpha),
          cp.inv75,
          TOL,
          `${cp.label} inv(0.75)`
        );
        assertApproxEqual(jStat.skewnormal.mean(loc, scale, alpha), cp.mean, TOL, `${cp.label} mean`);
        assertRelativeEqual(
          jStat.skewnormal.variance(loc, scale, alpha),
          cp.variance,
          TOL,
          `${cp.label} variance`
        );
        assertApproxEqual(jStat.skewnormal.median(loc, scale, alpha), cp.median, TOL, `${cp.label} median`);
        assertApproxEqual(jStat.skewnormal.mode(loc, scale, alpha), cp.mode, TOL, `${cp.label} mode`);
      }
    });

    test('reduces to normal distribution when alpha === 0', () => {
      for (const [loc, scale] of [
        [0, 1],
        [2, 3],
        [-4, 0.5],
      ]) {
        for (const x of [-3, 0, 1.5, 4]) {
          assertApproxEqual(jStat.skewnormal.pdf(x, loc, scale, 0), jStat.normal.pdf(x, loc, scale), TOL);
          assert.equal(jStat.skewnormal.logpdf(x, loc, scale, 0), jStat.normal.logpdf(x, loc, scale));
          assert.equal(jStat.skewnormal.cdf(x, loc, scale, 0), jStat.normal.cdf(x, loc, scale));
          assertApproxEqual(jStat.skewnormal.sf(x, loc, scale, 0), jStat.normal.sf(x, loc, scale), TOL);
        }
        for (const p of ROUND_TRIP_PROBS) {
          assert.equal(jStat.skewnormal.inv(p, loc, scale, 0), jStat.normal.inv(p, loc, scale));
        }
        assert.equal(jStat.skewnormal.mean(loc, scale, 0), jStat.normal.mean(loc, scale));
        assert.equal(jStat.skewnormal.median(loc, scale, 0), jStat.normal.median(loc, scale));
        assert.equal(jStat.skewnormal.mode(loc, scale, 0), jStat.normal.mode(loc, scale));
        assert.equal(jStat.skewnormal.variance(loc, scale, 0), jStat.normal.variance(loc, scale));
      }
    });
  });

  describe('static tails, boundaries, round-trips, and invalid-param guards', () => {
    test('evaluates cancellation-free location boundaries (FA-45fc234ae6a9), deep tails, and +-Infinity', () => {
      assertRelativeEqual(jStat.skewnormal.cdf(0, 0, 1, 1e16), 3.183098861837907e-17, TOL);
      assertRelativeEqual(jStat.skewnormal.sf(0, 0, 1, -1e16), 3.183098861837907e-17, TOL);
      assertRelativeEqual(jStat.skewnormal.cdf(1e-17, 0, 1, 1e16), 3.597943386887684e-17, TOL);
      assertRelativeEqual(jStat.skewnormal.cdf(-5, 0, 1, 4), 9.587828149948533e-97, TOL);
      assertRelativeEqual(jStat.skewnormal.sf(5, 0, 1, -4), 9.587828149948533e-97, TOL);

      assert.equal(jStat.skewnormal.pdf(-50, 0, 1, 4), 0);
      assertRelativeEqual(jStat.skewnormal.logpdf(-50, 0, 1, 4), -21256.443072250833, TOL);
      assert.equal(jStat.skewnormal.pdf(-50, 0, 1, -4), 0);
      assertRelativeEqual(jStat.skewnormal.logpdf(-50, 0, 1, -4), -1250.2257913526448, TOL);

      assert.equal(jStat.skewnormal.pdf(-Infinity, 0, 1, 4), 0);
      assert.equal(jStat.skewnormal.pdf(Infinity, 0, 1, 4), 0);
      assert.equal(jStat.skewnormal.logpdf(-Infinity, 0, 1, 4), -Infinity);
      assert.equal(jStat.skewnormal.logpdf(Infinity, 0, 1, 4), -Infinity);
      assert.equal(jStat.skewnormal.cdf(-Infinity, 0, 1, 4), 0);
      assert.equal(jStat.skewnormal.cdf(Infinity, 0, 1, 4), 1);
      assert.equal(jStat.skewnormal.sf(-Infinity, 0, 1, 4), 1);
      assert.equal(jStat.skewnormal.sf(Infinity, 0, 1, 4), 0);
      assert.equal(jStat.skewnormal.inv(0, 0, 1, 4), -Infinity);
      assert.equal(jStat.skewnormal.inv(1, 0, 1, 4), Infinity);

      for (const [loc, scale, alpha] of [
        [0, 1, 4],
        [2, 3, -2.5],
      ]) {
        for (const p of ROUND_TRIP_PROBS) {
          const x = jStat.skewnormal.inv(p, loc, scale, alpha);
          assertApproxEqual(jStat.skewnormal.cdf(x, loc, scale, alpha), p, 1e-11);
          assertApproxEqual(jStat.skewnormal.cdf(x, loc, scale, alpha) + jStat.skewnormal.sf(x, loc, scale, alpha), 1, TOL);
        }
      }
    });

    test('returns NaN for invalid parameters and invalid inputs across all 10 static methods', () => {
      const invalidSets = [
        [0, 0, 1],
        [0, -2, 1],
        [0, Infinity, 1],
        [Infinity, 1, 1],
        [0, 1, Infinity],
        [NaN, 1, 1],
      ];
      for (const [loc, scale, alpha] of invalidSets) {
        assert.ok(Number.isNaN(jStat.skewnormal.pdf(1, loc, scale, alpha)));
        assert.ok(Number.isNaN(jStat.skewnormal.logpdf(1, loc, scale, alpha)));
        assert.ok(Number.isNaN(jStat.skewnormal.cdf(1, loc, scale, alpha)));
        assert.ok(Number.isNaN(jStat.skewnormal.sf(1, loc, scale, alpha)));
        assert.ok(Number.isNaN(jStat.skewnormal.inv(0.5, loc, scale, alpha)));
        assert.ok(Number.isNaN(jStat.skewnormal.mean(loc, scale, alpha)));
        assert.ok(Number.isNaN(jStat.skewnormal.median(loc, scale, alpha)));
        assert.ok(Number.isNaN(jStat.skewnormal.mode(loc, scale, alpha)));
        assert.ok(Number.isNaN(jStat.skewnormal.variance(loc, scale, alpha)));
        assert.ok(Number.isNaN(jStat.skewnormal.sample(loc, scale, alpha)));
      }
      assert.ok(Number.isNaN(jStat.skewnormal.pdf(NaN, 0, 1, 4)));
      assert.ok(Number.isNaN(jStat.skewnormal.logpdf(NaN, 0, 1, 4)));
      assert.ok(Number.isNaN(jStat.skewnormal.cdf(NaN, 0, 1, 4)));
      assert.ok(Number.isNaN(jStat.skewnormal.sf(NaN, 0, 1, 4)));
      assert.ok(Number.isNaN(jStat.skewnormal.inv(-0.1, 0, 1, 4)));
      assert.ok(Number.isNaN(jStat.skewnormal.inv(1.1, 0, 1, 4)));
      assert.ok(Number.isNaN(jStat.skewnormal.inv(NaN, 0, 1, 4)));
    });
  });

  describe('static sample', () => {
    test('is repeatable for a fixed seed, diverges across seeds, and matches CLT mean', () => {
      const drawBatch = () => Array.from({ length: 10 }, () => jStat.skewnormal.sample(2, 3, -2.5));
      const first = withSeededRandom(401, drawBatch);
      const second = withSeededRandom(401, drawBatch);
      const other = withSeededRandom(402, drawBatch);

      assert.deepEqual(first, second);
      assert.notDeepEqual(first, other);

      const n = 10000;
      const loc = 0;
      const scale = 1;
      const alpha = 4;
      const expectedMean = jStat.skewnormal.mean(loc, scale, alpha);
      const expectedVar = jStat.skewnormal.variance(loc, scale, alpha);
      const tol = 5 * Math.sqrt(expectedVar / n);

      const sampleMean = withSeededRandom(403, () => {
        let sum = 0;
        for (let i = 0; i < n; i += 1) {
          const x = jStat.skewnormal.sample(loc, scale, alpha);
          assert.ok(Number.isFinite(x), `expected finite sample, got ${x}`);
          sum += x;
        }
        return sum / n;
      });
      assertApproxEqual(sampleMean, expectedMean, tol);
    });
  });

  describe('instance and data-bound forms', () => {
    const loc = 2;
    const scale = 3;
    const alpha = -2.5;
    const vec = [-2, 0, 1, 3];
    const mat = [
      [-2, 0],
      [1, 3],
    ];
    const pVec = [0.1, 0.5, 0.9];
    const pMat = [
      [0.1, 0.25],
      [0.75, 0.9],
    ];

    test('constructs with and without new and matches all 10 static methods on scalars and moments', () => {
      const d1 = jStat.skewnormal(loc, scale, alpha);
      const d2 = new jStat.skewnormal(loc, scale, alpha);

      assert.ok(d1 instanceof jStat.skewnormal);
      assert.ok(d2 instanceof jStat.skewnormal);

      for (const x of vec) {
        assert.equal(d1.pdf(x), jStat.skewnormal.pdf(x, loc, scale, alpha));
        assert.equal(d2.pdf(x), jStat.skewnormal.pdf(x, loc, scale, alpha));
        assert.equal(d1.logpdf(x), jStat.skewnormal.logpdf(x, loc, scale, alpha));
        assert.equal(d2.logpdf(x), jStat.skewnormal.logpdf(x, loc, scale, alpha));
        assert.equal(d1.cdf(x), jStat.skewnormal.cdf(x, loc, scale, alpha));
        assert.equal(d2.cdf(x), jStat.skewnormal.cdf(x, loc, scale, alpha));
        assert.equal(d1.sf(x), jStat.skewnormal.sf(x, loc, scale, alpha));
        assert.equal(d2.sf(x), jStat.skewnormal.sf(x, loc, scale, alpha));
      }

      for (const p of pVec) {
        assert.equal(d1.inv(p), jStat.skewnormal.inv(p, loc, scale, alpha));
        assert.equal(d2.inv(p), jStat.skewnormal.inv(p, loc, scale, alpha));
      }

      assert.equal(d1.mean(), jStat.skewnormal.mean(loc, scale, alpha));
      assert.equal(d2.mean(), jStat.skewnormal.mean(loc, scale, alpha));
      assert.equal(d1.median(), jStat.skewnormal.median(loc, scale, alpha));
      assert.equal(d2.median(), jStat.skewnormal.median(loc, scale, alpha));
      assert.equal(d1.mode(), jStat.skewnormal.mode(loc, scale, alpha));
      assert.equal(d2.mode(), jStat.skewnormal.mode(loc, scale, alpha));
      assert.equal(d1.variance(), jStat.skewnormal.variance(loc, scale, alpha));
      assert.equal(d2.variance(), jStat.skewnormal.variance(loc, scale, alpha));
    });

    test('maps pdf, logpdf, cdf, sf, and inv over vectors, matrices, and bound jStat instances', () => {
      const d1 = jStat.skewnormal(loc, scale, alpha);
      const d2 = new jStat.skewnormal(loc, scale, alpha);
      const boundVec = jStat(vec).skewnormal(loc, scale, alpha);
      const boundMat = jStat(mat).skewnormal(loc, scale, alpha);
      const boundPVec = jStat(pVec).skewnormal(loc, scale, alpha);
      const boundPMat = jStat(pMat).skewnormal(loc, scale, alpha);

      assert.ok(boundVec instanceof jStat.skewnormal);
      assert.ok(boundMat instanceof jStat.skewnormal);

      const expectedPdfVec = vec.map((x) => jStat.skewnormal.pdf(x, loc, scale, alpha));
      const expectedPdfMat = mat.map((row) => row.map((x) => jStat.skewnormal.pdf(x, loc, scale, alpha)));
      const expectedLogpdfVec = vec.map((x) => jStat.skewnormal.logpdf(x, loc, scale, alpha));
      const expectedLogpdfMat = mat.map((row) =>
        row.map((x) => jStat.skewnormal.logpdf(x, loc, scale, alpha))
      );
      const expectedCdfVec = vec.map((x) => jStat.skewnormal.cdf(x, loc, scale, alpha));
      const expectedCdfMat = mat.map((row) => row.map((x) => jStat.skewnormal.cdf(x, loc, scale, alpha)));
      const expectedSfVec = vec.map((x) => jStat.skewnormal.sf(x, loc, scale, alpha));
      const expectedSfMat = mat.map((row) => row.map((x) => jStat.skewnormal.sf(x, loc, scale, alpha)));
      const expectedInvVec = pVec.map((p) => jStat.skewnormal.inv(p, loc, scale, alpha));
      const expectedInvMat = pMat.map((row) => row.map((p) => jStat.skewnormal.inv(p, loc, scale, alpha)));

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
      assert.equal(boundVec.pdf(0), jStat.skewnormal.pdf(0, loc, scale, alpha));
      assert.equal(boundVec.pdf(-0), jStat.skewnormal.pdf(-0, loc, scale, alpha));
      assert.equal(boundVec.logpdf(0), jStat.skewnormal.logpdf(0, loc, scale, alpha));
      assert.equal(boundVec.cdf(0), jStat.skewnormal.cdf(0, loc, scale, alpha));
      assert.equal(boundVec.sf(0), jStat.skewnormal.sf(0, loc, scale, alpha));
      assert.equal(boundPVec.inv(0), -Infinity);
      assert.ok(Number.isNaN(boundVec.sf(NaN)));
      assert.ok(Number.isNaN(boundVec.logpdf(NaN)));
      assert.ok(Number.isNaN(d1.sf(NaN)));
      assert.ok(Number.isNaN(d1.logpdf(NaN)));
    });

    test('samples scalar numbers and fills 1D and 2D buffers in place', () => {
      const d1 = jStat.skewnormal(loc, scale, alpha);
      const d2 = new jStat.skewnormal(loc, scale, alpha);

      const staticScalar = withSeededRandom(501, () => jStat.skewnormal.sample(loc, scale, alpha));
      const instScalar = withSeededRandom(501, () => d1.sample());
      assert.equal(instScalar, staticScalar);

      const expectedVec = withSeededRandom(502, () => [d1.sample(), d1.sample(), d1.sample()]);
      const vecBuf = [0, 0, 0];
      const vecRet = withSeededRandom(502, () => d2.sample(vecBuf));
      assert.strictEqual(vecRet, vecBuf);
      assert.deepEqual(vecBuf, expectedVec);

      const expectedMat = withSeededRandom(503, () => [
        [d1.sample(), d1.sample()],
        [d1.sample(), d1.sample()],
      ]);
      const matBuf = [
        [0, 0],
        [0, 0],
      ];
      const matRet = withSeededRandom(503, () => d2.sample(matBuf));
      assert.strictEqual(matRet, matBuf);
      assert.deepEqual(matBuf, expectedMat);
    });
  });
});
