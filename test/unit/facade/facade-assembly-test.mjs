import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { after, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import * as coreDistributions from '../../../src/core/distributions/index.ts';
import * as coreHypothesis from '../../../src/core/hypothesis.ts';
import * as coreLinalg from '../../../src/core/linalg/index.ts';
import * as coreMatrix from '../../../src/core/matrix.ts';
import * as coreModels from '../../../src/core/models.ts';
import * as coreRegression from '../../../src/core/regression.ts';
import * as coreSpecial from '../../../src/core/special.ts';
import * as coreUtils from '../../../src/core/utils.ts';
import * as coreVector from '../../../src/core/vector.ts';
import * as coreVersion from '../../../src/core/version.ts';
import * as defaultEntry from '../../../src/default-entry.ts';
import facadeDefault, { createJStatFacade, jStat } from '../../../src/facade/index.ts';
import * as esmEntry from '../../../src/index.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..', '..', '..');
const FACADE_INDEX_PATH = path.join(ROOT_DIR, 'src', 'facade', 'index.ts');
const ESM_ENTRY_PATH = path.join(ROOT_DIR, 'src', 'index.ts');
const DEFAULT_ENTRY_PATH = path.join(ROOT_DIR, 'src', 'default-entry.ts');
const EXPECTATIONS_DIR = path.join(ROOT_DIR, 'test', 'v2-fixes', 'expectations');

const require = createRequire(import.meta.url);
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
} = require('../../compat/api-surface-data.js');
const { assertExactSurface, compareLex } = require('../../compat/surface-assert.js');
const { assertApproxEqual, createSeededRandom } = require('../../helpers.js');
const { evaluateV2Spec } = require('../../helpers-gate.js');

const ORIGINAL_MATH_RANDOM = Math.random;
const ORIGINAL_JSTAT_RANDOM = jStat._random_fn;

after(() => {
  assert.strictEqual(Math.random, ORIGINAL_MATH_RANDOM, 'Math.random must remain restored');
  assert.strictEqual(
    jStat._random_fn,
    ORIGINAL_JSTAT_RANDOM,
    'jStat._random_fn must remain restored'
  );
});

function withPoisonedMathRandom(fn) {
  const saved = Math.random;
  Math.random = () => {
    throw new Error('Math.random must not be called when explicit rng is supplied');
  };
  try {
    return fn();
  } finally {
    Math.random = saved;
  }
}

function collectTestFilesRecursively(dirPath) {
  const found = [];
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      found.push(...collectTestFilesRecursively(fullPath));
    } else if (entry.isFile() && entry.name.endsWith('-test.js')) {
      found.push(fullPath);
    }
  }
  return found.sort(compareLex);
}

const CORE_BARREL_MODULES = [
  { label: 'version', specifier: './core/version.ts', mod: coreVersion, expectedCount: 1 },
  { label: 'utils', specifier: './core/utils.ts', mod: coreUtils, expectedCount: 5 },
  { label: 'matrix', specifier: './core/matrix.ts', mod: coreMatrix, expectedCount: 26 },
  { label: 'vector', specifier: './core/vector.ts', mod: coreVector, expectedCount: 37 },
  { label: 'special', specifier: './core/special.ts', mod: coreSpecial, expectedCount: 22 },
  {
    label: 'distributions',
    specifier: './core/distributions/index.ts',
    mod: coreDistributions,
    expectedCount: 25,
  },
  { label: 'linalg', specifier: './core/linalg/index.ts', mod: coreLinalg, expectedCount: 38 },
  {
    label: 'hypothesis',
    specifier: './core/hypothesis.ts',
    mod: coreHypothesis,
    expectedCount: 18,
  },
  { label: 'models', specifier: './core/models.ts', mod: coreModels, expectedCount: 1 },
  {
    label: 'regression',
    specifier: './core/regression.ts',
    mod: coreRegression,
    expectedCount: 16,
  },
];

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

const BEHAVIORAL_DIRS = [
  'core',
  'vector',
  'special',
  'distribution',
  'linearalgebra',
  'test',
  'models',
  'regression',
];

