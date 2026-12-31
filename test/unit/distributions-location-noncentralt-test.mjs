import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { after, describe, test } from 'node:test';
import * as locationBarrel from '../../src/core/distributions/continuous-location.ts';
import { noncentralt, normal, studentt } from '../../src/core/distributions/continuous-location.ts';
import * as distributionsIndex from '../../src/core/distributions/index.ts';
import * as nctHelpers from '../../src/core/distributions/continuous-location/noncentralt-helpers.ts';

const require = createRequire(import.meta.url);
const { assertApproxEqual, assertRelativeEqual } = require('../helpers.js');

const ORIG_MATH_RANDOM = Math.random;

after(() => {
  assert.strictEqual(Math.random, ORIG_MATH_RANDOM, 'Math.random must remain restored');
});

function withPoisonedMathRandom(fn) {
  const saved = Math.random;
  Math.random = () => {
    throw new Error('Math.random must not be called by pure-core noncentralt');
  };
  try {
    return fn();
  } finally {
    Math.random = saved;
  }
}

describe('noncentralt-helpers.ts pure-core surface and barrel non-leakage', () => {
  test('exports strictly the 4 internal helpers and never leaks them onto public barrels', () => {
    const helperKeys = Object.keys(nctHelpers).sort();
    assert.deepEqual(helperKeys, [
      'noncentraltCdfCore',
      'noncentraltInvCore',
      'noncentraltLogpdfCore',
      'noncentraltSfCore',
    ]);
    for (const key of helperKeys) {
      assert.equal(typeof nctHelpers[key], 'function');
      assert.equal(Object.hasOwn(locationBarrel, key), false, `leaked on location barrel: ${key}`);
      assert.equal(
        Object.hasOwn(distributionsIndex, key),
        false,
        `leaked on distributions/index.ts: ${key}`
      );
    }
  });
});

