import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { describe, test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import vm from 'node:vm';
import { JSTAT_V2_VERSION } from '../../src/core/version.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..', '..');
const STAGING_DIR = path.join(ROOT_DIR, '.build-staging');
const DIST_JS_PATH = path.join(ROOT_DIR, 'dist', 'jstat.js');
const DIST_MIN_PATH = path.join(ROOT_DIR, 'dist', 'jstat.min.js');

function readJson(relPath) {
  return JSON.parse(fs.readFileSync(path.join(ROOT_DIR, relPath), 'utf8'));
}

function sha256File(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function ensureBuildDependenciesInstalled(rootDir, runCommand = execFileSync) {
  const rollupBin = path.join(rootDir, 'node_modules', '.bin', 'rollup');
  const lockPath = path.join(rootDir, 'package-lock.json');
  if (fs.existsSync(rollupBin) || !fs.existsSync(lockPath)) {
    return false;
  }
  runCommand('npm', ['ci', '--prefer-offline', '--no-audit', '--no-fund'], {
    cwd: rootDir,
    encoding: 'utf8',
    stdio: 'pipe',
    timeout: 180_000,
  });
  return true;
}

describe('package.json manifest and scripts contract', () => {
  const pkg = readJson('package.json');

  test('has zero production dependencies, omits type=module, keeps 1.9.6, and declares toolchain devDeps', () => {
    assert.equal(Object.hasOwn(pkg, 'dependencies'), false);
    assert.equal(pkg.type, undefined);
    assert.equal(pkg.version, '1.9.6');
    assert.equal(pkg.main, './dist/jstat.js');
    assert.equal(pkg.exports, undefined);

    const devDeps = pkg.devDependencies;
    assert.equal(typeof devDeps, 'object');
    assert.equal(Object.hasOwn(devDeps, '@types/node'), false);

    const requiredDevDeps = [
      'uglify-js',
      'typescript',
      'rollup',
      '@rollup/plugin-typescript',
      'tslib',
      '@rollup/plugin-terser',
      'rollup-plugin-dts',
      'eslint',
      '@eslint/js',
      'typescript-eslint',
      'eslint-config-prettier',
      'globals',
      'prettier',
    ];
    for (const dep of requiredDevDeps) {
      assert.equal(typeof devDeps[dep], 'string', `missing devDependency: ${dep}`);
    }
  });

  test('defines build, typecheck, lint, format:check, and combined test scripts', () => {
    assert.equal(pkg.scripts.build, 'rollup -c');
    assert.equal(pkg.scripts.typecheck, 'tsc --noEmit');
    assert.match(pkg.scripts.lint, /\beslint\b/);
    assert.match(pkg.scripts['format:check'], /\bprettier\b/);
    assert.match(pkg.scripts.test, /^node --test\b/);
    assert.match(pkg.scripts.test, /test\/\*\*\/\*-test\.js/);
    assert.match(pkg.scripts.test, /test\/unit\/\*\*\/\*-test\.mjs/);
  });
});

describe('lockfile, .gitignore, and factory worktree setup', () => {
  test('package-lock.json exists and parses as a valid npm lockfile', () => {
    const lockPath = path.join(ROOT_DIR, 'package-lock.json');
    assert.equal(fs.existsSync(lockPath), true);

    const lockfile = readJson('package-lock.json');
    assert.ok(lockfile.lockfileVersion >= 2);
    assert.equal(lockfile.name, 'jstat');
    assert.equal(lockfile.version, '1.9.6');
    assert.ok(lockfile.packages && Object.keys(lockfile.packages).length > 1);
  });

  test('.gitignore allows package-lock.json and ignores staging and coverage directories', () => {
    const lines = fs
      .readFileSync(path.join(ROOT_DIR, '.gitignore'), 'utf8')
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0 && !line.startsWith('#'));

    assert.equal(lines.includes('package-lock.json'), false);
    assert.equal(lines.includes('.build-staging/'), true);
    assert.equal(lines.includes('coverage/'), true);
    assert.equal(lines.includes('node_modules'), true);
    assert.equal(lines.includes('dist/docs'), true);

    if (fs.existsSync(path.join(ROOT_DIR, '.git'))) {
      const lockIgnore = spawnSync('git', ['check-ignore', '-q', 'package-lock.json'], {
        cwd: ROOT_DIR,
      });
      assert.equal(lockIgnore.status, 1);

      const stagingIgnore = spawnSync('git', ['check-ignore', '-q', '.build-staging/version.js'], {
        cwd: ROOT_DIR,
      });
      assert.equal(stagingIgnore.status, 0);
    }
  });

  test('.factory/config.json sets worktree.setup to include npm ci', () => {
    const config = readJson('.factory/config.json');
    assert.deepEqual(config.worktree.setup, ['npm ci']);
    assert.equal(config.stack, 'ts-esm');
    assert.equal(config.verification.inner.test_cmd, 'npm test');
  });
});

