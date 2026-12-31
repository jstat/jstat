import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { after, describe, test } from 'node:test';
import { studenttSf } from '../../src/core/distributions/continuous-location/laplace-studentt-noncentralt.ts';
import { anovaftest, ttest2, welchDof, welchttest } from '../../src/core/hypothesis.ts';
import { stdev } from '../../src/core/vector/dispersion.ts';

const require = createRequire(import.meta.url);
const { assertApproxEqual, assertRelativeEqual } = require('../helpers.js');

const ISSUE_256_A = [0, 5, 29, 3, 4];
const ISSUE_256_B = [9, 4, 5, 6, 4, 2, 3, 1, 2, 4];
const ISSUE_256_DF = 4.154605213705262;
const ISSUE_256_WELCH_TWO = 0.47224236678397613;
const ISSUE_256_WELCH_ONE = 0.23612118339198807;
const ISSUE_256_POOLED_TWO = 0.28048607510982404;

const ORIG_MATH_RANDOM = Math.random;

after(() => {
  assert.strictEqual(Math.random, ORIG_MATH_RANDOM, 'Math.random must remain restored');
});

function withPoisonedMathRandom(fn) {
  const saved = Math.random;
  Math.random = () => {
    throw new Error('Math.random must never be invoked by pure-core hypothesis tests');
  };
  try {
    return fn();
  } finally {
    Math.random = saved;
  }
}