describe('noncentralt cancellation-free cdf and sf evaluators', () => {
  test('enforces bit-identical finite-x symmetry sf(x, dof, ncp) === cdf(-x, dof, -ncp) across all quadrants and ncp = 0', () => {
    withPoisonedMathRandom(() => {
      const dofs = [0.01, 1, 2, 5, 10, 400, 1e6];
      const ncps = [-40, -3, -1e-9, 0, 1e-9, 2, 40];
      const xs = [-50, -2, -1e-8, -0, 0, 1e-8, 2, 50];
      for (const dof of dofs) {
        for (const ncp of ncps) {
          for (const x of xs) {
            const sfVal = noncentralt.sf(x, dof, ncp);
            const cdfMirror = noncentralt.cdf(-x, dof, -ncp);
            assert.equal(
              Object.is(sfVal, cdfMirror),
              true,
              `symmetry mismatch at (${x}, ${dof}, ${ncp}): ${sfVal} vs ${cdfMirror}`
            );
          }
        }
      }
      // Also verify huge-lambda F2 regime symmetry
      assert.equal(Object.is(noncentralt.sf(1e6, 2, 1e6), noncentralt.cdf(-1e6, 2, -1e6)), true);
      assert.equal(Object.is(noncentralt.sf(1e7, 2, 1e6), noncentralt.cdf(-1e7, 2, -1e6)), true);
    });
  });

  test('preserves near-zero monotonicity and exact complement precision without 1 - y rounding loss', () => {
    withPoisonedMathRandom(() => {
      const sf0 = noncentralt.sf(0, 5, 2);
      const sfEps = noncentralt.sf(1e-8, 5, 2);
      const cdfEps = noncentralt.cdf(1e-8, 5, 2);
      assert.ok(sfEps < sf0, `expected sf(1e-8, 5, 2) < sf(0, 5, 2), got ${sfEps} vs ${sf0}`);
      assertRelativeEqual(sf0 - sfEps, noncentralt.pdf(0, 5, 2) * 1e-8, 1e-5);
      assertApproxEqual(sfEps + cdfEps, 1, 1e-15);

      // u > d yet u < 0.5 && u^2 < dof near-zero guard
      const sfTiny0 = noncentralt.sf(0, 5, 1e-9);
      const sfTinyEps = noncentralt.sf(1e-8, 5, 1e-9);
      assert.ok(
        sfTinyEps < sfTiny0,
        `expected sf(1e-8, 5, 1e-9) < sf(0, 5, 1e-9), got ${sfTinyEps} vs ${sfTiny0}`
      );
      assertApproxEqual(sfTinyEps + noncentralt.cdf(1e-8, 5, 1e-9), 1, 1e-15);

      // Small-dof monotonicity near 0
      assert.ok(noncentralt.cdf(-1e-10, 0.01, 2) <= noncentralt.cdf(0, 0.01, 2));
      assert.ok(noncentralt.cdf(0, 0.01, 2) <= noncentralt.cdf(1e-10, 0.01, 2));
    });
  });

  test('evaluates deep tails, fractional dof, and F2 huge-lambda split quadrature accurately and fast', () => {
    withPoisonedMathRandom(() => {
      // Deep tails across opposite-sign, same-sign, and asymptotic regimes
      assertRelativeEqual(noncentralt.sf(1e200, 1, 2), 1.602543722134024e-200, 1e-10);
      assertRelativeEqual(noncentralt.cdf(-1e200, 1, 2), 6.774600528337436e-203, 1e-10);
      assertRelativeEqual(noncentralt.cdf(10, 1e6, 45), 1.159821715244508e-268, 1e-9);
      assertRelativeEqual(noncentralt.sf(60, 1e6, 40), 3.948731238512362e-89, 1e-10);
      assertRelativeEqual(noncentralt.sf(45, 1e12, 20), 3.056697675944358e-138, 1e-10);
      assertRelativeEqual(noncentralt.cdf(1e9, 0.01, 2), 0.21977600289655075, 1e-10);

      // Binding F2 regression: lambda > 1e6 split quadrature must converge accurately in O(1) ms
      const t0 = performance.now();
      const sfHuge = noncentralt.sf(1e6, 2, 1e6);
      const cdfHuge = noncentralt.cdf(1e6, 2, 1e6);
      const sfHugeTail = noncentralt.sf(1e7, 2, 1e6);
      const cdfHugeTail = noncentralt.cdf(1e5, 2, 1e6);
      const elapsedMs = performance.now() - t0;

      assertRelativeEqual(sfHuge, 0.6321205588281898, 1e-12);
      assertRelativeEqual(cdfHuge, 0.3678794411718102, 1e-12);
      assertApproxEqual(sfHuge + cdfHuge, 1, 1e-14);
      assertRelativeEqual(sfHugeTail, 0.009950166250841646, 1e-11);
      assertRelativeEqual(cdfHugeTail, 3.720076050050349e-44, 1e-10);
      assert.ok(elapsedMs < 2000, `F2 split quadrature took too long: ${elapsedMs}ms`);

      // CR2 regression: smooth continuity across former y = 1e-8 cutoff at dof = 1e12, ncp = 100
      const cdf100 = noncentralt.cdf(100, 1e12, 100);
      const cdf100Step = noncentralt.cdf(100.000001, 1e12, 100);
      const expectedInc = noncentralt.pdf(100.0000005, 1e12, 100) * 1e-6;
      assertRelativeEqual(cdf100Step - cdf100, expectedInc, 1e-6);
      assertApproxEqual(cdf100Step + noncentralt.sf(100.000001, 1e12, 100), 1, 1e-12);
      // Continuity across dof = 1e4 series/quadrature boundary
      assertApproxEqual(noncentralt.cdf(10, 9999, 10), noncentralt.cdf(10, 10000, 10), 1e-7);
    });
  });

  test('handles infinite endpoints, tiny ncp dispatch, unsafe-integer mode guard, and invalid parameters', () => {
    withPoisonedMathRandom(() => {
      assert.equal(noncentralt.sf(Infinity, 5, 2), 0);
      assert.equal(noncentralt.sf(-Infinity, 5, 2), 1);
      assert.equal(Number.isNaN(noncentralt.cdf(Infinity, 5, 2)), true);
      assert.equal(Number.isNaN(noncentralt.cdf(-Infinity, 5, 2)), true);

      // |ncp| < 1e-14 dispatches identically to studentt
      for (const tiny of [0, 1e-15, -1e-15]) {
        assert.equal(Object.is(noncentralt.sf(2.5, 5, tiny), studentt.sf(2.5, 5)), true);
        assert.equal(Object.is(noncentralt.cdf(-2.5, 5, tiny), studentt.cdf(-2.5, 5)), true);
      }

      // Unsafe-integer mode guard (lambda >= Number.MAX_SAFE_INTEGER) and invalid parameters
      for (const args of [
        [40, 5, 2e8],
        [-40, 5, -2e8],
        [1, 0, 2],
        [1, -5, 2],
        [1, Infinity, 2],
        [1, 5, Infinity],
        [1, 5, -Infinity],
        [NaN, 5, 2],
        [1, NaN, 2],
        [1, 5, NaN],
      ]) {
        assert.equal(Number.isNaN(noncentralt.cdf(...args)), true, `cdf(${args})`);
        assert.equal(Number.isNaN(noncentralt.sf(...args)), true, `sf(${args})`);
      }
    });
  });
});

