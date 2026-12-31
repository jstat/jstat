import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { after, describe, test } from 'node:test';
import * as rootEntry from '../../src/index.ts';
import * as locationBarrel from '../../src/core/distributions/continuous-location.ts';
import * as distributionsIndex from '../../src/core/distributions/index.ts';
import { normalCdf } from '../../src/core/distributions/continuous-location/normal-lognormal-cauchy.ts';
import * as owensMod from '../../src/core/distributions/continuous-location/owens-t.ts';
import {
  logNormalCdf,
  owensT,
  skewnormalLowerTail,
} from '../../src/core/distributions/continuous-location/owens-t.ts';
import { erfc } from '../../src/core/special/erf.ts';

const require = createRequire(import.meta.url);
const { assertApproxEqual, assertRelativeEqual } = require('../helpers.js');

const ORIG_MATH_RANDOM = Math.random;

after(() => {
  assert.strictEqual(Math.random, ORIG_MATH_RANDOM, 'Math.random must remain restored');
});

function withPoisonedMathRandom(fn) {
  const saved = Math.random;
  Math.random = () => {
    throw new Error('Math.random must not be called by pure-core owens-t helpers');
  };
  try {
    return fn();
  } finally {
    Math.random = saved;
  }
}

const OWENS_T_REFERENCE_TABLE = [
  // h = 0.1
  [0.1, 0.01, 0.001583558497212484],
  [0.1, 0.25, 0.03879112836765073],
  [0.1, 0.5, 0.07339499712685262],
  [0.1, 0.99, 0.12341502312505476],
  [0.1, 1, 0.12420687168891725],
  [0.1, 1.01, 0.1249907629008764],
  [0.1, 2.5, 0.18746632074496952],
  [0.1, 4, 0.20787691358581578],
  [0.1, 10, 0.22679969643349898],
  [0.1, 100, 0.2300860813614855],
  // h = 0.5
  [0.5, 0.01, 0.0014044847761240636],
  [0.5, 0.25, 0.03432021712709421],
  [0.5, 0.5, 0.06448860284750375],
  [0.5, 0.99, 0.10604742599554573],
  [0.5, 1, 0.10667106296144852],
  [0.5, 1.01, 0.10728695305190661],
  [0.5, 2.5, 0.1478405684914776],
  [0.5, 4, 0.15355639134293797],
  [0.5, 10, 0.15426876749825402],
  [0.5, 100, 0.15426876936299344],
  // h = 1
  [1, 0.01, 0.0009652752632612985],
  [1, 0.25, 0.023408245742525983],
  [1, 0.5, 0.04306469112078536],
  [1, 0.99, 0.06644619086724116],
  [1, 1, 0.06674188216570097],
  [1, 1.01, 0.06703171845661941],
  [1, 2.5, 0.07915638020695487],
  [1, 4, 0.07932721798121158],
  [1, 10, 0.07932762696572852],
  [1, 100, 0.07932762696572852],
  // h = 2
  [2, 0.01, 0.00021537125589291751],
  [2, 0.25, 0.0050681742771624145],
  [2, 0.5, 0.008625077985521507],
  [2, 0.99, 0.011101337081657992],
  [2, 1, 0.011116281722259822],
  [2, 1.01, 0.011130497529015319],
  [2, 2.5, 0.011375064969885216],
  [2, 4, 0.011375065974089603],
  [2, 10, 0.011375065974089604],
  [2, 100, 0.011375065974089604],
  // h = 5
  [5, 0.01, 5.928484803053639e-9],
  [5, 0.25, 1.1534735353746083e-7],
  [5, 0.5, 1.4192549621069272e-7],
  [5, 0.99, 1.4332573223919578e-7],
  [5, 1, 1.4332574485503513e-7],
  [5, 1.01, 1.4332575458302517e-7],
  [5, 2.5, 1.4332578593959696e-7],
  [5, 4, 1.4332578593959696e-7],
  [5, 10, 1.4332578593959696e-7],
  [5, 100, 1.4332578593959696e-7],
  // h = 10
  [10, 0.01, 3.064490209347411e-25],
  [10, 0.25, 3.76569591480348e-24],
  [10, 0.5, 3.8099247740170695e-24],
  [10, 0.99, 3.809926512080263e-24],
  [10, 1, 3.809926512080263e-24],
  [10, 1.01, 3.809926512080263e-24],
  [10, 2.5, 3.809926512080263e-24],
  [10, 4, 3.809926512080263e-24],
  [10, 10, 3.809926512080263e-24],
  [10, 100, 3.809926512080263e-24],
  // h = 20
  [20, 0.01, 2.187871276172132e-90],
  [20, 0.25, 1.3768113179115757e-89],
  [20, 0.5, 1.3768120593031169e-89],
  [20, 0.99, 1.3768120593031169e-89],
  [20, 1, 1.3768120593031169e-89],
  [20, 1.01, 1.3768120593031169e-89],
  [20, 2.5, 1.3768120593031169e-89],
  [20, 4, 1.3768120593031169e-89],
  [20, 10, 1.3768120593031169e-89],
  [20, 100, 1.3768120593031169e-89],
];

