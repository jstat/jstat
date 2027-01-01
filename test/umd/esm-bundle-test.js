'use strict';

const { after, before, describe, test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const {
  EXPECTED_DISTRIBUTION_NAMES,
  EXPECTED_DISTRIBUTION_PROTO_METHODS,
  EXPECTED_DISTRIBUTION_STATIC_METHODS,
  EXPECTED_MODELS_KEYS,
  EXPECTED_PROTOTYPE_KEYS_V2,
  EXPECTED_PROTOTYPE_TYPE_OVERRIDES,
  EXPECTED_STATIC_KEYS,
  EXPECTED_STATIC_TYPE_OVERRIDES,
  EXPECTED_UTILS_KEYS,
} = require('../compat/api-surface-data.js');
const { assertExactSurface, compareLex } = require('../compat/surface-assert.js');
const { assertApproxEqual, assertRelativeEqual, createSeededRandom } = require('../helpers.js');

const ESM_BUNDLE_PATH = path.resolve(__dirname, '..', '..', 'dist', 'jstat.esm.mjs');
const SRC_INDEX_PATH = path.resolve(__dirname, '..', '..', 'src', 'index.ts');
const ORIGINAL_MATH_RANDOM = Math.random;

const DISTRIBUTION_SAMPLER_CASES = [
  ['arcsine', 'sample', [0, 4]],
  ['beta', 'sample', [2, 3]],
  ['cauchy', 'sample', [1, 2]],
  ['centralF', 'sample', [5, 10]],
  ['chisquare', 'sample', [4]],
  ['exponential', 'sample', [2]],
  ['gamma', 'sample', [2, 3]],
  ['invgamma', 'sample', [3, 2]],
  ['laplace', 'sample', [1, 2]],
  ['lognormal', 'sample', [0.5, 0.75]],
  ['noncentralF', 'sample', [5, 10, 4]],
  ['normal', 'sample', [1, 2]],
  ['poisson', 'sample', [4]],
  ['poisson', 'sampleLarge', [25]],
  ['poisson', 'sampleSmall', [4]],
  ['skewnormal', 'sample', [0, 1, 4]],
  ['studentt', 'sample', [6]],
  ['triangular', 'sample', [1, 11, 5]],
  ['uniform', 'sample', [2, 6]],
  ['weibull', 'sample', [2, 1.5]],
];

function withPoisonedMathRandom(facade, savedFacadeRandom, fn) {
  const savedMathRandom = Math.random;
  Math.random = () => {
    throw new Error('Math.random must not be called when explicit rng is supplied');
  };
  try {
    return fn();
  } finally {
    Math.random = savedMathRandom;
    facade.setRandom(savedFacadeRandom);
  }
}

describe('dist/jstat.esm.mjs dynamic ESM loading, API surface, and ADR-006 parity', () => {
  let esm;
  let srcEntry;
  let originalFacadeRandom;

  before(async () => {
    assert.strictEqual(globalThis.jStat, undefined, 'globalThis.jStat must be undefined pre-load');
    esm = await import(pathToFileURL(ESM_BUNDLE_PATH).href);
    srcEntry = await import(pathToFileURL(SRC_INDEX_PATH).href);
    originalFacadeRandom = esm.default._random_fn;
  });

  after(() => {
    assert.strictEqual(Math.random, ORIGINAL_MATH_RANDOM, 'Math.random must remain restored');
    if (esm && esm.default) {
      assert.strictEqual(
        esm.default._random_fn,
        originalFacadeRandom,
        'jStat._random_fn must remain restored'
      );
    }
    assert.strictEqual(globalThis.jStat, undefined, 'globalThis.jStat must remain undefined');
  });

  test('default jStat facade is callable with/without new and exposes exact 188/106 v2 surface', () => {
    const jStat = esm.default;

    assert.strictEqual(typeof jStat, 'function');
    assert.strictEqual(esm.jStat, jStat);
    assert.strictEqual(jStat.jStat, jStat);
    assert.strictEqual(jStat.fn, jStat.prototype);
    assert.strictEqual(globalThis.jStat, undefined);
    assert.strictEqual(jStat.prototype.length, 0);

    const called = jStat([1, 2, 3]);
    assert.strictEqual(called instanceof jStat, true);
    assert.strictEqual(called.mean(), 2);
    assert.deepStrictEqual(called.toArray(), [1, 2, 3]);

    const constructed = new jStat([1, 2, 3]);
    assert.strictEqual(constructed instanceof jStat, true);
    assert.strictEqual(constructed.mean(), 2);
    assert.deepStrictEqual(constructed.toArray(), [1, 2, 3]);

    assert.deepStrictEqual(
      jStat([
        [1, 2],
        [3, 4],
      ])
        .transpose()
        .toArray(),
      [
        [1, 3],
        [2, 4],
      ]
    );
    assert.deepStrictEqual(jStat(0, 10, 5).toArray(), [0, 2.5, 5, 7.5, 10]);

    const groups = jStat([
      [1, 2, 3],
      [4, 5, 6],
    ]);
    assert.strictEqual(groups.anovaftest(), groups.anovaftes());
    assert.strictEqual(jStat.prototype.anovaftest, jStat.prototype.anovaftes);
    assert.strictEqual(
      Object.prototype.propertyIsEnumerable.call(jStat.prototype, 'anovaftest'),
      true
    );

    assertExactSurface(
      jStat,
      EXPECTED_STATIC_KEYS,
      'dist/jstat.esm.mjs (default)',
      EXPECTED_STATIC_TYPE_OVERRIDES
    );
    assertExactSurface(
      jStat.prototype,
      EXPECTED_PROTOTYPE_KEYS_V2,
      'dist/jstat.esm.mjs (prototype)',
      EXPECTED_PROTOTYPE_TYPE_OVERRIDES
    );
    assertExactSurface(jStat.utils, EXPECTED_UTILS_KEYS, 'dist/jstat.esm.mjs (utils)');
    assertExactSurface(jStat.models, EXPECTED_MODELS_KEYS, 'dist/jstat.esm.mjs (models)');

    let totalStaticDistMethods = 0;
    let totalProtoDistMethods = 0;
    for (const name of EXPECTED_DISTRIBUTION_NAMES) {
      assert.strictEqual(typeof jStat[name], 'function', `jStat.${name}`);
      assert.strictEqual(typeof jStat.prototype[name], 'function', `jStat.prototype.${name}`);
      assertExactSurface(
        jStat[name],
        EXPECTED_DISTRIBUTION_STATIC_METHODS[name],
        `dist/jstat.esm.mjs (jStat.${name})`
      );
      assertExactSurface(
        jStat[name].prototype,
        EXPECTED_DISTRIBUTION_PROTO_METHODS,
        `dist/jstat.esm.mjs (jStat.${name}.prototype)`
      );
      totalStaticDistMethods += EXPECTED_DISTRIBUTION_STATIC_METHODS[name].length;
      totalProtoDistMethods += EXPECTED_DISTRIBUTION_PROTO_METHODS.length;
    }
    assert.strictEqual(totalStaticDistMethods, 211);
    assert.strictEqual(totalProtoDistMethods, 250);
  });

  test('exports exact 191 namespace symbols (default, jStat, and all 189 pure-core exports)', () => {
    const actualKeys = Object.keys(esm).sort(compareLex);
    const expectedKeys = Object.keys(srcEntry).sort(compareLex);

    assert.strictEqual(actualKeys.length, 191);
    assert.deepStrictEqual(actualKeys, expectedKeys);
    assert.strictEqual(esm.JSTAT_V2_VERSION, '2.0.0');
    assert.strictEqual('JSTAT_V2_VERSION' in esm.default, false);
    assert.strictEqual('createJStatFacade' in esm, false);

    for (const name of EXPECTED_DISTRIBUTION_NAMES) {
      assert.strictEqual(typeof esm[name], 'object', `named distribution '${name}'`);
      assertExactSurface(
        esm[name],
        EXPECTED_DISTRIBUTION_STATIC_METHODS[name],
        `dist/jstat.esm.mjs (named ${name})`
      );
    }

    assert.strictEqual(esm.mean([1, 2, 3, 4]), 2.5);
    assertApproxEqual(esm.stdev([1, 2, 3, 4], true), Math.sqrt(5 / 3), 1e-12);
    assert.strictEqual(esm.gammafn(5), 24);
    assert.strictEqual(esm.uppRegGamma, esm.default.uppRegGamma);
    assertRelativeEqual(
      esm.uppRegGamma(2, 161.1336015828745 / 2),
      8.352114133839945e-34,
      1e-13
    );
    assertApproxEqual(esm.normal.cdf(0, 0, 1), 0.5, 1e-12);
    assert.strictEqual(esm.arcsine.mode(0, 1), undefined);
    assert.strictEqual(Number.isFinite(esm.kumaraswamy.variance(2, 3)), true);
    assertRelativeEqual(
      esm.beta.sf(0.99, 2, 10),
      Math.pow(1 - 0.99, 10) * (1 + 10 * 0.99),
      1e-12
    );
    assertApproxEqual(esm.beta.logpdf(0.5, 1000, 5000), -1451.6858435839486, 1e-9);
    assertRelativeEqual(
      esm.kumaraswamy.sf(1 - Number.EPSILON / 2, 0.25, 0.5),
      5.268356063861746e-9,
      1e-12
    );
    assert.strictEqual(esm.triangular.sf(5e-201, 0, 1e-200, 5e-201), 0.5);
    assertApproxEqual(esm.tukey.sf(3, 2, 100), 1 - 0.9636331, 1e-7);
    assert.strictEqual(esm.tukey.logpdf, undefined);
    assertRelativeEqual(esm.chisquare.sf(161.1336015828745, 4), 8.352114133839941e-34, 1e-13);
    assertRelativeEqual(esm.gamma.sf(0.5, 1e-15, 1), 5.59773594776161e-16, 1e-12);
    assertRelativeEqual(esm.chisquare.sf(1, 2e-15), 5.59773594776161e-16, 1e-12);
    assertApproxEqual(esm.gamma.logpdf(1000, 5, 1), -975.5470327144194, 1e-9);
    assertRelativeEqual(esm.centralF.sf(1e308, 4, 2), 1e-308, 1e-12);
    assertApproxEqual(esm.centralF.sf(1e308, 2, 1e-16), 0.9999999999999627, 1e-15);
    assert.strictEqual(esm.centralF.logpdf(0, 1, 5), Infinity);
    assert.strictEqual(esm.gamma.logpdf(Infinity, 2, 1), -Infinity);
    assertRelativeEqual(esm.weibull.sf(10, 1, 2), Math.exp(-100), 1e-12);
    assertRelativeEqual(esm.binomial.sf(99, 100, 0.5), Math.pow(0.5, 100), 1e-12);
    assertApproxEqual(esm.binomial.logpdf(5000, 10000, 0.5), -4.830986538647267, 1e-10);
    assert.strictEqual(esm.binomial.inv(0.016462853, 200, 0.3), 46);
    assert.strictEqual(esm.default.binomial(200, 0.3).inv(0.016462853), 46);
    assertRelativeEqual(esm.hypgeom.sf(9, 100, 10, 10), 1 / 17310309456440, 1e-12);
    assertRelativeEqual(esm.hypgeom.sf(1, 1e12, 1e6, 1e6), 0.26424111765688874, 1e-12);
    assert.strictEqual(esm.hypgeom.logpdf(0, 0, 0, 0), 0);
    assertRelativeEqual(esm.negbin.sf(1, 1e-10, 0.25), 6.362943611277721e-11, 1e-12);
    assertApproxEqual(esm.negbin.logpdf(3, 0.5, 0.4), -3.1537730470407292, 1e-12);
    assertRelativeEqual(esm.poisson.sf(50, 10), 3.6200015809232306e-20, 1e-12);
    assertApproxEqual(esm.poisson.logpdf(4000, 4000), -5.0659841865890485, 1e-10);
    assertRelativeEqual(esm.normal.sf(25, 0, 1), 3.056696706382561e-138, 1e-12);
    assertApproxEqual(esm.normal.logpdf(100, 0, 1), -5000.918938533205, 1e-10);
    assertRelativeEqual(esm.lognormal.sf(Math.exp(25), 0, 1), 3.056696706382561e-138, 1e-12);
    assertApproxEqual(esm.lognormal.logpdf(Math.exp(100), 0, 1), -5100.918938533205, 1e-10);
    assertRelativeEqual(esm.cauchy.sf(1e12, 0, 1), 1 / (Math.PI * 1e12), 1e-12);
    assertApproxEqual(
      esm.cauchy.logpdf(1e200, 0, 1),
      -Math.log(Math.PI) - 2 * Math.log(1e200),
      1e-12
    );
    assertRelativeEqual(esm.laplace.sf(100, 0, 1), 0.5 * Math.exp(-100), 1e-12);
    assertApproxEqual(esm.laplace.logpdf(1000, 0, 1), -Math.LN2 - 1000, 1e-12);
    assertApproxEqual(esm.laplace.inv(0.95, -1, 2), 3.605170185988091, 1e-12);
    assertRelativeEqual(esm.laplace.inv(1e-100, 0, 1), Math.log(2e-100), 1e-12);
    assertRelativeEqual(
      esm.laplace.inv(1 - 1e-15, 0, 1),
      -Math.log(2 * (1 - (1 - 1e-15))),
      1e-12
    );
    assert.strictEqual(esm.default.laplace(0, 1).inv(0.5), 0);
    assertApproxEqual(esm.default.laplace(-1, 2).inv(0.95), 3.605170185988091, 1e-12);
    assertRelativeEqual(esm.studentt.sf(10, 400), 1.8317732047783824e-21, 1e-12);
    assertRelativeEqual(esm.studentt.cdf(-1e9, 2), 5e-19, 1e-10);
    assertApproxEqual(esm.studentt.logpdf(100, 10000), -3467.001439923211, 1e-9);
    assertRelativeEqual(esm.noncentralt.sf(1e6, 2, 1e6), 0.6321205588281898, 1e-12);
    assertApproxEqual(esm.noncentralt.logpdf(1e6, 2, 1e6), -14.122363377406328, 1e-10);
    assertRelativeEqual(esm.noncentralt.inv(0.99, 10, 40), 79.2432286178877, 1e-10);
    assertRelativeEqual(esm.default.noncentralt(10, 2).inv(0.5), 2.05369115111849, 1e-10);
    assertRelativeEqual(esm.skewnormal.cdf(1, 0, 1, 4), 0.68269031010612, 1e-12);
    assertRelativeEqual(esm.skewnormal.cdf(0, 0, 1, 1e16), 3.183098861837907e-17, 1e-12);
    assertRelativeEqual(esm.skewnormal.sf(0, 0, 1, -1e16), 3.183098861837907e-17, 1e-12);
    assertRelativeEqual(esm.skewnormal.mode(0, 1, 4), 0.4169729949738886, 1e-12);
    assertRelativeEqual(esm.default.skewnormal(2, 3, -2.5).inv(0.75), 1.21605301670095, 1e-12);
    assertRelativeEqual(
      esm.default([1]).skewnormal(0, 1, 4).pdf().toArray()[0],
      0.483926122011621,
      1e-12
    );
    assertRelativeEqual(esm.noncentralF.cdf(2, 5, 10, 4), 0.576412027886179, 1e-11);
    assertRelativeEqual(esm.noncentralF.sf(1e308, 4, 2, 4), 2e-308, 1e-11);
    assertRelativeEqual(esm.noncentralF.logpdf(1e308, 4, 2, 4), -1417.6992701037723, 1e-11);
    assertRelativeEqual(esm.default.noncentralF(3, 20, 12).inv(0.95), 12.1132375364087, 1e-11);
    assertRelativeEqual(
      esm.default([2]).noncentralF(5, 10, 4).pdf().toArray()[0],
      0.263462910821591,
      1e-11
    );
    assert.throws(() => esm.default.noncentralF(5, 10, 4).median(), TypeError);
    assert.throws(() => esm.default.noncentralF(5, 10, 4).mode(), TypeError);
    assertRelativeEqual(
      esm.default.chisquare(4).sf(161.1336015828745),
      8.352114133839941e-34,
      1e-13
    );
    assertApproxEqual(esm.default.normal(0, 1).logpdf(100), -5000.918938533205, 1e-10);
    const boundSf = esm.default([0, 1]).normal(0, 1).sf().toArray();
    assertApproxEqual(boundSf[0], 0.5, 1e-12);
    assertApproxEqual(boundSf[1], esm.normal.sf(1, 0, 1), 1e-12);
    assert.strictEqual(Number.isNaN(esm.default([0, 1]).normal(0, 1).sf(NaN)), true);
    assert.strictEqual(Number.isNaN(esm.default.normal(0, 1).logpdf(NaN)), true);
    assert.throws(() => esm.default.tukey(3, 10).logpdf(2), TypeError);
    assert.throws(() => esm.default.tukey(3, 10).logpdf([]), TypeError);
    assert.throws(() => esm.default([]).tukey(3, 10).logpdf(), TypeError);

    const fit = esm.ols(
      [1, 3, 5],
      [
        [1, 0],
        [1, 1],
        [1, 2],
      ]
    );
    assertApproxEqual(fit.coef[0], 1, 1e-12);
    assertApproxEqual(fit.coef[1], 2, 1e-12);
    assertApproxEqual(fit.R2, 1, 1e-12);

    const welchA = [0, 5, 29, 3, 4];
    const welchB = [9, 4, 5, 6, 4, 2, 3, 1, 2, 4];
    assertApproxEqual(esm.welchDof(welchA, welchB), 4.154605213705262, 1e-12);
    assertApproxEqual(esm.welchttest(welchA, welchB), 0.47224236678397613, 1e-12);
    assertApproxEqual(esm.welchttest(welchA, welchB, 1), 0.23612118339198807, 1e-12);
    assertApproxEqual(esm.ttest2(welchA, welchB), 0.47224236678397613, 1e-12);
    assertApproxEqual(esm.ttest2(welchA, welchB, 2, true), 0.28048607510982404, 1e-12);
    assertApproxEqual(esm.default.welchDof(welchA, welchB), 4.154605213705262, 1e-12);
    assertApproxEqual(esm.default.welchttest(welchA, welchB), 0.47224236678397613, 1e-12);
    assertApproxEqual(esm.default.ttest2(welchA, welchB, 2, true), 0.28048607510982404, 1e-12);

    const optCore = esm.optimize((x) => (x - 1 / 3) ** 2, 0, 1);
    assert.strictEqual(optCore.converged, true);
    assertApproxEqual(optCore.minimum, 1 / 3, 1e-8);
    assertApproxEqual(optCore.objective, 0, 1e-15);

    const optFacadeMax = esm.default.optimize((x) => esm.normal.pdf(x, 2.5, 1.2), -5, 10, {
      maximum: true,
    });
    assert.strictEqual(optFacadeMax.converged, true);
    assertApproxEqual(optFacadeMax.maximum, 2.5, 1e-7);
    assertApproxEqual(optFacadeMax.objective, esm.normal.pdf(2.5, 2.5, 1.2), 1e-12);
  });

  test('preserves ADR-006 pure-core vs. facade signatures for rungekutta and all 23 samplers', () => {
    const jStat = esm.default;
    const deriv = (t, u) => -2 * t * u;

    assert.strictEqual(esm.rungekutta.length, 1);
    assert.strictEqual(jStat.rungekutta.length, 6);

    const coreRk = esm.rungekutta({
      f: deriv,
      h: 0.0625,
      p: 0.9375,
      t0: 0,
      u0: 1,
      order: 4,
    });
    const facadeRk = jStat.rungekutta(deriv, 0.0625, 0.9375, 0, 1, 4);
    assertApproxEqual(coreRk, facadeRk, 1e-12);
    assertApproxEqual(coreRk, Math.exp(-1), 1e-5);
    assert.throws(
      () => esm.rungekutta({ f: deriv, h: 0, p: 1, t0: 0, u0: 1, order: 4 }),
      RangeError
    );
    assert.throws(() => jStat.rungekutta(deriv, 0, 1, 0, 1, 4), RangeError);

    // Pure-core samplers reject missing explicit rng with TypeError.
    assert.throws(() => esm.rand(2, 2), TypeError);
    assert.throws(() => esm.randn(), TypeError);
    assert.throws(() => esm.randg(2), TypeError);
    assert.throws(() => esm.normal.sample(0, 1), TypeError);
    assert.throws(() => esm.skewnormal.sample(0, 1, 4), TypeError);
    assert.throws(() => esm.noncentralF.sample(5, 10, 4), TypeError);

    withPoisonedMathRandom(jStat, originalFacadeRandom, () => {
      const randSeed = 'esm-bundle-rand';
      jStat.setRandom(createSeededRandom(randSeed));
      assert.deepStrictEqual(esm.rand(2, 3, createSeededRandom(randSeed)), jStat.rand(2, 3));

      const randnSeed = 'esm-bundle-randn';
      jStat.setRandom(createSeededRandom(randnSeed));
      assert.strictEqual(esm.randn(createSeededRandom(randnSeed)), jStat.randn());

      const randgSeed = 'esm-bundle-randg';
      jStat.setRandom(createSeededRandom(randgSeed));
      assert.strictEqual(esm.randg(2.5, createSeededRandom(randgSeed)), jStat.randg(2.5));

      assert.strictEqual(DISTRIBUTION_SAMPLER_CASES.length, 20);
      for (const [distName, methodName, params] of DISTRIBUTION_SAMPLER_CASES) {
        const coreFn = esm[distName][methodName];
        const facadeFn = jStat[distName][methodName];
        assert.strictEqual(
          coreFn.length,
          facadeFn.length + 1,
          `${distName}.${methodName} core arity must equal facade arity + 1`
        );

        const seed = `esm-bundle-${distName}-${methodName}`;
        jStat.setRandom(createSeededRandom(seed));
        const coreVal = coreFn(...params, createSeededRandom(seed));
        const facadeVal = facadeFn(...params);
        assert.strictEqual(
          Object.is(coreVal, facadeVal),
          true,
          `${distName}.${methodName} seeded parity`
        );
      }
    });
  });
});
