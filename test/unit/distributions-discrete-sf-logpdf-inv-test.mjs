import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { after, describe, test } from 'node:test';
import { binomial, hypgeom, negbin, poisson } from '../../src/core/distributions/discrete.ts';

const require = createRequire(import.meta.url);
const { assertApproxEqual, assertRelativeEqual } = require('../helpers.js');

const ORIG_MATH_RANDOM = Math.random;

after(() => {
  assert.strictEqual(Math.random, ORIG_MATH_RANDOM, 'Math.random must remain restored');
});

function withPoisonedMathRandom(fn) {
  const saved = Math.random;
  Math.random = () => {
    throw new Error('Math.random must not be called by deterministic discrete methods');
  };
  try {
    return fn();
  } finally {
    Math.random = saved;
  }
}

describe('binomial pure core sf, logpdf, and inv', () => {
  test('sf satisfies complement identity, small upper tails, boundary closed forms, and invalid guards', () => {
    withPoisonedMathRandom(() => {
      for (const [n, p] of [
        [5, 0.5],
        [10, 0.3],
        [25, 0.7],
      ]) {
        for (let k = 0; k <= n; k += 1) {
          assertApproxEqual(
            binomial.sf(k, n, p) + binomial.cdf(k, n, p),
            1,
            1e-9,
            `binomial(${n}, ${p}) sf + cdf at k=${k}`
          );
        }
      }

      // Extreme upper tail where 1 - cdf cancels to 0
      assertRelativeEqual(binomial.sf(99, 100, 0.5), Math.pow(0.5, 100), 1e-12);
      let tailSum80 = 0;
      for (let k = 81; k <= 100; k += 1) {
        tailSum80 += binomial.pdf(k, 100, 0.5);
      }
      assertRelativeEqual(binomial.sf(80, 100, 0.5), tailSum80, 1e-12);

      // Closed-form boundary indices avoiding large-shape gammaln cancellation
      assertRelativeEqual(binomial.sf(0, 1e15, 1e-15), -Math.expm1(-1), 1e-12);
      const pNearOne = 1 - 1e-15;
      assertRelativeEqual(
        binomial.sf(1e15 - 1, 1e15, pNearOne),
        Math.exp(1e15 * Math.log1p(pNearOne - 1)),
        1e-12
      );
      assertRelativeEqual(binomial.sf(2 ** 50 - 1, 2 ** 50, 1 - 2 ** -50), Math.exp(-1), 1e-12);

      // Tiny p where Poisson(lambda = n * p = 1e-5) gives P(X > 1) = lam^2/2 - lam^3/3 + lam^4/8 - ...
      const lam = 1e-5;
      const expectedTinyP = lam * lam * (0.5 - lam * (1 / 3 - lam / 8));
      assertRelativeEqual(binomial.sf(1, 1e15, 1e-20), expectedTinyP, 1e-12);

      // Boundaries and flooring
      assert.strictEqual(binomial.sf(-0.5, 5, 0.4), 1);
      assert.strictEqual(binomial.sf(-Infinity, 5, 0.4), 1);
      assert.strictEqual(binomial.sf(5, 5, 0.4), 0);
      assert.strictEqual(binomial.sf(Infinity, 10, 0.5), 0);
      assert.strictEqual(binomial.sf(0, 5, 0), 0);
      assert.strictEqual(binomial.sf(4, 5, 1), 1);
      assert.strictEqual(binomial.sf(5, 5, 1), 0);
      assert.strictEqual(binomial.sf(0, 1, 0.3), 0.3);
      assert.strictEqual(binomial.sf(2.7, 5, 0.4), binomial.sf(2, 5, 0.4));

      // Invalid parameters
      for (const args of [
        [2, 5, -0.1],
        [2, 5, 1.1],
        [2, 0, 0.5],
        [2, -1, 0.5],
        [2, Infinity, 0.5],
        [NaN, 5, 0.5],
        [2, NaN, 0.5],
        [2, 5, NaN],
      ]) {
        assert.strictEqual(Number.isNaN(binomial.sf(...args)), true, `binomial.sf(${args})`);
      }
    });
  });

  test('logpdf matches large-n checkpoint, degenerate n=0/p=0/p=1, out-of-support, and invalid NaN', () => {
    withPoisonedMathRandom(() => {
      for (const [k, n, p] of [
        [0, 5, 0.5],
        [3, 10, 0.3],
        [10, 25, 0.5],
        [1000, 2000, 0.5],
      ]) {
        assertApproxEqual(
          Math.exp(binomial.logpdf(k, n, p)),
          binomial.pdf(k, n, p),
          1e-10,
          `exp(binomial.logpdf(${k}, ${n}, ${p}))`
        );
      }

      // MEM-01447F05ED8C verified checkpoint
      assertApproxEqual(binomial.logpdf(5000, 10000, 0.5), -4.830986538647267, 1e-10);

      // CR3 large rare-event 1-success closed form (must be negative, ~ -1)
      const binomOneSuccess = binomial.logpdf(1, 1e15, 1e-15);
      assert.strictEqual(binomOneSuccess < 0, true, 'binomial.logpdf(1, 1e15, 1e-15) must be < 0');
      assertApproxEqual(
        binomOneSuccess,
        Math.log(1e15 * 1e-15) + (1e15 - 1) * Math.log1p(-1e-15),
        1e-12
      );

      // Valid zero-size and degenerate supports
      assert.strictEqual(binomial.logpdf(0, 0, 0.5), 0);
      assert.strictEqual(binomial.logpdf(0, 0, 0), 0);
      assert.strictEqual(binomial.logpdf(0, 0, 1), 0);
      assert.strictEqual(binomial.logpdf(0, 5, 0), 0);
      assert.strictEqual(binomial.logpdf(1, 5, 0), -Infinity);
      assert.strictEqual(binomial.logpdf(5, 5, 1), 0);
      assert.strictEqual(binomial.logpdf(4, 5, 1), -Infinity);
      assertApproxEqual(binomial.logpdf(5, 5, 0.99999999), 5 * Math.log1p(-1e-8), 1e-15);

      // Out-of-support or non-integer -> -Infinity
      for (const args of [
        [-1, 5, 0.5],
        [6, 5, 0.5],
        [1.5, 5, 0.5],
        [2, 5.5, 0.5],
        [Infinity, 5, 0.5],
        [0, Infinity, 0.5],
      ]) {
        assert.strictEqual(binomial.logpdf(...args), -Infinity, `binomial.logpdf(${args})`);
      }

      // Invalid parameters -> NaN
      for (const args of [
        [2, 5, -0.1],
        [2, 5, 1.1],
        [2, -1, 0.5],
        [NaN, 5, 0.5],
        [2, NaN, 0.5],
        [2, 5, NaN],
      ]) {
        assert.strictEqual(
          Number.isNaN(binomial.logpdf(...args)),
          true,
          `binomial.logpdf(${args})`
        );
      }
    });
  });

  test('inv satisfies exact discrete bracket across small and large n, exact jumps, and termination guards', () => {
    withPoisonedMathRandom(() => {
      // Issue #198 checkpoint
      assert.strictEqual(binomial.inv(0.016462853, 200, 0.3), 46);

      // MEM-965C3377980A exact representable jump points for Bin(3, 0.5)
      assert.strictEqual(binomial.inv(0.125, 3, 0.5), 0);
      assert.strictEqual(binomial.inv(0.5, 3, 0.5), 1);
      assert.strictEqual(binomial.inv(0.875, 3, 0.5), 2);
      assert.strictEqual(binomial.inv(0.125 + 1e-9, 3, 0.5), 1);
      assert.strictEqual(binomial.inv(0.875 + 1e-9, 3, 0.5), 3);

      // Binding [inb-5034ee0d-cd9] large-n k=0 log1p precision regression
      assert.strictEqual(binomial.inv(9.31559988354e-14, 100000, 0.0003), 1);

      // Large-n median jump points (F1 gammaln cancellation regression)
      assert.strictEqual(binomial.inv(0.49873843689, 100000, 0.5), 49999);
      assert.strictEqual(binomial.inv(0.498738436895, 100000, 0.5), 50000);

      // Extreme upper tail avoiding p * (1 - 1e-12) distortion
      assert.strictEqual(binomial.inv(1 - 1e-15, 100, 0.5), 87);

      // Temme asymptotic fallback for very large n
      assert.strictEqual(binomial.inv(0.5, 1e8, 0.5), 50000000);
      const q975 = binomial.inv(0.975, 1e8, 0.5);
      assert.ok(Math.abs(q975 - 50009800) <= 5, `expected ~50009800, got ${q975}`);

      // Non-safe-integer termination guards: median exercises mid >= hi; upper percentile exercises nextLo <= lo (CR5)
      const qHuge = binomial.inv(0.5, 1e20, 0.5);
      assert.strictEqual(Number.isFinite(qHuge), true);
      assert.strictEqual(qHuge, 5e19);
      const qHugeUpper = binomial.inv(0.99, 1e20, 0.5);
      assert.strictEqual(Number.isFinite(qHugeUpper), true);
      assert.strictEqual(qHugeUpper > qHuge && qHugeUpper <= 1e20, true);
      assert.ok(
        Math.abs(qHugeUpper - (5e19 + 2.3263478740408408 * 5e9)) < 1e7,
        `expected ~5e19 + 2.3263*5e9, got ${qHugeUpper}`
      );

      // Discrete bracket verification across small and large n and multiple probs
      const probs = [1e-6, 0.01, 0.1, 0.25, 0.5, 0.75, 0.9, 0.99, 1 - 1e-6];
      const configs = [
        [1, 0.3],
        [3, 0.5],
        [10, 0.2],
        [50, 0.7],
        [200, 0.3],
        [1000, 0.05],
        [10000, 0.5],
        [100000, 0.99],
      ];
      for (const [n, prob] of configs) {
        let prevK = -1;
        for (const p of probs) {
          const k = binomial.inv(p, n, prob);
          assert.strictEqual(Number.isInteger(k) && k >= 0 && k <= n, true);
          assert.ok(k >= prevK, `monotonicity failed for Bin(${n}, ${prob}) at p=${p}`);
          prevK = k;

          if (p <= 0.5) {
            const cdfAtK = 1 - binomial.sf(k, n, prob);
            assert.ok(
              cdfAtK >= p * (1 - 1e-11),
              `Bin(${n}, ${prob}) p=${p}: cdf(${k})=${cdfAtK} < p`
            );
            if (k > 0) {
              const cdfPrev = 1 - binomial.sf(k - 1, n, prob);
              assert.ok(
                cdfPrev < p * (1 + 1e-11),
                `Bin(${n}, ${prob}) p=${p}: cdf(${k - 1})=${cdfPrev} >= p`
              );
            }
          } else {
            const q = 1 - p;
            const sfAtK = binomial.sf(k, n, prob);
            assert.ok(
              sfAtK <= q * (1 + 1e-11),
              `Bin(${n}, ${prob}) p=${p}: sf(${k})=${sfAtK} > 1-p`
            );
            if (k > 0) {
              const sfPrev = binomial.sf(k - 1, n, prob);
              assert.ok(
                sfPrev > q * (1 - 1e-11),
                `Bin(${n}, ${prob}) p=${p}: sf(${k - 1})=${sfPrev} <= 1-p`
              );
            }
          }
        }
      }

      // Boundaries and degenerate supports
      assert.strictEqual(binomial.inv(0, 5, 0.4), 0);
      assert.strictEqual(binomial.inv(1, 5, 0.4), 5);
      assert.strictEqual(binomial.inv(1, 0, 0.5), 0);
      assert.strictEqual(binomial.inv(0, 0, 0.5), 0);
      assert.strictEqual(binomial.inv(0, 5, 1), 0);
      assert.strictEqual(binomial.inv(0.5, 5, 1), 5);
      assert.strictEqual(binomial.inv(1, 5, 0), 0);
      assert.strictEqual(binomial.inv(0.5, 5, 0), 0);

      // Invalid inputs
      for (const args of [
        [-0.1, 5, 0.5],
        [1.1, 5, 0.5],
        [0.5, 5, -0.1],
        [0.5, 5, 1.1],
        [0.5, -1, 0.5],
        [0.5, 5.5, 0.5],
        [0.5, Infinity, 0.5],
        [NaN, 5, 0.5],
        [0.5, NaN, 0.5],
        [0.5, 5, NaN],
      ]) {
        assert.strictEqual(Number.isNaN(binomial.inv(...args)), true, `binomial.inv(${args})`);
      }
    });
  });
});