const SKEWNORMAL_LOWER_TAIL_CHECKPOINTS = [
  [0.1, 0.5, 0.3133821684692658],
  [1, 4, 8.17969033906455e-7],
  [2, 2.5, 2.0084087761143224e-9],
  [5, 4, 9.587828149948533e-97],
  [10, 2, 8.441662497037879e-113],
  [20, 0.5, 3.3522759638088268e-112],
  [1e-8, 1e8, 6.647612765794012e-10],
  [1e-200, 1e201, 5.963836225927559e-226],
];

const LOG_NORMAL_CDF_CHECKPOINTS = [
  [-1.5e154, -1.125e308, 1e-14],
  [-1e10, -5e19, 1e-14],
  [-1000, -500007.82669481216, 1e-14],
  [-100, -5005.524208694205, 1e-14],
  [-50, -1254.8313611394199, 1e-14],
  [-30, -454.3212439563432, 1e-14],
  [-10, -53.23128515051247, 1e-14],
  [-5, -15.064998393988725, 1e-14],
  [-1, -1.8410216450092636, 1e-14],
  [0, -0.6931471805599453, 1e-14],
  [1, -0.17275377902344988, 1e-14],
  [5, -2.866516129637636e-7, 1e-14],
  [10, -7.619853024160525e-24, 1e-13],
  [20, -2.7536241186062337e-89, 1e-13],
];

describe('owens-t.ts pure-core surface and barrel non-leakage', () => {
  test('exports strictly the 3 internal helpers and never leaks them onto public barrels', () => {
    const keys = Object.keys(owensMod).sort();
    assert.deepStrictEqual(keys, ['logNormalCdf', 'owensT', 'skewnormalLowerTail']);

    for (const key of keys) {
      assert.strictEqual(typeof owensMod[key], 'function');
      assert.strictEqual(
        Object.hasOwn(locationBarrel, key),
        false,
        `leaked on continuous-location.ts: ${key}`
      );
      assert.strictEqual(
        Object.hasOwn(distributionsIndex, key),
        false,
        `leaked on distributions/index.ts: ${key}`
      );
      assert.strictEqual(Object.hasOwn(rootEntry, key), false, `leaked on src/index.ts: ${key}`);
    }
  });
});