describe('TypeScript config and native Node ESM import', () => {
  test('src/core/version.ts imports cleanly via native Node ESM', () => {
    assert.equal(JSTAT_V2_VERSION, '2.0.0');
  });

  test('tsconfig.json keeps strict no-emit settings and tsconfig.build.json targets ES2020', () => {
    const tsconfig = readJson('tsconfig.json');
    assert.equal(tsconfig.compilerOptions.strict, true);
    assert.equal(tsconfig.compilerOptions.noEmit, true);
    assert.equal(tsconfig.compilerOptions.isolatedModules, true);
    assert.equal(tsconfig.compilerOptions.verbatimModuleSyntax, true);
    assert.equal(tsconfig.compilerOptions.allowImportingTsExtensions, true);
    assert.equal(tsconfig.compilerOptions.moduleResolution, 'Bundler');
    assert.deepEqual(tsconfig.include, ['src/**/*.ts']);

    const buildTsconfig = readJson('tsconfig.build.json');
    assert.equal(buildTsconfig.extends, './tsconfig.json');
    assert.equal(buildTsconfig.compilerOptions.target, 'ES2020');
    assert.equal(buildTsconfig.compilerOptions.noEmit, false);
    assert.equal(buildTsconfig.compilerOptions.declaration, true);
    assert.equal(buildTsconfig.compilerOptions.rewriteRelativeImportExtensions, true);
    assert.equal(buildTsconfig.compilerOptions.outDir.startsWith('.build-staging/'), true);
  });
});

