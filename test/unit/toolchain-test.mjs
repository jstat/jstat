import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { describe, test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';
import { JSTAT_V2_VERSION } from '../../src/core/version.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..', '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const SRC_DIR = path.join(ROOT_DIR, 'src');

const EXPECTED_DIST_ARTIFACTS = [
  'jstat.cjs.js',
  'jstat.cjs.js.map',
  'jstat.d.cts',
  'jstat.d.mts',
  'jstat.d.ts',
  'jstat.esm.mjs',
  'jstat.esm.mjs.map',
  'jstat.js',
  'jstat.js.map',
  'jstat.min.js',
  'jstat.min.js.map',
];

const LEGACY_SRC_JS_FILES = [
  '_footer.js',
  '_header.js',
  'core.js',
  'distribution.js',
  'linearalgebra.js',
  'models.js',
  'regression.js',
  'special.js',
  'test.js',
  'vector.js',
];

const BUILD_CONFIG_FILES = [
  'package.json',
  'rollup.config.mjs',
  'tsconfig.json',
  'tsconfig.build.json',
];

function compareLex(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

function readJson(relPath) {
  return JSON.parse(fs.readFileSync(path.join(ROOT_DIR, relPath), 'utf8'));
}

function stripComments(source) {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
}

function extractDtsExports(fileName, sourceText) {
  const sf = ts.createSourceFile(fileName, sourceText, ts.ScriptTarget.ES2020, true);
  const valueExports = new Set();
  const typeExports = new Set();

  for (const stmt of sf.statements) {
    if (ts.isExportDeclaration(stmt) && stmt.exportClause && ts.isNamedExports(stmt.exportClause)) {
      for (const spec of stmt.exportClause.elements) {
        if (stmt.isTypeOnly || spec.isTypeOnly) {
          typeExports.add(spec.name.text);
        } else {
          valueExports.add(spec.name.text);
        }
      }
      continue;
    }

    if (ts.isExportAssignment(stmt) && !stmt.isExportEquals) {
      valueExports.add('default');
      continue;
    }

    const modifiers = ts.canHaveModifiers(stmt) ? ts.getModifiers(stmt) : undefined;
    if (!modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) {
      continue;
    }
    if (modifiers.some((m) => m.kind === ts.SyntaxKind.DefaultKeyword)) {
      valueExports.add('default');
      continue;
    }
    if (ts.isInterfaceDeclaration(stmt) || ts.isTypeAliasDeclaration(stmt)) {
      typeExports.add(stmt.name.text);
    } else if (ts.isVariableStatement(stmt)) {
      for (const decl of stmt.declarationList.declarations) {
        if (ts.isIdentifier(decl.name)) {
          valueExports.add(decl.name.text);
        }
      }
    } else if (
      (ts.isFunctionDeclaration(stmt) ||
        ts.isClassDeclaration(stmt) ||
        ts.isEnumDeclaration(stmt) ||
        ts.isModuleDeclaration(stmt)) &&
      stmt.name &&
      ts.isIdentifier(stmt.name)
    ) {
      valueExports.add(stmt.name.text);
    }
  }

  return { valueExports, typeExports };
}

function assertDtsExportsPresent(fileName, sourceText, requiredValues, requiredTypes) {
  const { valueExports, typeExports } = extractDtsExports(fileName, sourceText);
  for (const name of requiredValues) {
    assert.equal(
      valueExports.has(name),
      true,
      `expected ${fileName} to export value symbol '${name}'`
    );
  }
  for (const name of requiredTypes) {
    assert.equal(typeExports.has(name), true, `expected ${fileName} to export type '${name}'`);
  }
}

function formatDiagnostics(diagnostics) {
  return diagnostics
    .map((diag) => {
      const message = ts.flattenDiagnosticMessageText(diag.messageText, '\n');
      if (diag.file && diag.start !== undefined) {
        const { line, character } = diag.file.getLineAndCharacterOfPosition(diag.start);
        return `${path.relative(ROOT_DIR, diag.file.fileName)}:${line + 1}:${character + 1} TS${diag.code}: ${message}`;
      }
      return `TS${diag.code}: ${message}`;
    })
    .join('\n');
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

describe('package.json v2.0.0 manifest and scripts contract', () => {
  const pkg = readJson('package.json');

  test('publishes v2.0.0 dual-format manifest without type=module, dependencies, or uglify-js', () => {
    assert.equal(Object.hasOwn(pkg, 'dependencies'), false);
    assert.equal(pkg.type, undefined);
    assert.equal(pkg.version, JSTAT_V2_VERSION);
    assert.equal(pkg.main, './dist/jstat.js');
    assert.equal(pkg.module, './dist/jstat.esm.mjs');
    assert.equal(pkg.types, './dist/jstat.d.ts');
    assert.equal(pkg.sideEffects, false);
    assert.deepEqual(pkg.files, ['dist/jstat.*', 'LICENSE', 'README.md']);

    assert.deepEqual(pkg.exports, {
      '.': {
        import: {
          types: './dist/jstat.d.mts',
          default: './dist/jstat.esm.mjs',
        },
        require: {
          types: './dist/jstat.d.cts',
          default: './dist/jstat.cjs.js',
        },
      },
      './dist/*': './dist/*',
      './package.json': './package.json',
    });
    assert.deepEqual(Object.keys(pkg.exports['.'].import), ['types', 'default']);
    assert.deepEqual(Object.keys(pkg.exports['.'].require), ['types', 'default']);

    const devDeps = pkg.devDependencies;
    assert.equal(typeof devDeps, 'object');
    assert.equal(Object.hasOwn(devDeps, 'uglify-js'), false);
    assert.equal(Object.hasOwn(devDeps, '@types/node'), false);

    const requiredDevDeps = [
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

  test('defines exact build, doc, format, lint, test, and typecheck scripts', () => {
    assert.deepEqual(pkg.scripts, {
      build: 'rollup -c',
      doc: 'node build/build-docs.js',
      format: 'prettier --write .',
      'format:check': 'prettier --check .',
      lint: 'eslint . --max-warnings 0',
      'lint:fix': 'eslint . --fix',
      test: 'node --test "test/**/*-test.js" "test/unit/**/*-test.mjs"',
      typecheck: 'tsc --noEmit',
    });
  });
});

describe('lockfile, config hygiene, and legacy src/*.js removal', () => {
  test('package-lock.json is updated to 2.0.0 and removes uglify-js', () => {
    const lockPath = path.join(ROOT_DIR, 'package-lock.json');
    assert.equal(fs.existsSync(lockPath), true);

    const lockfile = readJson('package-lock.json');
    assert.ok(lockfile.lockfileVersion >= 2);
    assert.equal(lockfile.name, 'jstat');
    assert.equal(lockfile.version, JSTAT_V2_VERSION);
    assert.equal(lockfile.packages[''].version, JSTAT_V2_VERSION);
    assert.equal(Object.hasOwn(lockfile.packages[''].devDependencies, 'uglify-js'), false);
    assert.equal(Object.hasOwn(lockfile.packages, 'node_modules/uglify-js'), false);
  });

  test('removes all 10 legacy src/*.js files and stale config ignore rules', () => {
    const srcJsFiles = fs
      .readdirSync(SRC_DIR, { withFileTypes: true })
      .filter((entry) => entry.isFile() && entry.name.endsWith('.js'))
      .map((entry) => entry.name)
      .sort(compareLex);
    assert.deepEqual(srcJsFiles, []);

    for (const fileName of LEGACY_SRC_JS_FILES) {
      assert.equal(fs.existsSync(path.join(SRC_DIR, fileName)), false, `legacy src/${fileName}`);
    }

    const eslintConfig = fs.readFileSync(path.join(ROOT_DIR, 'eslint.config.mjs'), 'utf8');
    const prettierIgnore = fs.readFileSync(path.join(ROOT_DIR, '.prettierignore'), 'utf8');
    assert.equal(eslintConfig.includes('src/*.js'), false);
    assert.equal(prettierIgnore.includes('src/*.js'), false);
  });

  test('.gitignore retains lockfile, staging, and local .factory ignore contracts', () => {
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
    assert.equal(lines.includes('.factory/'), true);

    if (fs.existsSync(path.join(ROOT_DIR, '.git'))) {
      const lockIgnore = spawnSync('git', ['check-ignore', '-q', 'package-lock.json'], {
        cwd: ROOT_DIR,
      });
      assert.equal(lockIgnore.status, 1);

      const factoryIgnore = spawnSync('git', ['check-ignore', '-q', '.factory/config.json'], {
        cwd: ROOT_DIR,
      });
      assert.equal(factoryIgnore.status, 0);
    }

    if (fs.existsSync(path.join(ROOT_DIR, '.factory', 'config.json'))) {
      const config = readJson('.factory/config.json');
      assert.deepEqual(config.worktree.setup, ['npm ci']);
      assert.equal(config.stack, 'ts-esm');
      assert.equal(config.verification.inner.test_cmd, 'npm test');
    }
  });
});

describe('TypeScript config and native Node ESM import', () => {
  test('src/core/version.ts imports cleanly via native Node ESM', () => {
    assert.equal(JSTAT_V2_VERSION, '2.0.0');
  });

  test('tsconfig.json includes test/types/**/*.ts and tsconfig.build.json targets ES2020 into dist', () => {
    const tsconfig = readJson('tsconfig.json');
    assert.equal(tsconfig.compilerOptions.strict, true);
    assert.equal(tsconfig.compilerOptions.noEmit, true);
    assert.equal(tsconfig.compilerOptions.isolatedModules, true);
    assert.equal(tsconfig.compilerOptions.verbatimModuleSyntax, true);
    assert.equal(tsconfig.compilerOptions.allowImportingTsExtensions, true);
    assert.equal(tsconfig.compilerOptions.moduleResolution, 'Bundler');
    assert.deepEqual(tsconfig.include, ['src/**/*.ts', 'test/types/**/*.ts']);

    const buildTsconfig = readJson('tsconfig.build.json');
    assert.equal(buildTsconfig.extends, './tsconfig.json');
    assert.equal(buildTsconfig.compilerOptions.target, 'ES2020');
    assert.equal(buildTsconfig.compilerOptions.noEmit, false);
    assert.equal(buildTsconfig.compilerOptions.declaration, true);
    assert.equal(buildTsconfig.compilerOptions.rewriteRelativeImportExtensions, true);
    assert.equal(buildTsconfig.compilerOptions.rootDir, 'src');
    assert.equal(buildTsconfig.compilerOptions.outDir, 'dist');
    assert.deepEqual(buildTsconfig.include, ['src/**/*.ts']);
  });
});

describe('ES2020 production Rollup config, dist/jstat.* artifacts, and isolated build', () => {
  test('bootstraps dependencies via npm ci only when rollup is missing and lockfile exists', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'jstat-toolchain-bootstrap-'));
    try {
      const calls = [];
      const fakeRun = (cmd, args, opts) => {
        calls.push({ cmd, args, opts });
      };

      assert.equal(ensureBuildDependenciesInstalled(tmpDir, fakeRun), false);
      assert.equal(calls.length, 0);

      fs.writeFileSync(path.join(tmpDir, 'package-lock.json'), '{}\n');
      assert.equal(ensureBuildDependenciesInstalled(tmpDir, fakeRun), true);
      assert.equal(calls.length, 1);
      assert.equal(calls[0].cmd, 'npm');
      assert.deepEqual(calls[0].args, ['ci', '--prefer-offline', '--no-audit', '--no-fund']);
      assert.equal(calls[0].opts.cwd, tmpDir);

      const binDir = path.join(tmpDir, 'node_modules', '.bin');
      fs.mkdirSync(binDir, { recursive: true });
      fs.writeFileSync(path.join(binDir, 'rollup'), '#!/bin/sh\n');
      assert.equal(ensureBuildDependenciesInstalled(tmpDir, fakeRun), false);
      assert.equal(calls.length, 1);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  test('rollup.config.mjs defines exact production outputs and validates CJS export = rewrite', async () => {
    const { default: rollupConfigs } = await import(
      pathToFileURL(path.join(ROOT_DIR, 'rollup.config.mjs')).href
    );
    assert.equal(rollupConfigs.length, 4);

    assert.equal(rollupConfigs[0].input, 'src/default-entry.ts');
    assert.deepEqual(
      rollupConfigs[0].output.map((o) => ({
        file: o.file,
        format: o.format,
        name: o.name,
        exports: o.exports,
        sourcemap: o.sourcemap,
      })),
      [
        {
          file: 'dist/jstat.js',
          format: 'umd',
          name: 'jStat',
          exports: 'default',
          sourcemap: true,
        },
        {
          file: 'dist/jstat.min.js',
          format: 'umd',
          name: 'jStat',
          exports: 'default',
          sourcemap: true,
        },
        {
          file: 'dist/jstat.cjs.js',
          format: 'cjs',
          name: undefined,
          exports: 'default',
          sourcemap: true,
        },
      ]
    );

    assert.equal(rollupConfigs[1].input, 'src/index.ts');
    assert.deepEqual(
      rollupConfigs[1].output.map((o) => ({
        file: o.file,
        format: o.format,
        sourcemap: o.sourcemap,
      })),
      [{ file: 'dist/jstat.esm.mjs', format: 'es', sourcemap: true }]
    );

    assert.equal(rollupConfigs[2].input, 'src/default-entry.ts');
    assert.deepEqual(
      rollupConfigs[2].output.map((o) => o.file),
      ['dist/jstat.d.cts']
    );

    assert.equal(rollupConfigs[3].input, 'src/index.ts');
    assert.deepEqual(
      rollupConfigs[3].output.map((o) => o.file),
      ['dist/jstat.d.mts', 'dist/jstat.d.ts']
    );

    const cjsDtsPlugin = rollupConfigs[2].output[0].plugins.find(
      (plugin) => plugin && typeof plugin.renderChunk === 'function'
    );
    assert.ok(cjsDtsPlugin, 'expected CJS export = renderChunk plugin on dist/jstat.d.cts');

    const rewrittenNamedDefault = cjsDtsPlugin.renderChunk(
      '/** export comment ignored */\ndeclare const jStat: unknown;\nexport { jStat as default };\n'
    );
    assert.equal(
      rewrittenNamedDefault.code,
      '/** export comment ignored */\ndeclare const jStat: unknown;\nexport = jStat;\n'
    );

    const rewrittenDirectDefault = cjsDtsPlugin.renderChunk(
      'declare const jStat: unknown;\nexport default jStat;\n'
    );
    assert.equal(rewrittenDirectDefault.code, 'declare const jStat: unknown;\nexport = jStat;\n');

    assert.throws(
      () => cjsDtsPlugin.renderChunk('declare const jStat: unknown;\nexport { jStat };\n'),
      /single default export/
    );
    assert.throws(
      () =>
        cjsDtsPlugin.renderChunk(
          'export interface Leak {}\ndeclare const jStat: unknown;\nexport { jStat as default };\n'
        ),
      /must not contain ES export declarations/
    );
    assert.throws(
      () =>
        cjsDtsPlugin.renderChunk(
          'declare const jStat: unknown;\nexport = jStat;\nexport default jStat;\n'
        ),
      /Expected exactly 1 `export =` statement in dist\/jstat\.d\.cts, found 2/
    );
  });

  test('committed dist/jstat.* bundles, sourcemaps, and NodeNext declarations satisfy v2 contracts', async () => {
    for (const fileName of EXPECTED_DIST_ARTIFACTS) {
      assert.equal(
        fs.existsSync(path.join(DIST_DIR, fileName)),
        true,
        `expected committed artifact dist/${fileName}`
      );
    }

    const umdSource = fs.readFileSync(path.join(DIST_DIR, 'jstat.js'), 'utf8');
    const minSource = fs.readFileSync(path.join(DIST_DIR, 'jstat.min.js'), 'utf8');
    const esmSource = fs.readFileSync(path.join(DIST_DIR, 'jstat.esm.mjs'), 'utf8');
    assert.ok(minSource.length < umdSource.length, 'dist/jstat.min.js must be smaller than .js');
    assert.match(esmSource, /\/\*[@#]__PURE__\*\/\s*createJStatFacade\(\)/);

    for (const [mapFile, expectedSource] of [
      ['jstat.js.map', 'src/facade/index.ts'],
      ['jstat.min.js.map', 'src/facade/index.ts'],
      ['jstat.cjs.js.map', 'src/facade/index.ts'],
      ['jstat.esm.mjs.map', 'src/core/version.ts'],
    ]) {
      const mapJson = JSON.parse(fs.readFileSync(path.join(DIST_DIR, mapFile), 'utf8'));
      assert.equal(mapJson.version, 3);
      assert.ok(
        Array.isArray(mapJson.sources) &&
          mapJson.sources.some((src) => src.endsWith(expectedSource)),
        `expected ${mapFile} to reference ${expectedSource}`
      );
    }

    const require = createRequire(import.meta.url);
    const cjsPath = path.join(DIST_DIR, 'jstat.cjs.js');
    delete require.cache[cjsPath];
    const cjsJStat = require(cjsPath);
    assert.equal(typeof cjsJStat, 'function');
    assert.equal(cjsJStat.jStat, cjsJStat);
    assert.equal(cjsJStat.mean([1, 2, 3]), 2);

    const esmPath = path.join(DIST_DIR, 'jstat.esm.mjs');
    const esmMod = await import(`${pathToFileURL(esmPath).href}?toolchain=1`);
    assert.equal(esmMod.default, esmMod.jStat);
    assert.equal(esmMod.JSTAT_V2_VERSION, '2.0.0');
    assert.equal(esmMod.mean([1, 2, 3]), 2);

    const dctsText = fs.readFileSync(path.join(DIST_DIR, 'jstat.d.cts'), 'utf8');
    const dctsStripped = stripComments(dctsText);
    assert.match(dctsStripped, /^\s*export\s*=\s*jStat\s*;\s*$/m);
    assert.equal(/^\s*export\b(?!\s*=)/m.test(dctsStripped), false);

    const requiredValueExports = [
      'default',
      'jStat',
      'JSTAT_V2_VERSION',
      'mean',
      'normal',
      'rungekutta',
    ];
    const requiredTypeExports = ['RungeKuttaOptions', 'JStatStatic'];

    for (const dtsFile of ['jstat.d.mts', 'jstat.d.ts']) {
      const dtsText = fs.readFileSync(path.join(DIST_DIR, dtsFile), 'utf8');
      assert.doesNotMatch(dtsText, /\bexports\./);
      assert.doesNotMatch(dtsText, /\bmodule\.exports\b/);
      assertDtsExportsPresent(dtsFile, dtsText, requiredValueExports, requiredTypeExports);
    }

    // Negative regression: locally declared but unexported symbols must fail export verification.
    const unexportedFixture = [
      'declare const jStat: unknown;',
      'declare function mean(arr: readonly number[]): number;',
      'interface JStatStatic {}',
      'export { jStat as default, jStat };',
      '',
    ].join('\n');
    assert.throws(
      () => assertDtsExportsPresent('unexported.d.mts', unexportedFixture, ['mean'], []),
      /expected unexported\.d\.mts to export value symbol 'mean'/
    );
    assert.throws(
      () => assertDtsExportsPresent('unexported.d.mts', unexportedFixture, [], ['JStatStatic']),
      /expected unexported\.d\.mts to export type 'JStatStatic'/
    );

    const dtsFiles = [
      path.join(DIST_DIR, 'jstat.d.cts'),
      path.join(DIST_DIR, 'jstat.d.mts'),
      path.join(DIST_DIR, 'jstat.d.ts'),
    ];
    const program = ts.createProgram(dtsFiles, {
      module: ts.ModuleKind.NodeNext,
      moduleResolution: ts.ModuleResolutionKind.NodeNext,
      target: ts.ScriptTarget.ES2020,
      strict: true,
      noEmit: true,
      skipLibCheck: false,
      types: [],
    });
    const diagnostics = ts.getPreEmitDiagnostics(program);
    assert.equal(diagnostics.length, 0, formatDiagnostics(diagnostics));

    const checker = program.getTypeChecker();
    for (const dtsPath of [path.join(DIST_DIR, 'jstat.d.mts'), path.join(DIST_DIR, 'jstat.d.ts')]) {
      const sf = program.getSourceFile(dtsPath);
      assert.ok(sf, `expected TypeScript source file for ${dtsPath}`);
      const moduleSymbol = checker.getSymbolAtLocation(sf);
      assert.ok(moduleSymbol, `expected module symbol for ${dtsPath}`);
      const exportedNames = new Set(checker.getExportsOfModule(moduleSymbol).map((s) => s.name));
      for (const sym of [...requiredValueExports, ...requiredTypeExports]) {
        assert.equal(
          exportedNames.has(sym),
          true,
          `expected TypeScript module exports of ${path.basename(dtsPath)} to contain '${sym}'`
        );
      }
    }
  });

  test('npm run build reproduces all 11 dist/jstat.* artifacts cleanly in an isolated workspace', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'jstat-v2-build-'));
    try {
      for (const fileName of BUILD_CONFIG_FILES) {
        fs.copyFileSync(path.join(ROOT_DIR, fileName), path.join(tmpDir, fileName));
      }
      fs.cpSync(SRC_DIR, path.join(tmpDir, 'src'), { recursive: true });

      const rootNodeModules = path.join(ROOT_DIR, 'node_modules');
      if (fs.existsSync(path.join(rootNodeModules, '.bin', 'rollup'))) {
        fs.symlinkSync(rootNodeModules, path.join(tmpDir, 'node_modules'), 'dir');
      } else {
        fs.copyFileSync(
          path.join(ROOT_DIR, 'package-lock.json'),
          path.join(tmpDir, 'package-lock.json')
        );
        ensureBuildDependenciesInstalled(tmpDir);
      }

      const buildRun = spawnSync('npm', ['run', 'build'], {
        cwd: tmpDir,
        encoding: 'utf8',
        timeout: 180_000,
      });
      assert.equal(buildRun.status, 0, `${buildRun.stdout ?? ''}\n${buildRun.stderr ?? ''}`);
      assert.doesNotMatch(buildRun.stderr ?? '', /\(!\)/, buildRun.stderr);

      const builtDistDir = path.join(tmpDir, 'dist');
      const emitted = fs.readdirSync(builtDistDir).sort(compareLex);
      assert.deepEqual(emitted, EXPECTED_DIST_ARTIFACTS);

      for (const fileName of EXPECTED_DIST_ARTIFACTS) {
        const builtBytes = fs.readFileSync(path.join(builtDistDir, fileName));
        const committedBytes = fs.readFileSync(path.join(DIST_DIR, fileName));
        assert.equal(
          Buffer.compare(builtBytes, committedBytes),
          0,
          `committed dist/${fileName} must match fresh npm run build output`
        );
      }
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
