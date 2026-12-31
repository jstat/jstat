import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { Linter } from 'eslint';
import { rollup } from 'rollup';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..', '..', '..');
const require = createRequire(import.meta.url);
const {
  EXPECTED_PROTOTYPE_KEYS_V2,
  EXPECTED_PROTOTYPE_TYPE_OVERRIDES,
  EXPECTED_STATIC_KEYS,
  EXPECTED_STATIC_TYPE_OVERRIDES,
} = require('../../compat/api-surface-data.js');
const { assertExactSurface, cloneVmArray, compareLex } = require('../../compat/surface-assert.js');

const EXPECTED_TARBALL_ENTRIES = [
  'package/LICENSE',
  'package/README.md',
  'package/dist/jstat.cjs.js',
  'package/dist/jstat.cjs.js.map',
  'package/dist/jstat.d.cts',
  'package/dist/jstat.d.mts',
  'package/dist/jstat.d.ts',
  'package/dist/jstat.esm.mjs',
  'package/dist/jstat.esm.mjs.map',
  'package/dist/jstat.js',
  'package/dist/jstat.js.map',
  'package/dist/jstat.min.js',
  'package/dist/jstat.min.js.map',
  'package/package.json',
];

const FORBIDDEN_TARBALL_PREFIXES = [
  'package/src/',
  'package/test/',
  'package/.factory/',
  'package/dist/docs/',
  'package/build/',
  'package/doc/',
  'package/docs/',
];