describe('pure-core welchDof, welchttest, and ttest2 happy paths (#256, #265)', () => {
  test('matches all 5 verified #256 numerical checkpoints with unrounded fractional DoF', () => {
    const df = welchDof(ISSUE_256_A, ISSUE_256_B);
    const pWelchTwo = welchttest(ISSUE_256_A, ISSUE_256_B);
    const pTtest2Default = ttest2(ISSUE_256_A, ISSUE_256_B);
    const pPooledTwo = ttest2(ISSUE_256_A, ISSUE_256_B, 2, true);
    const pWelchOne = welchttest(ISSUE_256_A, ISSUE_256_B, 1);

    assertApproxEqual(df, ISSUE_256_DF, 1e-12);
    assert.notStrictEqual(df, Math.floor(df));
    assert.notStrictEqual(df, Math.round(df));
    assert.notStrictEqual(df, Math.ceil(df));
    assert.ok(
      df >= Math.min(ISSUE_256_A.length - 1, ISSUE_256_B.length - 1) &&
        df <= ISSUE_256_A.length + ISSUE_256_B.length - 2
    );

    assertApproxEqual(pWelchTwo, ISSUE_256_WELCH_TWO, 1e-12);
    assertApproxEqual(pTtest2Default, ISSUE_256_WELCH_TWO, 1e-12);
    assert.strictEqual(pTtest2Default, pWelchTwo);
    assertApproxEqual(pPooledTwo, ISSUE_256_POOLED_TWO, 1e-12);
    assertApproxEqual(pWelchOne, ISSUE_256_WELCH_ONE, 1e-12);
    assertApproxEqual(pWelchTwo, 2 * pWelchOne, 1e-15);

    // Explicit sides/equalVar variants
    assert.strictEqual(welchttest(ISSUE_256_A, ISSUE_256_B, 2), pWelchTwo);
    assert.strictEqual(welchttest(ISSUE_256_A, ISSUE_256_B, undefined), pWelchTwo);
    assert.strictEqual(ttest2(ISSUE_256_A, ISSUE_256_B, 2, false), pWelchTwo);
    assert.strictEqual(ttest2(ISSUE_256_A, ISSUE_256_B, 1, false), pWelchOne);
    assert.strictEqual(ttest2(ISSUE_256_A, ISSUE_256_B, 1), pWelchOne);
    assert.strictEqual(ttest2(ISSUE_256_A, ISSUE_256_B, undefined, true), pPooledTwo);
    assertApproxEqual(ttest2(ISSUE_256_A, ISSUE_256_B, 1, true), ISSUE_256_POOLED_TWO / 2, 1e-12);

    // Summary-statistics welchDof(s1, n1, s2, n2) matches array mode
    const s1 = stdev(ISSUE_256_A, true);
    const s2 = stdev(ISSUE_256_B, true);
    assertApproxEqual(
      welchDof(s1, ISSUE_256_A.length, s2, ISSUE_256_B.length),
      ISSUE_256_DF,
      1e-12
    );
  });

  test('satisfies symmetry, ANOVA parity, equal-size/variance agreement, shift and scale invariance', () => {
    // Argument order symmetry
    assertApproxEqual(welchDof(ISSUE_256_B, ISSUE_256_A), ISSUE_256_DF, 1e-12);
    assertApproxEqual(welchttest(ISSUE_256_B, ISSUE_256_A), ISSUE_256_WELCH_TWO, 1e-12);
    assertApproxEqual(welchttest(ISSUE_256_B, ISSUE_256_A, 1), ISSUE_256_WELCH_ONE, 1e-12);
    assertApproxEqual(ttest2(ISSUE_256_B, ISSUE_256_A, 2, true), ISSUE_256_POOLED_TWO, 1e-12);
    assertApproxEqual(
      welchDof(
        stdev(ISSUE_256_B, true),
        ISSUE_256_B.length,
        stdev(ISSUE_256_A, true),
        ISSUE_256_A.length
      ),
      ISSUE_256_DF,
      1e-12
    );

    // Two-sided pooled ttest2 matches two-group one-way anovaftest
    assertApproxEqual(
      ttest2(ISSUE_256_A, ISSUE_256_B, 2, true),
      anovaftest(ISSUE_256_A, ISSUE_256_B),
      1e-12
    );

    // Equal sizes and equal variances: Welch df = n1 + n2 - 2 and Welch p === pooled p
    const g1 = [1, 2, 3, 4, 5];
    const g2 = [3, 4, 5, 6, 7];
    assertApproxEqual(welchDof(g1, g2), 8, 1e-12);
    assertApproxEqual(welchttest(g1, g2), ttest2(g1, g2, 2, true), 1e-12);
    assertApproxEqual(welchttest(g1, g2, 1), ttest2(g1, g2, 1, true), 1e-12);

    // Shift invariance (+ 1e6)
    const shiftedA = ISSUE_256_A.map((v) => v + 1e6);
    const shiftedB = ISSUE_256_B.map((v) => v + 1e6);
    assertApproxEqual(welchDof(shiftedA, shiftedB), ISSUE_256_DF, 1e-12);
    assertApproxEqual(welchttest(shiftedA, shiftedB), ISSUE_256_WELCH_TWO, 1e-12);
    assertApproxEqual(ttest2(shiftedA, shiftedB, 2, true), ISSUE_256_POOLED_TWO, 1e-12);

    // CR1 regression: large Unix nanosecond timestamp offsets (x = 1.7e18) match zero-based equivalents
    const xPos = 1700000000000000000;
    const baseA = [0, 256];
    const baseB = [256, 512, 768];
    const expectedBaseDf = welchDof(baseA, baseB);
    const expectedBaseWelchTwo = welchttest(baseA, baseB);
    const expectedBaseWelchOne = welchttest(baseA, baseB, 1);
    const expectedBasePooledTwo = ttest2(baseA, baseB, 2, true);
    const expectedBasePooledOne = ttest2(baseA, baseB, 1, true);
    assertApproxEqual(expectedBaseDf, 49 / 17, 1e-12);
    assertApproxEqual(expectedBaseWelchTwo, 2 * studenttSf(3 * Math.sqrt(3 / 7), 49 / 17), 1e-12);
    assertApproxEqual(expectedBasePooledTwo, 2 * studenttSf(1.8, 3), 1e-12);

    for (const offset of [xPos, -xPos]) {
      const tsA = baseA.map((v) => offset + v);
      const tsB = baseB.map((v) => offset + v);
      assertApproxEqual(welchDof(tsA, tsB), expectedBaseDf, 1e-12, `offset ${offset} df`);
      assertApproxEqual(
        welchttest(tsA, tsB),
        expectedBaseWelchTwo,
        1e-12,
        `offset ${offset} welch 2-sided`
      );
      assertApproxEqual(
        welchttest(tsA, tsB, 1),
        expectedBaseWelchOne,
        1e-12,
        `offset ${offset} welch 1-sided`
      );
      assertApproxEqual(
        ttest2(tsA, tsB),
        expectedBaseWelchTwo,
        1e-12,
        `offset ${offset} ttest2 default`
      );
      assertApproxEqual(
        ttest2(tsA, tsB, 2, true),
        expectedBasePooledTwo,
        1e-12,
        `offset ${offset} pooled 2-sided`
      );
      assertApproxEqual(
        ttest2(tsA, tsB, 1, true),
        expectedBasePooledOne,
        1e-12,
        `offset ${offset} pooled 1-sided`
      );
    }

    // Large shared offset with one constant group and one varying group
    assert.strictEqual(welchDof([xPos, xPos], [xPos, xPos + 256, xPos + 512]), 2);
    assertApproxEqual(
      welchttest([xPos + 256, xPos + 256], [xPos, xPos + 256, xPos + 512]),
      1,
      1e-12
    );
    assertApproxEqual(
      ttest2([xPos + 256, xPos + 256], [xPos, xPos + 256, xPos + 512], 2, true),
      1,
      1e-12
    );

    // Scale invariance for arrays (1e100, 1e-100) without s^4 overflow/underflow
    for (const scale of [1e100, 1e-100]) {
      const scaledA = ISSUE_256_A.map((v) => v * scale);
      const scaledB = ISSUE_256_B.map((v) => v * scale);
      assertApproxEqual(welchDof(scaledA, scaledB), ISSUE_256_DF, 1e-12, `array scale ${scale}`);
      assertApproxEqual(
        welchttest(scaledA, scaledB),
        ISSUE_256_WELCH_TWO,
        1e-12,
        `welchttest scale ${scale}`
      );
      assertApproxEqual(
        ttest2(scaledA, scaledB, 2, true),
        ISSUE_256_POOLED_TWO,
        1e-12,
        `pooled ttest2 scale ${scale}`
      );
    }

    // CR2 regression: sub-underflow variance scales (1e-170 and subnormal 1e-320) match unit-scaled inputs
    const unitA = [0, 1];
    const unitB = [1, 2];
    const expectedUnitDf = welchDof(unitA, unitB);
    const expectedUnitWelchTwo = welchttest(unitA, unitB);
    const expectedUnitWelchOne = welchttest(unitA, unitB, 1);
    const expectedUnitPooledTwo = ttest2(unitA, unitB, 2, true);
    const expectedUnitPooledOne = ttest2(unitA, unitB, 1, true);
    assertApproxEqual(expectedUnitDf, 2, 1e-12);
    assertApproxEqual(expectedUnitWelchTwo, 1 - 1 / Math.SQRT2, 1e-12);
    assertApproxEqual(expectedUnitPooledTwo, 1 - 1 / Math.SQRT2, 1e-12);

    for (const tinyScale of [1e-170, 1e-260, 1e-320]) {
      const tinyA = unitA.map((v) => v * tinyScale);
      const tinyB = unitB.map((v) => v * tinyScale);
      assertApproxEqual(
        welchDof(tinyA, tinyB),
        expectedUnitDf,
        1e-12,
        `tiny scale ${tinyScale} df`
      );
      assertApproxEqual(
        welchttest(tinyA, tinyB),
        expectedUnitWelchTwo,
        1e-12,
        `tiny scale ${tinyScale} welch 2-sided`
      );
      assertApproxEqual(
        welchttest(tinyA, tinyB, 1),
        expectedUnitWelchOne,
        1e-12,
        `tiny scale ${tinyScale} welch 1-sided`
      );
      assertApproxEqual(
        ttest2(tinyA, tinyB),
        expectedUnitWelchTwo,
        1e-12,
        `tiny scale ${tinyScale} ttest2 default`
      );
      assertApproxEqual(
        ttest2(tinyA, tinyB, 2, true),
        expectedUnitPooledTwo,
        1e-12,
        `tiny scale ${tinyScale} pooled 2-sided`
      );
      assertApproxEqual(
        ttest2(tinyA, tinyB, 1, true),
        expectedUnitPooledOne,
        1e-12,
        `tiny scale ${tinyScale} pooled 1-sided`
      );
    }

    // Tiny non-zero offset + tiny underflowing spread and tiny varying vs constant
    assertApproxEqual(welchDof([1e-170, 2e-170], [2e-170, 3e-170]), 2, 1e-12);
    assertApproxEqual(welchttest([1e-170, 2e-170], [2e-170, 3e-170]), expectedUnitWelchTwo, 1e-12);
    assertApproxEqual(
      ttest2([1e-170, 2e-170], [2e-170, 3e-170], 2, true),
      expectedUnitPooledTwo,
      1e-12
    );
    assert.strictEqual(welchDof([1e-170, 1e-170], [0, 1e-170, 2e-170]), 2);
    assertApproxEqual(welchttest([1e-170, 1e-170], [0, 1e-170, 2e-170]), 1, 1e-12);

    // Scale invariance for summary-statistics welchDof across extreme std scales
    const s1 = stdev(ISSUE_256_A, true);
    const s2 = stdev(ISSUE_256_B, true);
    for (const scale of [1e200, 1e-200, 1e300, 1e-300]) {
      assertApproxEqual(
        welchDof(s1 * scale, ISSUE_256_A.length, s2 * scale, ISSUE_256_B.length),
        ISSUE_256_DF,
        1e-12,
        `summary scale ${scale}`
      );
    }
  });
});

