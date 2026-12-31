import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { after, describe, test } from 'node:test';
import * as locationBarrel from '../../src/core/distributions/continuous-location.ts';
import * as distributionsIndex from '../../src/core/distributions/index.ts';
import { normal } from '../../src/core/distributions/continuous-location/normal-lognormal-cauchy.ts';
import {
  logNormalCdf,
  skewnormalLowerTail,
} from '../../src/core/distributions/continuous-location/owens-t.ts';
import * as skewnormalShard from '../../src/core/distributions/continuous-location/skewnormal.ts';
import { skewnormal } from '../../src/core/distributions/continuous-location/skewnormal.ts';

const require = createRequire(import.meta.url);
const { assertApproxEqual, assertRelativeEqual, createSeededRandom } = require('../helpers.js');

const ORIG_MATH_RANDOM = Math.random;
const HALF_LN_2PI = 0.5 * Math.log(2 * Math.PI);

after(() => {
  assert.strictEqual(Math.random, ORIG_MATH_RANDOM, 'Math.random must remain restored');
});

function withPoisonedMathRandom(fn) {
  const saved = Math.random;
  Math.random = () => {
    throw new Error('Math.random must not be called by pure-core skewnormal');
  };
  try {
    return fn();
  } finally {
    Math.random = saved;
  }
}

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

describe('skewnormal.ts pure-core export surface and arities', () => {
  test('exports strictly the skewnormal namespace with all 10 methods and exact core arities', () => {
    assert.deepStrictEqual(Object.keys(skewnormalShard), ['skewnormal']);
    assert.strictEqual(locationBarrel.skewnormal, skewnormal);
    assert.strictEqual(distributionsIndex.skewnormal, skewnormal);

    assert.deepStrictEqual(Object.keys(skewnormal).sort(), [
      'cdf',
      'inv',
      'logpdf',
      'mean',
      'median',
      'mode',
      'pdf',
      'sample',
      'sf',
      'variance',
    ]);

    assert.deepStrictEqual(
      {
        pdf: skewnormal.pdf.length,
        cdf: skewnormal.cdf.length,
        sf: skewnormal.sf.length,
        logpdf: skewnormal.logpdf.length,
        inv: skewnormal.inv.length,
        mean: skewnormal.mean.length,
        median: skewnormal.median.length,
        mode: skewnormal.mode.length,
        sample: skewnormal.sample.length,
        variance: skewnormal.variance.length,
      },
      {
        pdf: 4,
        cdf: 4,
        sf: 4,
        logpdf: 4,
        inv: 4,
        mean: 3,
        median: 3,
        mode: 3,
        sample: 4,
        variance: 3,
      }
    );
  });
});

