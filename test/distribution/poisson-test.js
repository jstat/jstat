'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const {
  jStat,
  assertApproxEqual,
  assertApproxDeepEqual,
  assertRelativeEqual,
  createSeededRandom,
  withSeededRandom,
  v1Test,
} = require('../helpers.js');

const TOL = 1e-7;
const EXACT_TOL = 1e-12;

describe('jStat.poisson', () => {
  test('pdf matches reference values, degenerate lambda = 0, and outside-support zeros', () => {
    assertApproxEqual(jStat.poisson.pdf(1, 1), Math.exp(-1), TOL);
    assertApproxEqual(jStat.poisson.pdf(2, 1), Math.exp(-1) / 2, TOL);
    assertApproxEqual(jStat.poisson.pdf(1, 3), 3 * Math.exp(-3), TOL);
    assertApproxEqual(jStat.poisson.pdf(1, 1.5), 1.5 * Math.exp(-1.5), TOL);

    assert.equal(jStat.poisson.pdf(1.4, 1), 0);
    assert.equal(jStat.poisson.pdf(1, -2), 0);
    assert.equal(jStat.poisson.pdf(0, 0), 1);
    assert.equal(jStat.poisson.pdf(1, 0), 0);
    assert.equal(jStat.poisson.pdf(-1, 1), 0);
  });

  test('cdf matches reference values, flooring, and boundary conditions', () => {
    const pdfValues = [
      Math.exp(-1),
      Math.exp(-1),
      Math.exp(-1) / 2,
      Math.exp(-1) / 6,
    ];

    assertApproxEqual(jStat.poisson.cdf(0.5, 1), pdfValues[0], TOL);
    assertApproxEqual(
      jStat.poisson.cdf(3.5, 1),
      pdfValues[0] + pdfValues[1] + pdfValues[2] + pdfValues[3],
      TOL
    );
    assert.equal(jStat.poisson.cdf(-1, 1), 0);
    assertApproxEqual(jStat.poisson.cdf(2, 1), pdfValues[0] + pdfValues[1] + pdfValues[2], TOL);

    assert.equal(jStat.poisson.cdf(0, 0), 1);
    assert.equal(jStat.poisson.cdf(-1, 0), 0);
  });

  test('PMF sums to 1 over degenerate and truncated support and CDF matches running PDF sum', () => {
    assert.equal(jStat.poisson.pdf(0, 0), 1);
    assert.equal(jStat.poisson.pdf(1, 0), 0);
    assert.equal(jStat.poisson.cdf(0, 0), 1);

    let runningSum = 0;
    for (let k = 0; k <= 40; k += 1) {
      runningSum += jStat.poisson.pdf(k, 3);
      assertApproxEqual(
        jStat.poisson.cdf(k, 3),
        runningSum,
        EXACT_TOL,
        `poisson(3) cdf at k=${k}`
      );
    }
    assertApproxEqual(runningSum, 1, EXACT_TOL);
  });

  test('sf computes O(1) cancellation-free upper tails, complement identity, boundaries, and NaN', () => {
    for (const [k, l] of [[0, 1], [2, 1], [5, 3], [10, 4]]) {
      assertApproxEqual(
        jStat.poisson.sf(k, l) + jStat.poisson.cdf(k, l),
        1,
        EXACT_TOL,
        `poisson(${l}) sf + cdf at k=${k}`
      );
    }

    // O(1) upper tail where 1 - cdf cancels to 0, plus large-count central-tail monotonicity
    assertRelativeEqual(jStat.poisson.sf(50, 10), 3.6200015809232306e-20, 1e-12);
    assertRelativeEqual(jStat.poisson.sf(0, 1e-20), 1e-20, 1e-12);
    const sf10Prev = jStat.poisson.sf(1e10 - 1, 1e10);
    const sf10At = jStat.poisson.sf(1e10, 1e10);
    assert.ok(sf10At > 0 && sf10At < sf10Prev && sf10Prev < 1);
    assertApproxEqual(sf10Prev, 0.5 + 1 / (3 * Math.sqrt(2 * Math.PI * 1e10)), 1e-13);
    assertApproxEqual(sf10At, 0.5 - 2 / (3 * Math.sqrt(2 * Math.PI * 1e10)), 1e-13);
    const sf15Prev = jStat.poisson.sf(1e15 - 1, 1e15);
    const sf15At = jStat.poisson.sf(1e15, 1e15);
    assert.ok(sf15At > 0 && sf15At < sf15Prev && sf15Prev < 1);
    assertApproxEqual(sf15At, 0.5 - 2 / (3 * Math.sqrt(2 * Math.PI * 1e15)), 1e-14);

    assert.equal(jStat.poisson.sf(-1, 3), 1);
    assert.equal(jStat.poisson.sf(Infinity, 3), 0);
    assert.equal(jStat.poisson.sf(0, 0), 0);
    assert.equal(jStat.poisson.sf(5, Infinity), 1);
    assert.equal(jStat.poisson.sf(2.7, 3), jStat.poisson.sf(2, 3));

    assert.ok(Number.isNaN(jStat.poisson.sf(2, -1)));
    assert.ok(Number.isNaN(jStat.poisson.sf(NaN, 3)));
    assert.ok(Number.isNaN(jStat.poisson.sf(2, NaN)));
  });

  test('logpdf computes direct log-PMF for large k, boundaries, infinity, and invalid NaN', () => {
    for (const [k, l] of [[0, 1], [2, 1], [5, 3], [155, 150]]) {
      assertApproxEqual(
        Math.exp(jStat.poisson.logpdf(k, l)),
        jStat.poisson.pdf(k, l),
        1e-11,
        `exp(poisson.logpdf(${k}, ${l}))`
      );
    }

    assertApproxEqual(jStat.poisson.logpdf(4000, 4000), -5.0659841865890485, 1e-10);
    assertApproxEqual(jStat.poisson.logpdf(1e12, 1e12), -14.73444909116903, 1e-12);
    assertApproxEqual(jStat.poisson.logpdf(1e15, 1e15), -18.188326730660016, 1e-12);
    assert.equal(jStat.poisson.logpdf(0, 0), 0);
    assert.equal(jStat.poisson.logpdf(1, 0), -Infinity);
    assert.equal(jStat.poisson.logpdf(0, 3), -3);
    assert.equal(jStat.poisson.logpdf(0, Infinity), -Infinity);
    assert.equal(jStat.poisson.logpdf(5, Infinity), -Infinity);

    assert.equal(jStat.poisson.logpdf(-1, 3), -Infinity);
    assert.equal(jStat.poisson.logpdf(1.5, 3), -Infinity);

    assert.ok(Number.isNaN(jStat.poisson.logpdf(2, -1)));
    assert.ok(Number.isNaN(jStat.poisson.logpdf(NaN, 3)));
    assert.ok(Number.isNaN(jStat.poisson.logpdf(2, NaN)));
  });

  test('mean and variance match lambda', () => {
    assert.equal(jStat.poisson.mean(0), 0);
    assert.equal(jStat.poisson.mean(1), 1);
    assert.equal(jStat.poisson.mean(3.5), 3.5);

    assert.equal(jStat.poisson.variance(0), 0);
    assert.equal(jStat.poisson.variance(1), 1);
    assert.equal(jStat.poisson.variance(3.5), 3.5);
  });

  test('sampleSmall, sampleLarge, and sample dispatch are seeded and deterministic', () => {
    const n = 5000;
    withSeededRandom(42, () => {
      assert.equal(jStat.poisson.sampleSmall(0), 0);

      let smallSum = 0;
      for (let i = 0; i < n; i += 1) {
        const s = jStat.poisson.sampleSmall(4);
        assert.ok(Number.isInteger(s) && s >= 0, `sampleSmall(4) returned ${s}`);
        smallSum += s;
      }
      assertApproxEqual(smallSum / n, 4, 0.1);

      let largeSum = 0;
      for (let i = 0; i < n; i += 1) {
        const s = jStat.poisson.sampleLarge(25);
        assert.ok(Number.isInteger(s) && s >= 0, `sampleLarge(25) returned ${s}`);
        largeSum += s;
      }
      assertApproxEqual(largeSum / n, 25, 0.2);
    });

    // Determinism of sampleSmall and sampleLarge under identical seeds
    const smallRun1 = withSeededRandom(99, () =>
      Array.from({ length: 20 }, () => jStat.poisson.sampleSmall(4))
    );
    const smallRun2 = withSeededRandom(99, () =>
      Array.from({ length: 20 }, () => jStat.poisson.sampleSmall(4))
    );
    assert.deepEqual(smallRun1, smallRun2);

    const largeRun1 = withSeededRandom(99, () =>
      Array.from({ length: 20 }, () => jStat.poisson.sampleLarge(25))
    );
    const largeRun2 = withSeededRandom(99, () =>
      Array.from({ length: 20 }, () => jStat.poisson.sampleLarge(25))
    );
    assert.deepEqual(largeRun1, largeRun2);

    // Dispatch: sample(l < 10) -> sampleSmall, sample(l >= 10) -> sampleLarge
    const sampleDispatchSmall = withSeededRandom(123, () =>
      Array.from({ length: 20 }, () => jStat.poisson.sample(4.5))
    );
    const directSmall = withSeededRandom(123, () =>
      Array.from({ length: 20 }, () => jStat.poisson.sampleSmall(4.5))
    );
    assert.deepEqual(sampleDispatchSmall, directSmall);

    const sampleDispatchLarge = withSeededRandom(123, () =>
      Array.from({ length: 20 }, () => jStat.poisson.sample(10))
    );
    const directLarge = withSeededRandom(123, () =>
      Array.from({ length: 20 }, () => jStat.poisson.sampleLarge(10))
    );
    assert.deepEqual(sampleDispatchLarge, directLarge);

    // Legacy multi-lambda mean check wrapped in deterministic seeded PRNG
    withSeededRandom(42, () => {
      const samplingTol = 10;
      const lambdaToTest = [10, 100, 1000, 10000, 100000];
      const sampleSize = 10000;
      for (const lambda of lambdaToTest) {
        let sum = 0;
        for (let i = 0; i < sampleSize; i += 1) {
          sum += jStat.poisson.sample(lambda);
        }
        assertApproxEqual(sum / sampleSize, lambda, samplingTol, `poisson.sample(${lambda})`);
      }
    });
  });

  v1Test('poisson.sampleLarge ignores jStat.setRandom and reads Math.random on 1.x', () => {
    const mathRng = createSeededRandom(701);
    const jstatRng = createSeededRandom(702);
    let mathCalls = 0;
    let jstatCalls = 0;

    const prevMathRandom = Math.random;
    const prevJStatRandom = jStat._random_fn;

    try {
      Math.random = () => {
        mathCalls += 1;
        return mathRng();
      };
      jStat.setRandom(() => {
        jstatCalls += 1;
        return jstatRng();
      });

      const smallSample = jStat.poisson.sampleSmall(4);
      assert.ok(Number.isInteger(smallSample) && smallSample >= 0);
      assert.ok(jstatCalls > 0);
      assert.equal(mathCalls, 0);

      mathCalls = 0;
      jstatCalls = 0;
      const largeSample = jStat.poisson.sampleLarge(20);
      assert.ok(Number.isInteger(largeSample) && largeSample >= 0);
      assert.ok(mathCalls > 0);
      assert.equal(jstatCalls, 0);

      mathCalls = 0;
      jstatCalls = 0;
      const dispatchedLarge = jStat.poisson.sample(20);
      assert.ok(Number.isInteger(dispatchedLarge) && dispatchedLarge >= 0);
      assert.ok(mathCalls > 0);
      assert.equal(jstatCalls, 0);
    } finally {
      Math.random = prevMathRandom;
      jStat._random_fn = prevJStatRandom;
    }
  });

  describe('poisson instance and data-bound forms', () => {
    test('supports factory, new, scalar, vector, matrix, data-bound, and moment calls', () => {
      const inst = jStat.poisson(4);
      const instNew = new jStat.poisson(4);
      assert.ok(inst instanceof jStat.poisson);
      assert.ok(instNew instanceof jStat.poisson);

      assertApproxEqual(inst.pdf(2), jStat.poisson.pdf(2, 4), TOL);
      assertApproxEqual(inst.logpdf(2), jStat.poisson.logpdf(2, 4), TOL);
      assertApproxEqual(instNew.cdf(2), jStat.poisson.cdf(2, 4), TOL);
      assertApproxEqual(instNew.sf(2), jStat.poisson.sf(2, 4), TOL);

      const vec = [1, 2, 4];
      const mat = [[0, 2], [4, 6]];
      const boundVec = jStat(vec).poisson(4);
      const boundMat = jStat(mat).poisson(4);
      assert.ok(boundVec instanceof jStat.poisson);
      assert.ok(boundMat instanceof jStat.poisson);

      const expectedVecPdf = vec.map((k) => jStat.poisson.pdf(k, 4));
      const expectedMatPdf = mat.map((row) => row.map((k) => jStat.poisson.pdf(k, 4)));
      const expectedVecLogpdf = vec.map((k) => jStat.poisson.logpdf(k, 4));
      const expectedMatLogpdf = mat.map((row) => row.map((k) => jStat.poisson.logpdf(k, 4)));
      const expectedVecCdf = vec.map((k) => jStat.poisson.cdf(k, 4));
      const expectedMatCdf = mat.map((row) => row.map((k) => jStat.poisson.cdf(k, 4)));
      const expectedVecSf = vec.map((k) => jStat.poisson.sf(k, 4));
      const expectedMatSf = mat.map((row) => row.map((k) => jStat.poisson.sf(k, 4)));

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

      // Explicit 0 evaluates at scalar 0 rather than mapping bound data
      assertApproxEqual(boundVec.pdf(0), jStat.poisson.pdf(0, 4), TOL);
      assertApproxEqual(boundVec.logpdf(0), jStat.poisson.logpdf(0, 4), TOL);
      assertApproxEqual(boundVec.cdf(0), jStat.poisson.cdf(0, 4), TOL);
      assertApproxEqual(boundVec.sf(0), jStat.poisson.sf(0, 4), TOL);

      assert.equal(inst.mean(), jStat.poisson.mean(4));
      assert.equal(inst.variance(), jStat.poisson.variance(4));
    });

    test('supports seeded scalar, vector, and matrix instance sample() for l < 10 and l >= 10', () => {
      for (const lambda of [4, 20]) {
        const inst = jStat.poisson(lambda);
        const staticScalar = withSeededRandom(123, () => jStat.poisson.sample(lambda));
        const instScalar = withSeededRandom(123, () => inst.sample());
        assert.equal(instScalar, staticScalar);

        withSeededRandom(123, () => {
          const vec = [-1, -1, -1, -1];
          const vecRes = inst.sample(vec);
          assert.strictEqual(vecRes, vec);
          for (const v of vec) {
            assert.ok(Number.isInteger(v) && v >= 0);
          }

          const mat = [[-1, -1], [-1, -1]];
          const matRes = inst.sample(mat);
          assert.strictEqual(matRes, mat);
          for (const row of mat) {
            for (const v of row) {
              assert.ok(Number.isInteger(v) && v >= 0);
            }
          }
        });
      }
    });
  });
});