describe('noncentralt direct log-space logpdf and pdf evaluators', () => {
  test('evaluates exact x = 0, same-sign series, opposite-sign quad, reflection, and F3 huge-ncp quad', () => {
    withPoisonedMathRandom(() => {
      // Exact x = 0 (small and Stirling > 1000 dof)
      assertApproxEqual(noncentralt.logpdf(0, 1, 2), -2 - Math.log(Math.PI), 1e-12);
      assertApproxEqual(noncentralt.logpdf(0, 2000, 2), normal.logpdf(0, 2, 1), 1e-3);
      assert.equal(Object.is(noncentralt.pdf(1e-15, 3, 2), noncentralt.pdf(0, 3, 2)), true);
      assert.equal(Object.is(noncentralt.pdf(-1e-15, 3, 2), noncentralt.pdf(0, 3, 2)), true);

      // Same-sign series across ordinary, large dof, deep tail, and extreme x
      assertApproxEqual(noncentralt.logpdf(2.5, 1e6, 2), -1.043940267576523, 1e-11);
      assertApproxEqual(noncentralt.logpdf(2.5, 1e12, 2), normal.logpdf(2.5, 2, 1), 1e-10);
      assertApproxEqual(noncentralt.logpdf(2, 1001, 2), -0.9201861628941295, 1e-11);
      assertApproxEqual(noncentralt.logpdf(10, 1e6, 45), -613.3882510439544, 1e-9);
      assertApproxEqual(noncentralt.logpdf(1e200, 1, 2), -920.5624450044749, 1e-9);

      // Opposite-sign quadrature (finite logpdf even where pdf underflows to 0)
      assertApproxEqual(noncentralt.logpdf(-40, 5, 40), -837.7119137138968, 1e-10);
      assert.equal(noncentralt.pdf(-40, 5, 40), 0);
      assertApproxEqual(noncentralt.logpdf(-1e200, 1, 2), -926.0286120741802, 1e-9);

      // Binding F3 regression: large-lambda logpdf delegates to peak-centered logpdfQuad in O(1) ms
      const t0 = performance.now();
      const lpHuge = noncentralt.logpdf(1e6, 2, 1e6);
      const lpHugeRight = noncentralt.logpdf(1e7, 2, 1e6);
      const lpHugeLeft = noncentralt.logpdf(1e5, 2, 1e6);
      const elapsedMs = performance.now() - t0;

      assertApproxEqual(lpHuge, -14.122363377406328, 1e-11);
      assertApproxEqual(lpHugeRight, -20.04011865638552, 1e-10);
      assertApproxEqual(lpHugeLeft, -106.2146080789212, 1e-10);
      assert.ok(elapsedMs < 2000, `F3 huge-lambda logpdf took too long: ${elapsedMs}ms`);

      // CR6 regression: independent j0 > 1e6 / !Number.isFinite(j0) cutoff (lambda = 500000 <= 1e6)
      const tJ0 = performance.now();
      let lpJ0 = 0;
      let lpJ0Large = 0;
      for (let i = 0; i < 5; i += 1) {
        lpJ0 = noncentralt.logpdf(3000, 1e8, 1000);
        lpJ0Large = noncentralt.logpdf(1e6, 1e16, 1000);
      }
      const j0Ms = performance.now() - tJ0;
      assertRelativeEqual(lpJ0, -1914665.854293074, 1e-12);
      assertRelativeEqual(lpJ0Large, -498975551638.7135, 1e-12);
      assert.ok(j0Ms < 250, `CR6 j0 > 1e6 fallback must run in O(1) ms, took ${j0Ms}ms`);
      const lpJ0Inf = noncentralt.logpdf(1e155, 1e306, 1000);
      assert.equal(Number.isFinite(lpJ0Inf), true);
      assertRelativeEqual(lpJ0Inf, -0.5 * 1e306 * Math.log1p(1e4), 1e-12);

      // Reflection symmetry: logpdf(-x, dof, -ncp) === logpdf(x, dof, ncp)
      for (const [x, dof, ncp] of [
        [2.5, 10, 3],
        [-3.5, 8, 4],
        [1e6, 2, 1e6],
      ]) {
        assertApproxEqual(
          noncentralt.logpdf(-x, dof, -ncp),
          noncentralt.logpdf(x, dof, ncp),
          1e-12
        );
      }

      // Endpoints, tiny ncp dispatch, unsafe-integer guard, and invalid parameters
      assert.equal(noncentralt.logpdf(-Infinity, 5, 2), -Infinity);
      assert.equal(noncentralt.logpdf(Infinity, 5, 2), -Infinity);
      assert.equal(noncentralt.pdf(-Infinity, 5, 2), 0);
      assert.equal(noncentralt.pdf(Infinity, 5, 2), 0);
      assert.equal(Object.is(noncentralt.logpdf(2, 5, 0), studentt.logpdf(2, 5)), true);

      for (const args of [
        [40, 5, 2e8],
        [1, 0, 2],
        [1, -1, 2],
        [1, Infinity, 2],
        [1, 5, Infinity],
        [NaN, 5, 2],
        [1, NaN, 2],
        [1, 5, NaN],
      ]) {
        assert.equal(Number.isNaN(noncentralt.logpdf(...args)), true, `logpdf(${args})`);
        assert.equal(Number.isNaN(noncentralt.pdf(...args)), true, `pdf(${args})`);
      }
    });
  });
});