describe('skewnormal SciPy reference checkpoints and alpha === 0 normal reduction', () => {
  test('matches all 3 SciPy reference checkpoints within <= 1e-12 relative/absolute error', () => {
    withPoisonedMathRandom(() => {
      for (const cp of SCIPY_CHECKPOINTS) {
        const [loc, scale, alpha] = cp.params;
        assertRelativeEqual(
          skewnormal.pdf(cp.x, loc, scale, alpha),
          cp.pdf,
          1e-12,
          `${cp.label} pdf`
        );
        assertRelativeEqual(
          skewnormal.logpdf(cp.x, loc, scale, alpha),
          cp.logpdf,
          1e-12,
          `${cp.label} logpdf`
        );
        assertRelativeEqual(
          skewnormal.cdf(cp.x, loc, scale, alpha),
          cp.cdf,
          1e-12,
          `${cp.label} cdf`
        );
        assertRelativeEqual(skewnormal.sf(cp.x, loc, scale, alpha), cp.sf, 1e-12, `${cp.label} sf`);
        assertRelativeEqual(
          skewnormal.inv(0.75, loc, scale, alpha),
          cp.inv75,
          1e-12,
          `${cp.label} inv(0.75)`
        );
        assertApproxEqual(skewnormal.mean(loc, scale, alpha), cp.mean, 1e-12, `${cp.label} mean`);
        assertRelativeEqual(
          skewnormal.variance(loc, scale, alpha),
          cp.variance,
          1e-12,
          `${cp.label} variance`
        );
        assertApproxEqual(
          skewnormal.median(loc, scale, alpha),
          cp.median,
          1e-12,
          `${cp.label} median`
        );
        assertApproxEqual(skewnormal.mode(loc, scale, alpha), cp.mode, 1e-12, `${cp.label} mode`);
      }
    });
  });

  test('reduces identically to normal when alpha === 0 (including -0 and extreme scale delegation)', () => {
    withPoisonedMathRandom(() => {
      for (const alpha of [0, -0]) {
        for (const [loc, scale] of [
          [0, 1],
          [-2.5, 3.25],
          [10, 0.25],
        ]) {
          for (const x of [-5, -1, 0, 1, 4]) {
            assert.strictEqual(
              skewnormal.cdf(x, loc, scale, alpha),
              normal.cdf(x, loc, scale),
              `cdf delegation at (${x}, ${loc}, ${scale}, ${alpha})`
            );
            assertApproxEqual(
              skewnormal.sf(x, loc, scale, alpha),
              normal.sf(x, loc, scale),
              1e-14,
              `sf parity at (${x}, ${loc}, ${scale}, ${alpha})`
            );
            assertApproxEqual(
              skewnormal.pdf(x, loc, scale, alpha),
              normal.pdf(x, loc, scale),
              1e-14,
              `pdf parity at (${x}, ${loc}, ${scale}, ${alpha})`
            );
            assert.strictEqual(
              skewnormal.logpdf(x, loc, scale, alpha),
              normal.logpdf(x, loc, scale),
              `logpdf parity at (${x}, ${loc}, ${scale}, ${alpha})`
            );
          }

          for (const p of [0.01, 0.25, 0.5, 0.75, 0.99]) {
            assert.strictEqual(
              skewnormal.inv(p, loc, scale, alpha),
              normal.inv(p, loc, scale),
              `inv delegation at (${p}, ${loc}, ${scale}, ${alpha})`
            );
          }

          assert.strictEqual(skewnormal.mean(loc, scale, alpha), normal.mean(loc, scale));
          assert.strictEqual(skewnormal.median(loc, scale, alpha), normal.median(loc, scale));
          assert.strictEqual(skewnormal.mode(loc, scale, alpha), normal.mode(loc, scale));
          assert.strictEqual(skewnormal.variance(loc, scale, alpha), normal.variance(loc, scale));
        }

        // CR4 (Option A): extreme scales where 2 * scale * scale underflows or overflows fall back
        // to standardized unit-scale normalCdf so cdf and sf return accurate finite probabilities.
        for (const extremeScale of [1e-170, 1e-160, 1e154]) {
          assert.strictEqual(
            skewnormal.cdf(0, 0, extremeScale, alpha),
            0.5,
            `alpha=${alpha} cdf at location for scale=${extremeScale}`
          );
          assert.strictEqual(
            skewnormal.sf(0, 0, extremeScale, alpha),
            0.5,
            `alpha=${alpha} sf at location for scale=${extremeScale}`
          );
          assertRelativeEqual(
            skewnormal.cdf(extremeScale, 0, extremeScale, alpha),
            0.841344746068543,
            1e-12,
            `alpha=${alpha} cdf at +1 std for scale=${extremeScale}`
          );
          assertRelativeEqual(
            skewnormal.sf(extremeScale, 0, extremeScale, alpha),
            0.158655253931457,
            1e-12,
            `alpha=${alpha} sf at +1 std for scale=${extremeScale}`
          );
        }
      }
    });
  });
});

