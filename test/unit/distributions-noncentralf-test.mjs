import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { after, describe, test } from 'node:test';
import * as continuousGammaModule from '../../src/core/distributions/continuous-gamma.ts';
import { centralF } from '../../src/core/distributions/continuous-gamma/exponential-weibull-centralf.ts';
import * as noncentralFShard from '../../src/core/distributions/continuous-gamma/noncentralf.ts';
import { noncentralF } from '../../src/core/distributions/continuous-gamma/noncentralf.ts';
import * as distributionsIndex from '../../src/core/distributions/index.ts';

const require = createRequire(import.meta.url);
const { assertApproxEqual, assertRelativeEqual, createSeededRandom } = require('../helpers.js');

const ORIG_MATH_RANDOM = Math.random;
const TOL = 1e-11;

after(() => {
  assert.strictEqual(Math.random, ORIG_MATH_RANDOM, 'Math.random must remain restored');
});

function withPoisonedMathRandom(fn) {
  const saved = Math.random;
  Math.random = () => {
    throw new Error('Math.random must not be called by pure-core noncentralF');
  };
  try {
    return fn();
  } finally {
    Math.random = saved;
  }
}

function cpuElapsedMs(startUsage) {
  const diff = process.cpuUsage(startUsage);
  return (diff.user + diff.system) / 1000;
}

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

describe('noncentralf.ts pure-core export surface and arities', () => {
  test('exports strictly noncentralF with all 8 methods, exact core arities, and omitted median/mode', () => {
    assert.deepStrictEqual(Object.keys(noncentralFShard), ['noncentralF']);
    assert.strictEqual(continuousGammaModule.noncentralF, noncentralF);
    assert.strictEqual(distributionsIndex.noncentralF, noncentralF);

    assert.deepStrictEqual(Object.keys(noncentralF).sort(), [
      'cdf',
      'inv',
      'logpdf',
      'mean',
      'pdf',
      'sample',
      'sf',
      'variance',
    ]);
    assert.strictEqual(noncentralF.median, undefined);
    assert.strictEqual(noncentralF.mode, undefined);

    assert.deepStrictEqual(
      {
        pdf: noncentralF.pdf.length,
        cdf: noncentralF.cdf.length,
        sf: noncentralF.sf.length,
        logpdf: noncentralF.logpdf.length,
        inv: noncentralF.inv.length,
        mean: noncentralF.mean.length,
        sample: noncentralF.sample.length,
        variance: noncentralF.variance.length,
      },
      {
        pdf: 4,
        cdf: 4,
        sf: 4,
        logpdf: 4,
        inv: 4,
        mean: 3,
        sample: 4,
        variance: 3,
      }
    );
  });
});

