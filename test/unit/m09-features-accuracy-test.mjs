import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { after, describe, test } from 'node:test';
import {
  centralF,
  noncentralF,
  normal,
  skewnormal,
  studentt,
} from '../../src/core/distributions/index.ts';
import { logNormalCdf, owensT } from '../../src/core/distributions/continuous-location/owens-t.ts';
import { anovaftest, ttest2, welchDof, welchttest } from '../../src/core/hypothesis.ts';
import { optimize } from '../../src/core/linalg/optimize.ts';
import { erfc } from '../../src/core/special/erf.ts';
import { stdev } from '../../src/core/vector/dispersion.ts';

const require = createRequire(import.meta.url);
const { assertApproxEqual, assertRelativeEqual, createSeededRandom } = require('../helpers.js');

const ORIGINAL_MATH_RANDOM = Math.random;

after(() => {
  assert.strictEqual(Math.random, ORIGINAL_MATH_RANDOM, 'Math.random must remain restored');
});

function withPoisonedMathRandom(fn) {
  const saved = Math.random;
  Math.random = () => {
    throw new Error('Math.random must not be invoked by deterministic M09 pure-core evaluators');
  };
  try {
    return fn();
  } finally {
    Math.random = saved;
  }
}

const OWENS_T_GRID = [
  // h = 0.1
  [0.1, 0.01, 0.001583558497212484],
  [0.1, 0.25, 0.03879112836765073],
  [0.1, 0.5, 0.07339499712685262],
  [0.1, 1, 0.12420687168891725],
  [0.1, 2.5, 0.18746632074496952],
  [0.1, 4, 0.20787691358581578],
  [0.1, 10, 0.22679969643349898],
  [0.1, 100, 0.2300860813614855],
  // h = 0.5
  [0.5, 0.01, 0.0014044847761240636],
  [0.5, 0.25, 0.03432021712709421],
  [0.5, 0.5, 0.06448860284750375],
  [0.5, 1, 0.10667106296144852],
  [0.5, 2.5, 0.1478405684914776],
  [0.5, 4, 0.15355639134293797],
  [0.5, 10, 0.15426876749825402],
  [0.5, 100, 0.15426876936299344],
  // h = 1
  [1, 0.01, 0.0009652752632612985],
  [1, 0.25, 0.023408245742525983],
  [1, 0.5, 0.04306469112078536],
  [1, 1, 0.06674188216570097],
  [1, 2.5, 0.07915638020695487],
  [1, 4, 0.07932721798121158],
  [1, 10, 0.07932762696572852],
  [1, 100, 0.07932762696572852],
  // h = 2
  [2, 0.01, 0.00021537125589291751],
  [2, 0.25, 0.0050681742771624145],
  [2, 0.5, 0.008625077985521507],
  [2, 1, 0.011116281722259822],
  [2, 2.5, 0.011375064969885216],
  [2, 4, 0.011375065974089603],
  [2, 10, 0.011375065974089604],
  [2, 100, 0.011375065974089604],
  // h = 5
  [5, 0.01, 5.928484803053639e-9],
  [5, 0.25, 1.1534735353746083e-7],
  [5, 0.5, 1.4192549621069272e-7],
  [5, 1, 1.4332574485503513e-7],
  [5, 2.5, 1.4332578593959696e-7],
  [5, 4, 1.4332578593959696e-7],
  [5, 10, 1.4332578593959696e-7],
  [5, 100, 1.4332578593959696e-7],
  // h = 10
  [10, 0.01, 3.064490209347411e-25],
  [10, 0.25, 3.76569591480348e-24],
  [10, 0.5, 3.8099247740170695e-24],
  [10, 1, 3.809926512080263e-24],
  [10, 2.5, 3.809926512080263e-24],
  [10, 4, 3.809926512080263e-24],
  [10, 10, 3.809926512080263e-24],
  [10, 100, 3.809926512080263e-24],
  // h = 20
  [20, 0.01, 2.187871276172132e-90],
  [20, 0.25, 1.3768113179115757e-89],
  [20, 0.5, 1.3768120593031169e-89],
  [20, 1, 1.3768120593031169e-89],
  [20, 2.5, 1.3768120593031169e-89],
  [20, 4, 1.3768120593031169e-89],
  [20, 10, 1.3768120593031169e-89],
  [20, 100, 1.3768120593031169e-89],
];

