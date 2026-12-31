import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { describe, test } from 'node:test';
import * as specialModule from '../../src/core/special.ts';
import {
  betacf,
  betafn,
  betaln,
  combination,
  combinationln,
  erf,
  erfc,
  erfcinv,
  factorial,
  factorialln,
  gammafn,
  gammaln,
  gammap,
  gammapinv,
  ibeta,
  ibetainv,
  loggam,
  lowRegGamma,
  permutation,
  uppRegGamma,
} from '../../src/core/special.ts';

const require = createRequire(import.meta.url);
const jStat = require('../fixtures/jstat-1.9.6.js');
const { assertApproxEqual, assertRelativeEqual } = require('../helpers.js');

const EXPECTED_EXPORTS = [
  'betacf',
  'betafn',
  'betaln',
  'combination',
  'combinationln',
  'erf',
  'erfc',
  'erfcinv',
  'factorial',
  'factorialln',
  'gammafn',
  'gammaln',
  'gammap',
  'gammapinv',
  'ibeta',
  'ibetainv',
  'loggam',
  'lowRegGamma',
  'permutation',
  'randg',
  'randn',
  'uppRegGamma',
];

function computeBt(x, a, b) {
  return Math.exp(gammaln(a + b) - gammaln(a) - gammaln(b) + a * Math.log(x) + b * Math.log(1 - x));
}

describe('src/core/special.ts module surface', () => {
  test('exports exactly the 22 pure special functions and hides private helpers and tables', () => {
    const exportedKeys = Object.keys(specialModule).sort();
    assert.deepEqual(exportedKeys, EXPECTED_EXPORTS);

    for (const key of exportedKeys) {
      assert.equal(typeof specialModule[key], 'function');
    }

    for (const hiddenName of [
      'isRng',
      'randnScalar',
      'randgScalar',
      'GAMMALN_COF',
      'LOGGAM_A',
      'GAMMAFN_P',
      'GAMMAFN_Q',
      'ERF_COF',
    ]) {
      assert.equal(Object.hasOwn(specialModule, hiddenName), false);
    }
  });
});

describe('gammaln and loggam', () => {
  test('match integer factorials ln((n - 1)!) and half-integer reference values', () => {
    assert.equal(Object.is(gammaln(1), 0), true);
    assertApproxEqual(gammaln(2), 0, 1e-12);
    assert.equal(Object.is(loggam(1), 0), true);
    assert.equal(Object.is(loggam(2), 0), true);

    const factorials = [1, 1, 2, 6, 24, 120, 720, 5040, 40320, 362880];
    for (let n = 3; n <= factorials.length; n += 1) {
      const expected = Math.log(factorials[n - 1]);
      assertApproxEqual(gammaln(n), expected, 1e-11, `gammaln(${n})`);
      assertApproxEqual(loggam(n), expected, 1e-11, `loggam(${n})`);
    }

    const sqrtPi = Math.sqrt(Math.PI);
    for (const [x, gammaVal] of [
      [0.5, sqrtPi],
      [1.5, 0.5 * sqrtPi],
      [2.5, 0.75 * sqrtPi],
    ]) {
      const expected = Math.log(gammaVal);
      assertApproxEqual(gammaln(x), expected, 1e-11, `gammaln(${x})`);
      assertApproxEqual(loggam(x), expected, 1e-11, `loggam(${x})`);
    }
  });

  test('satisfy f(x + 1) = f(x) + ln(x) and agree across shift and asymptotic branches', () => {
    for (const x of [0.25, 0.5, 1, 2.5, 6.5, 7, 7.5, 10, 50, 100]) {
      assertApproxEqual(gammaln(x + 1), gammaln(x) + Math.log(x), 1e-11, `gammaln rec ${x}`);
      assertApproxEqual(loggam(x + 1), loggam(x) + Math.log(x), 1e-11, `loggam rec ${x}`);
    }

    for (const x of [1e-16, 1e-12, 0.25, 0.5, 1, 1.5, 2, 2.5, 5, 7, 7.5, 10]) {
      assertApproxEqual(gammaln(x), loggam(x), 1e-10, `gammaln vs loggam at ${x}`);
    }
    for (const x of [25, 50, 100]) {
      assertRelativeEqual(gammaln(x), loggam(x), 1e-11, `gammaln vs loggam at ${x}`);
    }

    assert.equal(Number.isNaN(loggam(-Infinity)), true);
    assert.equal(Number.isNaN(loggam(NaN)), true);
    assert.equal(Number.isNaN(loggam(Infinity)), true);
  });
});