describe('owensT(h, a)', () => {
  test('handles NaN, exact boundaries, closed forms, overflow, and subnormal inputs', () => {
    withPoisonedMathRandom(() => {
      assert.strictEqual(Number.isNaN(owensT(NaN, 1)), true);
      assert.strictEqual(Number.isNaN(owensT(1, NaN)), true);
      assert.strictEqual(Number.isNaN(owensT(NaN, NaN)), true);

      for (const h of [0, 1, -5, Infinity, -Infinity]) {
        assert.strictEqual(Object.is(owensT(h, 0), 0), true);
        assert.strictEqual(Object.is(owensT(h, -0), 0), true);
      }

      for (const a of [0, 1, -2.5, Infinity, -Infinity]) {
        assert.strictEqual(Object.is(owensT(Infinity, a), 0), true);
        assert.strictEqual(Object.is(owensT(-Infinity, a), 0), true);
      }

      for (const a of [-10, -1, 0.5, 1, 4]) {
        assert.strictEqual(owensT(0, a), Math.atan(a) / (2 * Math.PI));
      }

      for (const h of [0, 0.5, -2, 10, 50]) {
        const expected = 0.25 * erfc(Math.abs(h) / Math.SQRT2);
        assert.strictEqual(owensT(h, Infinity), expected);
        assert.strictEqual(owensT(h, -Infinity), expected === 0 ? 0 : -expected);
      }
      assert.strictEqual(Object.is(owensT(50, -Infinity), 0), true);

      for (const h of [0.1, 1, 5, 20]) {
        const q = 0.5 * erfc(h / Math.SQRT2);
        const expected = 0.5 * q * (1 - q);
        assert.strictEqual(owensT(h, 1), expected);
        assert.strictEqual(owensT(h, -1), -expected);
      }
      assert.strictEqual(Object.is(owensT(40, 0.5), 0), true);
      assert.strictEqual(Object.is(owensT(40, 2), 0), true);
      assert.strictEqual(Object.is(owensT(1e200, 1), 0), true);
      assert.strictEqual(Object.is(owensT(50, -1), 0), true);

      // Finite underflow between 38.5 and 40 exercises all three sign-zero guards before absH >= 40
      assert.strictEqual(Object.is(owensT(38.8, -0.5), 0), true);
      assert.strictEqual(Object.is(owensT(38.8, -1), 0), true);
      assert.strictEqual(Object.is(owensT(38.8, -2), 0), true);

      // Finite h with huge a causing a * h overflow to Infinity in absA > 1 branch
      assert.strictEqual(owensT(2, 1e308), 0.25 * erfc(2 / Math.SQRT2));
      assert.strictEqual(owensT(2, -1e308), -0.25 * erfc(2 / Math.SQRT2));

      // Deep subnormal h and large h > sqrt(1300) log-scaling path
      assertApproxEqual(owensT(1e-320, 0.5), Math.atan(0.5) / (2 * Math.PI), 1e-15);
      const deepUnit = owensT(37, 0.5);
      assert.ok(deepUnit > 0 && Number.isFinite(deepUnit));
    });
  });

  test('satisfies exact symmetries, a > 1 inversion identity, and continuity across a = 1', () => {
    withPoisonedMathRandom(() => {
      for (const h of [0.1, 1, 5, 20]) {
        for (const a of [0.25, 1, 2.5, 10]) {
          const val = owensT(h, a);
          assert.strictEqual(owensT(-h, a), val, `T(-h, a) symmetry at (${h}, ${a})`);
          assert.strictEqual(owensT(h, -a), -val, `T(h, -a) antisymmetry at (${h}, ${a})`);
        }
      }

      for (const h of [0.1, 1, 5, 10]) {
        for (const a of [1.01, 2.5, 4, 10, 100]) {
          const q1 = 0.5 * erfc(h / Math.SQRT2);
          const q2 = 0.5 * erfc((a * h) / Math.SQRT2);
          const rhs = 0.5 * q1 * (1 - q2) + 0.5 * q2 * (1 - q1);
          const lhs = owensT(h, a) + owensT(a * h, 1 / a);
          assertRelativeEqual(lhs, rhs, 1e-14, `inversion identity at (${h}, ${a})`);
        }
      }

      for (const h of [0.5, 2, 5]) {
        const below = owensT(h, 1 - 1e-6);
        const atOne = owensT(h, 1);
        const above = owensT(h, 1 + 1e-6);
        assert.ok(below < atOne && atOne < above, `monotonicity across a=1 at h=${h}`);
        assertApproxEqual(owensT(h, 1 - 1e-13), atOne, 1e-14, `left continuity at h=${h}`);
        assertApproxEqual(owensT(h, 1 + 1e-13), atOne, 1e-14, `right continuity at h=${h}`);
      }
    });
  });

  test('matches 70-point high-precision reference table within <= 1e-14 absolute and <= 1e-13 relative error', () => {
    withPoisonedMathRandom(() => {
      assert.strictEqual(OWENS_T_REFERENCE_TABLE.length, 70);
      for (const [h, a, expected] of OWENS_T_REFERENCE_TABLE) {
        const actual = owensT(h, a);
        assertApproxEqual(actual, expected, 1e-14, `abs error at (${h}, ${a})`);
        assertRelativeEqual(actual, expected, 1e-13, `rel error at (${h}, ${a})`);
      }
    });
  });
});