describe('pure-core welchDof, welchttest, and ttest2 boundary conditions', () => {
  test('handles equal means, minimal n=2, single zero-variance, and both-zero-variance contracts', () => {
    // Equal means with positive unequal variances: [1, 3] (var=2, n=2) vs [0, 4] (var=8, n=2)
    // v1 = 1, v2 = 4 => df = 25 / (1 + 16) = 25 / 17
    assertApproxEqual(welchDof([1, 3], [0, 4]), 25 / 17, 1e-12);
    assert.strictEqual(welchttest([1, 3], [0, 4]), 1);
    assert.strictEqual(welchttest([1, 3], [0, 4], 1), 0.5);
    assert.strictEqual(ttest2([1, 3], [0, 4], 2, true), 1);
    assert.strictEqual(ttest2([1, 3], [0, 4], 1, true), 0.5);

    // Single zero-variance group (exact integer and IEEE-754 repeating decimal 0.1)
    const sample4 = [1, 2, 3, 4];
    assert.strictEqual(welchDof([5, 5, 5], sample4), 3);
    assert.strictEqual(welchDof(sample4, [5, 5, 5]), 3);
    assert.strictEqual(welchDof([0.1, 0.1, 0.1], sample4), 3);
    assert.strictEqual(welchDof(0, 3, 2, 4), 3);
    assert.strictEqual(welchDof(2, 4, 0, 3), 3);

    const pSingleZeroWelch = welchttest([5, 5, 5], sample4);
    const pSingleZeroPooled = ttest2([5, 5, 5], sample4, 2, true);
    assert.strictEqual(
      Number.isFinite(pSingleZeroWelch) && pSingleZeroWelch > 0 && pSingleZeroWelch < 1,
      true
    );
    assert.strictEqual(
      Number.isFinite(pSingleZeroPooled) && pSingleZeroPooled > 0 && pSingleZeroPooled < 1,
      true
    );

    // Repeating binary fraction constant array vs sample4 must yield exact df = 3 and finite p
    const pTenthWelch = welchttest([0.1, 0.1, 0.1], sample4);
    assert.strictEqual(Number.isFinite(pTenthWelch) && pTenthWelch > 0 && pTenthWelch < 1, true);

    // Both-zero-variance degenerate contract (binding: equal means -> 1, distinct means -> 0 for both sides)
    for (const [same1, same2, diff2] of [
      [
        [5, 5, 5],
        [5, 5],
        [6, 6],
      ],
      [
        [0.1, 0.1, 0.1],
        [0.1, 0.1, 0.1, 0.1],
        [0.2, 0.2, 0.2],
      ],
    ]) {
      assert.strictEqual(Number.isNaN(welchDof(same1, same2)), true);
      assert.strictEqual(Number.isNaN(welchDof(same1, diff2)), true);

      assert.strictEqual(welchttest(same1, same2, 2), 1);
      assert.strictEqual(welchttest(same1, same2, 1), 1);
      assert.strictEqual(ttest2(same1, same2, 2, true), 1);
      assert.strictEqual(ttest2(same1, same2, 1, true), 1);

      assert.strictEqual(welchttest(same1, diff2, 2), 0);
      assert.strictEqual(welchttest(same1, diff2, 1), 0);
      assert.strictEqual(ttest2(same1, diff2, 2, true), 0);
      assert.strictEqual(ttest2(same1, diff2, 1, true), 0);
    }

    // Near-overflow constant array vs finite-variance sample -> t = Infinity -> p = 0
    assert.strictEqual(welchttest([1e308, 1e308], [0, 1]), 0);
    assert.strictEqual(welchttest([1e308, 1e308], [0, 1], 1), 0);
    assert.strictEqual(ttest2([1e308, 1e308], [0, 1], 2, true), 0);
    assert.strictEqual(ttest2([1e308, 1e308], [0, 1], 1, true), 0);
  });

  test('preserves cancellation-free extreme |t| tails, input immutability, and zero Math.random usage', () => {
    // [0,1,2,3,4] vs [100,101,102,103,104]: mean diff = -100, var = 2.5, n = 5, se = 1, t = -100, df = 8
    const low = Object.freeze([0, 1, 2, 3, 4]);
    const high = Object.freeze([100, 101, 102, 103, 104]);
    const expectedTailOne = studenttSf(100, 8);
    const expectedTailTwo = 2 * expectedTailOne;

    withPoisonedMathRandom(() => {
      const pWelchTwo = welchttest(low, high);
      const pWelchOne = welchttest(low, high, 1);
      const pPooledTwo = ttest2(low, high, 2, true);
      const pPooledOne = ttest2(low, high, 1, true);

      assert.ok(
        pWelchTwo > 0 && pWelchTwo < 1e-10,
        `expected small positive tail, got ${pWelchTwo}`
      );
      assertRelativeEqual(pWelchTwo, expectedTailTwo, 1e-12);
      assertRelativeEqual(pWelchOne, expectedTailOne, 1e-12);
      assertRelativeEqual(pPooledTwo, expectedTailTwo, 1e-12);
      assertRelativeEqual(pPooledOne, expectedTailOne, 1e-12);

      // Frozen #256 arrays are never mutated
      const frozenA = Object.freeze([...ISSUE_256_A]);
      const frozenB = Object.freeze([...ISSUE_256_B]);
      assertApproxEqual(welchDof(frozenA, frozenB), ISSUE_256_DF, 1e-12);
      assertApproxEqual(welchttest(frozenA, frozenB), ISSUE_256_WELCH_TWO, 1e-12);
      assertApproxEqual(ttest2(frozenA, frozenB, 2, true), ISSUE_256_POOLED_TWO, 1e-12);
    });
  });
});