describe('gammafn', () => {
  test('matches Mathematica references, exact integers, and half-integers', () => {
    assertApproxEqual(gammafn(0.00001), 99999.422794, 1e-6);
    assertApproxEqual(gammafn(0.2), 4.590843, 1e-6);

    const factorials = [1, 1, 2, 6, 24, 120, 720, 5040, 40320, 362880];
    for (let n = 1; n <= factorials.length; n += 1) {
      assert.equal(gammafn(n), factorials[n - 1], `gammafn(${n})`);
    }

    const sqrtPi = Math.sqrt(Math.PI);
    assertApproxEqual(gammafn(0.5), sqrtPi, 1e-7);
    assertApproxEqual(gammafn(1.5), 0.5 * sqrtPi, 1e-7);
    assertApproxEqual(gammafn(2.5), 0.75 * sqrtPi, 1e-7);
    assertApproxEqual(gammafn(-0.5), -2 * sqrtPi, 1e-7);
    assertApproxEqual(gammafn(-1.5), (4 / 3) * sqrtPi, 1e-7);
  });

  test('satisfies Gamma(x + 1) = x * Gamma(x) and overflow/reflection boundaries', () => {
    for (const x of [0.25, 0.5, 1.3, 4.7, 10.5]) {
      assertRelativeEqual(gammafn(x + 1), x * gammafn(x), 1e-12, `positive rec ${x}`);
    }
    for (const x of [-0.5, -1.5, -2.3, -1e-16, -171.5]) {
      assertRelativeEqual(gammafn(x + 1), x * gammafn(x), 1e-7, `negative rec ${x}`);
    }
    assert.equal(gammafn(-1e-16) < 0, true);
    assert.equal(gammafn(-171.5) > 0, true);
    assertRelativeEqual(gammafn(-171.5), gammafn(-170.5) / -171.5, 1e-7);

    assert.equal(Number.isFinite(gammafn(171.6)), true);
    assert.equal(gammafn(171.6) > 0, true);
    assert.equal(Number.isFinite(gammafn(171.6243769536075)), true);
    assert.equal(gammafn(171.6243769536076), Infinity);
    assert.equal(gammafn(172), Infinity);
    // Exact pole/near-pole behavior (v2 fixes #130 and removes 1.x's -3.6e-16 Infinity hack):
    assert.equal(gammafn(0), Infinity);
    assert.equal(gammafn(-0), -Infinity);
    assert.equal(Number.isNaN(gammafn(-1)), true);
    assert.equal(Number.isNaN(gammafn(-2)), true);
    assertRelativeEqual(gammafn(-3.6e-16), -1 / 3.6e-16, 1e-12);
  });
});