describe('ES2020 Rollup staging build and non-clobber invariant', () => {
  test('bootstraps dependencies via npm ci only when rollup is missing and lockfile exists', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'jstat-toolchain-bootstrap-'));
    try {
      const calls = [];
      const fakeRun = (cmd, args, opts) => {
        calls.push({ cmd, args, opts });
      };

      // Without package-lock.json: pure no-op.
      assert.equal(ensureBuildDependenciesInstalled(tmpDir, fakeRun), false);
      assert.equal(calls.length, 0);

      // With package-lock.json and missing node_modules/.bin/rollup: installs once via npm ci.
      fs.writeFileSync(path.join(tmpDir, 'package-lock.json'), '{}\n');
      assert.equal(ensureBuildDependenciesInstalled(tmpDir, fakeRun), true);
      assert.equal(calls.length, 1);
      assert.equal(calls[0].cmd, 'npm');
      assert.deepEqual(calls[0].args, ['ci', '--prefer-offline', '--no-audit', '--no-fund']);
      assert.equal(calls[0].opts.cwd, tmpDir);

      // Once node_modules/.bin/rollup is present: pure no-op.
      const binDir = path.join(tmpDir, 'node_modules', '.bin');
      fs.mkdirSync(binDir, { recursive: true });
      fs.writeFileSync(path.join(binDir, 'rollup'), '#!/bin/sh\n');
      assert.equal(ensureBuildDependenciesInstalled(tmpDir, fakeRun), false);
      assert.equal(calls.length, 1);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  test('rollup.config.mjs filters src/core entrypoints in lexical order and throws when none match', () => {
    ensureBuildDependenciesInstalled(ROOT_DIR);
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'jstat-rollup-discovery-'));
    try {
      fs.copyFileSync(path.join(ROOT_DIR, 'tsconfig.json'), path.join(tmpDir, 'tsconfig.json'));
      fs.copyFileSync(
        path.join(ROOT_DIR, 'tsconfig.build.json'),
        path.join(tmpDir, 'tsconfig.build.json')
      );

      const tmpCoreDir = path.join(tmpDir, 'src', 'core');
      fs.mkdirSync(tmpCoreDir, { recursive: true });
      fs.writeFileSync(path.join(tmpCoreDir, 'zeta.ts'), 'export const ZETA = 2;\n');
      fs.writeFileSync(path.join(tmpCoreDir, 'alpha.ts'), 'export const ALPHA = 1;\n');
      fs.writeFileSync(path.join(tmpCoreDir, 'types.d.ts'), 'export type T = number;\n');
      fs.writeFileSync(path.join(tmpCoreDir, 'legacy.js'), 'module.exports = {};\n');
      fs.mkdirSync(path.join(tmpCoreDir, 'nested.ts'));

      const rollupConfigUrl = pathToFileURL(path.join(ROOT_DIR, 'rollup.config.mjs')).href;
      const loaderScript =
        'const { default: configs } = await import(process.argv[1]); ' +
        'process.stdout.write(JSON.stringify(configs.map((c) => ({ input: c.input, outputs: c.output.map((o) => o.file) }))));';

      const validRun = spawnSync(
        process.execPath,
        ['--input-type=module', '-e', loaderScript, rollupConfigUrl],
        { cwd: tmpDir, encoding: 'utf8' }
      );
      assert.equal(validRun.status, 0, validRun.stderr);

      const configs = JSON.parse(validRun.stdout);
      assert.deepEqual(
        configs.map((c) => c.input),
        ['src/core/alpha.ts', 'src/core/alpha.ts', 'src/core/zeta.ts', 'src/core/zeta.ts']
      );
      assert.deepEqual(configs[0].outputs, [
        '.build-staging/alpha.js',
        '.build-staging/alpha.min.js',
        '.build-staging/alpha.cjs.js',
        '.build-staging/alpha.esm.mjs',
      ]);
      assert.deepEqual(configs[1].outputs, [
        '.build-staging/alpha.d.ts',
        '.build-staging/alpha.d.mts',
        '.build-staging/alpha.d.cts',
      ]);
      assert.deepEqual(configs[2].outputs, [
        '.build-staging/zeta.js',
        '.build-staging/zeta.min.js',
        '.build-staging/zeta.cjs.js',
        '.build-staging/zeta.esm.mjs',
      ]);
      assert.deepEqual(configs[3].outputs, [
        '.build-staging/zeta.d.ts',
        '.build-staging/zeta.d.mts',
        '.build-staging/zeta.d.cts',
      ]);

      fs.rmSync(path.join(tmpCoreDir, 'alpha.ts'));
      fs.rmSync(path.join(tmpCoreDir, 'zeta.ts'));

      const emptyRun = spawnSync(
        process.execPath,
        ['--input-type=module', '-e', loaderScript, rollupConfigUrl],
        { cwd: tmpDir, encoding: 'utf8' }
      );
      assert.notEqual(emptyRun.status, 0);
      assert.match(emptyRun.stderr, /No TypeScript entrypoints found under src\/core/);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  test('rollup.config.mjs onwarn ignores EMPTY_BUNDLE and forwards other warnings verbatim', async () => {
    ensureBuildDependenciesInstalled(ROOT_DIR);
    const { default: rollupConfigs } = await import(
      pathToFileURL(path.join(ROOT_DIR, 'rollup.config.mjs')).href
    );
    const jsConfig = rollupConfigs.find((cfg) => typeof cfg.onwarn === 'function');
    assert.ok(jsConfig, 'expected JS Rollup config with onwarn handler');

    const forwarded = [];
    const recordWarn = (warning) => {
      forwarded.push(warning);
    };

    jsConfig.onwarn({ code: 'EMPTY_BUNDLE', message: 'Generated an empty chunk' }, recordWarn);
    assert.equal(forwarded.length, 0);

    const unresolvedWarning = { code: 'UNRESOLVED_IMPORT', message: 'Unresolved import' };
    jsConfig.onwarn(unresolvedWarning, recordWarn);
    assert.equal(forwarded.length, 1);
    assert.strictEqual(forwarded[0], unresolvedWarning);
  });

  test('npm run build emits ES2020 staging bundles, sourcemaps, and per-format declarations without modifying dist/', async () => {
    const beforeDistJs = sha256File(DIST_JS_PATH);
    const beforeDistMin = sha256File(DIST_MIN_PATH);

    ensureBuildDependenciesInstalled(ROOT_DIR);
    execFileSync('npm', ['run', 'build'], { cwd: ROOT_DIR, encoding: 'utf8', stdio: 'pipe' });

    assert.equal(sha256File(DIST_JS_PATH), beforeDistJs);
    assert.equal(sha256File(DIST_MIN_PATH), beforeDistMin);

    const expectedFiles = [
      'version.js',
      'version.js.map',
      'version.min.js',
      'version.min.js.map',
      'version.cjs.js',
      'version.cjs.js.map',
      'version.esm.mjs',
      'version.esm.mjs.map',
      'version.d.ts',
      'version.d.mts',
      'version.d.cts',
    ];
    for (const fileName of expectedFiles) {
      assert.equal(
        fs.existsSync(path.join(STAGING_DIR, fileName)),
        true,
        `expected staging artifact .build-staging/${fileName}`
      );
    }

    const mapFiles = [
      'version.js.map',
      'version.min.js.map',
      'version.cjs.js.map',
      'version.esm.mjs.map',
    ];
    for (const mapFile of mapFiles) {
      const mapJson = JSON.parse(fs.readFileSync(path.join(STAGING_DIR, mapFile), 'utf8'));
      assert.equal(mapJson.version, 3);
      assert.ok(
        Array.isArray(mapJson.sources) && mapJson.sources.some((s) => s.endsWith('version.ts')),
        `expected ${mapFile} to reference version.ts`
      );
    }

    const require = createRequire(import.meta.url);
    const cjsPath = path.join(STAGING_DIR, 'version.cjs.js');
    delete require.cache[cjsPath];
    const cjsMod = require(cjsPath);
    assert.equal(cjsMod.JSTAT_V2_VERSION, '2.0.0');

    const esmPath = path.join(STAGING_DIR, 'version.esm.mjs');
    const esmMod = await import(`${pathToFileURL(esmPath).href}?t=${Date.now()}`);
    assert.equal(esmMod.JSTAT_V2_VERSION, '2.0.0');

    const umdSource = fs.readFileSync(path.join(STAGING_DIR, 'version.js'), 'utf8');
    const browserCtx = vm.createContext({});
    vm.runInContext(umdSource, browserCtx, { filename: 'version.js' });
    assert.equal(browserCtx.jStatCore_version.JSTAT_V2_VERSION, '2.0.0');

    const amdCalls = [];
    function define(...args) {
      amdCalls.push(args);
    }
    define.amd = true;
    const amdCtx = vm.createContext({ define });
    vm.runInContext(umdSource, amdCtx, { filename: 'version.js' });
    assert.equal(amdCalls.length, 1);
    const amdExports = {};
    amdCalls[0][amdCalls[0].length - 1](amdExports);
    assert.equal(amdExports.JSTAT_V2_VERSION, '2.0.0');

    const minSource = fs.readFileSync(path.join(STAGING_DIR, 'version.min.js'), 'utf8');
    assert.ok(minSource.length < umdSource.length);
    const minCtx = vm.createContext({});
    vm.runInContext(minSource, minCtx, { filename: 'version.min.js' });
    assert.equal(minCtx.jStatCore_version.JSTAT_V2_VERSION, '2.0.0');

    for (const dtsFile of ['version.d.ts', 'version.d.mts', 'version.d.cts']) {
      const dtsText = fs.readFileSync(path.join(STAGING_DIR, dtsFile), 'utf8');
      assert.match(dtsText, /\bJSTAT_V2_VERSION\b/);
      assert.match(dtsText, /['"]2\.0\.0['"]/);
      assert.match(dtsText, /\bexport\b/);
      assert.doesNotMatch(dtsText, /\bexports\./);
      assert.doesNotMatch(dtsText, /\bmodule\.exports\b/);
    }
  });
});