describe('noncentralt.inv continuous quantile (Issue #278)', () => {
  test('matches all 6 ratified SciPy checkpoints within relative error <= 1e-10', () => {
    withPoisonedMathRandom(() => {
      const checkpoints = [
        [0.5, 10, 2, 2.05369115111849],
        [0.95, 10, 2, 4.3574751786644],
        [0.05, 5, -3, -7.09988837557594],
        [0.5, 10, 30, 31.0330643828744],
        [0.99, 10, 40, 79.2432286178877],
        [1e-6, 15, 2, -3.59834763012498],
      ];
      for (const [p, dof, ncp, expected] of checkpoints) {
        const q = noncentralt.inv(p, dof, ncp);
        assertRelativeEqual(q, expected, 1e-10, `noncentralt.inv(${p}, ${dof}, ${ncp})`);
      }
    });
  });

  test('round-trips cdf/sf across extreme tails, fractional dof, symmetry, endpoints, and invalid params', () => {
    withPoisonedMathRandom(() => {
      // Fractional dof = 0.01 (median ~ 2.113e28) and CR1 heavy-tailed quartile (dof = 0.02, p = 0.25)
      const qFrac = noncentralt.inv(0.5, 0.01, 2);
      assert.ok(Number.isFinite(qFrac) && qFrac > 1e20);
      assertApproxEqual(noncentralt.cdf(qFrac, 0.01, 2), 0.5, 1e-10);

      const q25 = noncentralt.inv(0.25, 0.02, 2);
      const cdfQ25 = noncentralt.cdf(q25, 0.02, 2);
      const sfQ25 = noncentralt.sf(q25, 0.02, 2);
      assertRelativeEqual(q25, 131566.7375845174, 1e-10);
      assertApproxEqual(cdfQ25, 0.25, 1e-12);
      assertApproxEqual(sfQ25, 0.75, 1e-12);
      assertApproxEqual(cdfQ25 + sfQ25, 1, 1e-12);

      // Deep lower and upper tails
      const qLo = noncentralt.inv(1e-12, 10, 2);
      assertRelativeEqual(noncentralt.cdf(qLo, 10, 2), 1e-12, 1e-11);

      const pHi = 1 - 1e-12;
      const qHi = noncentralt.inv(pHi, 10, 2);
      assertRelativeEqual(noncentralt.sf(qHi, 10, 2), 1 - pHi, 1e-11);

      // Large-ncp F2 quantile round-trip
      const qLarge = noncentralt.inv(0.5, 5, 1e6);
      assertApproxEqual(noncentralt.cdf(qLarge, 5, 1e6), 0.5, 1e-10);

      // Sign reflection: inv(p, dof, ncp) === -inv(1 - p, dof, -ncp)
      assertRelativeEqual(noncentralt.inv(0.2, 8, 3), -noncentralt.inv(0.8, 8, -3), 1e-11);

      // Zero/tiny ncp dispatches bit-identically to studentt.inv
      for (const tiny of [0, 1e-15, -1e-15]) {
        assert.equal(Object.is(noncentralt.inv(0.75, 10, tiny), studentt.inv(0.75, 10)), true);
      }

      // Probability endpoints and invalid domain guards
      assert.equal(noncentralt.inv(0, 10, 2), -Infinity);
      assert.equal(noncentralt.inv(1, 10, 2), Infinity);
      for (const args of [
        [-0.01, 10, 2],
        [1.01, 10, 2],
        [NaN, 10, 2],
        [0.5, 0, 2],
        [0.5, -5, 2],
        [0.5, Infinity, 2],
        [0.5, 10, Infinity],
        [0.5, 10, NaN],
        [0.5, 5, 2e8],
      ]) {
        assert.equal(Number.isNaN(noncentralt.inv(...args)), true, `inv(${args})`);
      }
    });
  });
});