describe('lowRegGamma, gammap, and gammapinv', () => {
  test('lowRegGamma and gammap match references and closed forms across branches', () => {
    assertApproxEqual(lowRegGamma(5, 5), 0.5595067, 1e-6);
    assertApproxEqual(lowRegGamma(4, 5), 0.7349741, 1e-6);
    assertApproxEqual(lowRegGamma(11, 10), 0.4169602, 1e-6);

    assertApproxEqual(gammap(5, 5), 13.4281611, 1e-6);
    assertApproxEqual(gammap(5, 4), 8.90791355, 1e-6);
    assertApproxEqual(gammap(5, 7), 19.8482014, 1e-6);

    for (const x of [0.5, 1, 1.99, 2, 2.01, 5, 10]) {
      assertApproxEqual(lowRegGamma(1, x), 1 - Math.exp(-x), 1e-10, `P(1, ${x})`);
    }
    for (const x of [0.5, 2, 3, 5, 10]) {
      assertApproxEqual(lowRegGamma(2, x), 1 - (1 + x) * Math.exp(-x), 1e-10, `P(2, ${x})`);
    }
    for (const x of [0.25, 1, 1.5, 2, 4]) {
      assertApproxEqual(lowRegGamma(0.5, x), erf(Math.sqrt(x)), 1e-10, `P(0.5, ${x})`);
    }

    const delta = 1e-6;
    for (const a of [0.5, 1, 2, 5, 10]) {
      const below = lowRegGamma(a, a + 1 - delta);
      const atBoundary = lowRegGamma(a, a + 1);
      const above = lowRegGamma(a, a + 1 + delta);
      assert.equal(below < atBoundary && atBoundary < above, true, `monotonic at a=${a}`);
      assert.equal(Math.abs(atBoundary - below) < 1e-5, true, `continuous at a=${a}`);
    }

    for (const [a, x] of [
      [0.5, 1],
      [1.5, 2],
      [4, 5],
      [5, 7],
    ]) {
      assertApproxEqual(gammap(a, x), lowRegGamma(a, x) * gammafn(a), 1e-10, `gammap(${a}, ${x})`);
    }
  });

  test('lowRegGamma and gammap enforce zero and out-of-domain boundaries', () => {
    for (const a of [0.5, 1, 2, 172]) {
      assert.equal(Object.is(lowRegGamma(a, 0), 0), true, `lowRegGamma(${a}, 0)`);
      assert.equal(Object.is(gammap(a, 0), 0), true, `gammap(${a}, 0)`);
    }

    const overflowGammaVal = gammap(172, 1);
    let expectedSeries = 0;
    let term = Math.exp(-1) / 172;
    for (let k = 0; k < 8; k += 1) {
      expectedSeries += term;
      term /= 173 + k;
    }
    assert.equal(Number.isFinite(overflowGammaVal), true);
    assert.equal(overflowGammaVal > Math.exp(-1) / 172 && overflowGammaVal < 1 / 172, true);
    assertRelativeEqual(overflowGammaVal, expectedSeries, 1e-13);

    for (const [a, x] of [
      [2, -1],
      [172, -1],
      [0.5, -0.01],
      [0, 1],
      [-1, 1],
      [0, 0],
      [-2, -1],
      [NaN, 0],
      [Infinity, 0],
      [Infinity, 1],
    ]) {
      assert.equal(Number.isNaN(lowRegGamma(a, x)), true, `lowRegGamma(${a}, ${x})`);
      assert.equal(Number.isNaN(gammap(a, x)), true, `gammap(${a}, ${x})`);
    }
  });

  test('gammapinv clamps boundary probabilities and inverts lowRegGamma across regimes', () => {
    assert.equal(gammapinv(0, 2), 0);
    assert.equal(gammapinv(-0.1, 2), 0);
    assert.equal(gammapinv(0.0001, 0.01), 0);
    assert.equal(gammapinv(1, 0.5), 100);
    assert.equal(gammapinv(1, 2), 2 + 100 * Math.sqrt(2));
    assert.equal(gammapinv(1.5, 5), 5 + 100 * Math.sqrt(5));

    const probs = [0.01, 0.1, 0.25, 0.5, 0.75, 0.9, 0.99];
    for (const a of [0.25, 0.5, 1, 2.5, 5, 20]) {
      for (const p of probs) {
        const x = gammapinv(p, a);
        assert.equal(Number.isFinite(x) && x > 0, true, `gammapinv(${p}, ${a}) > 0`);
        assertApproxEqual(lowRegGamma(a, x), p, 1e-7, `lowRegGamma(${a}, gammapinv(${p}, ${a}))`);
      }
    }

    for (const p of probs) {
      assertApproxEqual(gammapinv(p, 1), -Math.log(1 - p), 1e-7, `gammapinv(${p}, 1)`);
    }
  });
});

describe('uppRegGamma', () => {
  test('matches #182 extreme upper-tail checkpoint, closed forms, and lowRegGamma complementarity', () => {
    assertRelativeEqual(
      uppRegGamma(2, 161.1336015828745 / 2),
      8.352114133839945e-34,
      1e-13,
      'Q(2, 161.1336015828745 / 2)'
    );

    for (const x of [0.5, 1, 1.99, 2, 2.01, 5, 10]) {
      assertApproxEqual(uppRegGamma(1, x), Math.exp(-x), 1e-12, `Q(1, ${x})`);
    }
    for (const x of [0.5, 2, 3, 5, 10]) {
      assertApproxEqual(uppRegGamma(2, x), (1 + x) * Math.exp(-x), 1e-12, `Q(2, ${x})`);
    }
    for (const x of [0.25, 1, 1.5, 2, 4]) {
      assertApproxEqual(uppRegGamma(0.5, x), erfc(Math.sqrt(x)), 1e-10, `Q(0.5, ${x})`);
    }

    for (const a of [0.5, 1, 2, 5, 10]) {
      for (const x of [0.25, a, a + 1, a + 5]) {
        assertApproxEqual(
          lowRegGamma(a, x) + uppRegGamma(a, x),
          1,
          1e-12,
          `P(${a}, ${x}) + Q(${a}, ${x})`
        );
      }
    }
  });

  test('enforces zero, infinity, and out-of-domain NaN boundaries', () => {
    for (const a of [0.5, 1, 2, 172]) {
      assert.equal(Object.is(uppRegGamma(a, 0), 1), true, `uppRegGamma(${a}, 0)`);
      assert.equal(Object.is(uppRegGamma(a, Infinity), 0), true, `uppRegGamma(${a}, Infinity)`);
    }

    for (const [a, x] of [
      [2, -1],
      [172, -1],
      [0.5, -0.01],
      [0, 1],
      [-1, 1],
      [0, 0],
      [-2, -1],
      [NaN, 0],
      [NaN, 1],
      [1, NaN],
      [Infinity, 0],
      [Infinity, 1],
      [Infinity, Infinity],
      [-Infinity, 1],
      [1, -Infinity],
    ]) {
      assert.equal(Number.isNaN(uppRegGamma(a, x)), true, `uppRegGamma(${a}, ${x})`);
    }
  });
});