describe('noncentralF SciPy/mpmath checkpoints and ncp === 0 centralF reduction', () => {
  test('matches all 4 verified SciPy/mpmath checkpoints within <= 1e-11 relative error', () => {
    withPoisonedMathRandom(() => {
      for (const cp of SCIPY_CHECKPOINTS) {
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
      }
    });
  });

  test('reduces identically to centralF on delegated methods when ncp === 0 (including -0)', () => {
    withPoisonedMathRandom(() => {
      for (const ncp of [0, -0]) {
        for (const [df1, df2] of [
          [1, 3],
          [2, 10],
          [3, 10],
          [5, 10],
          [10, 20],
        ]) {
          for (const x of [0.25, 1, 2, 5]) {
            assert.strictEqual(
              noncentralF.pdf(x, df1, df2, ncp),
              centralF.pdf(x, df1, df2),
              `pdf(${x}, ${df1}, ${df2}, ${ncp})`
            );
            assert.strictEqual(
              noncentralF.logpdf(x, df1, df2, ncp),
              centralF.logpdf(x, df1, df2),
              `logpdf(${x}, ${df1}, ${df2}, ${ncp})`
            );
            assert.strictEqual(
              noncentralF.cdf(x, df1, df2, ncp),
              centralF.cdf(x, df1, df2),
              `cdf(${x}, ${df1}, ${df2}, ${ncp})`
            );
            assert.strictEqual(
              noncentralF.sf(x, df1, df2, ncp),
              centralF.sf(x, df1, df2),
              `sf(${x}, ${df1}, ${df2}, ${ncp})`
            );
          }

          for (const p of [0.01, 0.25, 0.5, 0.75, 0.99]) {
            assert.strictEqual(
              noncentralF.inv(p, df1, df2, ncp),
              centralF.inv(p, df1, df2),
              `inv(${p}, ${df1}, ${df2}, ${ncp})`
            );
          }

          const seed = `ncf-zero-sample-${df1}-${df2}`;
          const rngA = createSeededRandom(seed);
          const rngB = createSeededRandom(seed);
          for (let i = 0; i < 6; i += 1) {
            assert.strictEqual(
              Object.is(noncentralF.sample(df1, df2, ncp, rngA), centralF.sample(df1, df2, rngB)),
              true
            );
          }

          if (df2 > 2) {
            assertRelativeEqual(
              noncentralF.mean(df1, df2, ncp),
              centralF.mean(df1, df2),
              1e-12,
              `mean(${df1}, ${df2}, ${ncp})`
            );
          } else {
            assert.strictEqual(noncentralF.mean(df1, df2, ncp), undefined);
          }
          if (df2 > 4) {
            assertRelativeEqual(
              noncentralF.variance(df1, df2, ncp),
              centralF.variance(df1, df2),
              1e-12,
              `variance(${df1}, ${df2}, ${ncp})`
            );
          } else {
            assert.strictEqual(noncentralF.variance(df1, df2, ncp), undefined);
          }

          // Explicit +Infinity endpoints must hold even for df1 > 2 at ncp === 0
          assert.strictEqual(noncentralF.pdf(Infinity, df1, df2, ncp), 0);
          assert.strictEqual(noncentralF.logpdf(Infinity, df1, df2, ncp), -Infinity);
          assert.strictEqual(noncentralF.cdf(Infinity, df1, df2, ncp), 1);
          assert.strictEqual(noncentralF.sf(Infinity, df1, df2, ncp), 0);
        }
      }
    });
  });
});