describe('pure-core welchDof, welchttest, and ttest2 error guards (NaN)', () => {
  test('returns NaN for short arrays, non-finite values, variance overflow, and invalid summary args', () => {
    const valid = [1, 2, 3];

    // Insufficient sample sizes
    for (const bad of [[], [1]]) {
      assert.strictEqual(Number.isNaN(welchDof(bad, valid)), true);
      assert.strictEqual(Number.isNaN(welchDof(valid, bad)), true);
      assert.strictEqual(Number.isNaN(welchttest(bad, valid)), true);
      assert.strictEqual(Number.isNaN(welchttest(valid, bad)), true);
      assert.strictEqual(Number.isNaN(ttest2(bad, valid)), true);
      assert.strictEqual(Number.isNaN(ttest2(valid, bad)), true);
      assert.strictEqual(Number.isNaN(ttest2(bad, valid, 2, true)), true);
      assert.strictEqual(Number.isNaN(ttest2(valid, bad, 2, true)), true);
    }

    // Non-finite elements and variance overflow
    const badVectors = [
      [1, NaN, 3],
      [1, Infinity, 3],
      [1, -Infinity, 3],
      [Infinity, Infinity],
      [-Infinity, Infinity],
      [1e308, -1e308],
      [0, 1e155],
    ];
    for (const bad of badVectors) {
      assert.strictEqual(Number.isNaN(welchDof(bad, valid)), true);
      assert.strictEqual(Number.isNaN(welchDof(valid, bad)), true);
      assert.strictEqual(Number.isNaN(welchttest(bad, valid)), true);
      assert.strictEqual(Number.isNaN(welchttest(valid, bad)), true);
      assert.strictEqual(Number.isNaN(ttest2(bad, valid, 2, true)), true);
      assert.strictEqual(Number.isNaN(ttest2(valid, bad, 2, true)), true);
    }

    // Invalid summary-statistics inputs for welchDof
    const invalidSummaryCases = [
      [-1, 5, 2, 5],
      [1, 5, -2, 5],
      [1, 1, 2, 5],
      [1, 5, 2, 1],
      [1, 1.99, 2, 5],
      [1, 5, 2, 0],
      [1, -3, 2, 5],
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
    for (const args of invalidSummaryCases) {
      assert.strictEqual(Number.isNaN(welchDof(...args)), true, `welchDof(${args.join(', ')})`);
    }

    // Wrong JS arities and mixed non-array args fail closed to NaN without throwing
    assert.strictEqual(Number.isNaN(welchDof()), true);
    assert.strictEqual(Number.isNaN(welchDof(1, 2)), true);
    assert.strictEqual(Number.isNaN(welchDof(1, 5, 2)), true);
    assert.strictEqual(Number.isNaN(welchDof([1, 2], 5)), true);
    assert.strictEqual(Number.isNaN(welchDof(5, [1, 2])), true);
  });
});