describe('combinatorics: factorial, factorialln, combination, combinationln, permutation', () => {
  test('compute exact values, half-integer factorial, overflows, and negative NaN guards', () => {
    let expected = 1;
    for (let n = 0; n <= 15; n += 1) {
      if (n > 0) {
        expected *= n;
      }
      assert.equal(factorial(n), expected, `factorial(${n})`);
    }
    assertApproxEqual(factorial(0.5), Math.sqrt(Math.PI) / 2, 1e-7);

    assert.equal(Object.is(factorialln(0), 0), true);
    assertApproxEqual(factorialln(1), 0, 1e-12);
    for (const n of [2, 5, 10, 20]) {
      assertRelativeEqual(factorialln(n), Math.log(factorial(n)), 1e-11, `factorialln(${n})`);
    }

    assert.equal(Number.isFinite(factorial(170)), true);
    assert.equal(factorial(171), Infinity);
    assert.equal(Number.isFinite(factorialln(171)), true);
    assertApproxEqual(factorialln(171), gammaln(172), 1e-12);

    for (const n of [-5, -1, -0.5]) {
      assert.equal(Number.isNaN(factorial(n)), true, `factorial(${n})`);
      assert.equal(Number.isNaN(factorialln(n)), true, `factorialln(${n})`);
    }
  });

  test('combination, combinationln, and permutation cover direct, log, and NaN regimes', () => {
    assert.equal(combination(5, 2), 10);
    assert.equal(combination(10, 0), 1);
    assert.equal(combination(10, 10), 1);
    assertApproxEqual(combination(170, 2), 14365, 1e-9);
    assertApproxEqual(combination(12, 4), combination(12, 8), 1e-10);

    assertRelativeEqual(combination(171, 2), 14535, 1e-10);
    assertRelativeEqual(combination(200, 3), 1313400, 1e-10);
    assertRelativeEqual(combination(200, 198), 19900, 1e-10);
    assertApproxEqual(combinationln(200, 30), combinationln(200, 170), 1e-10);

    assert.equal(combination(1100, 550), Infinity);
    const largeLn = combinationln(1100, 550);
    assert.equal(Number.isFinite(largeLn), true);
    assertRelativeEqual(largeLn, 758.7343472610455, 1e-12);

    for (const [n, m] of [
      [5, 6],
      [-1, 2],
      [5, -1],
      [100, 171],
    ]) {
      assert.equal(Number.isNaN(combination(n, m)), true, `combination(${n}, ${m})`);
      assert.equal(Number.isNaN(combinationln(n, m)), true, `combinationln(${n}, ${m})`);
    }

    assert.equal(permutation(5, 0), 1);
    assert.equal(permutation(5, 2), 20);
    assert.equal(permutation(5, 5), 120);
    assert.equal(permutation(171, 1), 171);
    assert.equal(permutation(172, 2), 29412);
    assert.equal(permutation(172, 0), 1);
    assert.equal(permutation(1000, 1000), Infinity);
    for (const [n, m] of [
      [8, 3],
      [10, 4],
    ]) {
      assertApproxEqual(permutation(n, m), combination(n, m) * factorial(m), 1e-9);
    }
    assert.equal(Number.isNaN(permutation(5, 6)), true);
    assert.equal(Number.isNaN(permutation(172, 173)), true);
    assert.equal(Number.isNaN(permutation(-1, 2)), true);
  });
});