describe('negbin pure core sf and logpdf', () => {
  test('sf computes O(1) tails, fractional r without cancellation, tiny p, boundaries, and NaN', () => {
    withPoisonedMathRandom(() => {
      for (const [k, r, p] of [
        [0, 5, 0.25],
        [10, 5, 0.25],
        [3, 1, 0.4],
        [20, 3, 0.5],
      ]) {
        assertApproxEqual(
          negbin.sf(k, r, p) + negbin.cdf(k, r, p),
          1,
          1e-12,
          `negbin(${r}, ${p}) sf + cdf at k=${k}`
        );
      }

      // Closed forms: floored=0 and r=1 (both p < 0.5 and p >= 0.5)
      assertRelativeEqual(negbin.sf(0, 1e-10, 0.25), -Math.expm1(1e-10 * Math.log(0.25)), 1e-14);
      assertRelativeEqual(negbin.sf(100000, 1, 1e-5), Math.exp(100001 * Math.log1p(-1e-5)), 1e-13);
      assertRelativeEqual(negbin.sf(3, 1, 0.6), Math.pow(0.4, 4), 1e-14);

      // O(1) large-x evaluation
      assertApproxEqual(negbin.sf(1000, 1000, 0.5), 1 - 0.5089195055728136, 1e-12);
      assert.strictEqual(negbin.sf(1e6, 5, 0.5), 0);

      // Reflected fractional-r & tiny-p cancellation-free checks (including CR1 boundary across x=199, 200)
      assertRelativeEqual(negbin.sf(1, 1e-10, 0.25), 6.362943611277721e-11, 1e-12);
      assertRelativeEqual(negbin.sf(1, 1e-18, 0.25), 6.362943611198906e-19, 1e-12);
      assertRelativeEqual(negbin.sf(20, 1e-10, 0.01), 1.1982987200638903e-10, 1e-12);
      const sf199e5 = negbin.sf(199, 1e-18, 1e-5);
      const sf200e5 = negbin.sf(200, 1e-18, 1e-5);
      assertRelativeEqual(sf199e5, 5.641883532229859e-18, 1e-12);
      assertRelativeEqual(sf200e5, 5.636893522286422e-18, 1e-12);
      assert.strictEqual(sf200e5 > 0 && sf200e5 < sf199e5, true);
      const sf199e6 = negbin.sf(199, 1e-18, 1e-6);
      const sf200e6 = negbin.sf(200, 1e-18, 1e-6);
      assertRelativeEqual(sf199e6, 7.942678599992761e-18, 1e-12);
      assertRelativeEqual(sf200e6, 7.937679599893267e-18, 1e-12);
      assert.strictEqual(sf200e6 > 0 && sf200e6 < sf199e6, true);
      assertRelativeEqual(negbin.sf(1000, 1e-18, 1e-5), 4.0374296847055055e-18, 1e-12);
      assertRelativeEqual(negbin.sf(1000, 1e-10, 0.0001), 1.8224263811797482e-10, 1e-12);
      assertRelativeEqual(negbin.sf(1, 0.01, 1e-20), 0.3627330820750048, 1e-12);
      assertRelativeEqual(negbin.sf(100, 0.01, 1e-20), 0.3355027867773712, 1e-12);
      assertRelativeEqual(negbin.sf(100000, 0.01, 1e-20), 0.28801426686532905, 1e-12);
      assertRelativeEqual(negbin.sf(100, 0.5, 1e-20), 0.9999999988673955, 1e-12);
      assertRelativeEqual(
        negbin.sf(1, 1e-10, 0.49),
        -Math.expm1(1e-10 * Math.log(0.49) + Math.log1p(1e-10 * 0.51)),
        1e-12
      );
      const qNearZero = 1 - (1 - 1e-15);
      const expectedNearOne = 0.01 * 1.01 * 0.5 * qNearZero * qNearZero;
      assertRelativeEqual(negbin.sf(1, 0.01, 1 - 1e-15), expectedNearOne, 1e-12);

      // Boundaries and invalid inputs
      assert.strictEqual(negbin.sf(-1, 5, 0.25), 1);
      assert.strictEqual(negbin.sf(-Infinity, 5, 0.25), 1);
      assert.strictEqual(negbin.sf(Infinity, 5, 0.5), 0);
      assert.strictEqual(negbin.sf(5, 5, 0), 1);
      assert.strictEqual(negbin.sf(0, 5, 1), 0);
      assert.strictEqual(negbin.sf(2.7, 3, 0.6), negbin.sf(2, 3, 0.6));

      for (const args of [
        [2, 5, -0.1],
        [2, 5, 1.1],
        [2, 0, 0.5],
        [2, -1, 0.5],
        [2, Infinity, 0.5],
        [NaN, 5, 0.5],
        [2, NaN, 0.5],
        [2, 5, NaN],
      ]) {
        assert.strictEqual(Number.isNaN(negbin.sf(...args)), true, `negbin.sf(${args})`);
      }
    });
  });

  test('logpdf handles fractional 0 < r < 1, large counts, boundaries, out-of-support, and invalid NaN', () => {
    withPoisonedMathRandom(() => {
      for (const [k, r, p] of [
        [0, 3, 0.5],
        [10, 5, 0.25],
        [1000, 1000, 0.5],
      ]) {
        assertApproxEqual(
          Math.exp(negbin.logpdf(k, r, p)),
          negbin.pdf(k, r, p),
          1e-9,
          `exp(negbin.logpdf(${k}, ${r}, ${p}))`
        );
      }

      // Fractional 0 < r < 1 must be finite, not NaN
      assertApproxEqual(negbin.logpdf(3, 0.5, 0.4), -3.1537730470407292, 1e-12);
      assert.strictEqual(Number.isFinite(negbin.logpdf(5000, 5000, 0.5)), true);
      assertApproxEqual(negbin.logpdf(0, 5, 0.99999999), 5 * Math.log1p(-1e-8), 1e-15);

      // CR3 large rare-event 1-failure closed form (must be negative, ~ -1)
      const pNearOne = 1 - 1e-15;
      const nbLargeRare = negbin.logpdf(1, 1e15, pNearOne);
      assert.strictEqual(nbLargeRare < 0, true, 'negbin.logpdf(1, 1e15, 1 - 1e-15) must be < 0');
      assertApproxEqual(
        nbLargeRare,
        Math.log(1e15 * (1 - pNearOne)) + 1e15 * Math.log1p(pNearOne - 1),
        1e-12
      );

      assert.strictEqual(negbin.logpdf(0, 5, 1), 0);
      assert.strictEqual(negbin.logpdf(1, 5, 1), -Infinity);
      assert.strictEqual(negbin.logpdf(0, 5, 0), -Infinity);
      assert.strictEqual(negbin.logpdf(-1, 5, 0.25), -Infinity);
      assert.strictEqual(negbin.logpdf(1.5, 5, 0.25), -Infinity);
      assert.strictEqual(negbin.logpdf(Infinity, 5, 0.25), -Infinity);

      for (const args of [
        [2, 5, -0.1],
        [2, 5, 1.1],
        [2, 0, 0.5],
        [2, -1, 0.5],
        [2, Infinity, 0.5],
        [NaN, 5, 0.5],
        [2, NaN, 0.5],
        [2, 5, NaN],
      ]) {
        assert.strictEqual(Number.isNaN(negbin.logpdf(...args)), true, `negbin.logpdf(${args})`);
      }
    });
  });
});