const SKEWNORMAL_CHECKPOINTS = [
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

const NONCENTRAL_F_CHECKPOINTS = [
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

describe('M09 pure-core differential accuracy: two-sample / Welch t-test (welchDof, welchttest, ttest2)', () => {
  const A = [0, 5, 29, 3, 4];
  const B = [9, 4, 5, 6, 4, 2, 3, 1, 2, 4];
  const DF_256 = 4.154605213705262;
  const WELCH_TWO_256 = 0.47224236678397613;
  const WELCH_ONE_256 = 0.23612118339198807;
  const POOLED_TWO_256 = 0.28048607510982404;

  test('matches all 5 #256 checkpoints, summary-stats equivalence, and extreme-scale invariance', () => {
    withPoisonedMathRandom(() => {
      const df = welchDof(A, B);
      const pWelchTwo = welchttest(A, B);
      const pTtest2Default = ttest2(A, B);
      const pPooledTwo = ttest2(A, B, 2, true);
      const pWelchOne = welchttest(A, B, 1);

      assertApproxEqual(df, DF_256, 1e-12);
      assert.notStrictEqual(df, Math.floor(df));
      assert.notStrictEqual(df, Math.round(df));
      assertApproxEqual(pWelchTwo, WELCH_TWO_256, 1e-12);
      assertApproxEqual(pTtest2Default, WELCH_TWO_256, 1e-12);
      assert.strictEqual(pTtest2Default, pWelchTwo);
      assertApproxEqual(pPooledTwo, POOLED_TWO_256, 1e-12);
      assertApproxEqual(pPooledTwo, anovaftest(A, B), 1e-12);
      assertApproxEqual(pWelchOne, WELCH_ONE_256, 1e-12);
      assertApproxEqual(pWelchTwo, 2 * pWelchOne, 1e-15);

      // Array vs. (s1, n1, s2, n2) equivalence in both argument orders
      const s1 = stdev(A, true);
      const s2 = stdev(B, true);
      assertApproxEqual(welchDof(s1, A.length, s2, B.length), df, 1e-12);
      assertApproxEqual(welchDof(s2, B.length, s1, A.length), df, 1e-12);

      // Extreme-scale invariance (arrays at 1e100, 1e-100; summary stats at 1e200, 1e-200)
      for (const scale of [1e100, 1e-100]) {
        const sA = A.map((v) => v * scale);
        const sB = B.map((v) => v * scale);
        assertApproxEqual(welchDof(sA, sB), DF_256, 1e-12, `array welchDof scale ${scale}`);
        assertApproxEqual(welchttest(sA, sB), WELCH_TWO_256, 1e-12, `welchttest scale ${scale}`);
        assertApproxEqual(
          ttest2(sA, sB, 2, true),
          POOLED_TWO_256,
          1e-12,
          `pooled ttest2 scale ${scale}`
        );
      }
      for (const scale of [1e200, 1e-200]) {
        assertApproxEqual(
          welchDof(s1 * scale, A.length, s2 * scale, B.length),
          DF_256,
          1e-12,
          `summary welchDof scale ${scale}`
        );
      }

      // Sub-underflow variance scale invariance (1e-170)
      const unitP = 1 - 1 / Math.SQRT2;
      assertApproxEqual(welchDof([0, 1e-170], [1e-170, 2e-170]), 2, 1e-12);
      assertApproxEqual(welchttest([0, 1e-170], [1e-170, 2e-170]), unitP, 1e-12);
      assertApproxEqual(ttest2([0, 1e-170], [1e-170, 2e-170], 2, true), unitP, 1e-12);
    });
  });

  test('preserves cancellation-free deep |t| tails and zero-variance boundary limits', () => {
    withPoisonedMathRandom(() => {
      // Deep |t| = 100 with df = 8
      const low = [0, 1, 2, 3, 4];
      const high = [100, 101, 102, 103, 104];
      const tailOne = studentt.sf(100, 8);
      const tailTwo = 2 * tailOne;
      assert.ok(tailTwo > 0 && tailTwo < 1e-10);
      assertRelativeEqual(welchttest(low, high), tailTwo, 1e-12);
      assertRelativeEqual(welchttest(low, high, 1), tailOne, 1e-12);
      assertRelativeEqual(ttest2(low, high, 2, true), tailTwo, 1e-12);
      assertRelativeEqual(ttest2(low, high, 1, true), tailOne, 1e-12);

      // Single zero-variance group: df = n_other - 1
      const vary = [1, 2, 3, 4];
      assert.strictEqual(welchDof([5, 5, 5], vary), 3);
      assert.strictEqual(welchDof(vary, [5, 5, 5]), 3);
      assert.strictEqual(welchDof(0, 3, 2, 4), 3);
      const pSingle = welchttest([5, 5, 5], vary);
      assert.ok(Number.isFinite(pSingle) && pSingle > 0 && pSingle < 1);

      // Dual zero-variance degenerate limit: mean1 === mean2 ? 1 : 0
      assert.strictEqual(Number.isNaN(welchDof([5, 5, 5], [5, 5])), true);
      assert.strictEqual(Number.isNaN(welchDof([5, 5, 5], [6, 6])), true);
      assert.strictEqual(welchttest([5, 5, 5], [5, 5], 2), 1);
      assert.strictEqual(welchttest([5, 5, 5], [5, 5], 1), 1);
      assert.strictEqual(ttest2([5, 5, 5], [5, 5], 2, true), 1);
      assert.strictEqual(ttest2([5, 5, 5], [5, 5], 1, true), 1);
      assert.strictEqual(welchttest([5, 5, 5], [6, 6], 2), 0);
      assert.strictEqual(welchttest([5, 5, 5], [6, 6], 1), 0);
      assert.strictEqual(ttest2([5, 5, 5], [6, 6], 2, true), 0);
      assert.strictEqual(ttest2([5, 5, 5], [6, 6], 1, true), 0);
    });
  });

  test('returns NaN on invalid s < 0, n < 2, NaN (including [1, NaN]), and Infinity guards', () => {
    withPoisonedMathRandom(() => {
      // Summary-statistics overload guards
      const invalidSummary = [
        [-1, 5, 2, 5],
        [1, 5, -2, 5],
        [1, 1, 2, 5],
        [1, 5, 2, 1],
        [1, 1.5, 2, 5],
        [0, 5, 0, 5],
        [NaN, 5, 2, 5],
        [1, NaN, 2, 5],
        [1, 5, NaN, 5],
        [1, 5, 2, NaN],
        [Infinity, 5, 2, 5],
        [1, Infinity, 2, 5],
        [1, 5, Infinity, 5],
        [1, 5, 2, Infinity],
      ];
      for (const args of invalidSummary) {
        assert.strictEqual(Number.isNaN(welchDof(...args)), true, `welchDof(${args.join(', ')})`);
      }

      // Array guards including MEM-24A42E1135CF [1, NaN] regression in both argument orders
      const valid = [1, 2, 3];
      const badArrays = [[], [1], [1, NaN], [1, Infinity, 3], [1, -Infinity, 3], [1e308, -1e308]];
      for (const bad of badArrays) {
        assert.strictEqual(Number.isNaN(welchDof(bad, valid)), true);
        assert.strictEqual(Number.isNaN(welchDof(valid, bad)), true);
        assert.strictEqual(Number.isNaN(welchttest(bad, valid)), true);
        assert.strictEqual(Number.isNaN(welchttest(valid, bad)), true);
        assert.strictEqual(Number.isNaN(ttest2(bad, valid)), true);
        assert.strictEqual(Number.isNaN(ttest2(valid, bad)), true);
        assert.strictEqual(Number.isNaN(ttest2(bad, valid, 2, true)), true);
        assert.strictEqual(Number.isNaN(ttest2(valid, bad, 2, true)), true);
      }
    });
  });
});

describe("M09 pure-core differential accuracy: Owen's T, logNormalCdf, and skewnormal", () => {
  test('verifies owensT symmetry identities, <= 1e-14 reference grid, and logNormalCdf(-1000)', () => {
    withPoisonedMathRandom(() => {
      for (const h of [0.1, 1, 5, 20]) {
        assert.strictEqual(Object.is(owensT(h, 0), 0), true);
        const q = 0.5 * erfc(h / Math.SQRT2);
        assert.strictEqual(owensT(h, 1), 0.5 * q * (1 - q));
        for (const a of [0.25, 1, 2.5, 10]) {
          const val = owensT(h, a);
          assert.strictEqual(owensT(-h, a), val, `T(-h, a) at (${h}, ${a})`);
          assert.strictEqual(owensT(h, -a), -val, `T(h, -a) at (${h}, ${a})`);
        }
      }
      for (const a of [-4, -1, 0.5, 1, 4]) {
        assert.strictEqual(owensT(0, a), Math.atan(a) / (2 * Math.PI));
      }
      for (const h of [0.1, 1, 5, 10]) {
        for (const a of [1.01, 2.5, 4, 10, 100]) {
          const q1 = 0.5 * erfc(h / Math.SQRT2);
          const q2 = 0.5 * erfc((a * h) / Math.SQRT2);
          const rhs = 0.5 * q1 * (1 - q2) + 0.5 * q2 * (1 - q1);
          assertRelativeEqual(
            owensT(h, a) + owensT(a * h, 1 / a),
            rhs,
            1e-14,
            `inversion at (${h}, ${a})`
          );
        }
      }

      for (const [h, a, expected] of OWENS_T_GRID) {
        const actual = owensT(h, a);
        assertApproxEqual(actual, expected, 1e-14, `owensT abs at (${h}, ${a})`);
        assertRelativeEqual(actual, expected, 1e-13, `owensT rel at (${h}, ${a})`);
      }

      // Mills-ratio deep lower-tail checkpoint
      assertRelativeEqual(logNormalCdf(-1000), -500007.82669481216, 1e-14);
    });
  });

  test('verifies skewnormal SciPy checkpoints, opposite-skew tails, symmetry, complement, inv, and mode vs optimize', () => {
    withPoisonedMathRandom(() => {
      for (const cp of SKEWNORMAL_CHECKPOINTS) {
        const [loc, scale, alpha] = cp.params;
        assertRelativeEqual(skewnormal.pdf(cp.x, loc, scale, alpha), cp.pdf, 1e-12);
        assertRelativeEqual(skewnormal.logpdf(cp.x, loc, scale, alpha), cp.logpdf, 1e-12);
        assertRelativeEqual(skewnormal.cdf(cp.x, loc, scale, alpha), cp.cdf, 1e-12);
        assertRelativeEqual(skewnormal.sf(cp.x, loc, scale, alpha), cp.sf, 1e-12);
        assertRelativeEqual(skewnormal.inv(0.75, loc, scale, alpha), cp.inv75, 1e-12);
        assertApproxEqual(skewnormal.mean(loc, scale, alpha), cp.mean, 1e-12);
        assertRelativeEqual(skewnormal.variance(loc, scale, alpha), cp.variance, 1e-12);
        assertApproxEqual(skewnormal.median(loc, scale, alpha), cp.median, 1e-12);
        assertApproxEqual(skewnormal.mode(loc, scale, alpha), cp.mode, 1e-12);
      }

      // Cancellation-free opposite-skew tails and FA-45fc234ae6a9 location-boundary tails
      const deepLower = skewnormal.cdf(-5, 0, 1, 4);
      const deepUpper = skewnormal.sf(5, 0, 1, -4);
      assert.ok(deepLower > 0 && deepUpper > 0);
      assertRelativeEqual(deepLower, 9.587828149948533e-97, 1e-12);
      assertRelativeEqual(deepUpper, 9.587828149948533e-97, 1e-12);
      assert.strictEqual(skewnormal.pdf(-50, 0, 1, 4), 0);
      assertRelativeEqual(skewnormal.logpdf(-50, 0, 1, 4), -21256.443072250833, 1e-12);
      assertRelativeEqual(skewnormal.cdf(0, 0, 1, 1e16), 3.183098861837907e-17, 1e-12);
      assertRelativeEqual(skewnormal.sf(0, 0, 1, -1e16), 3.183098861837907e-17, 1e-12);

      // Exact sign symmetry and binding FA-f8550ad99f90 complement tolerance (<= 1e-12)
      for (const [loc, scale, alpha] of [
        [0, 1, 0],
        [0, 1, 4],
        [2, 3, -2.5],
      ]) {
        for (const x of [-Infinity, -4, 0, 1, 4, Infinity]) {
          assert.strictEqual(
            Object.is(skewnormal.sf(x, loc, scale, alpha), skewnormal.cdf(-x, -loc, scale, -alpha)),
            true,
            `exact skewnormal sign symmetry at (${x}, ${loc}, ${scale}, ${alpha})`
          );
          const sum = skewnormal.cdf(x, loc, scale, alpha) + skewnormal.sf(x, loc, scale, alpha);
          assert.ok(
            Math.abs(sum - 1) <= 1e-12,
            `skewnormal cdf+sf complement at (${x}, ${loc}, ${scale}, ${alpha}): ${sum}`
          );
        }
      }

      // inv endpoints, median parity, and cdf/sf round-trips
      assert.strictEqual(skewnormal.inv(0, 2, 3, -2.5), -Infinity);
      assert.strictEqual(skewnormal.inv(1, 2, 3, -2.5), Infinity);
      const probs = [1e-12, 1e-6, 0.01, 0.25, 0.5, 0.75, 0.99, 1 - 1e-12];
      for (const [loc, scale, alpha] of [
        [0, 1, 4],
        [2, 3, -2.5],
      ]) {
        assert.strictEqual(
          skewnormal.median(loc, scale, alpha),
          skewnormal.inv(0.5, loc, scale, alpha)
        );
        for (const p of probs) {
          const x = skewnormal.inv(p, loc, scale, alpha);
          if (p <= 0.5) {
            assertRelativeEqual(skewnormal.cdf(x, loc, scale, alpha), p, 1e-11);
          } else {
            assertRelativeEqual(skewnormal.sf(x, loc, scale, alpha), 1 - p, 1e-11);
          }
        }
      }

      // Cross-feature verification: skewnormal.mode vs optimize on skewnormal.logpdf
      for (const [loc, scale, alpha, lo, hi] of [
        [0, 1, 0, -2, 2],
        [0, 1, 4, -2, 4],
        [2, 3, -2.5, -5, 5],
      ]) {
        const opt = optimize((x) => skewnormal.logpdf(x, loc, scale, alpha), lo, hi, {
          maximum: true,
          tol: 1e-12,
        });
        assert.strictEqual(opt.converged, true);
        assertApproxEqual(
          skewnormal.mode(loc, scale, alpha),
          opt.maximum,
          1e-7,
          `skewnormal.mode vs optimize(logpdf) for (${loc}, ${scale}, ${alpha})`
        );
      }
    });
  });

  test('verifies deterministic Azzalini sampler repeatability and CLT mean/variance under poisoned Math.random', () => {
    withPoisonedMathRandom(() => {
      const drawBatch = (seed) => {
        const rng = createSeededRandom(seed);
        return Array.from({ length: 10 }, () => skewnormal.sample(2, 3, -2.5, rng));
      };
      assert.deepStrictEqual(drawBatch('m09-sn-a'), drawBatch('m09-sn-a'));
      assert.notDeepStrictEqual(drawBatch('m09-sn-a'), drawBatch('m09-sn-b'));

      const n = 10000;
      for (const [loc, scale, alpha, seed] of [
        [0, 1, 4, 'm09-sn-clt-pos'],
        [2, 3, -2.5, 'm09-sn-clt-neg'],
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
        assertApproxEqual(sum / n, expectedMean, 5 * Math.sqrt(expectedVar / n));
        assertRelativeEqual(sumSq / n, expectedVar, 0.08);
      }
    });
  });
});

describe('M09 pure-core differential accuracy: noncentralF', () => {
  const TOL = 1e-11;

  test('matches SciPy/mpmath checkpoints, large ncp, x === 0 regimes, overflow tails, centralF parity, complement, and inv', () => {
    withPoisonedMathRandom(() => {
      for (const cp of NONCENTRAL_F_CHECKPOINTS) {
        const [df1, df2, ncp] = cp.params;
        assertRelativeEqual(noncentralF.pdf(cp.x, df1, df2, ncp), cp.pdf, TOL, `${cp.label} pdf`);
        assertRelativeEqual(
          noncentralF.logpdf(cp.x, df1, df2, ncp),
          cp.logpdf,
          TOL,
          `${cp.label} logpdf`
        );
        assertRelativeEqual(noncentralF.cdf(cp.x, df1, df2, ncp), cp.cdf, TOL, `${cp.label} cdf`);
        assertRelativeEqual(noncentralF.sf(cp.x, df1, df2, ncp), cp.sf, TOL, `${cp.label} sf`);
        assertRelativeEqual(
          noncentralF.inv(0.95, df1, df2, ncp),
          cp.inv95,
          TOL,
          `${cp.label} inv(0.95)`
        );
        assertRelativeEqual(noncentralF.mean(df1, df2, ncp), cp.mean, TOL, `${cp.label} mean`);
        assertRelativeEqual(
          noncentralF.variance(df1, df2, ncp),
          cp.variance,
          TOL,
          `${cp.label} variance`
        );

        // Binding FA-f8550ad99f90 complement tolerance (<= 1e-12)
        const sum = noncentralF.cdf(cp.x, df1, df2, ncp) + noncentralF.sf(cp.x, df1, df2, ncp);
        assert.ok(Math.abs(sum - 1) <= 1e-12, `noncentralF cdf+sf at ${cp.label}: ${sum}`);
      }

      // Large-ncp stability (ncp = 500, 1000)
      assertRelativeEqual(noncentralF.cdf(51, 10, 30, 500), 0.4711702385366389, TOL);
      assertRelativeEqual(noncentralF.sf(51, 10, 30, 500), 0.5288297614633609, TOL);
      assertRelativeEqual(noncentralF.logpdf(51, 10, 30, 500), -3.557574749909926, TOL);
      assertRelativeEqual(noncentralF.inv(0.95, 10, 30, 500), 84.22358361370392, TOL);
      assert.ok(
        Math.abs(noncentralF.cdf(51, 10, 30, 500) + noncentralF.sf(51, 10, 30, 500) - 1) <= 1e-12
      );

      assertRelativeEqual(noncentralF.cdf(101, 10, 30, 1000), 0.4685596317888728, TOL);
      assertRelativeEqual(noncentralF.sf(101, 10, 30, 1000), 0.5314403682111275, TOL);
      assertRelativeEqual(noncentralF.cdf(5, 10, 30, 1000), 9.05503563031408e-65, TOL);
      assertRelativeEqual(noncentralF.logpdf(5, 10, 30, 1000), -144.3264304493076, TOL);
      assert.ok(
        Math.abs(noncentralF.cdf(101, 10, 30, 1000) + noncentralF.sf(101, 10, 30, 1000) - 1) <=
          1e-12
      );

      // x === 0 density regimes (df1 < 2, === 2, > 2) and negative/Infinity endpoints
      assert.strictEqual(noncentralF.pdf(0, 1, 10, 4), Infinity);
      assert.strictEqual(noncentralF.logpdf(0, 1, 10, 4), Infinity);
      assertRelativeEqual(noncentralF.pdf(0, 2, 10, 4), Math.exp(-2), 1e-15);
      assert.strictEqual(noncentralF.logpdf(0, 2, 10, 4), -2);
      assert.strictEqual(noncentralF.pdf(0, 5, 10, 4), 0);
      assert.strictEqual(noncentralF.logpdf(0, 5, 10, 4), -Infinity);

      assert.strictEqual(noncentralF.pdf(-1, 5, 10, 4), 0);
      assert.strictEqual(noncentralF.logpdf(-1, 5, 10, 4), -Infinity);
      assert.strictEqual(noncentralF.cdf(-1, 5, 10, 4), 0);
      assert.strictEqual(noncentralF.sf(-1, 5, 10, 4), 1);

      assert.strictEqual(noncentralF.pdf(Infinity, 5, 10, 4), 0);
      assert.strictEqual(noncentralF.logpdf(Infinity, 5, 10, 4), -Infinity);
      assert.strictEqual(noncentralF.cdf(Infinity, 5, 10, 4), 1);
      assert.strictEqual(noncentralF.sf(Infinity, 5, 10, 4), 0);

      // Overflow-safe large x = 1e300 and FA-f000ddb10f3e x = 1e308
      assertRelativeEqual(noncentralF.sf(1e300, 4, 2, 4), 2e-300, TOL);
      assertRelativeEqual(noncentralF.sf(1e308, 4, 2, 4), 2e-308, TOL);
      assertRelativeEqual(noncentralF.logpdf(1e308, 4, 2, 4), -1417.6992701037723, TOL);
      assertApproxEqual(noncentralF.cdf(1e308, 4, 2, 4), 1, 1e-12);

      // MEM-24A42E1135CF deep subnormal lower-tail regression
      const deepNcf = noncentralF.cdf(1e-4, 0.01, 2, 1460);
      const yDeep = (0.01 * 1e-4) / (0.01 * 1e-4 + 2);
      const exactDeep = Math.exp(0.005 * Math.log(yDeep) - 730 * (2 / (0.01 * 1e-4 + 2)));
      assertRelativeEqual(deepNcf, 8.583837e-318, 1e-6);
      assertRelativeEqual(deepNcf, exactDeep, TOL);

      // ncp === 0 identity with centralF and moment thresholds / omitted median & mode
      for (const [df1, df2] of [
        [1, 3],
        [2, 10],
        [5, 10],
      ]) {
        for (const x of [0.25, 2, 5]) {
          assert.strictEqual(noncentralF.pdf(x, df1, df2, 0), centralF.pdf(x, df1, df2));
          assert.strictEqual(noncentralF.logpdf(x, df1, df2, 0), centralF.logpdf(x, df1, df2));
          assert.strictEqual(noncentralF.cdf(x, df1, df2, 0), centralF.cdf(x, df1, df2));
          assert.strictEqual(noncentralF.sf(x, df1, df2, 0), centralF.sf(x, df1, df2));
        }
        assert.strictEqual(noncentralF.inv(0.75, df1, df2, 0), centralF.inv(0.75, df1, df2));
      }
      assert.strictEqual(noncentralF.mean(5, 2, 4), undefined);
      assert.strictEqual(noncentralF.variance(5, 4, 4), undefined);
      assert.strictEqual(noncentralF.median, undefined);
      assert.strictEqual(noncentralF.mode, undefined);

      // inv endpoints and round-trips
      assert.strictEqual(noncentralF.inv(0, 5, 10, 4), 0);
      assert.strictEqual(noncentralF.inv(1, 5, 10, 4), Infinity);
      const probs = [1e-6, 0.01, 0.25, 0.5, 0.75, 0.99, 1 - 1e-6];
      for (const [df1, df2, ncp] of [
        [5, 10, 4],
        [0.5, 0.5, 4],
        [10, 30, 1000],
      ]) {
        for (const p of probs) {
          const q = noncentralF.inv(p, df1, df2, ncp);
          assert.ok(Number.isFinite(q) && q > 0);
          if (p <= 0.5) {
            assertRelativeEqual(noncentralF.cdf(q, df1, df2, ncp), p, TOL);
          } else {
            assertRelativeEqual(noncentralF.sf(q, df1, df2, ncp), 1 - p, TOL);
          }
        }
      }
    });
  });

  test('verifies deterministic noncentralF sampling CLT checks for df1 > 1 and df1 <= 1 under poisoned Math.random', () => {
    withPoisonedMathRandom(() => {
      // Exact draw-for-draw centralF.sample parity when ncp === 0
      const rngA = createSeededRandom('m09-ncf-zero');
      const rngB = createSeededRandom('m09-ncf-zero');
      for (let i = 0; i < 8; i += 1) {
        assert.strictEqual(
          Object.is(noncentralF.sample(5, 10, 0, rngA), centralF.sample(5, 10, rngB)),
          true
        );
      }

      const n = 10000;
      for (const [df1, df2, ncp, seed] of [
        [5, 20, 4, 'm09-ncf-gt1'],
        [0.5, 20, 4, 'm09-ncf-le1-small'],
        [0.5, 20, 30, 'm09-ncf-le1-large'],
      ]) {
        const expectedMean = noncentralF.mean(df1, df2, ncp);
        const expectedVar = noncentralF.variance(df1, df2, ncp);
        const rng = createSeededRandom(seed);
        let sum = 0;
        let sumSq = 0;
        for (let i = 0; i < n; i += 1) {
          const x = noncentralF.sample(df1, df2, ncp, rng);
          assert.ok(Number.isFinite(x) && x >= 0);
          sum += x;
          sumSq += (x - expectedMean) * (x - expectedMean);
        }
        assertApproxEqual(sum / n, expectedMean, 5 * Math.sqrt(expectedVar / n));
        assertRelativeEqual(sumSq / n, expectedVar, 0.12);
      }
    });
  });
});

describe('M09 pure-core differential accuracy: 1D bounded optimization (optimize)', () => {
  test('verifies #277 checkpoints, cross-feature density maximization, tol shorthand, and lower === upper', () => {
    withPoisonedMathRandom(() => {
      // #277 checkpoint 1: quadratic minimum 1/3
      const quad = optimize((x) => (x - 1 / 3) ** 2, 0, 1);
      assert.strictEqual(quad.converged, true);
      assert.strictEqual(quad.x, quad.minimum);
      assert.strictEqual(quad.maximum, undefined);
      assertApproxEqual(quad.minimum, 1 / 3, 1e-8);
      assertApproxEqual(quad.objective, 0, 1e-15);

      // #277 checkpoint 2: normal.pdf maximum 2.5
      const normMax = optimize((x) => normal.pdf(x, 2.5, 1.2), -5, 10, { maximum: true });
      assert.strictEqual(normMax.converged, true);
      assert.strictEqual(normMax.x, normMax.maximum);
      assert.strictEqual(normMax.minimum, undefined);
      assertApproxEqual(normMax.maximum, 2.5, 1e-7);
      assertApproxEqual(normMax.objective, normal.pdf(2.5, 2.5, 1.2), 1e-12);

      // #277 checkpoint 3: boundary minimum x = 2 on [2, 5]
      const boundary = optimize((x) => x * x, 2, 5);
      assert.strictEqual(boundary.converged, true);
      assertApproxEqual(boundary.minimum, 2, 1e-7);
      assertApproxEqual(boundary.objective, 4, 5e-7);

      // Cross-feature mode maximization of skewnormal.pdf
      for (const [loc, scale, alpha, lo, hi] of [
        [0, 1, 4, -2, 4],
        [2, 3, -2.5, -5, 5],
      ]) {
        const snOpt = optimize((x) => skewnormal.pdf(x, loc, scale, alpha), lo, hi, {
          maximum: true,
          tol: 1e-12,
        });
        assert.strictEqual(snOpt.converged, true);
        assertApproxEqual(snOpt.maximum, skewnormal.mode(loc, scale, alpha), 1e-7);
      }

      // Cross-feature mode maximization of noncentralF.pdf
      const ncfZeroOpt = optimize((x) => noncentralF.pdf(x, 5, 10, 0), 0.01, 5, {
        maximum: true,
        tol: 1e-10,
      });
      assert.strictEqual(ncfZeroOpt.converged, true);
      assertApproxEqual(ncfZeroOpt.maximum, 0.5, 1e-7);

      for (const [df1, df2, ncp, lo, hi] of [
        [5, 10, 4, 0.01, 10],
        [10, 30, 80, 1, 20],
      ]) {
        const ncfOpt = optimize((x) => noncentralF.pdf(x, df1, df2, ncp), lo, hi, {
          maximum: true,
          tol: 1e-10,
        });
        assert.strictEqual(ncfOpt.converged, true);
        assert.ok(ncfOpt.maximum > lo && ncfOpt.maximum < hi);
        for (const delta of [1e-4, 0.1]) {
          assert.ok(ncfOpt.objective > noncentralF.pdf(ncfOpt.maximum - delta, df1, df2, ncp));
          assert.ok(ncfOpt.objective > noncentralF.pdf(ncfOpt.maximum + delta, df1, df2, ncp));
        }
      }

      // Numeric tol shorthand parity and tight refinement
      const coarseShort = optimize((x) => x * x, 0, 1, 0.4);
      const coarseObj = optimize((x) => x * x, 0, 1, { tol: 0.4 });
      assert.deepStrictEqual(coarseShort, coarseObj);
      assert.strictEqual(coarseShort.converged, true);
      assert.strictEqual(coarseShort.iterations, 2);

      const defaultMin = optimize((x) => x * x, 0, 1);
      const tightMin = optimize((x) => x * x, 0, 1, 1e-12);
      assert.strictEqual(tightMin.converged, true);
      assert.ok(tightMin.x < 1e-11 && tightMin.x < defaultMin.x * 1e-2);

      // Degenerate lower === upper (min and max)
      let degCalls = 0;
      const degMin = optimize(
        (x) => {
          degCalls += 1;
          return x * x;
        },
        3,
        3
      );
      assert.strictEqual(degCalls, 1);
      assert.deepStrictEqual(degMin, {
        x: 3,
        objective: 9,
        minimum: 3,
        iterations: 0,
        converged: true,
      });

      const degMax = optimize((x) => x * x, 3, 3, { maximum: true });
      assert.deepStrictEqual(degMax, {
        x: 3,
        objective: 9,
        maximum: 3,
        iterations: 0,
        converged: true,
      });
    });
  });

  test('enforces NaN short-circuit, maxIter exhaustion, RangeError guards, and invokeUnary undefined receiver', () => {
    withPoisonedMathRandom(() => {
      // Degenerate and initial NaN short-circuit
      const degNaN = optimize(() => NaN, 2, 2);
      assert.strictEqual(degNaN.converged, false);
      assert.strictEqual(degNaN.iterations, 0);
      assert.strictEqual(Number.isNaN(degNaN.objective), true);

      let initCalls = 0;
      const initNaN = optimize(
        () => {
          initCalls += 1;
          return NaN;
        },
        0,
        1
      );
      assert.strictEqual(initCalls, 1);
      assert.strictEqual(initNaN.converged, false);
      assert.strictEqual(initNaN.iterations, 0);

      // Mid-loop NaN stops immediately without extra evaluations
      let midCalls = 0;
      const midNaN = optimize(
        (x) => {
          midCalls += 1;
          return midCalls === 3 ? NaN : (x - 0.3) ** 2;
        },
        0,
        1
      );
      assert.strictEqual(midCalls, 3);
      assert.strictEqual(midNaN.iterations, 2);
      assert.strictEqual(midNaN.converged, false);
      assert.strictEqual(Number.isFinite(midNaN.objective), true);

      // maxIter exhaustion
      for (const cap of [1, 3]) {
        let calls = 0;
        const exhausted = optimize(
          (x) => {
            calls += 1;
            return x * x;
          },
          2,
          5,
          { maxIter: cap }
        );
        assert.strictEqual(exhausted.converged, false);
        assert.strictEqual(exhausted.iterations, cap);
        assert.strictEqual(calls, 1 + cap);
      }

      // RangeError guards execute before invoking f
      let guardCalls = 0;
      const spy = (x) => {
        guardCalls += 1;
        return x * x;
      };
      for (const [lo, hi] of [
        [NaN, 1],
        [-Infinity, 1],
        [0, Infinity],
        [5, 2],
      ]) {
        assert.throws(() => optimize(spy, lo, hi), RangeError);
      }
      for (const badTol of [0, -1e-6, NaN, Infinity]) {
        assert.throws(() => optimize(spy, 0, 1, badTol), RangeError);
        assert.throws(() => optimize(spy, 0, 1, { tol: badTol }), RangeError);
      }
      for (const badMaxIter of [0, -1, 2.5, NaN, Infinity]) {
        assert.throws(() => optimize(spy, 0, 1, { maxIter: badMaxIter }), RangeError);
      }
      assert.strictEqual(guardCalls, 0);

      // invokeUnary undefined-receiver and 1-argument verification
      const receivers = [];
      const argCounts = [];
      function strictObjective(...args) {
        receivers.push(this);
        argCounts.push(args.length);
        return (args[0] - 0.25) ** 2;
      }
      const res = optimize(strictObjective, 0, 1);
      assert.strictEqual(res.converged, true);
      assert.ok(receivers.length > 0);
      assert.strictEqual(
        receivers.every((r) => r === undefined),
        true
      );
      assert.strictEqual(
        argCounts.every((c) => c === 1),
        true
      );
    });
  });
});