describe('beta family: betafn, betaln, betacf, ibeta, ibetainv', () => {
  test('betafn and betaln satisfy references, symmetry, log branch, and guards', () => {
    assert.equal(betafn(1, 1), 1);
    assertApproxEqual(betafn(2, 3), 1 / 12, 1e-12);
    assertApproxEqual(betafn(0.5, 0.5), Math.PI, 1e-7);

    for (const [x, y] of [
      [2, 5],
      [0.5, 3.5],
      [85, 86],
    ]) {
      assertApproxEqual(betafn(x, y), betafn(y, x), 1e-11, `betafn sym (${x}, ${y})`);
      assertApproxEqual(betaln(x, y), betaln(y, x), 1e-11, `betaln sym (${x}, ${y})`);
    }

    for (const [x, y] of [
      [0, 1],
      [1, 0],
      [0, 0],
      [-1, 2],
      [2, -1],
    ]) {
      assert.strictEqual(betafn(x, y), undefined, `betafn(${x}, ${y})`);
    }
    assert.equal(Number.isNaN(betafn(NaN, 2)), true);

    assertRelativeEqual(betafn(170, 2), 1 / (170 * 171), 1e-10);
    assertRelativeEqual(betafn(100, 100), Math.exp(betaln(100, 100)), 1e-12);
    assert.equal(betafn(1000, 1000), 0);
    const largeBetaln = betaln(1000, 1000);
    assert.equal(Number.isFinite(largeBetaln) && largeBetaln < 0, true);
  });

  test('betacf, ibeta, and ibetainv satisfy identities, symmetries, clamps, and inverses', () => {
    assert.equal(betacf(0, 2, 3), 1);
    for (const [x, a] of [
      [0.1, 2],
      [0.25, 3],
      [0.5, 5],
    ]) {
      assertApproxEqual(betacf(x, a, 1), 1 / (1 - x), 1e-6, `betacf(${x}, ${a}, 1)`);
    }

    for (const [x, a, b] of [
      [0.2, 2, 3],
      [0.25, 0.5, 2.5],
      [0.1, 2, 5],
    ]) {
      assertApproxEqual((computeBt(x, a, b) * betacf(x, a, b)) / a, ibeta(x, a, b), 1e-6);
    }
    for (const [x, a, b] of [
      [0.8, 2, 3],
      [0.7, 5, 2],
      [0.9, 5, 2],
    ]) {
      assertApproxEqual(1 - (computeBt(x, a, b) * betacf(1 - x, b, a)) / b, ibeta(x, a, b), 1e-6);
    }

    assert.strictEqual(ibeta(-0.1, 2, 3), false);
    assert.strictEqual(ibeta(1.1, 2, 3), false);
    assert.equal(ibeta(0, 2, 3), 0);
    assert.equal(ibeta(1, 2, 3), 1);
    assert.equal(Number.isNaN(ibeta(NaN, 2, 3)), true);
    assert.equal(Number.isNaN(ibeta(0, NaN, 3)), true);

    for (const [x, a, b] of [
      [0.3, 2, 5],
      [0.7, 5, 2],
      [0.25, 0.5, 2.5],
    ]) {
      assertApproxEqual(ibeta(x, a, b) + ibeta(1 - x, b, a), 1, 1e-6, `ibeta sym (${x},${a},${b})`);
    }
    assertApproxEqual(ibeta(0.5, 1, 1), 0.5, 1e-6);
    assertApproxEqual(ibeta(0.2, 3, 1), Math.pow(0.2, 3), 1e-6);
    assertApproxEqual(ibeta(0.8, 1, 4), 1 - Math.pow(0.2, 4), 1e-6);
    assertApproxEqual(ibeta(0.25, 0.5, 0.5), (2 / Math.PI) * Math.asin(Math.sqrt(0.25)), 1e-6);

    for (const [x, a, b] of [
      [0.5, 2, 4],
      [0.5, 7, 10],
      [1, 8, 2],
      [0.8, 7, 7],
    ]) {
      const cfVal = betacf(x, a, b);
      assert.equal(Number.isFinite(cfVal), true, `betacf(${x}, ${a}, ${b}) finite`);
      assertRelativeEqual(cfVal, jStat.betacf(x, a, b), 1e-6, `betacf(${x}, ${a}, ${b})`);
    }

    assert.equal(ibeta(0.5, 10000000, 10000000), 0.5);
    const largeBelow = ibeta(0.49999, 1000000, 1000000);
    const largeMid = ibeta(0.5, 1000000, 1000000);
    const largeAbove = ibeta(0.50001, 1000000, 1000000);
    assert.equal(largeBelow < largeMid && largeMid < largeAbove, true);
    assertApproxEqual(largeBelow + largeAbove, 1, 1e-10);
    const largeMedian = ibetainv(0.5, 1000000, 1000000);
    assertApproxEqual(largeMedian, 0.5, 1e-7);
    assertApproxEqual(ibeta(largeMedian, 1000000, 1000000), 0.5, 1e-6);

    assert.equal(ibetainv(0, 2, 3), 0);
    assert.equal(ibetainv(-0.1, 2, 3), 0);
    assert.equal(ibetainv(0.0001, 0.01, 0.25), 0);
    assert.equal(ibetainv(0.99, 0.25, 0.1), 1);
    assert.equal(ibetainv(1, 2, 3), 1);
    assert.equal(ibetainv(1.2, 2, 3), 1);

    const probs = [0.01, 0.1, 0.25, 0.5, 0.75, 0.9, 0.99];
    for (const [a, b] of [
      [0.5, 0.5],
      [0.5, 2],
      [2, 0.5],
      [1, 1],
      [2, 3],
      [5, 2],
      [10, 10],
    ]) {
      for (const p of probs) {
        const x = ibetainv(p, a, b);
        assert.equal(x >= 0 && x <= 1, true, `ibetainv(${p}, ${a}, ${b}) in [0, 1]`);
        assertApproxEqual(ibeta(x, a, b), p, 1e-6, `ibeta(ibetainv(${p}, ${a}, ${b}))`);
      }
    }
  });
});