describe('noncentralF large ncp, deep tails, overflow safety (FA-f000ddb10f3e), and boundaries', () => {
  test('evaluates large ncp (500, 1000) and deep lower tails accurately with complement parity', () => {
    withPoisonedMathRandom(() => {
      // (10, 30, 500) at central x = 51
      assertRelativeEqual(noncentralF.cdf(51, 10, 30, 500), 0.4711702385366389, TOL);
      assertRelativeEqual(noncentralF.sf(51, 10, 30, 500), 0.5288297614633609, TOL);
      assertRelativeEqual(noncentralF.logpdf(51, 10, 30, 500), -3.557574749909926, TOL);
      assertRelativeEqual(noncentralF.inv(0.95, 10, 30, 500), 84.22358361370392, TOL);
      assertApproxEqual(noncentralF.cdf(51, 10, 30, 500) + noncentralF.sf(51, 10, 30, 500), 1, TOL);

      // (10, 30, 1000) at central x = 101 and deep lower tail x = 5
      assertRelativeEqual(noncentralF.cdf(101, 10, 30, 1000), 0.4685596317888728, TOL);
      assertRelativeEqual(noncentralF.sf(101, 10, 30, 1000), 0.5314403682111275, TOL);
      assertRelativeEqual(noncentralF.logpdf(101, 10, 30, 1000), -4.214356344018088, TOL);
      assertRelativeEqual(noncentralF.inv(0.95, 10, 30, 1000), 165.3629515288862, TOL);
      assertApproxEqual(
        noncentralF.cdf(101, 10, 30, 1000) + noncentralF.sf(101, 10, 30, 1000),
        1,
        TOL
      );

      assertRelativeEqual(noncentralF.cdf(5, 10, 30, 1000), 9.05503563031408e-65, TOL);
      assertRelativeEqual(noncentralF.logpdf(5, 10, 30, 1000), -144.3264304493076, TOL);
      assertRelativeEqual(noncentralF.sf(5, 10, 30, 1000), 1, TOL);

      // (2, 1000, 1000) at x = 1 (ultra-deep lower tail)
      assertRelativeEqual(noncentralF.cdf(1, 2, 1000, 1000), 3.033141009673968e-201, TOL);
      assertRelativeEqual(noncentralF.logpdf(1, 2, 1000, 1000), -458.6154530765029, TOL);

      // CR5: deep-tail representable cases including log-weight branch (logW0 < -700)
      assertRelativeEqual(noncentralF.cdf(3 / 7, 2, 2, 2000), 0.3 * Math.exp(-700), TOL);
      const yLogW = 1e-6 / (2 + 1e-6);
      assertRelativeEqual(
        noncentralF.cdf(1e-4, 0.01, 2, 1402),
        Math.pow(yLogW, 0.005) * Math.exp(-701 * (1 - yLogW)),
        TOL
      );
    });
  });

  test(
    'handles huge ncp (CR1, CR2) and highly unequal shapes (CR3, CR4) with convergence and accuracy',
    { timeout: 5000 },
    () => {
      withPoisonedMathRandom(() => {
        // CR1: peak beyond MAX_SAFE_INTEGER terminates promptly with finite logpdf/pdf and complement
        const cr1Start = process.cpuUsage();
        const lpCr1 = noncentralF.logpdf(1e16, 10, 30, 1e17);
        const pdfCr1 = noncentralF.pdf(1e16, 10, 30, 1e17);
        const cdfCr1 = noncentralF.cdf(1e16, 10, 30, 1e17);
        const sfCr1 = noncentralF.sf(1e16, 10, 30, 1e17);
        const cr1Elapsed = cpuElapsedMs(cr1Start);
        assert.ok(
          cr1Elapsed < 250,
          `expected CR1 evaluation < 250ms CPU, got ${cr1Elapsed.toFixed(1)}ms`
        );
        // Leading Gamma(15, 1) density limit at w = 15 for x = 1e16
        let logFact14 = 0;
        for (let k = 2; k <= 14; k += 1) {
          logFact14 += Math.log(k);
        }
        const cr1LimitLogpdf = 15 * Math.log(15) - 15 - logFact14 - 16 * Math.LN10;
        assert.ok(Number.isFinite(lpCr1));
        assertRelativeEqual(lpCr1, cr1LimitLogpdf, 1e-7);
        assertRelativeEqual(pdfCr1, Math.exp(lpCr1), 1e-12);
        assertApproxEqual(cdfCr1 + sfCr1, 1, 1e-12);

        // CR2: wide Poisson mixture exceeding SERIES_MAX_STEPS matches closed-form df2 = 2
        const checkDf2Exact = (x, df1, ncp) => {
          const prod = df1 * x;
          const y = prod / (prod + 2);
          const oneMinusY = 2 / (prod + 2);
          const logY = -Math.log1p(2 / prod);
          const exactCdf = Math.exp(0.5 * df1 * logY - 0.5 * ncp * oneMinusY);
          const exactSf = 1 - exactCdf;
          const exactLogpdf =
            0.5 * df1 * logY +
            Math.log(oneMinusY) -
            Math.log(x) -
            0.5 * ncp * oneMinusY +
            Math.log(0.5 * df1 + 0.5 * ncp * y);
          const c = noncentralF.cdf(x, df1, 2, ncp);
          const s = noncentralF.sf(x, df1, 2, ncp);
          const lp = noncentralF.logpdf(x, df1, 2, ncp);
          assertRelativeEqual(c, exactCdf, TOL, `cdf(${x}, ${df1}, 2, ${ncp})`);
          assertRelativeEqual(s, exactSf, TOL, `sf(${x}, ${df1}, 2, ${ncp})`);
          assertApproxEqual(c + s, 1, 1e-12, `cdf+sf(${x}, ${df1}, 2, ${ncp})`);
          assertRelativeEqual(lp, exactLogpdf, TOL, `logpdf(${x}, ${df1}, 2, ${ncp})`);
        };
        // Hankel regime (df1 = 10, nu = 4) and Olver regime (df1 = 1000, nu = 499)
        checkDf2Exact(1e9, 10, 1e10);
        checkDf2Exact(1e7, 1000, 1e10);
        const qCr2 = noncentralF.inv(0.5, 10, 2, 1e10);
        assert.ok(Number.isFinite(qCr2) && qCr2 > 0);
        assertRelativeEqual(noncentralF.cdf(qCr2, 10, 2, 1e10), 0.5, TOL);

        // Complementarity for large ncp with df2 > 2 and large df2 (Temme + sharp step)
        for (const [x, df1, df2, ncp] of [
          [1e9, 10, 30, 1e10],
          [1e7, 1000, 30, 1e10],
          [1e9, 10, 1e8, 1e10],
        ]) {
          const c = noncentralF.cdf(x, df1, df2, ncp);
          const s = noncentralF.sf(x, df1, df2, ncp);
          const lp = noncentralF.logpdf(x, df1, df2, ncp);
          assert.ok(c > 0 && c < 1 && s > 0 && s < 1);
          assertApproxEqual(c + s, 1, 1e-12);
          assert.ok(Number.isFinite(lp));
        }

        // CR3: overflow-safe finite median bracket + true quantile exceeding Number.MAX_VALUE
        const medCr3 = noncentralF.inv(0.5, 5, 0.002, 4);
        assert.ok(
          Number.isFinite(medCr3) && medCr3 > 1e290 && medCr3 < 1e308,
          `expected finite median in (1e290, 1e308), got ${medCr3}`
        );
        assertRelativeEqual(noncentralF.sf(medCr3, 5, 0.002, 4), 0.5, TOL);
        assertRelativeEqual(noncentralF.cdf(medCr3, 5, 0.002, 4), 0.5, TOL);
        assert.ok(noncentralF.sf(Number.MAX_VALUE, 5, 0.001, 4) > 0.1);
        assert.strictEqual(noncentralF.inv(0.9, 5, 0.001, 4), Infinity);

        // CR4: highly unequal beta shapes (large df1 / small df2 and small df1 / huge df2)
        const exactCdf4a =
          Math.exp(500000 * -Math.log1p(2 / 1000000)) * Math.exp(-2 * (2 / 1000002));
        assertRelativeEqual(noncentralF.cdf(1, 1000000, 2, 4), exactCdf4a, TOL);
        assertRelativeEqual(noncentralF.inv(exactCdf4a, 1000000, 2, 4), 1, TOL);
        checkDf2Exact(1, 1000000, 4);

        // Non-integer small df2 = 2.5 with huge df1 = 1000000 (exercises betaBgrat + stableBetaln)
        const c4aNonInt = noncentralF.cdf(1, 1000000, 2.5, 4);
        const s4aNonInt = noncentralF.sf(1, 1000000, 2.5, 4);
        assertApproxEqual(c4aNonInt + s4aNonInt, 1, 1e-12);
        assertRelativeEqual(noncentralF.inv(c4aNonInt, 1000000, 2.5, 4), 1, TOL);
        assert.ok(Number.isFinite(noncentralF.logpdf(1, 1000000, 2.5, 4)));

        // Small df1 = 2, huge df2 = 1e15, ncp = 2: exact limiting noncentral chi-square(2, 2) at 2x
        const exactChi2LimitCdf = (z) => {
          const eNeg1 = Math.exp(-1);
          const eNegZ = Math.exp(-z);
          let w = eNeg1;
          let sum = 0;
          let partialExp = 1;
          let zPowOverFact = 1;
          for (let j = 0; j <= 40; j += 1) {
            if (j > 0) {
              w /= j;
              zPowOverFact *= z / j;
              partialExp += zPowOverFact;
            }
            const lowGamma = 1 - eNegZ * partialExp;
            sum += w * lowGamma;
          }
          return sum;
        };
        const expected4bCdf = exactChi2LimitCdf(1);
        const c4b = noncentralF.cdf(1, 2, 1e15, 2);
        const s4b = noncentralF.sf(1, 2, 1e15, 2);
        assertRelativeEqual(c4b, expected4bCdf, TOL);
        assertRelativeEqual(s4b, 1 - expected4bCdf, TOL);
        assertApproxEqual(c4b + s4b, 1, 1e-12);
        assertRelativeEqual(noncentralF.inv(c4b, 2, 1e15, 2), 1, TOL);
        assert.ok(Number.isFinite(noncentralF.logpdf(1, 2, 1e15, 2)));

        // Upper tail and non-unit df1 at huge df2 = 1e15
        const c4bUpper = noncentralF.cdf(10, 2, 1e15, 2);
        const s4bUpper = noncentralF.sf(10, 2, 1e15, 2);
        assertRelativeEqual(c4bUpper, exactChi2LimitCdf(10), TOL);
        assertApproxEqual(c4bUpper + s4bUpper, 1, 1e-12);
        const c4bDf3 = noncentralF.cdf(1, 3, 1e15, 2);
        const s4bDf3 = noncentralF.sf(1, 3, 1e15, 2);
        assertApproxEqual(c4bDf3 + s4bDf3, 1, 1e-12);
        assertRelativeEqual(noncentralF.inv(c4bDf3, 3, 1e15, 2), 1, TOL);
      });
    }
  );

  test('preserves overflow-safe tails (FA-f000ddb10f3e), subnormal arguments, and tiny positive ncp', () => {
    withPoisonedMathRandom(() => {
      // FA-f000ddb10f3e: df1 * x overflows to Infinity
      assertRelativeEqual(noncentralF.sf(1e308, 4, 2, 4), 2e-308, TOL);
      assertRelativeEqual(noncentralF.logpdf(1e308, 4, 2, 4), -1417.6992701037723, TOL);
      assertRelativeEqual(noncentralF.sf(1e300, 4, 2, 4), 2e-300, TOL);
      assertApproxEqual(noncentralF.cdf(1e308, 4, 2, 4), 1, 1e-12);
      assert.strictEqual(noncentralF.sf(1e308, 4, 2, 0), centralF.sf(1e308, 4, 2));
      assert.strictEqual(noncentralF.logpdf(1e308, 4, 2, 0), centralF.logpdf(1e308, 4, 2));

      // Underflowing oneMinusY with tiny df2 stays strictly below 1 and positive
      const sfTinyDf2 = noncentralF.sf(1e308, 4, 1e-16, 4);
      assert.ok(Number.isFinite(sfTinyDf2) && sfTinyDf2 > 0.999999999999 && sfTinyDf2 < 1);

      // Small-x guard prevents oneMinusY rounding to 1 from masking small-df1 drop
      assertRelativeEqual(
        noncentralF.sf(1e-20, 0.02, 2, 4),
        1 - Math.exp(-2) * Math.pow(1e-22, 0.01),
        TOL
      );

      // Subnormal y in lower tail preserves positive exact cdf
      assertRelativeEqual(
        noncentralF.cdf(1e-308, 1, 2, 4),
        Math.exp(-2) * Math.sqrt(0.5e-308),
        TOL
      );

      // Zero-tail underflow cases return 0 without hitting SERIES_MAX_STEPS
      assert.strictEqual(noncentralF.cdf(1e-308, 5, 10, 4), 0);
      assert.strictEqual(noncentralF.cdf(1e-308, 5, 10, 1000), 0);
      assert.strictEqual(noncentralF.sf(1e308, 10, 500, 4), 0);
      assert.strictEqual(noncentralF.sf(1e308, 10, 500, 1000), 0);

      // Subnormal positive ncp where 0.5 * ncp underflows to 0
      assertRelativeEqual(noncentralF.pdf(2, 5, 10, Number.MIN_VALUE), centralF.pdf(2, 5, 10), TOL);
      assertRelativeEqual(
        noncentralF.logpdf(2, 5, 10, Number.MIN_VALUE),
        centralF.logpdf(2, 5, 10),
        TOL
      );
      assertRelativeEqual(noncentralF.cdf(2, 5, 10, Number.MIN_VALUE), centralF.cdf(2, 5, 10), TOL);
      assertRelativeEqual(noncentralF.sf(2, 5, 10, Number.MIN_VALUE), centralF.sf(2, 5, 10), TOL);
      assertRelativeEqual(
        noncentralF.inv(0.95, 5, 10, Number.MIN_VALUE),
        centralF.inv(0.95, 5, 10),
        TOL
      );
    });
  });

  test('enforces exact support boundaries, moment existence thresholds, and inv round-trips', () => {
    withPoisonedMathRandom(() => {
      // x < 0 and x = -Infinity
      for (const x of [-1, -Infinity]) {
        assert.strictEqual(noncentralF.pdf(x, 5, 10, 4), 0);
        assert.strictEqual(noncentralF.logpdf(x, 5, 10, 4), -Infinity);
        assert.strictEqual(noncentralF.cdf(x, 5, 10, 4), 0);
        assert.strictEqual(noncentralF.sf(x, 5, 10, 4), 1);
      }

      // x === Infinity
      for (const df1 of [1, 2, 5]) {
        assert.strictEqual(noncentralF.pdf(Infinity, df1, 10, 4), 0);
        assert.strictEqual(noncentralF.logpdf(Infinity, df1, 10, 4), -Infinity);
        assert.strictEqual(noncentralF.cdf(Infinity, df1, 10, 4), 1);
        assert.strictEqual(noncentralF.sf(Infinity, df1, 10, 4), 0);
      }

      // x === 0 across df1 < 2, df1 === 2, df1 > 2
      assert.strictEqual(noncentralF.cdf(0, 1, 10, 4), 0);
      assert.strictEqual(noncentralF.sf(0, 1, 10, 4), 1);
      assert.strictEqual(noncentralF.pdf(0, 1, 10, 4), Infinity);
      assert.strictEqual(noncentralF.logpdf(0, 1, 10, 4), Infinity);

      assert.strictEqual(noncentralF.cdf(0, 2, 10, 4), 0);
      assert.strictEqual(noncentralF.sf(0, 2, 10, 4), 1);
      assertRelativeEqual(noncentralF.pdf(0, 2, 10, 4), Math.exp(-2), 1e-15);
      assert.strictEqual(noncentralF.logpdf(0, 2, 10, 4), -2);
      assert.strictEqual(noncentralF.pdf(0, 2, 10, 0), 1);
      assert.strictEqual(Object.is(noncentralF.logpdf(0, 2, 10, 0), 0), true);

      assert.strictEqual(noncentralF.cdf(0, 5, 10, 4), 0);
      assert.strictEqual(noncentralF.sf(0, 5, 10, 4), 1);
      assert.strictEqual(noncentralF.pdf(0, 5, 10, 4), 0);
      assert.strictEqual(noncentralF.logpdf(0, 5, 10, 4), -Infinity);

      // Moment undefined thresholds and huge-df2 overflow safety
      for (const df2 of [0.5, 1, 2]) {
        assert.strictEqual(noncentralF.mean(5, df2, 4), undefined);
      }
      for (const df2 of [0.5, 1, 2, 3, 4]) {
        assert.strictEqual(noncentralF.variance(5, df2, 4), undefined);
      }
      assertRelativeEqual(noncentralF.mean(10, 1e150, 4), 1.4, 1e-12);
      assertRelativeEqual(noncentralF.variance(10, 1e150, 4), 0.36, 1e-12);

      // inv endpoints and round-trips across low-df2 and large-ncp regimes
      assert.strictEqual(noncentralF.inv(0, 5, 10, 4), 0);
      assert.strictEqual(noncentralF.inv(1, 5, 10, 4), Infinity);
      assert.strictEqual(noncentralF.inv(0, 5, 10, 0), 0);
      assert.strictEqual(noncentralF.inv(1, 5, 10, 0), Infinity);

      const probs = [1e-6, 0.01, 0.25, 0.5, 0.75, 0.99, 0.999999];
      for (const [df1, df2, ncp] of [
        [5, 10, 4],
        [0.5, 0.5, 4],
        [10, 30, 1000],
      ]) {
        for (const p of probs) {
          const q = noncentralF.inv(p, df1, df2, ncp);
          assert.ok(
            Number.isFinite(q) && q > 0,
            `expected finite positive inv(${p}, ${df1}, ${df2}, ${ncp})`
          );
          if (p <= 0.5) {
            assertRelativeEqual(noncentralF.cdf(q, df1, df2, ncp), p, TOL);
          } else {
            assertRelativeEqual(noncentralF.sf(q, df1, df2, ncp), 1 - p, TOL);
          }
        }
      }
    });
  });
});