describe('skewnormalLowerTail(h, a)', () => {
  test('handles NaN, negative inputs, exact boundaries, underflow, and subnormal h', () => {
    withPoisonedMathRandom(() => {
      assert.strictEqual(Number.isNaN(skewnormalLowerTail(NaN, 1)), true);
      assert.strictEqual(Number.isNaN(skewnormalLowerTail(1, NaN)), true);
      assert.strictEqual(Number.isNaN(skewnormalLowerTail(NaN, NaN)), true);
      assert.strictEqual(Number.isNaN(skewnormalLowerTail(-0.1, 1)), true);
      assert.strictEqual(Number.isNaN(skewnormalLowerTail(1, -0.1)), true);
      assert.strictEqual(Number.isNaN(skewnormalLowerTail(-Infinity, 1)), true);
      assert.strictEqual(Number.isNaN(skewnormalLowerTail(1, -Infinity)), true);

      assert.strictEqual(skewnormalLowerTail(Infinity, 0), 0);
      assert.strictEqual(skewnormalLowerTail(Infinity, 2), 0);
      assert.strictEqual(skewnormalLowerTail(0, Infinity), 0);
      assert.strictEqual(skewnormalLowerTail(2, Infinity), 0);
      assert.strictEqual(skewnormalLowerTail(Infinity, Infinity), 0);

      for (const h of [0, 0.5, 5, 20]) {
        assert.strictEqual(skewnormalLowerTail(h, 0), 0.5 * erfc(h / Math.SQRT2));
      }

      for (const a of [0.25, 1, 2.5, 1e100]) {
        const expected = a > 1 ? Math.atan(1 / a) / Math.PI : 0.5 - Math.atan(a) / Math.PI;
        assert.strictEqual(skewnormalLowerTail(0, a), expected);
      }

      for (const h of [0.1, 1, 5, 15]) {
        const q = 0.5 * erfc(h / Math.SQRT2);
        assert.strictEqual(skewnormalLowerTail(h, 1), q * q);
      }

      assert.strictEqual(skewnormalLowerTail(40, 1), 0);
      assert.strictEqual(skewnormalLowerTail(10, 4), 0);
      assert.strictEqual(skewnormalLowerTail(30, 0.9), 0);

      // Deep scaled tails with e0 > 650 remain finite and strictly positive for both a < 1 and a > 1
      const deepScaledBelow = skewnormalLowerTail(28, 0.85);
      assert.ok(deepScaledBelow > 0 && Number.isFinite(deepScaledBelow));
      const deepScaledAbove = skewnormalLowerTail(10, 3.5);
      assert.ok(deepScaledAbove > 0 && Number.isFinite(deepScaledAbove));

      // Subnormal h terminates immediately and matches h = 0 limit
      assertRelativeEqual(
        skewnormalLowerTail(Number.MIN_VALUE, 0.5),
        0.5 - Math.atan(0.5) / Math.PI,
        1e-14
      );
      assertRelativeEqual(
        skewnormalLowerTail(Number.MIN_VALUE, 10),
        Math.atan(0.1) / Math.PI,
        1e-14
      );

      // Very small finite h exercises both a < 1 and angular phiFlat plateau splitting (a > 1)
      assertRelativeEqual(skewnormalLowerTail(1e-12, 0.5), 0.5 - Math.atan(0.5) / Math.PI, 1e-11);
      assertRelativeEqual(skewnormalLowerTail(1e-12, 2), Math.atan(0.5) / Math.PI, 1e-11);
    });
  });

  test('agrees with Phi(-h) - 2*T(h, a) in moderate regimes and stays positive/monotone in deep cancellation regimes', () => {
    withPoisonedMathRandom(() => {
      for (const h of [0.1, 0.5, 1, 2]) {
        for (const a of [0.25, 0.5, 0.99, 1, 1.01, 2.5]) {
          const direct = skewnormalLowerTail(h, a);
          const identity = normalCdf(-h, 0, 1) - 2 * owensT(h, a);
          assertApproxEqual(direct, identity, 1e-14, `moderate regime at (${h}, ${a})`);
        }
      }

      for (const [h, a, expected] of SKEWNORMAL_LOWER_TAIL_CHECKPOINTS) {
        const actual = skewnormalLowerTail(h, a);
        assert.ok(actual > 0, `expected strictly positive tail at (${h}, ${a}), got ${actual}`);
        assertRelativeEqual(actual, expected, 1e-12, `checkpoint at (${h}, ${a})`);
      }

      // Demonstrate cancellation collapse of naive subtraction at deep opposite-skew points
      assert.strictEqual(normalCdf(-5, 0, 1) - 2 * owensT(5, 4), 0);
      assert.strictEqual(normalCdf(-10, 0, 1) - 2 * owensT(10, 2), 0);

      // Strict monotonicity in h and a in deep cancellation regimes
      const t44 = skewnormalLowerTail(4, 4);
      const t54 = skewnormalLowerTail(5, 4);
      const t64 = skewnormalLowerTail(6, 4);
      assert.ok(t44 > t54 && t54 > t64 && t64 > 0, 'strictly decreasing in h at a=4');

      const t82 = skewnormalLowerTail(8, 2);
      const t102 = skewnormalLowerTail(10, 2);
      const t122 = skewnormalLowerTail(12, 2);
      assert.ok(t82 > t102 && t102 > t122 && t122 > 0, 'strictly decreasing in h at a=2');

      const ta1 = skewnormalLowerTail(5, 1);
      const ta2 = skewnormalLowerTail(5, 2);
      const ta3 = skewnormalLowerTail(5, 3);
      const ta4 = skewnormalLowerTail(5, 4);
      assert.ok(ta1 > ta2 && ta2 > ta3 && ta3 > ta4 && ta4 > 0, 'strictly decreasing in a at h=5');

      // Adjacent representable shapes around a = 1 remain non-increasing and consistent with q * q
      const belowOne = 1 - Number.EPSILON / 2;
      const aboveOne = 1 + Number.EPSILON;
      for (const h of [0.25, 1, 2, 5, 10, 15, 20, 23, 23.75, 25]) {
        const q = 0.5 * erfc(h / Math.SQRT2);
        const atZero = skewnormalLowerTail(h, 0);
        const nearZero = skewnormalLowerTail(h, 1e-16);
        const lo = skewnormalLowerTail(h, belowOne);
        const eq = skewnormalLowerTail(h, 1);
        const hi = skewnormalLowerTail(h, aboveOne);
        assert.strictEqual(eq, q * q, `exact q * q identity at h=${h}`);
        assert.ok(
          atZero >= nearZero,
          `non-increasing near a=0 at h=${h}: ${atZero} vs ${nearZero}`
        );
        assert.ok(lo >= eq, `non-increasing below a=1 at h=${h}: ${lo} vs ${eq}`);
        assert.ok(eq >= hi, `non-increasing above a=1 at h=${h}: ${eq} vs ${hi}`);
        assert.ok(hi > 0, `strictly positive above a=1 at h=${h}: ${hi}`);
      }
    });
  });
});