describe('assembled jStat facade identity, exact API surface, isolation, and chaining', () => {
  test('exposes exact 188 statics, 106 v2 prototype keys, 5 utils, 1 models, and 25 distributions', () => {
    assert.strictEqual(facadeDefault, jStat);
    assert.strictEqual(typeof jStat, 'function');
    assert.strictEqual(jStat.jStat, jStat);
    assert.strictEqual(jStat.fn, jStat.prototype);
    assert.strictEqual(globalThis.jStat, undefined);
    assert.strictEqual(jStat.prototype.length, 0);

    assertExactSurface(jStat, EXPECTED_STATIC_KEYS, 'jStat', EXPECTED_STATIC_TYPE_OVERRIDES);
    assertExactSurface(
      jStat.prototype,
      EXPECTED_PROTOTYPE_KEYS_V2,
      'jStat.prototype',
      EXPECTED_PROTOTYPE_TYPE_OVERRIDES
    );
    assert.strictEqual(jStat.prototype.anovaftest, jStat.prototype.anovaftes);
    assert.strictEqual(
      Object.prototype.propertyIsEnumerable.call(jStat.prototype, 'anovaftest'),
      true
    );

    assertExactSurface(jStat.utils, EXPECTED_UTILS_KEYS, 'jStat.utils');
    assertExactSurface(jStat.models, EXPECTED_MODELS_KEYS, 'jStat.models');

    let totalStaticDistMethods = 0;
    let totalProtoDistMethods = 0;
    for (const name of EXPECTED_DISTRIBUTION_NAMES) {
      assert.strictEqual(typeof jStat[name], 'function', `jStat.${name}`);
      assert.strictEqual(typeof jStat.prototype[name], 'function', `jStat.prototype.${name}`);
      assertExactSurface(jStat[name], EXPECTED_DISTRIBUTION_STATIC_METHODS[name], `jStat.${name}`);
      assertExactSurface(
        jStat[name].prototype,
        EXPECTED_DISTRIBUTION_PROTO_METHODS,
        `jStat.${name}.prototype`
      );
      totalStaticDistMethods += EXPECTED_DISTRIBUTION_STATIC_METHODS[name].length;
      totalProtoDistMethods += EXPECTED_DISTRIBUTION_PROTO_METHODS.length;
    }
    assert.strictEqual(totalStaticDistMethods, 211);
    assert.strictEqual(totalProtoDistMethods, 250);
  });

  test('supports isolated createJStatFacade factories, cross-domain chaining, and error boundaries', () => {
    const facadeA = createJStatFacade();
    const facadeB = createJStatFacade();

    assert.notStrictEqual(facadeA, facadeB);
    assert.notStrictEqual(facadeA, jStat);
    assert.notStrictEqual(facadeA.prototype, facadeB.prototype);
    assert.strictEqual(facadeA.jStat, facadeA);
    assert.strictEqual(facadeA.fn, facadeA.prototype);

    const instA = facadeA([1, 2, 3]);
    assert.strictEqual(instA instanceof facadeA, true);
    assert.strictEqual(instA instanceof facadeB, false);

    const customRng = () => 0.25;
    facadeA.setRandom(customRng);
    assert.strictEqual(facadeA._random_fn, customRng);
    assert.strictEqual(facadeB._random_fn, ORIGINAL_MATH_RANDOM);
    assert.strictEqual(jStat._random_fn, ORIGINAL_JSTAT_RANDOM);

    facadeA.extend({ __isolatedFacadeProp: 99 });
    assert.strictEqual(facadeA.__isolatedFacadeProp, 99);
    assert.strictEqual('__isolatedFacadeProp' in facadeB, false);
    assert.strictEqual('__isolatedFacadeProp' in jStat, false);

    // Cross-domain chaining across base, linalg, matrix, special, distributions, and hypothesis.
    assert.strictEqual(jStat([1, 2, 3]).add(1).mean(), 3);
    assert.deepStrictEqual(
      jStat([
        [1, 2],
        [3, 4],
      ])
        .transpose()
        .sum(),
      [3, 7]
    );
    assertApproxEqual(jStat([0]).normal(0, 1).cdf().mean(), 0.5, 1e-12);
    assertApproxEqual(jStat([0]).normal(0, 1).sf().mean(), 0.5, 1e-12);
    assertApproxEqual(jStat([0]).normal(0, 1).logpdf().mean(), -0.5 * Math.log(2 * Math.PI), 1e-12);
    assertApproxEqual(jStat([1, 2, 3]).gammafn().sum(), 4, 1e-12);
    const groups = jStat([
      [1, 2, 3],
      [4, 5, 6],
    ]);
    assert.strictEqual(groups.anovaftest(), groups.anovaftes());

    // Error boundaries on assembled facade.
    assert.throws(() => facadeB.setRandom('not-a-fn'), TypeError);
    assert.strictEqual(facadeB._random_fn, ORIGINAL_MATH_RANDOM);
    assert.throws(() => jStat.binomial(5, 0.5).mean(), TypeError);
  });
});