describe('noncentralF seeded sampling under poisoned Math.random', () => {
  test('uses injected rng with 0 args across df1 > 1, df1 <= 1, and ncp === 0 and matches CLT mean/variance', () => {
    withPoisonedMathRandom(() => {
      for (const [df1, df2, ncp] of [
        [5, 10, 4],
        [1, 10, 4],
        [0.5, 10, 4],
        [5, 10, 0],
      ]) {
        const receivedArgs = [];
        const baseRng = createSeededRandom(`spy-ncf-${df1}-${df2}-${ncp}`);
        const spyRng = (...args) => {
          receivedArgs.push(args);
          return baseRng();
        };
        const val = noncentralF.sample(df1, df2, ncp, spyRng);
        assert.ok(
          Number.isFinite(val) && val >= 0,
          `expected finite non-negative sample, got ${val}`
        );
        assert.ok(receivedArgs.length > 0, 'sample must invoke injected rng');
        for (const args of receivedArgs) {
          assert.deepStrictEqual(args, []);
        }

        const drawBatch = (seed) => {
          const rng = createSeededRandom(seed);
          return Array.from({ length: 12 }, () => noncentralF.sample(df1, df2, ncp, rng));
        };
        assert.deepStrictEqual(drawBatch('seed-a'), drawBatch('seed-a'));
        assert.notDeepStrictEqual(drawBatch('seed-a'), drawBatch('seed-b'));
      }

      // 5-SE CLT empirical mean and variance checks for df1 > 1 and df1 <= 1 (small & large lambda)
      const n = 10000;
      for (const [df1, df2, ncp, seed] of [
        [5, 20, 4, 'clt-ncf-gt1'],
        [0.5, 20, 4, 'clt-ncf-le1'],
        [1, 20, 12, 'clt-ncf-eq1'],
        [0.5, 20, 30, 'clt-ncf-large-poisson'],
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
        const empMean = sum / n;
        const empVar = sumSq / n;
        const meanTol = 5 * Math.sqrt(expectedVar / n);
        assertApproxEqual(empMean, expectedMean, meanTol, `CLT mean (${df1}, ${df2}, ${ncp})`);
        assertRelativeEqual(
          empVar,
          expectedVar,
          0.12,
          `empirical variance (${df1}, ${df2}, ${ncp})`
        );
      }
    });
  });
});

describe('noncentralF invalid parameter/input guards and #328 scaling probe', () => {
  test('returns NaN for invalid parameters/inputs without consuming rng and throws TypeError on non-function rng', () => {
    withPoisonedMathRandom(() => {
      const invalidParamSets = [
        [0, 10, 4],
        [-2, 10, 4],
        [Infinity, 10, 4],
        [NaN, 10, 4],
        [5, 0, 4],
        [5, -3, 4],
        [5, Infinity, 4],
        [5, NaN, 4],
        [5, 10, -1],
        [5, 10, -1e-300],
        [5, 10, Infinity],
        [5, 10, NaN],
      ];

      let rngCalled = false;
      const unusedRng = () => {
        rngCalled = true;
        return 0.5;
      };

      for (const [df1, df2, ncp] of invalidParamSets) {
        for (const x of [-1, 0, 2, Infinity, NaN]) {
          assert.strictEqual(Number.isNaN(noncentralF.pdf(x, df1, df2, ncp)), true);
          assert.strictEqual(Number.isNaN(noncentralF.logpdf(x, df1, df2, ncp)), true);
          assert.strictEqual(Number.isNaN(noncentralF.cdf(x, df1, df2, ncp)), true);
          assert.strictEqual(Number.isNaN(noncentralF.sf(x, df1, df2, ncp)), true);
        }
        for (const p of [0, 0.5, 1, NaN]) {
          assert.strictEqual(Number.isNaN(noncentralF.inv(p, df1, df2, ncp)), true);
        }
        assert.strictEqual(Number.isNaN(noncentralF.mean(df1, df2, ncp)), true);
        assert.strictEqual(Number.isNaN(noncentralF.variance(df1, df2, ncp)), true);
        assert.strictEqual(Number.isNaN(noncentralF.sample(df1, df2, ncp, unusedRng)), true);
      }
      assert.strictEqual(rngCalled, false, 'sample must not consume rng on invalid params');

      // NaN x/p and out-of-range p with valid params (both ncp > 0 and ncp === 0)
      for (const ncp of [0, 4]) {
        assert.strictEqual(Number.isNaN(noncentralF.pdf(NaN, 5, 10, ncp)), true);
        assert.strictEqual(Number.isNaN(noncentralF.logpdf(NaN, 5, 10, ncp)), true);
        assert.strictEqual(Number.isNaN(noncentralF.cdf(NaN, 5, 10, ncp)), true);
        assert.strictEqual(Number.isNaN(noncentralF.sf(NaN, 5, 10, ncp)), true);
        for (const badP of [-Infinity, -0.1, 1.1, Infinity, NaN]) {
          assert.strictEqual(Number.isNaN(noncentralF.inv(badP, 5, 10, ncp)), true);
        }
      }

      // Non-function rng throws TypeError even on invalid params
      assert.throws(() => noncentralF.sample(5, 10, 4), TypeError);
      for (const badRng of [undefined, null, 42, 'rng', {}]) {
        assert.throws(() => noncentralF.sample(5, 10, 4, badRng), TypeError);
        assert.throws(() => noncentralF.sample(-1, 10, 4, badRng), TypeError);
      }
    });
  });

  test('#328 scaling probe: sublinear O(sqrt(ncp)) sweep doubling and O(1) zero-tail early termination', () => {
    withPoisonedMathRandom(() => {
      const sizes = [500, 1000, 2000, 4000];
      const reps = 5;
      const evalBatch = (ncp) => {
        const x = (10 + ncp) / 10;
        let acc = 0;
        for (let r = 0; r < reps; r += 1) {
          const c = noncentralF.cdf(x, 10, 30, ncp);
          const s = noncentralF.sf(x, 10, 30, ncp);
          const lp = noncentralF.logpdf(x, 10, 30, ncp);
          const q = noncentralF.inv(0.5, 10, 30, ncp);
          assert.ok(Number.isFinite(c) && c > 0.4 && c < 0.6);
          assert.ok(Number.isFinite(s) && s > 0.4 && s < 0.6);
          assert.ok(Number.isFinite(lp) && lp < 0);
          assert.ok(Number.isFinite(q) && q > 0);
          acc += c + s + lp + q;
        }
        return acc;
      };

      // Warm up JIT before interleaved CPU-time measurements
      for (const ncp of sizes) {
        assert.ok(Number.isFinite(evalBatch(ncp)));
      }

      const samplesBySize = new Map(sizes.map((ncp) => [ncp, []]));
      for (let trial = 0; trial < 5; trial += 1) {
        for (const ncp of sizes) {
          const cpuStart = process.cpuUsage();
          assert.ok(Number.isFinite(evalBatch(ncp)));
          samplesBySize.get(ncp).push(cpuElapsedMs(cpuStart));
        }
      }

      const medianMs = new Map();
      for (const ncp of sizes) {
        const samples = samplesBySize.get(ncp).sort((a, b) => a - b);
        medianMs.set(ncp, samples[2]);
      }

      const r1 = medianMs.get(1000) / Math.max(medianMs.get(500), 1e-6);
      const r2 = medianMs.get(2000) / Math.max(medianMs.get(1000), 1e-6);
      const r3 = medianMs.get(4000) / Math.max(medianMs.get(2000), 1e-6);
      const r4x = medianMs.get(4000) / Math.max(medianMs.get(1000), 1e-6);
      assert.ok(r1 < 3.0, `expected cpu(1000)/cpu(500) < 3.0, got ${r1.toFixed(2)}`);
      assert.ok(r2 < 3.0, `expected cpu(2000)/cpu(1000) < 3.0, got ${r2.toFixed(2)}`);
      assert.ok(r3 < 3.0, `expected cpu(4000)/cpu(2000) < 3.0, got ${r3.toFixed(2)}`);
      assert.ok(r4x < 3.5, `expected cpu(4000)/cpu(1000) < 3.5, got ${r4x.toFixed(2)}`);

      // Zero-tail early termination must stay O(1) across ncp = 4 / 1000 / 10000
      const zeroTailStart = process.cpuUsage();
      for (const ncp of [4, 1000, 10000]) {
        for (let i = 0; i < 100; i += 1) {
          assert.strictEqual(noncentralF.cdf(1e-308, 5, 10, ncp), 0);
          assert.strictEqual(noncentralF.sf(1e308, 10, 500, ncp), 0);
        }
      }
      const zeroTailElapsed = cpuElapsedMs(zeroTailStart);
      assert.ok(
        zeroTailElapsed < 250,
        `expected 600 zero-tail calls < 250ms CPU, got ${zeroTailElapsed.toFixed(1)}ms`
      );
    });
  });
});
