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
const { assertApproxEqual, createSeededRandom } = require('../helpers.js');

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
  ['normal', 'sample', [1, 2]],
  ['poisson', 'sample', [4]],
  ['poisson', 'sampleLarge', [25]],
  ['poisson', 'sampleSmall', [4]],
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

  test('default jStat facade is callable with/without new and exposes exact 181/104 v2 surface', () => {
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
    assert.strictEqual(totalStaticDistMethods, 145);
    assert.strictEqual(totalProtoDistMethods, 184);
  });

  test('exports exact 184 namespace symbols (default, jStat, and all 182 pure-core exports)', () => {
    const actualKeys = Object.keys(esm).sort(compareLex);
    const expectedKeys = Object.keys(srcEntry).sort(compareLex);

    assert.strictEqual(actualKeys.length, 184);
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
    assertApproxEqual(esm.normal.cdf(0, 0, 1), 0.5, 1e-12);
    assert.strictEqual(esm.arcsine.mode(0, 1), undefined);
    assert.strictEqual(Number.isFinite(esm.kumaraswamy.variance(2, 3)), true);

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
  });

  test('preserves ADR-006 pure-core vs. facade signatures for rungekutta and all 21 samplers', () => {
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

      assert.strictEqual(DISTRIBUTION_SAMPLER_CASES.length, 18);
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