describe('hypgeom pure core sf and logpdf', () => {
  test('sf computes zero-cancellation upper tails, large populations, mirrors, and all 5 reflection regimes', () => {
    withPoisonedMathRandom(() => {
      // All 5 reflection/swap regimes covering both k < mode and k >= mode
      for (const [N, m, n] of [
        [20, 8, 5],
        [20, 4, 7],
        [20, 14, 6],
        [20, 6, 14],
        [20, 14, 15],
      ]) {
        const lo = Math.max(0, m + n - N);
        const hi = Math.min(m, n);
        assert.strictEqual(hypgeom.sf(lo - 1, N, m, n), 1);
        assert.strictEqual(hypgeom.sf(hi, N, m, n), 0);
        for (let k = lo; k <= hi; k += 1) {
          assertApproxEqual(
            hypgeom.sf(k, N, m, n) + hypgeom.cdf(k, N, m, n),
            1,
            1e-12,
            `hypgeom(${N}, ${m}, ${n}) sf + cdf at k=${k}`
          );
        }
      }

      // FA-7da87e0d144c / MEM-17F8C2FB3C1D zero-cancellation checkpoints
      assertRelativeEqual(hypgeom.sf(9, 100, 10, 10), 1 / 17310309456440, 1e-12);
      assertRelativeEqual(hypgeom.sf(9, 100, 10, 10), hypgeom.pdf(10, 100, 10, 10), 1e-12);
      const exactTail20 = hypgeom.pdf(20, 100, 20, 20);
      assertRelativeEqual(hypgeom.sf(19, 100, 20, 20), exactTail20, 1e-12);
      // Naive 1 - cdf loses all significant digits on this 1.87e-21 upper tail
      assert.ok(
        Math.abs(1 - hypgeom.cdf(19, 100, 20, 20) - exactTail20) / exactTail20 > 1e4,
        'expected naive 1 - hypgeom.cdf to suffer severe cancellation'
      );

      // Large-population Loader scaling checkpoints and exact reflected mirrors
      const sf1e12 = hypgeom.sf(1, 1e12, 1e6, 1e6);
      assertRelativeEqual(sf1e12, 0.26424111765688874, 1e-12);
      assertRelativeEqual(hypgeom.sf(0, 1e12, 1e12 - 1, 1), 1 - 1e-12, 1e-12);
      assertRelativeEqual(
        hypgeom.sf(1, 1e12, 1e12 - 2, 2),
        ((1e12 - 2) * (1e12 - 3)) / (1e12 * (1e12 - 1)),
        1e-12
      );
      assertRelativeEqual(hypgeom.sf(1e12 - 2e6 + 1, 1e12, 1e12 - 1e6, 1e12 - 1e6), sf1e12, 1e-12);
      assertRelativeEqual(hypgeom.sf(1e6 - 2, 1e12, 1e12 - 1e6, 1e6), 1 - sf1e12, 1e-12);

      // Boundaries, degenerate N=m=n=0, infinity, and invalid parameters
      assert.strictEqual(hypgeom.sf(-1, 20, 8, 5), 1);
      assert.strictEqual(hypgeom.sf(-Infinity, 20, 8, 5), 1);
      assert.strictEqual(hypgeom.sf(Infinity, 20, 8, 5), 0);
      assert.strictEqual(hypgeom.sf(0, 0, 0, 0), 0);
      assert.strictEqual(hypgeom.sf(-0.5, 0, 0, 0), 1);
      assert.strictEqual(hypgeom.sf(2.7, 20, 8, 5), hypgeom.sf(2, 20, 8, 5));

      for (const args of [
        [NaN, 20, 8, 5],
        [2, NaN, 8, 5],
        [2, 20, NaN, 5],
        [2, 20, 8, NaN],
        [2, -1, 0, 0],
        [2, 20, -1, 5],
        [2, 20, 8, -1],
        [2, 20, 21, 5],
        [2, 20, 8, 21],
        [2, 20.5, 8, 5],
        [2, 20, 8.5, 5],
        [2, 20, 8, 5.5],
      ]) {
        assert.strictEqual(Number.isNaN(hypgeom.sf(...args)), true, `hypgeom.sf(${args})`);
      }
    });
  });

  test('logpdf matches pdf across support, handles N=m=n=0, out-of-support, and invalid NaN', () => {
    withPoisonedMathRandom(() => {
      for (let k = 0; k <= 5; k += 1) {
        assertApproxEqual(
          Math.exp(hypgeom.logpdf(k, 20, 8, 5)),
          hypgeom.pdf(k, 20, 8, 5),
          1e-12,
          `exp(hypgeom.logpdf(${k}, 20, 8, 5))`
        );
      }

      assert.strictEqual(hypgeom.logpdf(0, 0, 0, 0), 0);
      assert.strictEqual(Number.isFinite(hypgeom.logpdf(50, 1000, 200, 250)), true);

      // CR3 single-draw large-population closed forms (must be negative, never > 0)
      const hgZero = hypgeom.logpdf(0, 1e12, 1, 1);
      const hgOne = hypgeom.logpdf(1, 1e12, 1, 1);
      const hgRefZero = hypgeom.logpdf(0, 1e12, 1e12 - 1, 1);
      const hgRefOne = hypgeom.logpdf(1, 1e12, 1e12 - 1, 1);
      assert.strictEqual(hgZero < 0 && hgOne < 0 && hgRefZero < 0 && hgRefOne < 0, true);
      assertRelativeEqual(hgZero, Math.log1p(-1e-12), 1e-12);
      assertRelativeEqual(hgOne, Math.log(1e-12), 1e-12);
      assertRelativeEqual(hgRefZero, Math.log(1e-12), 1e-12);
      assertRelativeEqual(hgRefOne, Math.log1p(-1e-12), 1e-12);

      for (const args of [
        [-1, 20, 8, 5],
        [6, 20, 8, 5],
        [1.5, 20, 8, 5],
        [Infinity, 20, 8, 5],
        [2, 20, 14, 15],
      ]) {
        assert.strictEqual(hypgeom.logpdf(...args), -Infinity, `hypgeom.logpdf(${args})`);
      }

      for (const args of [
        [NaN, 20, 8, 5],
        [2, -1, 0, 0],
        [2, 20, 21, 5],
        [2, 20, 8, 21],
        [2, 20.5, 8, 5],
        [2, 20, 8.5, 5],
        [2, 20, 8, 5.5],
      ]) {
        assert.strictEqual(Number.isNaN(hypgeom.logpdf(...args)), true, `hypgeom.logpdf(${args})`);
      }
    });
  });
});