describe('skewnormal boundary, cancellation-free tail, extreme-parameter, and mode regimes', () => {
  test('eliminates location-boundary cancellation at z === 0 for large |alpha| (FA-45fc234ae6a9)', () => {
    withPoisonedMathRandom(() => {
      const expected = 3.183098861837907e-17;
      const cdfZero = skewnormal.cdf(0, 0, 1, 1e16);
      const sfZero = skewnormal.sf(0, 0, 1, -1e16);
      assert.ok(cdfZero > 0, `expected strictly positive cdf(0, 0, 1, 1e16), got ${cdfZero}`);
      assert.ok(sfZero > 0, `expected strictly positive sf(0, 0, 1, -1e16), got ${sfZero}`);
      assertRelativeEqual(cdfZero, expected, 1e-12, 'FA-45fc234ae6a9 cdf(0, 0, 1, 1e16)');
      assertRelativeEqual(sfZero, expected, 1e-12, 'FA-45fc234ae6a9 sf(0, 0, 1, -1e16)');

      // Shifted location/scale preserves exact z === 0 boundary accuracy
      assertRelativeEqual(skewnormal.cdf(2, 2, 3, 1e16), expected, 1e-12);
      assertRelativeEqual(skewnormal.sf(2, 2, 3, -1e16), expected, 1e-12);

      // Tiny positive z with huge positive alpha avoids Phi(z) - 2*T(z, alpha) cancellation
      assertRelativeEqual(
        skewnormal.cdf(1e-17, 0, 1, 1e16),
        3.597943386887684e-17,
        1e-12,
        'cdf(1e-17, 0, 1, 1e16)'
      );
      // CR5: overflow of alpha * z into Infinity falls back cleanly to half-normal erf(z / sqrt(2)),
      // distinguishable from saturation at 1, for both cdf and reflected sf
      assertRelativeEqual(
        skewnormal.cdf(2, 0, 1, 1e308),
        0.9544997361036416,
        1e-12,
        'cdf(2, 0, 1, 1e308)'
      );
      assertRelativeEqual(
        skewnormal.sf(-2, 0, 1, -1e308),
        0.9544997361036416,
        1e-12,
        'sf(-2, 0, 1, -1e308)'
      );
    });
  });

  test('preserves deep opposite-skew tails, monotonicity, complement, sign symmetry, and extreme x', () => {
    withPoisonedMathRandom(() => {
      const deepLower = skewnormal.cdf(-5, 0, 1, 4);
      const deepUpper = skewnormal.sf(5, 0, 1, -4);
      assert.ok(deepLower > 0 && deepUpper > 0);
      assertRelativeEqual(deepLower, 9.587828149948533e-97, 1e-12, 'cdf(-5, 0, 1, 4)');
      assertRelativeEqual(deepUpper, 9.587828149948533e-97, 1e-12, 'sf(5, 0, 1, -4)');

      // Strict monotonicity in opposite-skew deep tail
      assert.ok(
        skewnormal.cdf(-6, 0, 1, 4) < skewnormal.cdf(-5, 0, 1, 4) &&
          skewnormal.cdf(-5, 0, 1, 4) < skewnormal.cdf(-4, 0, 1, 4)
      );

      // Complement cdf + sf == 1 and exact sign symmetry sf(x, loc, scale, a) === cdf(-x, -loc, scale, -a)
      for (const [loc, scale, alpha] of [
        [0, 1, 0.5],
        [0, 1, 4],
        [2, 3, -2.5],
        [-1, 0.5, -10],
      ]) {
        for (const x of [-Infinity, -6, -1, 0, 1, 2, 6, Infinity]) {
          assert.strictEqual(
            Object.is(skewnormal.sf(x, loc, scale, alpha), skewnormal.cdf(-x, -loc, scale, -alpha)),
            true,
            `exact sign symmetry at x=${x}, (${loc}, ${scale}, ${alpha})`
          );
          assertApproxEqual(
            skewnormal.cdf(x, loc, scale, alpha) + skewnormal.sf(x, loc, scale, alpha),
            1,
            1e-12,
            `complement at x=${x}, (${loc}, ${scale}, ${alpha})`
          );
        }
      }

      // Extreme x = +-Infinity and deep underflow x = -50
      for (const [loc, scale, alpha] of [
        [0, 1, 4],
        [2, 3, -2.5],
        [0, 1, 0],
      ]) {
        assert.strictEqual(skewnormal.pdf(-Infinity, loc, scale, alpha), 0);
        assert.strictEqual(skewnormal.pdf(Infinity, loc, scale, alpha), 0);
        assert.strictEqual(skewnormal.logpdf(-Infinity, loc, scale, alpha), -Infinity);
        assert.strictEqual(skewnormal.logpdf(Infinity, loc, scale, alpha), -Infinity);
        assert.strictEqual(skewnormal.cdf(-Infinity, loc, scale, alpha), 0);
        assert.strictEqual(skewnormal.cdf(Infinity, loc, scale, alpha), 1);
        assert.strictEqual(skewnormal.sf(-Infinity, loc, scale, alpha), 1);
        assert.strictEqual(skewnormal.sf(Infinity, loc, scale, alpha), 0);
      }

      assert.strictEqual(skewnormal.pdf(-50, 0, 1, 4), 0);
      assertRelativeEqual(skewnormal.logpdf(-50, 0, 1, 4), -21256.443072250833, 1e-12);
      assert.strictEqual(skewnormal.pdf(-50, 0, 1, -4), 0);
      assertRelativeEqual(skewnormal.logpdf(-50, 0, 1, -4), -1250.2257913526448, 1e-12);

      // Overflow-safe standardizedZ when finite x - location overflows
      assertRelativeEqual(
        skewnormal.logpdf(1e308, -1e308, 1e308, 2),
        skewnormal.logpdf(2, 0, 1, 2) - Math.log(1e308),
        1e-12
      );
      assert.strictEqual(skewnormal.logpdf(1e308, -1e308, 1, 2), -Infinity);
      assert.strictEqual(skewnormal.cdf(1e308, -1e308, 1, 2), 1);
      assert.strictEqual(skewnormal.cdf(-1e308, 1e308, 1, 2), 0);
    });
  });

  test('computes accurate mean, variance, and mode across tiny, moderate, and extreme |alpha|', () => {
    withPoisonedMathRandom(() => {
      const halfNormalMean = Math.sqrt(2 / Math.PI);
      const halfNormalVar = 1 - 2 / Math.PI;

      for (const a of [1e-10, 1e-6, 0.5, 4, 1485, 1500, 1e6, 1e16, 1e100, 1e300]) {
        const mPos = skewnormal.mean(0, 1, a);
        const mNeg = skewnormal.mean(0, 1, -a);
        const vPos = skewnormal.variance(0, 1, a);
        const vNeg = skewnormal.variance(0, 1, -a);
        const modePos = skewnormal.mode(0, 1, a);
        const modeNeg = skewnormal.mode(0, 1, -a);

        assert.ok(Number.isFinite(mPos) && mPos > 0 && mPos <= halfNormalMean + 1e-15);
        assert.strictEqual(mNeg, -mPos);
        assert.ok(Number.isFinite(vPos) && vPos >= halfNormalVar - 1e-15 && vPos <= 1);
        assert.strictEqual(vNeg, vPos);
        assert.ok(
          Number.isFinite(modePos) && modePos > 0 && modePos < 1,
          `mode at a=${a}: ${modePos}`
        );
        assert.strictEqual(modeNeg, -modePos, `odd symmetry of mode at a=${a}`);

        // Location-scale equivariance of mode
        assertApproxEqual(skewnormal.mode(2, 3, a), 2 + 3 * modePos, 1e-12);
        assertApproxEqual(skewnormal.mode(2, 3, -a), 2 + 3 * modeNeg, 1e-12);

        // Verify exact first-order optimality: -z + a * phi(a*z)/Phi(a*z) === 0
        if (a <= 1e16) {
          const u = a * modePos;
          const millsInv = Math.exp(-HALF_LN_2PI - 0.5 * u * u - logNormalCdf(u));
          const residual = -modePos + a * millsInv;
          assert.ok(
            Math.abs(residual) <= 1e-11 * Math.max(1, a * millsInv),
            `mode derivative residual at a=${a}: ${residual}`
          );
        }
      }

      // Asymptotic half-normal limit for extreme |alpha|
      assertRelativeEqual(skewnormal.mean(0, 1, 1e300), halfNormalMean, 1e-14);
      assertRelativeEqual(skewnormal.variance(0, 1, 1e300), halfNormalVar, 1e-14);

      // CR3: large scale where scale * scale overflows before applying variance reduction factor
      const largeScaleVar = skewnormal.variance(0, 2e154, 4);
      assert.strictEqual(Number.isFinite(largeScaleVar), true);
      assertRelativeEqual(largeScaleVar, 1.6033137981455759e308, 1e-12, 'variance(0, 2e154, 4)');
    });
  });

  test('inverts cdf/sf accurately across endpoints, p === p0, median, and extreme tails', () => {
    withPoisonedMathRandom(() => {
      assert.strictEqual(skewnormal.inv(0, 2, 3, 4), -Infinity);
      assert.strictEqual(skewnormal.inv(1, 2, 3, 4), Infinity);
      assert.strictEqual(skewnormal.inv(0, 2, 3, -4), -Infinity);
      assert.strictEqual(skewnormal.inv(1, 2, 3, -4), Infinity);

      // Exact p === p0 hits z === 0 -> location
      for (const alpha of [0.5, 4, 1e16]) {
        const p0 = skewnormalLowerTail(0, alpha);
        assert.strictEqual(skewnormal.inv(p0, 2, 3, alpha), 2);
      }

      // Median equals inv(0.5)
      for (const [loc, scale, alpha] of [
        [0, 1, 0.25],
        [0, 1, 4],
        [2, 3, -2.5],
        [-5, 2, -1e16],
        [1, 0.5, 1e16],
      ]) {
        assert.strictEqual(
          skewnormal.median(loc, scale, alpha),
          skewnormal.inv(0.5, loc, scale, alpha)
        );
      }

      const probs = [1e-100, 1e-12, 1e-6, 0.01, 0.5, 0.99, 1 - 1e-12, 1 - 1e-15];
      for (const alpha of [-1e16, -4, -2.5, 0.5, 4, 1e16]) {
        for (const p of probs) {
          const z = skewnormal.inv(p, 0, 1, alpha);
          assert.ok(Number.isFinite(z), `expected finite inv(${p}, 0, 1, ${alpha}), got ${z}`);
          if (p <= 0.5) {
            const c = skewnormal.cdf(z, 0, 1, alpha);
            assertRelativeEqual(c, p, 1e-11, `cdf(inv(${p}, 0, 1, ${alpha}))`);
          } else {
            const s = skewnormal.sf(z, 0, 1, alpha);
            assertRelativeEqual(s, 1 - p, 1e-11, `sf(inv(${p}, 0, 1, ${alpha}))`);
          }
        }
      }

      // Tiny positive z just above p0 at alpha = 1e16 round-trips accurately
      const qTiny = 3.597943386887684e-17;
      assertRelativeEqual(skewnormal.inv(qTiny, 0, 1, 1e16), 1e-17, 1e-11);

      // CR1: small-|alpha| central median/inv accuracy at large scale (both signs, independent reference)
      const expectedSmallAlphaMed = Math.sqrt(2 / Math.PI) * 1e-10 * 100000;
      const posInvMed = skewnormal.inv(0.5, 0, 100000, 1e-10);
      const negInvMed = skewnormal.inv(0.5, 0, 100000, -1e-10);
      assertRelativeEqual(posInvMed, expectedSmallAlphaMed, 1e-12, 'inv(0.5, 0, 100000, 1e-10)');
      assertRelativeEqual(negInvMed, -expectedSmallAlphaMed, 1e-12, 'inv(0.5, 0, 100000, -1e-10)');
      assert.strictEqual(
        negInvMed,
        -posInvMed,
        'exact odd reflection of median under negated alpha'
      );
      assertRelativeEqual(
        skewnormal.median(0, 100000, 1e-10),
        expectedSmallAlphaMed,
        1e-12,
        'median(0, 100000, 1e-10)'
      );
      assertRelativeEqual(
        skewnormal.median(0, 100000, -1e-10),
        -expectedSmallAlphaMed,
        1e-12,
        'median(0, 100000, -1e-10)'
      );
      const expectedTinyAlphaMed = Math.sqrt(2 / Math.PI) * 1e-17 * 1e10;
      assertRelativeEqual(
        skewnormal.inv(0.5, 0, 1e10, 1e-17),
        expectedTinyAlphaMed,
        1e-12,
        'inv(0.5, 0, 1e10, 1e-17)'
      );
      assert.strictEqual(
        skewnormal.inv(0.5, 0, 1e10, -1e-17),
        -skewnormal.inv(0.5, 0, 1e10, 1e-17)
      );
      assert.strictEqual(
        skewnormal.inv(0.5 + 1e-12, 0, 100000, -1e-10),
        -skewnormal.inv(0.5 - 1e-12, 0, 100000, 1e-10)
      );

      // CR2: overflow-safe affine location + scale * z when scale * z overflows opposite-sign location
      const q95Extreme = skewnormal.inv(0.95, -1e308, 1e308, 4);
      assert.strictEqual(
        Number.isFinite(q95Extreme),
        true,
        `expected finite inv, got ${q95Extreme}`
      );
      assertRelativeEqual(q95Extreme, 9.59963984540054e307, 1e-12, 'inv(0.95, -1e308, 1e308, 4)');
      assertRelativeEqual(
        skewnormal.cdf(q95Extreme, -1e308, 1e308, 4),
        0.95,
        1e-12,
        'cdf(inv(0.95, -1e308, 1e308, 4)) round-trip'
      );
    });
  });
});