const POST_ES2020_API_PATTERNS = [
  { label: 'Object.hasOwn', re: /\bObject\.hasOwn\b/ },
  { label: '.replaceAll(', re: /\.replaceAll\s*\(/ },
  { label: '.at(', re: /\.at\s*\(/ },
  { label: '.toSorted(', re: /\.toSorted\s*\(/ },
  { label: '.toReversed(', re: /\.toReversed\s*\(/ },
  { label: '.toSpliced(', re: /\.toSpliced\s*\(/ },
  { label: '.findLast(', re: /\.findLast\s*\(/ },
  { label: '.findLastIndex(', re: /\.findLastIndex\s*\(/ },
  { label: 'Object.groupBy', re: /\bObject\.groupBy\b/ },
  { label: 'Map.groupBy', re: /\bMap\.groupBy\b/ },
  { label: 'Promise.any', re: /\bPromise\.any\b/ },
];

function stripJsComments(source) {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
}

function packAndUnpack(tmpDir) {
  const packDir = path.join(tmpDir, 'pack');
  const npmCacheDir = path.join(tmpDir, 'npm-cache');
  const consumerDir = path.join(tmpDir, 'consumer');
  const pkgDir = path.join(consumerDir, 'node_modules', 'jstat');

  fs.mkdirSync(packDir, { recursive: true });
  fs.mkdirSync(npmCacheDir, { recursive: true });
  fs.mkdirSync(pkgDir, { recursive: true });

  const packRun = spawnSync('npm', ['pack', '--pack-destination', packDir], {
    cwd: ROOT_DIR,
    env: {
      ...process.env,
      npm_config_cache: npmCacheDir,
      npm_config_offline: 'true',
      npm_config_update_notifier: 'false',
      npm_config_audit: 'false',
      npm_config_fund: 'false',
    },
    encoding: 'utf8',
    timeout: 60_000,
  });
  assert.strictEqual(packRun.error, undefined, `npm pack error: ${String(packRun.error)}`);
  assert.strictEqual(
    packRun.status,
    0,
    `npm pack exited ${String(packRun.status)}:\n${packRun.stdout ?? ''}\n${packRun.stderr ?? ''}`
  );

  const tarballs = fs.readdirSync(packDir).filter((name) => name.endsWith('.tgz'));
  assert.strictEqual(tarballs.length, 1, `expected 1 tarball, found ${tarballs.join(', ')}`);
  assert.strictEqual(tarballs[0], 'jstat-2.0.0.tgz');
  const tarballPath = path.join(packDir, tarballs[0]);

  const unpackRun = spawnSync('tar', ['-xzf', tarballPath, '--strip-components=1', '-C', pkgDir], {
    encoding: 'utf8',
    timeout: 60_000,
  });
  assert.strictEqual(unpackRun.error, undefined, `tar extract error: ${String(unpackRun.error)}`);
  assert.strictEqual(
    unpackRun.status,
    0,
    `tar extract exited ${String(unpackRun.status)}:\n${unpackRun.stderr ?? ''}`
  );

  fs.writeFileSync(
    path.join(consumerDir, 'package.json'),
    `${JSON.stringify({ private: true }, null, 2)}\n`,
    'utf8'
  );

  return { consumerDir, pkgDir, tarballPath };
}

function runConsumerNodeScript(consumerDir, fileName, source) {
  const scriptPath = path.join(consumerDir, fileName);
  fs.writeFileSync(scriptPath, source, 'utf8');

  const run = spawnSync(process.execPath, [scriptPath], {
    cwd: consumerDir,
    encoding: 'utf8',
    timeout: 30_000,
  });
  assert.strictEqual(run.error, undefined, `subprocess error (${fileName}): ${String(run.error)}`);
  assert.strictEqual(
    run.status,
    0,
    `${fileName} exited ${String(run.status)}:\n${run.stdout ?? ''}\n${run.stderr ?? ''}`
  );
  return run;
}

function assertM09VmSmoke(jStatVm, label) {
  const wA = [0, 5, 29, 3, 4];
  const wB = [9, 4, 5, 6, 4, 2, 3, 1, 2, 4];
  assert.ok(
    Math.abs(jStatVm.welchDof(wA, wB) - 4.154605213705262) <= 1e-12,
    `${label} welchDof(arrays) checkpoint`
  );
  assert.ok(
    Math.abs(
      jStatVm.welchDof(jStatVm.stdev(wA, true), wA.length, jStatVm.stdev(wB, true), wB.length) -
        4.154605213705262
    ) <= 1e-12,
    `${label} welchDof(summary) checkpoint`
  );
  assert.ok(
    Math.abs(jStatVm.welchttest(wA, wB) - 0.47224236678397613) <= 1e-12,
    `${label} welchttest 2-sided checkpoint`
  );
  assert.ok(
    Math.abs(jStatVm.welchttest(wA, wB, 1) - 0.23612118339198807) <= 1e-12,
    `${label} welchttest 1-sided checkpoint`
  );
  assert.ok(
    Math.abs(jStatVm.ttest2(wA, wB) - 0.47224236678397613) <= 1e-12,
    `${label} ttest2 default checkpoint`
  );
  assert.ok(
    Math.abs(jStatVm.ttest2(wA, wB, 2, true) - 0.28048607510982404) <= 1e-12,
    `${label} ttest2 pooled checkpoint`
  );
  assert.ok(
    Math.abs(jStatVm.skewnormal.cdf(1, 0, 1, 4) - 0.68269031010612) <= 1e-12,
    `${label} skewnormal.cdf checkpoint`
  );
  assert.ok(
    Math.abs(jStatVm.skewnormal.cdf(0, 0, 1, 1e16) - 3.183098861837907e-17) /
      3.183098861837907e-17 <=
      1e-12,
    `${label} skewnormal FA-45fc234ae6a9`
  );
  assert.ok(
    Math.abs(jStatVm.skewnormal(2, 3, -2.5).inv(0.75) - 1.21605301670095) <= 1e-12,
    `${label} skewnormal().inv checkpoint`
  );
  assert.ok(
    Math.abs(jStatVm([1]).skewnormal(0, 1, 4).pdf().toArray()[0] - 0.483926122011621) <= 1e-12,
    `${label} bound skewnormal().pdf checkpoint`
  );
  assert.ok(
    Math.abs(jStatVm.noncentralF.cdf(2, 5, 10, 4) - 0.576412027886179) <= 1e-11,
    `${label} noncentralF.cdf checkpoint`
  );
  assert.ok(
    Math.abs(jStatVm.noncentralF.sf(1e308, 4, 2, 4) - 2e-308) / 2e-308 <= 1e-11,
    `${label} noncentralF FA-f000ddb10f3e`
  );
  assert.ok(
    Math.abs(jStatVm.noncentralF(3, 20, 12).inv(0.95) - 12.1132375364087) / 12.1132375364087 <=
      1e-11,
    `${label} noncentralF().inv checkpoint`
  );
  assert.ok(
    Math.abs(jStatVm([2]).noncentralF(5, 10, 4).pdf().toArray()[0] - 0.263462910821591) <= 1e-11,
    `${label} bound noncentralF().pdf checkpoint`
  );
  assert.throws(
    () => jStatVm.noncentralF(5, 10, 4).median(),
    (err) => err && err.name === 'TypeError',
    `${label} noncentralF().median throws TypeError`
  );
  assert.throws(
    () => jStatVm.noncentralF(5, 10, 4).mode(),
    (err) => err && err.name === 'TypeError',
    `${label} noncentralF().mode throws TypeError`
  );
  const optMin = jStatVm.optimize((x) => (x - 1 / 3) ** 2, 0, 1);
  assert.strictEqual(optMin.converged, true, `${label} optimize min converged`);
  assert.ok(Math.abs(optMin.minimum - 1 / 3) <= 1e-8, `${label} optimize min`);
  const optMax = jStatVm.optimize((x) => jStatVm.normal.pdf(x, 2.5, 1.2), -5, 10, {
    maximum: true,
  });
  assert.strictEqual(optMax.converged, true, `${label} optimize max converged`);
  assert.ok(Math.abs(optMax.maximum - 2.5) <= 1e-7, `${label} optimize max`);
  assert.throws(
    () => jStatVm.optimize((x) => x * x, 5, 2),
    (err) => err && err.name === 'RangeError',
    `${label} optimize invalid bounds throws RangeError`
  );
}

function assertUmdBundleInVm(bundlePath, label) {
  const source = fs.readFileSync(bundlePath, 'utf8');

  // 1. Browser global / window.jStat loading.
  const browserSandbox = {};
  browserSandbox.window = browserSandbox;
  browserSandbox.self = browserSandbox;
  const browserCtx = vm.createContext(browserSandbox);
  vm.runInContext(source, browserCtx, { filename: bundlePath });

  const browserJStat = browserCtx.window.jStat;
  assert.strictEqual(browserCtx.jStat, browserJStat, `${label}: window.jStat === global.jStat`);
  assert.strictEqual(typeof browserJStat, 'function');
  assert.strictEqual(browserJStat.jStat, browserJStat);
  assert.strictEqual(browserJStat.fn, browserJStat.prototype);
  assert.strictEqual(browserJStat.mean([2, 4, 6]), 4);
  assert.strictEqual(browserJStat.normal.cdf(0, 0, 1), 0.5);
  assertM09VmSmoke(browserJStat, `${label} browser`);
  const browserQ = browserJStat.uppRegGamma(2, 161.1336015828745 / 2);
  assert.ok(
    Math.abs(browserQ - 8.352114133839945e-34) / 8.352114133839945e-34 <= 1e-13,
    `${label} browser uppRegGamma checkpoint`
  );
  assert.strictEqual(new browserJStat([1, 2, 3]).sum(), 6);
  assert.deepStrictEqual(
    cloneVmArray(
      browserJStat([
        [1, 2],
        [3, 4],
      ])
        .transpose()
        .toArray()
    ),
    [
      [1, 3],
      [2, 4],
    ]
  );
  assertExactSurface(
    browserJStat,
    EXPECTED_STATIC_KEYS,
    `${label} browser (static)`,
    EXPECTED_STATIC_TYPE_OVERRIDES
  );
  assertExactSurface(
    browserJStat.prototype,
    EXPECTED_PROTOTYPE_KEYS_V2,
    `${label} browser (prototype)`,
    EXPECTED_PROTOTYPE_TYPE_OVERRIDES
  );
  assert.strictEqual(globalThis.jStat, undefined, `${label}: must not leak onto host globalThis`);

  // 2. AMD define loading.
  const defineCalls = [];
  function define(...args) {
    defineCalls.push(args);
  }
  define.amd = true;

  const amdCtx = vm.createContext({ define });
  vm.runInContext(source, amdCtx, { filename: bundlePath });

  assert.strictEqual(defineCalls.length, 1, `${label}: expected single AMD define call`);
  assert.strictEqual(amdCtx.jStat, undefined, `${label}: AMD must not attach global jStat`);
  const factory = defineCalls[0][defineCalls[0].length - 1];
  assert.strictEqual(typeof factory, 'function');

  const amdJStat = factory();
  assert.strictEqual(typeof amdJStat, 'function');
  assert.strictEqual(amdJStat.jStat, amdJStat);
  assert.strictEqual(amdJStat([1, 2, 3]).mean(), 2);
  assert.strictEqual(new amdJStat([2, 4, 6]).sum(), 12);
  assertM09VmSmoke(amdJStat, `${label} AMD`);
  const amdQ = amdJStat.uppRegGamma(2, 161.1336015828745 / 2);
  assert.ok(
    Math.abs(amdQ - 8.352114133839945e-34) / 8.352114133839945e-34 <= 1e-13,
    `${label} AMD uppRegGamma checkpoint`
  );
  assertExactSurface(
    amdJStat,
    EXPECTED_STATIC_KEYS,
    `${label} AMD (static)`,
    EXPECTED_STATIC_TYPE_OVERRIDES
  );
  assertExactSurface(
    amdJStat.prototype,
    EXPECTED_PROTOTYPE_KEYS_V2,
    `${label} AMD (prototype)`,
    EXPECTED_PROTOTYPE_TYPE_OVERRIDES
  );
  assert.strictEqual(globalThis.jStat, undefined);
}

describe('packed tarball audit, ES2020 compliance, AC-07 consumer modes, and ESM tree-shaking', () => {
  let tmpDir;
  let consumerDir;
  let pkgDir;
  let tarballPath;

  before(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'jstat-pack-smoke-'));
    const unpacked = packAndUnpack(tmpDir);
    consumerDir = unpacked.consumerDir;
    pkgDir = unpacked.pkgDir;
    tarballPath = unpacked.tarballPath;
  });

  after(() => {
    if (tmpDir) {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  test('offline npm pack tarball contains exact 14 published entries and excludes dev/source trees', () => {
    const listRun = spawnSync('tar', ['-tzf', tarballPath], { encoding: 'utf8', timeout: 30_000 });
    assert.strictEqual(listRun.error, undefined, `tar list error: ${String(listRun.error)}`);
    assert.strictEqual(listRun.status, 0, listRun.stderr);

    const entries = (listRun.stdout ?? '')
      .split(/\r?\n/)
      .map((line) => line.trim().replace(/^\.\//, ''))
      .filter((line) => line.length > 0 && !line.endsWith('/'))
      .sort(compareLex);

    assert.strictEqual(entries.length, EXPECTED_TARBALL_ENTRIES.length);
    assert.deepStrictEqual(entries, EXPECTED_TARBALL_ENTRIES);

    for (const prefix of FORBIDDEN_TARBALL_PREFIXES) {
      assert.strictEqual(
        entries.some((entry) => entry.startsWith(prefix)),
        false,
        `tarball must exclude ${prefix}`
      );
    }
    for (const forbidden of ['package-lock.json', 'rollup.config', 'tsconfig', 'eslint.config']) {
      assert.strictEqual(
        entries.some((entry) => entry.includes(forbidden)),
        false,
        `tarball must exclude ${forbidden}`
      );
    }
  });

  test('ADR-007: all 4 packed JS bundles parse strictly as ES2020 with zero post-ES2020 runtime APIs', () => {
    const linter = new Linter();
    const es2020Script = [{ languageOptions: { ecmaVersion: 2020, sourceType: 'script' } }];
    const es2020Module = [{ languageOptions: { ecmaVersion: 2020, sourceType: 'module' } }];

    // Positive & negative sanity probes proving ecmaVersion 2020 rejects ES2021+ syntax.
    assert.deepStrictEqual(
      linter.verify('const a = null ?? 1; const b = ({ x: 2 })?.x;', es2020Script),
      []
    );
    const logicalAssignErrs = linter.verify('let x = 1; x ??= 2;', es2020Script);
    assert.strictEqual(
      logicalAssignErrs.some((msg) => msg.fatal === true),
      true,
      'expected ES2021 logical assignment (??=) to fail ES2020 parse'
    );
    const numericSepErrs = linter.verify('const n = 1_000;', es2020Script);
    assert.strictEqual(
      numericSepErrs.some((msg) => msg.fatal === true),
      true,
      'expected ES2021 numeric separator (1_000) to fail ES2020 parse'
    );

    const bundles = [
      { file: 'jstat.js', config: es2020Script },
      { file: 'jstat.min.js', config: es2020Script },
      { file: 'jstat.cjs.js', config: es2020Script },
      { file: 'jstat.esm.mjs', config: es2020Module },
    ];

    for (const { file, config } of bundles) {
      const code = fs.readFileSync(path.join(pkgDir, 'dist', file), 'utf8');
      const messages = linter.verify(code, config);
      assert.deepStrictEqual(
        messages,
        [],
        `expected packed dist/${file} to parse cleanly as ES2020`
      );

      const stripped = stripJsComments(code);
      for (const { label, re } of POST_ES2020_API_PATTERNS) {
        assert.strictEqual(
          re.test(stripped),
          false,
          `packed dist/${file} must not reference post-ES2020 API ${label}`
        );
      }
    }
  });

  test("AC-07 Modes 1 & 2: raw CJS require('jstat') and destructured const { jStat } = require('jstat')", () => {
    runConsumerNodeScript(
      consumerDir,
      'smoke-cjs.cjs',
      `
'use strict';
const assert = require('node:assert/strict');
const resolved = require.resolve('jstat').replace(/\\\\/g, '/');
assert.ok(resolved.endsWith('/node_modules/jstat/dist/jstat.cjs.js'), resolved);

const jStat = require('jstat');
const { jStat: destructured } = require('jstat');

assert.strictEqual(typeof jStat, 'function');
assert.strictEqual(destructured, jStat);
assert.strictEqual(jStat.jStat, jStat);
assert.strictEqual(jStat.fn, jStat.prototype);
assert.strictEqual(globalThis.jStat, undefined);
assert.strictEqual(Object.keys(jStat).length, 188);
assert.strictEqual(Object.keys(jStat.prototype).length, 106);

const called = jStat([1, 2, 3]);
const constructed = new destructured([[1, 2], [3, 4]]);
assert.strictEqual(called instanceof jStat, true);
assert.strictEqual(called.mean(), 2);
assert.deepStrictEqual(constructed.transpose().toArray(), [[1, 3], [2, 4]]);
assert.strictEqual(jStat.normal(0, 1).cdf(0), 0.5);
assert.ok(Math.abs(jStat.skewnormal.cdf(1, 0, 1, 4) - 0.68269031010612) <= 1e-12);
assert.ok(Math.abs(jStat.skewnormal(2, 3, -2.5).inv(0.75) - 1.21605301670095) <= 1e-12);
assert.ok(Math.abs(jStat([1]).skewnormal(0, 1, 4).pdf().toArray()[0] - 0.483926122011621) <= 1e-12);
assert.ok(Math.abs(jStat.noncentralF.cdf(2, 5, 10, 4) - 0.576412027886179) <= 1e-11);
assert.ok(Math.abs(jStat.noncentralF.sf(1e308, 4, 2, 4) - 2e-308) / 2e-308 <= 1e-11);
assert.ok(Math.abs(jStat.noncentralF(3, 20, 12).inv(0.95) - 12.1132375364087) / 12.1132375364087 <= 1e-11);
assert.ok(Math.abs(jStat([2]).noncentralF(5, 10, 4).pdf().toArray()[0] - 0.263462910821591) <= 1e-11);
assert.throws(() => jStat.noncentralF(5, 10, 4).median(), TypeError);
assert.throws(() => jStat.noncentralF(5, 10, 4).mode(), TypeError);
assert.throws(() => jStat.noncentralF(5, 10, 4).median(), TypeError);
assert.throws(() => jStat.noncentralF(5, 10, 4).mode(), TypeError);
assert.strictEqual(jStat.gammafn(5), 24);
const cjsQ = jStat.uppRegGamma(2, 161.1336015828745 / 2);
assert.ok(Math.abs(cjsQ - 8.352114133839945e-34) / 8.352114133839945e-34 <= 1e-13);

const wA = [0, 5, 29, 3, 4];
const wB = [9, 4, 5, 6, 4, 2, 3, 1, 2, 4];
assert.ok(Math.abs(jStat.welchDof(wA, wB) - 4.154605213705262) < 1e-12);
assert.ok(
  Math.abs(
    jStat.welchDof(jStat.stdev(wA, true), wA.length, jStat.stdev(wB, true), wB.length) -
      4.154605213705262
  ) < 1e-12
);
assert.ok(Math.abs(jStat.welchttest(wA, wB) - 0.47224236678397613) < 1e-12);
assert.ok(Math.abs(jStat.welchttest(wA, wB, 1) - 0.23612118339198807) < 1e-12);
assert.ok(Math.abs(jStat.ttest2(wA, wB) - 0.47224236678397613) < 1e-12);
assert.ok(Math.abs(jStat.ttest2(wA, wB, 2, true) - 0.28048607510982404) < 1e-12);

const fit = jStat.models.ols([1, 3, 5], [[1, 0], [1, 1], [1, 2]]);
assert.ok(Math.abs(fit.coef[0] - 1) < 1e-12);
assert.ok(Math.abs(fit.coef[1] - 2) < 1e-12);

const rk = jStat.rungekutta((t, u) => -2 * t * u, 0.0625, 0.9375, 0, 1, 4);
assert.ok(Math.abs(rk - Math.exp(-1)) < 1e-5);

const optCjs = jStat.optimize((x) => (x - 1 / 3) ** 2, 0, 1);
assert.strictEqual(optCjs.converged, true);
assert.ok(Math.abs(optCjs.minimum - 1 / 3) <= 1e-8);
const optMaxCjs = jStat.optimize((x) => jStat.normal.pdf(x, 2.5, 1.2), -5, 10, { maximum: true });
assert.strictEqual(optMaxCjs.converged, true);
assert.ok(Math.abs(optMaxCjs.maximum - 2.5) <= 1e-7);

const groups = jStat([[1, 2, 3], [4, 5, 6]]);
assert.strictEqual(groups.anovaftest(), groups.anovaftes());
`
    );
  });

  test("AC-07 Modes 3 & 4: ESM default import jStat and named core exports from 'jstat'", () => {
    runConsumerNodeScript(
      consumerDir,
      'smoke-esm.mjs',
      `
import assert from 'node:assert/strict';
import jStat, {
  JSTAT_V2_VERSION,
  gammafn,
  mean,
  noncentralF,
  normal,
  ols,
  optimize,
  rand,
  randg,
  randn,
  rungekutta,
  skewnormal,
  stdev,
  ttest2,
  uppRegGamma,
  welchDof,
  welchttest,
} from 'jstat';
import * as ns from 'jstat';

const resolvedUrl = import.meta.resolve('jstat');
assert.ok(resolvedUrl.endsWith('/node_modules/jstat/dist/jstat.esm.mjs'), resolvedUrl);

assert.strictEqual(typeof jStat, 'function');
assert.strictEqual(ns.default, jStat);
assert.strictEqual(ns.jStat, jStat);
assert.strictEqual(jStat.jStat, jStat);
assert.strictEqual(jStat.fn, jStat.prototype);
assert.strictEqual(globalThis.jStat, undefined);
assert.strictEqual(Object.keys(jStat).length, 188);
assert.strictEqual(Object.keys(jStat.prototype).length, 106);
assert.strictEqual(Object.keys(ns).length, 191);

assert.strictEqual(jStat([1, 2, 3]).mean(), 2);
assert.strictEqual(new jStat([2, 4, 6]).sum(), 12);
assert.strictEqual(jStat.normal(0, 1).cdf(0), 0.5);
assert.ok(Math.abs(skewnormal.cdf(1, 0, 1, 4) - 0.68269031010612) <= 1e-12);
assert.ok(Math.abs(jStat.skewnormal(2, 3, -2.5).inv(0.75) - 1.21605301670095) <= 1e-12);
assert.ok(Math.abs(jStat([1]).skewnormal(0, 1, 4).pdf().toArray()[0] - 0.483926122011621) <= 1e-12);
assert.ok(Math.abs(noncentralF.cdf(2, 5, 10, 4) - 0.576412027886179) <= 1e-11);
assert.ok(Math.abs(noncentralF.sf(1e308, 4, 2, 4) - 2e-308) / 2e-308 <= 1e-11);
assert.ok(Math.abs(jStat.noncentralF(3, 20, 12).inv(0.95) - 12.1132375364087) / 12.1132375364087 <= 1e-11);
assert.ok(Math.abs(jStat([2]).noncentralF(5, 10, 4).pdf().toArray()[0] - 0.263462910821591) <= 1e-11);
assert.throws(() => jStat.noncentralF(5, 10, 4).median(), TypeError);
assert.throws(() => jStat.noncentralF(5, 10, 4).mode(), TypeError);
assert.strictEqual(JSTAT_V2_VERSION, '2.0.0');
assert.strictEqual(mean([1, 2, 3, 4]), 2.5);
assert.ok(Math.abs(stdev([1, 2, 3, 4], true) - Math.sqrt(5 / 3)) < 1e-12);
assert.strictEqual(gammafn(5), 24);
assert.strictEqual(jStat.uppRegGamma, uppRegGamma);
const esmQ = uppRegGamma(2, 161.1336015828745 / 2);
assert.ok(Math.abs(esmQ - 8.352114133839945e-34) / 8.352114133839945e-34 <= 1e-13);
assert.strictEqual(normal.cdf(0, 0, 1), 0.5);
const wA = [0, 5, 29, 3, 4];
const wB = [9, 4, 5, 6, 4, 2, 3, 1, 2, 4];
assert.ok(Math.abs(welchDof(wA, wB) - 4.154605213705262) < 1e-12);
assert.ok(Math.abs(welchDof(stdev(wA, true), wA.length, stdev(wB, true), wB.length) - 4.154605213705262) < 1e-12);
assert.ok(Math.abs(welchttest(wA, wB) - 0.47224236678397613) < 1e-12);
assert.ok(Math.abs(welchttest(wA, wB, 1) - 0.23612118339198807) < 1e-12);
assert.ok(Math.abs(ttest2(wA, wB) - 0.47224236678397613) < 1e-12);
assert.ok(Math.abs(ttest2(wA, wB, 2, true) - 0.28048607510982404) < 1e-12);
assert.ok(Math.abs(jStat.welchDof(wA, wB) - 4.154605213705262) < 1e-12);
assert.ok(Math.abs(jStat.welchttest(wA, wB) - 0.47224236678397613) < 1e-12);
assert.ok(Math.abs(jStat.ttest2(wA, wB, 2, true) - 0.28048607510982404) < 1e-12);

const fit = ols([1, 3, 5], [[1, 0], [1, 1], [1, 2]]);
assert.ok(Math.abs(fit.coef[0] - 1) < 1e-12);
assert.ok(Math.abs(fit.coef[1] - 2) < 1e-12);

const optEsm = optimize((x) => (x - 1 / 3) ** 2, 0, 1);
assert.strictEqual(optEsm.converged, true);
assert.ok(Math.abs(optEsm.minimum - 1 / 3) <= 1e-8);
const optMaxEsm = jStat.optimize((x) => normal.pdf(x, 2.5, 1.2), -5, 10, { maximum: true });
assert.strictEqual(optMaxEsm.converged, true);
assert.ok(Math.abs(optMaxEsm.maximum - 2.5) <= 1e-7);

const coreRk = rungekutta({
  f: (t, u) => -2 * t * u,
  h: 0.0625,
  p: 0.9375,
  t0: 0,
  u0: 1,
  order: 4,
});
assert.ok(Math.abs(coreRk - Math.exp(-1)) < 1e-5);
assert.throws(() => normal.sample(0, 1), TypeError);
assert.throws(() => skewnormal.sample(0, 1, 4), TypeError);
assert.throws(() => noncentralF.sample(5, 10, 4), TypeError);

const savedRandom = Math.random;
let seq = 0;
const deterministicRng = () => {
  seq = (seq + 0.17) % 1;
  return seq || 0.23;
};
Math.random = () => {
  throw new Error('Math.random must not be called by pure-core explicit-rng samplers');
};
try {
  assert.strictEqual(Number.isFinite(normal.sample(0, 1, deterministicRng)), true);
  assert.strictEqual(Number.isFinite(skewnormal.sample(0, 1, 4, deterministicRng)), true);
  assert.strictEqual(Number.isFinite(noncentralF.sample(5, 10, 4, deterministicRng)), true);
  assert.strictEqual(Number.isFinite(noncentralF.sample(0.5, 10, 4, deterministicRng)), true);
  assert.strictEqual(rand(2, 2, deterministicRng).length, 2);
  assert.strictEqual(Number.isFinite(randn(deterministicRng)), true);
  assert.strictEqual(Number.isFinite(randg(2, deterministicRng)), true);
} finally {
  Math.random = savedRandom;
}
`
    );
  });

  test('AC-07 Modes 5 & 6: UMD dist/jstat.js and minified dist/jstat.min.js (browser, AMD, CJS)', () => {
    const umdPath = path.join(pkgDir, 'dist', 'jstat.js');
    const minPath = path.join(pkgDir, 'dist', 'jstat.min.js');
    assert.ok(
      fs.statSync(minPath).size < fs.statSync(umdPath).size,
      'packed dist/jstat.min.js must be smaller than dist/jstat.js'
    );

    assertUmdBundleInVm(umdPath, 'packed dist/jstat.js');
    assertUmdBundleInVm(minPath, 'packed dist/jstat.min.js');

    runConsumerNodeScript(
      consumerDir,
      'smoke-umd-cjs.cjs',
      `
'use strict';
const assert = require('node:assert/strict');
const umd = require('jstat/dist/jstat.js');
const min = require('jstat/dist/jstat.min.js');
const { jStat: minDestructured } = require('jstat/dist/jstat.min.js');

assert.strictEqual(typeof umd, 'function');
assert.strictEqual(umd.jStat, umd);
assert.strictEqual(umd([1, 2, 3]).mean(), 2);

assert.strictEqual(typeof min, 'function');
assert.strictEqual(minDestructured, min);
assert.strictEqual(min.jStat, min);
assert.strictEqual(new min([2, 4, 6]).mean(), 4);
assert.strictEqual(Object.keys(min).length, 188);
assert.strictEqual(Object.keys(min.prototype).length, 106);
assert.ok(Math.abs(umd.skewnormal.cdf(1, 0, 1, 4) - 0.68269031010612) <= 1e-12);
assert.ok(Math.abs(min.skewnormal(2, 3, -2.5).inv(0.75) - 1.21605301670095) <= 1e-12);
assert.ok(Math.abs(umd.noncentralF.cdf(2, 5, 10, 4) - 0.576412027886179) <= 1e-11);
assert.ok(Math.abs(umd.noncentralF.sf(1e308, 4, 2, 4) - 2e-308) / 2e-308 <= 1e-11);
assert.ok(Math.abs(min.noncentralF(3, 20, 12).inv(0.95) - 12.1132375364087) / 12.1132375364087 <= 1e-11);
const umdQ = umd.uppRegGamma(2, 161.1336015828745 / 2);
const minQ = min.uppRegGamma(2, 161.1336015828745 / 2);
assert.ok(Math.abs(umdQ - 8.352114133839945e-34) / 8.352114133839945e-34 <= 1e-13);
assert.ok(Math.abs(minQ - 8.352114133839945e-34) / 8.352114133839945e-34 <= 1e-13);
const wA = [0, 5, 29, 3, 4];
const wB = [9, 4, 5, 6, 4, 2, 3, 1, 2, 4];
assert.ok(Math.abs(umd.welchDof(wA, wB) - 4.154605213705262) < 1e-12);
assert.ok(Math.abs(min.welchttest(wA, wB) - 0.47224236678397613) < 1e-12);
assert.ok(Math.abs(min.ttest2(wA, wB, 2, true) - 0.28048607510982404) < 1e-12);
const umdOpt = umd.optimize((x) => (x - 1 / 3) ** 2, 0, 1);
const minOpt = min.optimize((x) => min.normal.pdf(x, 2.5, 1.2), -5, 10, { maximum: true });
assert.strictEqual(umdOpt.converged, true);
assert.ok(Math.abs(umdOpt.minimum - 1 / 3) <= 1e-8);
assert.strictEqual(minOpt.converged, true);
assert.ok(Math.abs(minOpt.maximum - 2.5) <= 1e-7);
`
    );
  });

  test('AC-07 Mode 7: deep imports (jstat/dist/jstat.cjs.js, jstat/dist/jstat.esm.mjs, jstat/package.json)', () => {
    runConsumerNodeScript(
      consumerDir,
      'smoke-deep-cjs.cjs',
      `
'use strict';
const assert = require('node:assert/strict');
const mainCjs = require('jstat');
const deepCjs = require('jstat/dist/jstat.cjs.js');
const pkg = require('jstat/package.json');

assert.strictEqual(deepCjs, mainCjs);
assert.strictEqual(deepCjs([1, 2, 3]).mean(), 2);
assert.strictEqual(pkg.name, 'jstat');
assert.strictEqual(pkg.version, '2.0.0');
assert.strictEqual(pkg.sideEffects, false);

assert.throws(
  () => require('jstat/README.md'),
  (err) => err && err.code === 'ERR_PACKAGE_PATH_NOT_EXPORTED'
);
`
    );

    runConsumerNodeScript(
      consumerDir,
      'smoke-deep-esm.mjs',
      `
import assert from 'node:assert/strict';
import deepDefault, { JSTAT_V2_VERSION, mean } from 'jstat/dist/jstat.esm.mjs';
import pkg from 'jstat/package.json' with { type: 'json' };

assert.strictEqual(typeof deepDefault, 'function');
assert.strictEqual(deepDefault.mean([1, 2, 3]), 2);
assert.strictEqual(mean([1, 2, 3]), 2);
assert.strictEqual(JSTAT_V2_VERSION, '2.0.0');
assert.strictEqual(pkg.name, 'jstat');
assert.strictEqual(pkg.version, '2.0.0');
`
    );
  });

  test('real ESM tree-shaking with Rollup strips facade and unrelated domains from packed dist/jstat.esm.mjs', async () => {
    const entryPath = path.join(consumerDir, 'treeshake-entry.mjs');
    fs.writeFileSync(entryPath, "import { mean } from 'jstat';\nconsole.log(mean([1, 2, 3]));\n");

    const packedPkg = JSON.parse(fs.readFileSync(path.join(pkgDir, 'package.json'), 'utf8'));
    const esmEntryPath = path.resolve(pkgDir, packedPkg.exports['.'].import.default);
    const fullEsmBytes = fs.statSync(esmEntryPath).size;

    const warnings = [];
    const bundle = await rollup({
      input: entryPath,
      onwarn(warning) {
        warnings.push(warning.message);
      },
      plugins: [
        {
          name: 'resolve-packed-jstat',
          resolveId(source) {
            if (source === 'jstat') {
              return esmEntryPath;
            }
            return null;
          },
        },
      ],
    });

    let bundledCode;
    try {
      const { output } = await bundle.generate({ format: 'es' });
      assert.strictEqual(output.length, 1);
      bundledCode = output[0].code;
    } finally {
      await bundle.close();
    }

    assert.deepStrictEqual(warnings, [], `unexpected Rollup warnings: ${warnings.join('; ')}`);

    const bundledBytes = Buffer.byteLength(bundledCode, 'utf8');
    assert.ok(
      bundledBytes < 2_000,
      `expected tree-shaken bundle < 2000 bytes, got ${bundledBytes} bytes`
    );
    assert.ok(
      bundledBytes < fullEsmBytes * 0.05,
      `expected tree-shaken bundle (${bundledBytes} B) < 5% of dist/jstat.esm.mjs (${fullEsmBytes} B)`
    );

    const excludedSymbols = [
      'tukey',
      'anovaftes',
      'anovaftest',
      'cubic_spline',
      'createJStatFacade',
      'normal',
      'gammafn',
      'optimize',
      'rungekutta',
      'ols',
      'kumaraswamy',
      'noncentralF',
      'skewnormal',
      'welchttest',
      'welchDof',
      'ttest2',
    ];
    for (const sym of excludedSymbols) {
      assert.strictEqual(
        new RegExp(`\\b${sym}\\b`).test(bundledCode),
        false,
        `tree-shaken bundle must exclude unrelated symbol '${sym}'`
      );
    }

    const outPath = path.join(consumerDir, 'treeshake-out.mjs');
    fs.writeFileSync(outPath, bundledCode, 'utf8');
    const execRun = spawnSync(process.execPath, [outPath], {
      cwd: consumerDir,
      encoding: 'utf8',
      timeout: 15_000,
    });
    assert.strictEqual(execRun.error, undefined, `tree-shaken run error: ${String(execRun.error)}`);
    assert.strictEqual(execRun.status, 0, execRun.stderr);
    assert.strictEqual((execRun.stdout ?? '').trim(), '2');
  });
});