describe('error functions: erf, erfc, erfcinv', () => {
  test('satisfy oddness, complementarity, references, clamps, and inverses', () => {
    for (const x of [0, 0.25, 0.5, 1, 2, 3]) {
      assertApproxEqual(erf(-x), -erf(x), 1e-12, `erf oddness at ${x}`);
    }
    assertApproxEqual(erf(0), 0, 1e-12);
    assertApproxEqual(erf(0.5), 0.5204998778130465, 1e-12);
    assertApproxEqual(erf(1), 0.8427007929497149, 1e-12);
    assertApproxEqual(erf(2), 0.9953222650189527, 1e-12);
    assert.equal(erf(Infinity), 1);
    assert.equal(erf(-Infinity), -1);

    for (const x of [-3, -2, -1, -0.5, 0, 0.5, 1, 2, 3]) {
      assertApproxEqual(erf(x) + erfc(x), 1, 1e-12, `erf + erfc at ${x}`);
    }
    assertApproxEqual(erfc(0), 1, 1e-12);
    assertApproxEqual(erfc(1), 0.15729920705028513, 1e-12);
    assertApproxEqual(erfc(-1), 1.842700792949715, 1e-12);

    assert.equal(erfcinv(0), 100);
    assert.equal(erfcinv(-0.5), 100);
    assert.equal(erfcinv(2), -100);
    assert.equal(erfcinv(2.5), -100);

    for (const p of [1e-6, 0.001, 0.01, 0.1, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.9, 1.999]) {
      assertApproxEqual(erfc(erfcinv(p)), p, 1e-8, `erfc(erfcinv(${p}))`);
    }
    for (const x of [-2, -1, -0.5, 0, 0.5, 1, 2]) {
      assertApproxEqual(erfcinv(erfc(x)), x, 1e-7, `erfcinv(erfc(${x}))`);
    }
    assertApproxEqual(erfcinv(1), 0, 1e-12);
    for (const p of [0.01, 0.25, 0.5, 0.75]) {
      assertApproxEqual(erfcinv(2 - p), -erfcinv(p), 1e-12, `erfcinv sym at ${p}`);
    }
  });
});