describe('skewnormal seeded sampling under poisoned Math.random', () => {
  test('invokes injected rng with 0 args, repeats deterministically, diverges across seeds, and matches CLT mean/variance', () => {
    withPoisonedMathRandom(() => {
      const callArgs = [];
      const baseRng = createSeededRandom('spy-skewnormal');
      const spyRng = (...args) => {
        callArgs.push(args);
        return baseRng();
      };
      const val = skewnormal.sample(2, 3, -2.5, spyRng);
      assert.strictEqual(Number.isFinite(val), true);
      assert.ok(callArgs.length >= 4, 'sample must invoke randn twice');
      for (const args of callArgs) {
        assert.deepStrictEqual(args, []);
      }

      const drawBatch = (seed) => {
        const rng = createSeededRandom(seed);
        return Array.from({ length: 12 }, () => skewnormal.sample(2, 3, -2.5, rng));
      };
      assert.deepStrictEqual(drawBatch(101), drawBatch(101));
      assert.notDeepStrictEqual(drawBatch(101), drawBatch(202));

      // Empirical CLT mean and variance over n = 10000 draws
      const n = 10000;
      for (const [loc, scale, alpha, seed] of [
        [0, 1, 4, 'clt-sn-pos'],
        [2, 3, -2.5, 'clt-sn-neg'],
      ]) {
        const expectedMean = skewnormal.mean(loc, scale, alpha);
        const expectedVar = skewnormal.variance(loc, scale, alpha);
        const rng = createSeededRandom(seed);
        let sum = 0;
        let sumSq = 0;
        for (let i = 0; i < n; i += 1) {
          const x = skewnormal.sample(loc, scale, alpha, rng);
          assert.strictEqual(Number.isFinite(x), true);
          sum += x;
          sumSq += (x - expectedMean) * (x - expectedMean);
        }
        const empMean = sum / n;
        const empVar = sumSq / n;
        const meanTol = 5 * Math.sqrt(expectedVar / n);
        assertApproxEqual(empMean, expectedMean, meanTol, `CLT mean (${loc}, ${scale}, ${alpha})`);
        assertRelativeEqual(
          empVar,
          expectedVar,
          0.08,
          `empirical variance (${loc}, ${scale}, ${alpha})`
        );
      }

      // Extreme |alpha| = 1e16 half-normal limits stay finite and respect sign
      const rngHalfPos = createSeededRandom('half-pos');
      const rngHalfNeg = createSeededRandom('half-neg');
      for (let i = 0; i < 50; i += 1) {
        const posDraw = skewnormal.sample(0, 1, 1e16, rngHalfPos);
        const negDraw = skewnormal.sample(0, 1, -1e16, rngHalfNeg);
        assert.ok(Number.isFinite(posDraw) && posDraw >= -1e-12);
        assert.ok(Number.isFinite(negDraw) && negDraw <= 1e-12);
      }

      // CR2: deterministic four-value RNG sequence where scale * z overflows opposite-sign location
      const seqValues = [0.3, 0.85, 0.5, 0.5];
      let seqIdx = 0;
      const fixedRng = () => seqValues[seqIdx++];
      const extremeDraw = skewnormal.sample(-1e308, 1e308, 4, fixedRng);
      assert.strictEqual(seqIdx, 4);
      assert.strictEqual(
        Number.isFinite(extremeDraw),
        true,
        `expected finite draw, got ${extremeDraw}`
      );
      const expectedU0 = (1.7156 * (0.85 - 0.5)) / 0.3;
      const expectedZ = (4 / Math.hypot(1, 4)) * expectedU0;
      assertRelativeEqual(
        extremeDraw,
        1e308 * (-1 + expectedZ),
        1e-12,
        'sample(-1e308, 1e308, 4, fixedRng)'
      );
    });
  });
});