describe('package entrypoints (src/index.ts, src/default-entry.ts) and ADR-006 contracts', () => {
  test('src/index.ts exports default + named jStat + exact 189 core symbols with zero collisions', () => {
    assert.strictEqual(esmEntry.default, jStat);
    assert.strictEqual(esmEntry.jStat, jStat);
    assert.strictEqual(esmEntry.JSTAT_V2_VERSION, '2.0.0');
    assert.strictEqual('JSTAT_V2_VERSION' in esmEntry.jStat, false);
    assert.strictEqual('createJStatFacade' in esmEntry, false);

    const expectedCoreKeys = new Set();
    let totalCoreCount = 0;

    for (const { label, mod, expectedCount } of CORE_BARREL_MODULES) {
      const modKeys = Object.keys(mod).sort(compareLex);
      assert.strictEqual(modKeys.length, expectedCount, `${label} core export count`);
      totalCoreCount += modKeys.length;

      for (const key of modKeys) {
        assert.strictEqual(expectedCoreKeys.has(key), false, `duplicate core export: ${key}`);
        expectedCoreKeys.add(key);
        assert.strictEqual(
          esmEntry[key],
          mod[key],
          `src/index.ts export '${key}' must be referentially identical to ${label}.${key}`
        );
      }
    }

    assert.strictEqual(totalCoreCount, 189);
    assert.strictEqual(expectedCoreKeys.size, 189);

    const actualEntryKeys = Object.keys(esmEntry).sort(compareLex);
    const expectedEntryKeys = ['default', 'jStat', ...expectedCoreKeys].sort(compareLex);
    assert.strictEqual(actualEntryKeys.length, 191);
    assert.deepStrictEqual(actualEntryKeys, expectedEntryKeys);
  });

  test('src/default-entry.ts exports only default === jStat', () => {
    assert.deepStrictEqual(Object.keys(defaultEntry), ['default']);
    assert.strictEqual(defaultEntry.default, jStat);
  });

  test('enforces ADR-006 pure-core vs. facade signatures for rungekutta and all samplers', () => {
    const deriv = (t, u) => -2 * t * u;

    assert.strictEqual(esmEntry.rungekutta.length, 1);
    assert.strictEqual(esmEntry.jStat.rungekutta.length, 6);

    const coreRk4 = esmEntry.rungekutta({
      f: deriv,
      h: 0.0625,
      p: 0.9375,
      t0: 0,
      u0: 1,
      order: 4,
    });
    const facadeRk4 = esmEntry.jStat.rungekutta(deriv, 0.0625, 0.9375, 0, 1, 4);
    assertApproxEqual(coreRk4, facadeRk4, 1e-12);
    assertApproxEqual(coreRk4, Math.exp(-1), 1e-5);
    assert.throws(
      () => esmEntry.rungekutta({ f: deriv, h: 0, p: 1, t0: 0, u0: 1, order: 4 }),
      RangeError
    );
    assert.throws(() => esmEntry.jStat.rungekutta(deriv, 0, 1, 0, 1, 4), RangeError);

    // Core rand/randn/randg require explicit rng and never call Math.random.
    assert.throws(() => esmEntry.rand(2, 2), TypeError);
    assert.throws(() => esmEntry.randn(), TypeError);
    assert.throws(() => esmEntry.randg(2), TypeError);

    const isolatedFacade = createJStatFacade();
    withPoisonedMathRandom(() => {
      const randSeed = 'adr006-rand';
      isolatedFacade.setRandom(createSeededRandom(randSeed));
      assert.deepStrictEqual(
        esmEntry.rand(2, 3, createSeededRandom(randSeed)),
        isolatedFacade.rand(2, 3)
      );

      const randnSeed = 'adr006-randn';
      isolatedFacade.setRandom(createSeededRandom(randnSeed));
      assert.strictEqual(esmEntry.randn(createSeededRandom(randnSeed)), isolatedFacade.randn());

      const randgSeed = 'adr006-randg';
      isolatedFacade.setRandom(createSeededRandom(randgSeed));
      assert.strictEqual(
        esmEntry.randg(2.5, createSeededRandom(randgSeed)),
        isolatedFacade.randg(2.5)
      );

      // All 20 core distribution samplers accept trailing explicit rng and match facade parity.
      assert.strictEqual(DISTRIBUTION_SAMPLER_CASES.length, 20);
      for (const [distName, methodName, params] of DISTRIBUTION_SAMPLER_CASES) {
        const coreFn = esmEntry[distName][methodName];
        const facadeFn = isolatedFacade[distName][methodName];
        assert.strictEqual(
          coreFn.length,
          facadeFn.length + 1,
          `${distName}.${methodName} core arity must equal facade arity + 1`
        );

        const seed = `adr006-${distName}-${methodName}`;
        isolatedFacade.setRandom(createSeededRandom(seed));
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

  test('preserves tree-shakeable /*#__PURE__*/ facade init and direct ./core re-exports', () => {
    const facadeSource = fs.readFileSync(FACADE_INDEX_PATH, 'utf8');
    const esmSource = fs.readFileSync(ESM_ENTRY_PATH, 'utf8');
    const defaultSource = fs.readFileSync(DEFAULT_ENTRY_PATH, 'utf8');

    assert.match(facadeSource, /\/\*#__PURE__\*\/\s*createJStatFacade\(\)/);
    assert.doesNotMatch(esmSource, /\bexport\s+\*/);
    for (const { specifier } of CORE_BARREL_MODULES) {
      assert.strictEqual(
        esmSource.includes(`'${specifier}'`),
        true,
        `src/index.ts must re-export directly from ${specifier}`
      );
    }

    const facadeValueReexports = Array.from(
      esmSource.matchAll(/export\s+(?!type\b)\{([^}]+)\}\s+from\s+'\.\/facade\/[^']+'/g)
    );
    assert.strictEqual(facadeValueReexports.length, 1);
    assert.strictEqual(
      facadeValueReexports[0][1].replace(/\s+/g, ' ').trim(),
      'jStat, jStat as default'
    );

    assert.strictEqual(
      defaultSource.trim(),
      "export { jStat as default } from './facade/index.ts';"
    );
  });
});

describe('all 59 v2-fixes expectations against assembled jStat (isV2: true)', () => {
  test('passes 100% of test/v2-fixes/expectations/*.js specs', async () => {
    const areaFiles = fs
      .readdirSync(EXPECTATIONS_DIR)
      .filter((name) => name.endsWith('.js'))
      .sort(compareLex);
    assert.strictEqual(areaFiles.length, 7);

    let totalSpecs = 0;
    for (const fileName of areaFiles) {
      const specs = require(path.join(EXPECTATIONS_DIR, fileName));
      assert.strictEqual(Array.isArray(specs), true, `${fileName} must export an array`);

      for (const spec of specs) {
        totalSpecs += 1;
        const result = await evaluateV2Spec(spec, { isV2: true, api: jStat });
        assert.strictEqual(
          result.outcome,
          'pass',
          result.error
            ? `${fileName} [${spec.id}] failed: ${String(result.error)}`
            : `${fileName} [${spec.id}] did not pass (${result.outcome})`
        );
      }
    }

    assert.strictEqual(totalSpecs, 59);
  });
});

describe('pre-cutover M01 behavioral suite parity via temporary CJS shim', () => {
  test('runs all 135 behavioral *-test.js files under JSTAT_TEST_CONTRACT=v2 with 0 failures', () => {
    const behavioralFiles = BEHAVIORAL_DIRS.flatMap((dir) =>
      collectTestFilesRecursively(path.join(ROOT_DIR, 'test', dir))
    );
    assert.strictEqual(behavioralFiles.length, 135);
    assert.strictEqual(
      behavioralFiles.some((filePath) =>
        filePath.endsWith(path.join('linearalgebra', 'numerical', 'ode-quadrature-test.js'))
      ),
      true,
      'must include nested test/linearalgebra/numerical/*-test.js suites'
    );

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'jstat-facade-parity-'));
    try {
      const shimPath = path.join(tmpDir, 'jstat-facade-shim.cjs');
      fs.writeFileSync(
        shimPath,
        [
          "'use strict';",
          `const mod = require(${JSON.stringify(FACADE_INDEX_PATH)});`,
          'module.exports = mod.default;',
          '',
        ].join('\n'),
        'utf8'
      );

      // Verify synchronous CJS require() of the shim returns the callable jStat facade.
      const loadedViaShim = require(shimPath);
      assert.strictEqual(typeof loadedViaShim, 'function');
      assert.strictEqual(loadedViaShim.jStat, loadedViaShim);
      assert.strictEqual(loadedViaShim.fn, loadedViaShim.prototype);

      const childEnv = Object.fromEntries(
        Object.entries(process.env).filter(([key]) => key !== 'NODE_TEST_CONTEXT')
      );
      const child = spawnSync(process.execPath, ['--test', ...behavioralFiles], {
        cwd: ROOT_DIR,
        env: {
          ...childEnv,
          JSTAT_TEST_CONTRACT: 'v2',
          JSTAT_TEST_TARGET: shimPath,
        },
        encoding: 'utf8',
        maxBuffer: 16 * 1024 * 1024,
        timeout: 120_000,
      });

      const combinedOutput = `${child.stdout ?? ''}\n${child.stderr ?? ''}`;
      assert.strictEqual(child.error, undefined, `subprocess error: ${String(child.error)}`);
      assert.strictEqual(
        child.status,
        0,
        `behavioral v2 parity suite exited ${String(child.status)}:\n${combinedOutput}`
      );
      assert.match(combinedOutput, /\bfail 0\b/, `expected 0 failing tests:\n${combinedOutput}`);
      const passMatch = /\bpass (\d+)\b/.exec(combinedOutput);
      assert.ok(
        passMatch && Number(passMatch[1]) > 0,
        `expected passing test count:\n${combinedOutput}`
      );
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