describe('differential oracle parity against 1.x dist/jstat.js', () => {
  test('all 19 pure special math functions match 1.x dist/jstat.js on boundaries and within 1.x precision', () => {
    const assertOracleParity = (actual, expected, label) => {
      if (
        typeof actual !== 'number' ||
        typeof expected !== 'number' ||
        Number.isNaN(actual) ||
        Number.isNaN(expected) ||
        !Number.isFinite(actual) ||
        !Number.isFinite(expected) ||
        expected === 0
      ) {
        assert.equal(Object.is(actual, expected), true, label);
        return;
      }
      if (Math.abs(expected) < 1e-12) {
        assertApproxEqual(actual, expected, 1e-12, label);
        return;
      }
      assertRelativeEqual(actual, expected, 1e-6, label);
    };

    const checks = [
      ['gammaln', gammaln, [0.25, 0.5, 1, 2, 7, 10, 50, 100]],
      ['loggam', loggam, [0.25, 0.5, 1, 2, 5, 7, 7.5, 10, 50, 100]],
      ['gammafn', gammafn, [-1.5, -0.5, 0.2, 0.5, 1, 5, 10, 171.6, 171.6243769536076]],
      ['factorial', factorial, [-1, 0, 0.5, 1, 5, 15, 170, 171]],
      ['factorialln', factorialln, [-1, 0, 1, 5, 20, 171]],
      ['erf', erf, [-Infinity, -3, -1, 0, 0.5, 1, 2, Infinity]],
      ['erfc', erfc, [-2, -1, 0, 0.5, 1, 2]],
      ['erfcinv', erfcinv, [-0.5, 0, 0.01, 0.5, 1, 1.5, 2, 2.5]],
    ];

    for (const [name, coreFn, inputs] of checks) {
      for (const x of inputs) {
        assertOracleParity(coreFn(x), jStat[name](x), `${name}(${x})`);
      }
    }

    const binaryChecks = [
      [
        'gammap',
        gammap,
        [
          [2, 0],
          [2, -1],
          [0, 1],
          [5, 4],
          [5, 5],
          [5, 7],
        ],
      ],
      [
        'lowRegGamma',
        lowRegGamma,
        [
          [2, 0],
          [2, -1],
          [0, 1],
          [0.5, 1.5],
          [1, 2],
          [5, 5],
          [4, 5],
        ],
      ],
      [
        'gammapinv',
        gammapinv,
        [
          [0, 2],
          [1, 2],
          [0.25, 0.5],
          [0.5, 1],
          [0.9, 5],
        ],
      ],
      [
        'combination',
        combination,
        [
          [5, 2],
          [10, 0],
          [5, 6],
          [170, 2],
          [171, 2],
          [200, 3],
          [1100, 550],
        ],
      ],
      [
        'combinationln',
        combinationln,
        [
          [5, 2],
          [5, 6],
          [200, 30],
          [1100, 550],
        ],
      ],
      [
        'permutation',
        permutation,
        [
          [5, 0],
          [5, 2],
          [5, 5],
          [5, 6],
          [-1, 2],
        ],
      ],
      [
        'betafn',
        betafn,
        [
          [0, 1],
          [-1, 2],
          [1, 1],
          [2, 3],
          [0.5, 0.5],
          [85, 86],
          [100, 100],
          [1000, 1000],
        ],
      ],
      [
        'betaln',
        betaln,
        [
          [1, 1],
          [2, 3],
          [0.5, 2.5],
          [85, 86],
          [1000, 1000],
        ],
      ],
    ];

    for (const [name, coreFn, pairs] of binaryChecks) {
      for (const [a, b] of pairs) {
        assertOracleParity(coreFn(a, b), jStat[name](a, b), `${name}(${a}, ${b})`);
      }
    }

    const ternaryChecks = [
      [
        'betacf',
        betacf,
        [
          [0, 2, 3],
          [0.2, 2, 3],
          [0.8, 2, 3],
          [0.25, 0.5, 2.5],
          [0.5, 2, 4],
          [0.5, 7, 10],
          [1, 8, 2],
          [0.8, 7, 7],
        ],
      ],
      [
        'ibeta',
        ibeta,
        [
          [-0.1, 2, 3],
          [1.1, 2, 3],
          [0, 2, 3],
          [1, 2, 3],
          [0.3, 2, 5],
          [0.7, 5, 2],
        ],
      ],
      [
        'ibetainv',
        ibetainv,
        [
          [0, 2, 3],
          [1, 2, 3],
          [0.25, 0.5, 2],
          [0.5, 2, 3],
          [0.9, 5, 2],
        ],
      ],
    ];

    for (const [name, coreFn, triples] of ternaryChecks) {
      for (const [a, b, c] of triples) {
        assertOracleParity(coreFn(a, b, c), jStat[name](a, b, c), `${name}(${a}, ${b}, ${c})`);
      }
    }
  });
});