describe('logNormalCdf(u)', () => {
  test('handles special values, extreme overflow/saturation, seam continuity, and normalCdf agreement', () => {
    withPoisonedMathRandom(() => {
      assert.strictEqual(Number.isNaN(logNormalCdf(NaN)), true);
      assert.strictEqual(Object.is(logNormalCdf(Infinity), 0), true);
      assert.strictEqual(logNormalCdf(-Infinity), -Infinity);
      assert.strictEqual(logNormalCdf(0), -Math.LN2);
      assert.strictEqual(logNormalCdf(-0), -Math.LN2);
      assert.strictEqual(logNormalCdf(-1e155), -Infinity);
      assert.strictEqual(Object.is(logNormalCdf(40), 0), true);

      for (const u of [-30, -25, -20, -10, -5, -4.5, -2, -1, -0.5, 0]) {
        assertRelativeEqual(
          logNormalCdf(u),
          Math.log(normalCdf(u, 0, 1)),
          1e-13,
          `negative/zero normalCdf agreement at u=${u}`
        );
      }

      for (const u of [0.5, 1, 2, 5, 8, 10]) {
        assertApproxEqual(
          logNormalCdf(u),
          Math.log(normalCdf(u, 0, 1)),
          1e-14,
          `positive normalCdf agreement at u=${u}`
        );
      }

      // Seamless continuity and derivative check across the u = -5 branch boundary
      const left = logNormalCdf(-5.0000001);
      const atSeam = logNormalCdf(-5);
      const right = logNormalCdf(-4.9999999);
      assert.ok(left < atSeam && atSeam < right, 'strictly increasing across u = -5');
      const expectedStep = (Math.exp(-12.5) / Math.sqrt(2 * Math.PI) / normalCdf(-5, 0, 1)) * 1e-7;
      assertRelativeEqual(atSeam - left, expectedStep, 1e-5, 'left derivative at u = -5');
      assertRelativeEqual(right - atSeam, expectedStep, 1e-5, 'right derivative at u = -5');
    });
  });

  test('matches 150-digit reference checkpoints across deep Mills-ratio and positive tails', () => {
    withPoisonedMathRandom(() => {
      for (const [u, expected, relTol] of LOG_NORMAL_CDF_CHECKPOINTS) {
        const actual = logNormalCdf(u);
        assertRelativeEqual(actual, expected, relTol, `logNormalCdf(${u})`);
      }
    });
  });
});