describe('poisson pure core sf and logpdf', () => {
  test('sf computes O(1) upper tails, complement identity, tiny lambda, infinity, and invalid NaN', () => {
    withPoisonedMathRandom(() => {
      for (const [k, l] of [
        [0, 1],
        [2, 1],
        [5, 3],
        [155, 150],
      ]) {
        assertApproxEqual(
          poisson.sf(k, l) + poisson.cdf(k, l),
          1,
          1e-10,
          `poisson(${l}) sf + cdf at k=${k}`
        );
      }

      // O(1) upper tail where 1 - cdf cancels to 0
      assertRelativeEqual(poisson.sf(50, 10), 3.6200015809232306e-20, 1e-12);
      assertRelativeEqual(poisson.sf(0, 1e-20), 1e-20, 1e-12);

      // CR2 large-count central-tail monotonicity, range [0, 1], and asymptotic reference checks
      const sf10Prev = poisson.sf(1e10 - 1, 1e10);
      const sf10At = poisson.sf(1e10, 1e10);
      assert.strictEqual(sf10At > 0 && sf10At < sf10Prev && sf10Prev < 1, true);
      assertApproxEqual(sf10Prev, 0.5 + 1 / (3 * Math.sqrt(2 * Math.PI * 1e10)), 1e-13);
      assertApproxEqual(sf10At, 0.5 - 2 / (3 * Math.sqrt(2 * Math.PI * 1e10)), 1e-13);
      assertRelativeEqual(sf10Prev - sf10At, Math.exp(poisson.logpdf(1e10, 1e10)), 1e-9);

      const sf15Prev = poisson.sf(1e15 - 1, 1e15);
      const sf15At = poisson.sf(1e15, 1e15);
      assert.strictEqual(sf15At > 0 && sf15At < sf15Prev && sf15Prev < 1, true);
      assertApproxEqual(sf15Prev, 0.5 + 1 / (3 * Math.sqrt(2 * Math.PI * 1e15)), 1e-14);
      assertApproxEqual(sf15At, 0.5 - 2 / (3 * Math.sqrt(2 * Math.PI * 1e15)), 1e-14);

      // Large-shape non-central tails (series & CF branches)
      assertRelativeEqual(poisson.sf(999, 800), 5.5014197761792284e-12, 1e-12);
      assertRelativeEqual(poisson.sf(999, 750), 2.151655717320358e-18, 1e-12);
      assertApproxEqual(poisson.sf(999, 1250), 0.9999999999998926, 1e-14);

      // Boundaries and infinities
      assert.strictEqual(poisson.sf(-1, 3), 1);
      assert.strictEqual(poisson.sf(-Infinity, 3), 1);
      assert.strictEqual(poisson.sf(Infinity, 3), 0);
      assert.strictEqual(poisson.sf(0, 0), 0);
      assert.strictEqual(poisson.sf(5, 0), 0);
      assert.strictEqual(poisson.sf(0, Infinity), 1);
      assert.strictEqual(poisson.sf(5, Infinity), 1);
      assert.strictEqual(poisson.sf(2.7, 3), poisson.sf(2, 3));

      for (const args of [
        [2, -1],
        [NaN, 3],
        [2, NaN],
      ]) {
        assert.strictEqual(Number.isNaN(poisson.sf(...args)), true, `poisson.sf(${args})`);
      }
    });
  });

  test('logpdf matches large-k checkpoint, l=0/l=Infinity guards, out-of-support, and invalid NaN', () => {
    withPoisonedMathRandom(() => {
      for (const [k, l] of [
        [0, 1],
        [2, 1],
        [5, 3],
        [200, 200],
      ]) {
        assertApproxEqual(
          Math.exp(poisson.logpdf(k, l)),
          poisson.pdf(k, l),
          1e-11,
          `exp(poisson.logpdf(${k}, ${l}))`
        );
      }

      // MEM-01447F05ED8C verified checkpoint + CR4 large central-count Stirling regressions
      assertApproxEqual(poisson.logpdf(4000, 4000), -5.0659841865890485, 1e-10);
      assertApproxEqual(
        poisson.logpdf(1e12, 1e12),
        -0.5 * Math.log(2 * Math.PI * 1e12) - 1 / (12 * 1e12),
        1e-12
      );
      assertApproxEqual(
        poisson.logpdf(1e15, 1e15),
        -0.5 * Math.log(2 * Math.PI) - 0.5 * Math.log(1e15) - 1 / (12 * 1e15),
        1e-12
      );

      assert.strictEqual(poisson.logpdf(0, 0), 0);
      assert.strictEqual(poisson.logpdf(1, 0), -Infinity);
      assert.strictEqual(poisson.logpdf(0, 3), -3);
      assert.strictEqual(poisson.logpdf(0, Infinity), -Infinity);
      assert.strictEqual(poisson.logpdf(5, Infinity), -Infinity);

      for (const args of [
        [-1, 3],
        [1.5, 3],
        [Infinity, 3],
      ]) {
        assert.strictEqual(poisson.logpdf(...args), -Infinity, `poisson.logpdf(${args})`);
      }

      for (const args of [
        [2, -1],
        [NaN, 3],
        [2, NaN],
      ]) {
        assert.strictEqual(Number.isNaN(poisson.logpdf(...args)), true, `poisson.logpdf(${args})`);
      }
    });
  });
});