describe('skewnormal invalid parameter and input guards', () => {
  test('returns NaN for invalid parameters and NaN/out-of-range inputs across all 10 methods', () => {
    withPoisonedMathRandom(() => {
      const invalidParamSets = [
        [0, 0, 1],
        [0, -1, 1],
        [0, Infinity, 1],
        [0, -Infinity, 1],
        [0, NaN, 1],
        [Infinity, 1, 1],
        [-Infinity, 1, 1],
        [NaN, 1, 1],
        [0, 1, Infinity],
        [0, 1, -Infinity],
        [0, 1, NaN],
      ];

      let rngCalled = false;
      const unusedRng = () => {
        rngCalled = true;
        return 0.5;
      };

      for (const [loc, scale, alpha] of invalidParamSets) {
        for (const x of [-Infinity, 0, 1, Infinity, NaN]) {
          assert.strictEqual(Number.isNaN(skewnormal.pdf(x, loc, scale, alpha)), true);
          assert.strictEqual(Number.isNaN(skewnormal.logpdf(x, loc, scale, alpha)), true);
          assert.strictEqual(Number.isNaN(skewnormal.cdf(x, loc, scale, alpha)), true);
          assert.strictEqual(Number.isNaN(skewnormal.sf(x, loc, scale, alpha)), true);
        }
        for (const p of [0, 0.5, 1, NaN]) {
          assert.strictEqual(Number.isNaN(skewnormal.inv(p, loc, scale, alpha)), true);
        }
        assert.strictEqual(Number.isNaN(skewnormal.mean(loc, scale, alpha)), true);
        assert.strictEqual(Number.isNaN(skewnormal.variance(loc, scale, alpha)), true);
        assert.strictEqual(Number.isNaN(skewnormal.median(loc, scale, alpha)), true);
        assert.strictEqual(Number.isNaN(skewnormal.mode(loc, scale, alpha)), true);
        assert.strictEqual(Number.isNaN(skewnormal.sample(loc, scale, alpha, unusedRng)), true);
      }
      assert.strictEqual(rngCalled, false, 'sample must not consume rng on invalid params');

      // NaN x/p and out-of-range p with valid params
      assert.strictEqual(Number.isNaN(skewnormal.pdf(NaN, 0, 1, 4)), true);
      assert.strictEqual(Number.isNaN(skewnormal.logpdf(NaN, 0, 1, 4)), true);
      assert.strictEqual(Number.isNaN(skewnormal.cdf(NaN, 0, 1, 4)), true);
      assert.strictEqual(Number.isNaN(skewnormal.sf(NaN, 0, 1, 4)), true);
      for (const badP of [-Infinity, -0.1, 1.1, Infinity, NaN]) {
        assert.strictEqual(Number.isNaN(skewnormal.inv(badP, 0, 1, 4)), true);
      }

      // Non-function rng throws TypeError (even on invalid params)
      assert.throws(() => skewnormal.sample(0, 1, 4), TypeError);
      for (const badRng of [undefined, null, 42, 'rng', {}]) {
        assert.throws(() => skewnormal.sample(0, 1, 4, badRng), TypeError);
        assert.throws(() => skewnormal.sample(0, -1, 4, badRng), TypeError);
      }
    });
  });
});
