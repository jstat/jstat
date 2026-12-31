import assert from 'node:assert/strict';
import { execFile, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import ts from 'typescript';

const execFileAsync = promisify(execFile);

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..', '..', '..');
const TSC_BIN = path.join(ROOT_DIR, 'node_modules', 'typescript', 'bin', 'tsc');

const POSITIVE_ESM_SOURCE = `
import jStat, {
  JSTAT_V2_VERSION,
  gammafn,
  jStat as namedJStat,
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
  welchDof,
  welchttest,
  type JStatInstance,
  type JStatStatic,
  type Matrix,
  type NoncentralFDistribution,
  type NormalDistribution,
  type OlsResult,
  type OptimizeOptions,
  type OptimizeResult,
  type Rng,
  type RungeKuttaOptions,
  type SkewnormalDistribution,
  type Vector,
} from 'jstat';

type Exact<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : never;

function expectType<T extends true>(ok: T): void {
  void ok;
}

const staticRef: JStatStatic = jStat;
const namedRef: JStatStatic = namedJStat;
expectType<Exact<typeof namedRef, JStatStatic>>(true);
const inst: JStatInstance = staticRef([1, 2, 3]);
const matInst: JStatInstance = new staticRef([
  [1, 2],
  [3, 4],
]);
const instMean = inst.mean();
const instAnova = matInst.anovaftest();
const facadeCdf = staticRef.normal(0, 1).cdf(0);
const facadeWelchDofArr = staticRef.welchDof([1, 2, 3], [4, 5, 6]);
const facadeWelchDofStats = staticRef.welchDof(1.5, 5, 2.5, 10);
const facadeWelchTTest = staticRef.welchttest([1, 2, 3], [4, 5, 6], 2);
const facadeTTest2 = staticRef.ttest2([1, 2, 3], [4, 5, 6], 2, true);
const facadeSnCdf = staticRef.skewnormal.cdf(1, 0, 1, 4);
const facadeSnInv = staticRef.skewnormal(2, 3, -2.5).inv(0.75);
const boundSnPdf = inst.skewnormal(0, 1, 4).pdf();
const facadeNcfCdf = staticRef.noncentralF.cdf(2, 5, 10, 4);
const facadeNcfInv = staticRef.noncentralF(3, 20, 12).inv(0.95);
const facadeNcfMean = staticRef.noncentralF(5, 10, 4).mean();
const boundNcfPdf = inst.noncentralF(5, 10, 4).pdf();
const facadeOpt = staticRef.optimize((x) => (x - 1 / 3) ** 2, 0, 1, { tol: 1e-8 });
const facadeRk = staticRef.rungekutta((t, u) => -2 * t * u, 0.0625, 0.9375, 0, 1, 4);
const facadeOls: OlsResult = staticRef.models.ols(
  [1, 3, 5],
  [
    [1, 0],
    [1, 1],
    [1, 2],
  ]
);
staticRef.setRandom(() => 0.5);

const rng: Rng = () => 0.5;
const distNormal: NormalDistribution = normal;
const distSkewnormal: SkewnormalDistribution = skewnormal;
const distNoncentralF: NoncentralFDistribution = noncentralF;
const rkOpts: RungeKuttaOptions = {
  f: (t, u) => -2 * t * u,
  h: 0.0625,
  p: 0.9375,
  t0: 0,
  u0: 1,
  order: 4,
};
const optOpts: OptimizeOptions = { tol: 1e-8, maximum: true, maxIter: 200 };

const ver = JSTAT_V2_VERSION;
const m = mean([1, 2, 3]);
const s = stdev([1, 2, 3], true);
const g = gammafn(5);
const wdArr = welchDof([1, 2, 3], [4, 5, 6]);
const wdStats = welchDof(1.5, 5, 2.5, 10);
const wtVal = welchttest([1, 2, 3], [4, 5, 6], 1);
const t2Val = ttest2([1, 2, 3], [4, 5, 6], 2, true);
const pdfVal = distNormal.pdf(0, 0, 1);
const cdfVal = distNormal.cdf(0, 0, 1);
const invVal = distNormal.inv(0.5, 0, 1);
const sampleVal = distNormal.sample(0, 1, rng);
const snPdf = distSkewnormal.pdf(1, 0, 1, 4);
const snCdf = distSkewnormal.cdf(1, 0, 1, 4);
const snSf = distSkewnormal.sf(1, 0, 1, 4);
const snLogpdf = distSkewnormal.logpdf(1, 0, 1, 4);
const snInv = distSkewnormal.inv(0.75, 0, 1, 4);
const snMode = distSkewnormal.mode(0, 1, 4);
const snSample = distSkewnormal.sample(0, 1, 4, rng);
const ncfPdf = distNoncentralF.pdf(2, 5, 10, 4);
const ncfCdf = distNoncentralF.cdf(2, 5, 10, 4);
const ncfSf = distNoncentralF.sf(2, 5, 10, 4);
const ncfLogpdf = distNoncentralF.logpdf(2, 5, 10, 4);
const ncfInv = distNoncentralF.inv(0.95, 5, 10, 4);
const ncfMean = distNoncentralF.mean(5, 10, 4);
const ncfVar = distNoncentralF.variance(5, 10, 4);
const ncfSample = distNoncentralF.sample(5, 10, 4, rng);
const optDefault = optimize((x) => x * x, 0, 1);
const optTol = optimize((x) => x * x, 0, 1, 1e-8);
const optMax = optimize((x) => distNormal.pdf(x, 2.5, 1.2), -5, 10, optOpts);
const fit: OlsResult = ols(
  [1, 3, 5],
  [
    [1, 0],
    [1, 1],
    [1, 2],
  ]
);
const rkVal = rungekutta(rkOpts);
const rMat: Matrix = rand(2, 3, rng);
const rnVal = randn(rng);
const rgVal = randg(2, rng);

expectType<Exact<typeof ver, '2.0.0'>>(true);
expectType<Exact<typeof instMean, number | Vector>>(true);
expectType<Exact<typeof instAnova, number>>(true);
expectType<Exact<typeof facadeCdf, number>>(true);
expectType<Exact<typeof facadeWelchDofArr, number>>(true);
expectType<Exact<typeof facadeWelchDofStats, number>>(true);
expectType<Exact<typeof facadeWelchTTest, number>>(true);
expectType<Exact<typeof facadeTTest2, number>>(true);
expectType<Exact<typeof facadeSnCdf, number>>(true);
expectType<Exact<typeof facadeSnInv, number>>(true);
expectType<Exact<typeof boundSnPdf, JStatInstance>>(true);
expectType<Exact<typeof facadeNcfCdf, number>>(true);
expectType<Exact<typeof facadeNcfInv, number>>(true);
expectType<Exact<typeof facadeNcfMean, number | undefined>>(true);
expectType<Exact<typeof boundNcfPdf, JStatInstance>>(true);
expectType<Exact<typeof facadeOpt, OptimizeResult>>(true);
expectType<Exact<typeof facadeRk, number>>(true);
expectType<Exact<typeof facadeOls, OlsResult>>(true);
expectType<Exact<typeof m, number>>(true);
expectType<Exact<typeof s, number>>(true);
expectType<Exact<typeof g, number>>(true);
expectType<Exact<typeof wdArr, number>>(true);
expectType<Exact<typeof wdStats, number>>(true);
expectType<Exact<typeof wtVal, number>>(true);
expectType<Exact<typeof t2Val, number>>(true);
expectType<Exact<typeof pdfVal, number>>(true);
expectType<Exact<typeof cdfVal, number>>(true);
expectType<Exact<typeof invVal, number>>(true);
expectType<Exact<typeof sampleVal, number>>(true);
expectType<Exact<typeof snPdf, number>>(true);
expectType<Exact<typeof snCdf, number>>(true);
expectType<Exact<typeof snSf, number>>(true);
expectType<Exact<typeof snLogpdf, number>>(true);
expectType<Exact<typeof snInv, number>>(true);
expectType<Exact<typeof snMode, number>>(true);
expectType<Exact<typeof snSample, number>>(true);
expectType<Exact<typeof ncfPdf, number>>(true);
expectType<Exact<typeof ncfCdf, number>>(true);
expectType<Exact<typeof ncfSf, number>>(true);
expectType<Exact<typeof ncfLogpdf, number>>(true);
expectType<Exact<typeof ncfInv, number>>(true);
expectType<Exact<typeof ncfMean, number | undefined>>(true);
expectType<Exact<typeof ncfVar, number | undefined>>(true);
expectType<Exact<typeof ncfSample, number>>(true);
expectType<Exact<typeof distSkewnormal, SkewnormalDistribution>>(true);
expectType<Exact<typeof skewnormal, SkewnormalDistribution>>(true);
expectType<Exact<typeof distNoncentralF, NoncentralFDistribution>>(true);
expectType<Exact<typeof noncentralF, NoncentralFDistribution>>(true);
expectType<Exact<typeof optDefault, OptimizeResult>>(true);
expectType<Exact<typeof optTol, OptimizeResult>>(true);
expectType<Exact<typeof optMax, OptimizeResult>>(true);
expectType<Exact<typeof fit, OlsResult>>(true);
expectType<Exact<typeof rkVal, number>>(true);
expectType<Exact<typeof rMat, Matrix>>(true);
expectType<Exact<typeof rnVal, number>>(true);
expectType<Exact<typeof rgVal, number>>(true);
`;

const POSITIVE_CJS_SOURCE = `
import jStat = require('jstat');

type Exact<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : never;

function expectType<T extends true>(ok: T): void {
  void ok;
}

const { jStat: j2 } = jStat;
expectType<Exact<typeof j2, typeof jStat>>(true);
expectType<Exact<typeof jStat.jStat, typeof jStat>>(true);

const inst1 = jStat([1, 2, 3]);
const inst2 = new j2([
  [1, 2],
  [3, 4],
]);
const avg = inst1.mean();
const flatAvg = inst2.mean(true);
const anovaVal = inst2.anovaftest();
const cdfVal = jStat.normal(0, 1).cdf(0);
const wdArr = jStat.welchDof([1, 2, 3], [4, 5, 6]);
const wdStats = jStat.welchDof(1.5, 5, 2.5, 10);
const wtVal = jStat.welchttest([1, 2, 3], [4, 5, 6], 1);
const t2Val = jStat.ttest2([1, 2, 3], [4, 5, 6], 2, true);
const snCdf = jStat.skewnormal.cdf(1, 0, 1, 4);
const snInv = jStat.skewnormal(2, 3, -2.5).inv(0.75);
const snBound = inst1.skewnormal(0, 1, 4).pdf();
const ncfCdf = jStat.noncentralF.cdf(2, 5, 10, 4);
const ncfInv = jStat.noncentralF(3, 20, 12).inv(0.95);
const ncfMean = jStat.noncentralF(5, 10, 4).mean();
const ncfVar = jStat.noncentralF(5, 10, 4).variance();
const ncfBound = inst1.noncentralF(5, 10, 4).pdf();
const optDefault = jStat.optimize((x) => (x - 1 / 3) ** 2, 0, 1);
const optTol = jStat.optimize((x) => x * x, 0, 1, 1e-8);
const optMax = jStat.optimize((x) => jStat.normal.pdf(x, 2.5, 1.2), -5, 10, {
  tol: 1e-8,
  maximum: true,
  maxIter: 200,
});
const rkVal = jStat.rungekutta((t, u) => -2 * t * u, 0.0625, 0.9375, 0, 1, 4);
const fit = jStat.models.ols(
  [1, 3, 5],
  [
    [1, 0],
    [1, 1],
    [1, 2],
  ]
);
const r2 = fit.R2;
jStat.setRandom(() => 0.5);

expectType<Exact<typeof avg, number | number[]>>(true);
expectType<Exact<typeof flatAvg, number>>(true);
expectType<Exact<typeof anovaVal, number>>(true);
expectType<Exact<typeof cdfVal, number>>(true);
expectType<Exact<typeof wdArr, number>>(true);
expectType<Exact<typeof wdStats, number>>(true);
expectType<Exact<typeof wtVal, number>>(true);
expectType<Exact<typeof t2Val, number>>(true);
expectType<Exact<typeof snCdf, number>>(true);
expectType<Exact<typeof snInv, number>>(true);
expectType<Exact<typeof snBound, typeof inst1>>(true);
expectType<Exact<typeof ncfCdf, number>>(true);
expectType<Exact<typeof ncfInv, number>>(true);
expectType<Exact<typeof ncfMean, number | undefined>>(true);
expectType<Exact<typeof ncfVar, number | undefined>>(true);
expectType<Exact<typeof ncfBound, typeof inst1>>(true);
expectType<Exact<typeof optDefault.x, number>>(true);
expectType<Exact<typeof optDefault.objective, number>>(true);
expectType<Exact<typeof optDefault.minimum, number | undefined>>(true);
expectType<Exact<typeof optDefault.maximum, number | undefined>>(true);
expectType<Exact<typeof optDefault.iterations, number>>(true);
expectType<Exact<typeof optDefault.converged, boolean>>(true);
expectType<Exact<typeof optTol.x, number>>(true);
expectType<Exact<typeof optMax.maximum, number | undefined>>(true);
expectType<Exact<typeof rkVal, number>>(true);
expectType<Exact<typeof r2, number>>(true);
`;

function packAndUnpackTarball(tmpDir) {
  const packDir = path.join(tmpDir, 'pack');
  const npmCacheDir = path.join(tmpDir, 'npm-cache');
  const consumerRoot = path.join(tmpDir, 'consumer');
  const pkgDir = path.join(consumerRoot, 'node_modules', 'jstat');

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
  assert.strictEqual(tarballs.length, 1, `expected 1 packed tarball, found ${tarballs.join(', ')}`);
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
    path.join(consumerRoot, 'package.json'),
    `${JSON.stringify({ private: true }, null, 2)}\n`,
    'utf8'
  );

  return { consumerRoot, pkgDir, tarballPath };
}

function runTscScenario(consumerRoot, name, compilerOptions, files) {
  const scenarioDir = path.join(consumerRoot, name);
  fs.mkdirSync(scenarioDir, { recursive: true });

  const fileNames = Object.keys(files);
  for (const fileName of fileNames) {
    fs.writeFileSync(path.join(scenarioDir, fileName), files[fileName], 'utf8');
  }

  const tsconfigPath = path.join(scenarioDir, 'tsconfig.json');
  fs.writeFileSync(
    tsconfigPath,
    `${JSON.stringify(
      {
        compilerOptions: {
          target: 'ES2020',
          strict: true,
          noEmit: true,
          skipLibCheck: false,
          types: [],
          ...compilerOptions,
        },
        include: fileNames.map((fileName) => `./${fileName}`),
      },
      null,
      2
    )}\n`,
    'utf8'
  );

  const tscArgs = [TSC_BIN, '--noEmit', '--listFiles', '-p', tsconfigPath];
  const run = spawnSync(process.execPath, tscArgs, {
    cwd: scenarioDir,
    encoding: 'utf8',
    timeout: 60_000,
  });
  assert.strictEqual(run.error, undefined, `tsc spawn error (${name}): ${String(run.error)}`);

  const stdout = run.stdout ?? '';
  const stderr = run.stderr ?? '';
  const listedFiles = stdout
    .split(/\r?\n/)
    .map((line) => line.trim().replace(/\\/g, '/'))
    .filter((line) => line.length > 0);

  return {
    status: run.status,
    stdout,
    stderr,
    combined: `${stdout}\n${stderr}`,
    listedFiles,
  };
}

function hasResolvedDts(listedFiles, dtsFileName) {
  return listedFiles.some((line) => line.endsWith(`/node_modules/jstat/dist/${dtsFileName}`));
}

function assertOnlyResolvedDts(listedFiles, expectedFile, label) {
  const allFormats = ['jstat.d.mts', 'jstat.d.cts', 'jstat.d.ts'];
  assert.strictEqual(
    hasResolvedDts(listedFiles, expectedFile),
    true,
    `${label}: expected --listFiles to include node_modules/jstat/dist/${expectedFile}`
  );
  for (const candidate of allFormats) {
    if (candidate !== expectedFile) {
      assert.strictEqual(
        hasResolvedDts(listedFiles, candidate),
        false,
        `${label}: expected --listFiles NOT to include node_modules/jstat/dist/${candidate}`
      );
    }
  }
}

async function runTscScenarioAsync(consumerRoot, name, compilerOptions, files) {
  const scenarioDir = path.join(consumerRoot, name);
  fs.mkdirSync(scenarioDir, { recursive: true });

  const fileNames = Object.keys(files);
  for (const fileName of fileNames) {
    fs.writeFileSync(path.join(scenarioDir, fileName), files[fileName], 'utf8');
  }

  const tsconfigPath = path.join(scenarioDir, 'tsconfig.json');
  fs.writeFileSync(
    tsconfigPath,
    `${JSON.stringify(
      {
        compilerOptions: {
          target: 'ES2020',
          strict: true,
          noEmit: true,
          skipLibCheck: false,
          types: [],
          ...compilerOptions,
        },
        include: fileNames.map((fileName) => `./${fileName}`),
      },
      null,
      2
    )}\n`,
    'utf8'
  );

  const tscArgs = [TSC_BIN, '--noEmit', '--listFiles', '-p', tsconfigPath];
  let status = 0;
  let stdout = '';
  let stderr = '';
  try {
    const res = await execFileAsync(process.execPath, tscArgs, {
      cwd: scenarioDir,
      encoding: 'utf8',
      timeout: 60_000,
    });
    stdout = res.stdout ?? '';
    stderr = res.stderr ?? '';
  } catch (err) {
    if (typeof err?.code === 'number') {
      status = err.code;
      stdout = err.stdout ?? '';
      stderr = err.stderr ?? '';
    } else {
      throw err;
    }
  }

  const listedFiles = stdout
    .split(/\r?\n/)
    .map((line) => line.trim().replace(/\\/g, '/'))
    .filter((line) => line.length > 0);

  return {
    status,
    stdout,
    stderr,
    combined: `${stdout}\n${stderr}`,
    listedFiles,
  };
}

function createRepoTypeChecker() {
  const tsconfigPath = path.join(ROOT_DIR, 'tsconfig.json');
  const configRead = ts.readConfigFile(tsconfigPath, ts.sys.readFile);
  assert.strictEqual(configRead.error, undefined, 'expected valid tsconfig.json');

  const parsed = ts.parseJsonConfigFileContent(configRead.config, ts.sys, ROOT_DIR);
  const options = { ...parsed.options, noEmit: true };
  const baseHost = ts.createCompilerHost(options);
  const rootFiles = [
    path.resolve(ROOT_DIR, 'test/types/dist-consumer.ts'),
    path.resolve(ROOT_DIR, 'test/types/consumer.ts'),
  ];
  const baselineProgram = ts.createProgram(rootFiles, options, baseHost);

  return function checkWithPatch(rootFileRel, targetFileRel, mutator) {
    const rootAbs = path.resolve(ROOT_DIR, rootFileRel);
    const targetAbs = targetFileRel ? path.resolve(ROOT_DIR, targetFileRel) : null;

    if (!targetAbs || !mutator) {
      return ts
        .getPreEmitDiagnostics(baselineProgram)
        .filter((diag) => diag.file !== undefined && path.resolve(diag.file.fileName) === rootAbs);
    }

    const original = fs.readFileSync(targetAbs, 'utf8');
    const patchedSource = mutator(original);
    assert.notStrictEqual(patchedSource, original, `expected mutation to modify ${targetFileRel}`);

    const host = {
      ...baseHost,
      readFile(fileName) {
        if (path.resolve(fileName) === targetAbs) {
          return patchedSource;
        }
        return baseHost.readFile(fileName);
      },
      getSourceFile(fileName, languageVersion, onError, shouldCreate) {
        if (path.resolve(fileName) === targetAbs) {
          return ts.createSourceFile(fileName, patchedSource, languageVersion, true);
        }
        return baseHost.getSourceFile(fileName, languageVersion, onError, shouldCreate);
      },
    };

    const program = ts.createProgram([rootAbs], options, host, baselineProgram);
    return ts
      .getPreEmitDiagnostics(program)
      .filter((diag) => diag.file !== undefined && path.resolve(diag.file.fileName) === rootAbs);
  };
}

describe('per-format TypeScript declaration resolution against packed tarball (ADR-008)', () => {
  let tmpDir;
  let consumerRoot;

  before(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'jstat-types-res-'));
    const unpacked = packAndUnpackTarball(tmpDir);
    consumerRoot = unpacked.consumerRoot;
  });

  after(() => {
    if (tmpDir) {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  test('NodeNext ESM (.mts) resolves dist/jstat.d.mts with strict skipLibCheck=false', () => {
    const res = runTscScenario(
      consumerRoot,
      'nodenext-esm',
      { module: 'NodeNext', moduleResolution: 'NodeNext' },
      { 'consumer.mts': POSITIVE_ESM_SOURCE }
    );

    assert.strictEqual(res.status, 0, `NodeNext ESM tsc failed:\n${res.combined}`);
    assertOnlyResolvedDts(res.listedFiles, 'jstat.d.mts', 'NodeNext ESM');
  });

  test('NodeNext CJS (.cts) resolves dist/jstat.d.cts via import = require', () => {
    const res = runTscScenario(
      consumerRoot,
      'nodenext-cjs',
      { module: 'NodeNext', moduleResolution: 'NodeNext' },
      { 'consumer.cts': POSITIVE_CJS_SOURCE }
    );

    assert.strictEqual(res.status, 0, `NodeNext CJS tsc failed:\n${res.combined}`);
    assertOnlyResolvedDts(res.listedFiles, 'jstat.d.cts', 'NodeNext CJS');
  });

  test('Bundler resolution resolves dist/jstat.d.mts via package exports', () => {
    const res = runTscScenario(
      consumerRoot,
      'bundler-exports',
      { module: 'ESNext', moduleResolution: 'Bundler' },
      { 'consumer.ts': POSITIVE_ESM_SOURCE }
    );

    assert.strictEqual(res.status, 0, `Bundler tsc failed:\n${res.combined}`);
    assertOnlyResolvedDts(res.listedFiles, 'jstat.d.mts', 'Bundler exports');
  });

  test('Legacy types fallback (resolvePackageJsonExports=false) resolves dist/jstat.d.ts', () => {
    const res = runTscScenario(
      consumerRoot,
      'bundler-legacy-types',
      {
        module: 'ESNext',
        moduleResolution: 'Bundler',
        resolvePackageJsonExports: false,
      },
      { 'consumer.ts': POSITIVE_ESM_SOURCE }
    );

    assert.strictEqual(res.status, 0, `Legacy types fallback tsc failed:\n${res.combined}`);
    assertOnlyResolvedDts(res.listedFiles, 'jstat.d.ts', 'Legacy types fallback');
  });

  test('negative compilation rejects invalid usage on packed .d.mts, .d.cts, and .d.ts', async () => {
    const negEsmSource = [
      "import jStat, { mean, noncentralF, normal, optimize, rungekutta, skewnormal, ttest2 } from 'jstat';",
      'normal.sample(0, 1);',
      'rungekutta((t: number, u: number) => t + u, 0.1, 1, 0, 1, 4);',
      "mean('not-a-vector');",
      'jStat.setRandom(42);',
      'skewnormal.sample(0, 1, 4);',
      'noncentralF.sample(5, 10, 4);',
      'void noncentralF.median;',
      'ttest2([1, 2, 3], [4, 5, 6], 2, 1);',
      "optimize((x) => x * x, '0', 1);",
      '',
    ].join('\n');
    const negCjsSource = [
      "import jStat = require('jstat');",
      'jStat.rungekutta({ f: (t: number, u: number) => t + u, h: 0.1, p: 1, t0: 0, u0: 1, order: 4 });',
      "jStat.mean('bad');",
      "jStat.setRandom('not-a-fn');",
      'void jStat.JSTAT_V2_VERSION;',
      'void jStat.noncentralF.mode;',
      'jStat.ttest2([1, 2, 3], [4, 5, 6], 2, 1);',
      "jStat.optimize((x) => x * x, 0, 1, { tol: '1e-8' });",
      '',
    ].join('\n');
    const negLegacySource = [
      "import { mean, noncentralF, normal, optimize, skewnormal } from 'jstat';",
      'normal.sample(0, 1);',
      "mean('bad');",
      'skewnormal.sample(0, 1, 4);',
      'void noncentralF.mode;',
      "optimize((x) => x * x, '0', 1);",
      '',
    ].join('\n');

    const [negEsm, negCjs, negLegacy] = await Promise.all([
      runTscScenarioAsync(
        consumerRoot,
        'neg-nodenext-esm',
        { module: 'NodeNext', moduleResolution: 'NodeNext' },
        { 'neg-esm.mts': negEsmSource }
      ),
      runTscScenarioAsync(
        consumerRoot,
        'neg-nodenext-cjs',
        { module: 'NodeNext', moduleResolution: 'NodeNext' },
        { 'neg-cjs.cts': negCjsSource }
      ),
      runTscScenarioAsync(
        consumerRoot,
        'neg-legacy-dts',
        {
          module: 'ESNext',
          moduleResolution: 'Bundler',
          resolvePackageJsonExports: false,
        },
        { 'neg-legacy.ts': negLegacySource }
      ),
    ]);

    assert.notStrictEqual(negEsm.status, 0, 'expected neg-esm.mts to fail compilation');
    assertOnlyResolvedDts(negEsm.listedFiles, 'jstat.d.mts', 'Negative NodeNext ESM');
    assert.match(negEsm.combined, /neg-esm\.mts\(2,\d+\): error TS2554:/);
    assert.match(negEsm.combined, /neg-esm\.mts\(3,\d+\): error TS2554:/);
    assert.match(negEsm.combined, /neg-esm\.mts\(4,\d+\): error TS2345:/);
    assert.match(negEsm.combined, /neg-esm\.mts\(5,\d+\): error TS2345:/);
    assert.match(negEsm.combined, /neg-esm\.mts\(6,\d+\): error TS2554:/);
    assert.match(negEsm.combined, /neg-esm\.mts\(7,\d+\): error TS2554:/);
    assert.match(negEsm.combined, /neg-esm\.mts\(8,\d+\): error TS2551:/);
    assert.match(negEsm.combined, /neg-esm\.mts\(9,\d+\): error TS2345:/);
    assert.match(negEsm.combined, /neg-esm\.mts\(10,\d+\): error TS2345:/);

    assert.notStrictEqual(negCjs.status, 0, 'expected neg-cjs.cts to fail compilation');
    assertOnlyResolvedDts(negCjs.listedFiles, 'jstat.d.cts', 'Negative NodeNext CJS');
    assert.match(negCjs.combined, /neg-cjs\.cts\(2,\d+\): error TS2554:/);
    assert.match(negCjs.combined, /neg-cjs\.cts\(3,\d+\): error TS2345:/);
    assert.match(negCjs.combined, /neg-cjs\.cts\(4,\d+\): error TS2345:/);
    assert.match(negCjs.combined, /neg-cjs\.cts\(5,\d+\): error TS2339:/);
    assert.match(negCjs.combined, /neg-cjs\.cts\(6,\d+\): error TS2339:/);
    assert.match(negCjs.combined, /neg-cjs\.cts\(7,\d+\): error TS2345:/);
    assert.match(negCjs.combined, /neg-cjs\.cts\(8,\d+\): error TS2322:/);

    assert.notStrictEqual(negLegacy.status, 0, 'expected neg-legacy.ts to fail compilation');
    assertOnlyResolvedDts(negLegacy.listedFiles, 'jstat.d.ts', 'Negative legacy .d.ts');
    assert.match(negLegacy.combined, /neg-legacy\.ts\(2,\d+\): error TS2554:/);
    assert.match(negLegacy.combined, /neg-legacy\.ts\(3,\d+\): error TS2345:/);
    assert.match(negLegacy.combined, /neg-legacy\.ts\(4,\d+\): error TS2554:/);
    assert.match(negLegacy.combined, /neg-legacy\.ts\(5,\d+\): error TS2339:/);
    assert.match(negLegacy.combined, /neg-legacy\.ts\(6,\d+\): error TS2345:/);
  });

  test('regression: type tests reject widened legacy mean, jStat, and normal.pdf/inv', () => {
    const checkWithPatch = createRepoTypeChecker();

    // Baseline sanity: unpatched type tests compile cleanly with zero diagnostics.
    assert.strictEqual(checkWithPatch('test/types/dist-consumer.ts', null, null).length, 0);
    assert.strictEqual(checkWithPatch('test/types/consumer.ts', null, null).length, 0);

    // CR1 regression: widening only legacy dist/jstat.d.ts `mean` must fail dist-consumer.ts.
    const legacyMeanDiags = checkWithPatch(
      'test/types/dist-consumer.ts',
      'dist/jstat.d.ts',
      (src) =>
        src.replace(
          'declare function mean(arr: ReadonlyVector): number;',
          'declare function mean(arr: ReadonlyVector): number | undefined;'
        )
    );
    assert.ok(
      legacyMeanDiags.length > 0,
      'expected widening legacy dist/jstat.d.ts mean return type to fail dist-consumer.ts'
    );

    // CR1 regression: widening only legacy dist/jstat.d.ts `jStat` must fail dist-consumer.ts.
    const legacyJStatDiags = checkWithPatch(
      'test/types/dist-consumer.ts',
      'dist/jstat.d.ts',
      (src) =>
        src.replace(
          'declare const jStat: JStatStatic;',
          'declare const jStat: JStatStatic | undefined;'
        )
    );
    assert.ok(
      legacyJStatDiags.length > 0,
      'expected widening legacy dist/jstat.d.ts jStat export to fail dist-consumer.ts'
    );

    // CR2 regression: widening normal.pdf or normal.inv return types must fail consumer.ts.
    const normalModule = 'src/core/distributions/continuous-location/normal-lognormal-cauchy.ts';
    const pdfDiags = checkWithPatch('test/types/consumer.ts', normalModule, (src) =>
      src.replace(
        'readonly pdf: (x: number, mean: number, std: number) => number;',
        'readonly pdf: (x: number, mean: number, std: number) => number | undefined;'
      )
    );
    assert.ok(
      pdfDiags.length > 0,
      'expected widening NormalDistribution.pdf return type to fail consumer.ts'
    );

    const invDiags = checkWithPatch('test/types/consumer.ts', normalModule, (src) =>
      src.replace(
        'readonly inv: (p: number, mean: number, std: number) => number;',
        'readonly inv: (p: number, mean: number, std: number) => number | undefined;'
      )
    );
    assert.ok(
      invDiags.length > 0,
      'expected widening NormalDistribution.inv return type to fail consumer.ts'
    );

    // M09 CR1 regression: widening named optimize return type to any must fail POSITIVE_ESM_SOURCE.
    const tsconfigRead = ts.readConfigFile(path.join(ROOT_DIR, 'tsconfig.json'), ts.sys.readFile);
    const parsedCfg = ts.parseJsonConfigFileContent(tsconfigRead.config, ts.sys, ROOT_DIR);
    const esmOpts = { ...parsedCfg.options, noEmit: true };
    const esmBaseHost = ts.createCompilerHost(esmOpts);
    const virtualEsmAbs = path.resolve(ROOT_DIR, 'test/types/__positive-esm-regression__.ts');
    const dtsMtsAbs = path.resolve(ROOT_DIR, 'dist/jstat.d.mts');
    const originalDtsMts = fs.readFileSync(dtsMtsAbs, 'utf8');
    const optimizeDecl =
      'declare function optimize(f: ScalarIntegrand, lower: number, upper: number, options?: number | OptimizeOptions): OptimizeResult;';
    const widenedDtsMts = originalDtsMts.replace(
      optimizeDecl,
      optimizeDecl.replace(': OptimizeResult;', ': any;')
    );
    assert.notStrictEqual(
      widenedDtsMts,
      originalDtsMts,
      'expected optimize mutation to modify dist/jstat.d.mts'
    );
    const checkPositiveEsm = (dtsOverride) => {
      const host = {
        ...esmBaseHost,
        fileExists(fileName) {
          return path.resolve(fileName) === virtualEsmAbs ? true : esmBaseHost.fileExists(fileName);
        },
        readFile(fileName) {
          const resolved = path.resolve(fileName);
          if (resolved === virtualEsmAbs) {
            return POSITIVE_ESM_SOURCE;
          }
          if (dtsOverride && resolved === dtsMtsAbs) {
            return dtsOverride;
          }
          return esmBaseHost.readFile(fileName);
        },
        getSourceFile(fileName, languageVersion, onError, shouldCreate) {
          const resolved = path.resolve(fileName);
          if (resolved === virtualEsmAbs) {
            return ts.createSourceFile(fileName, POSITIVE_ESM_SOURCE, languageVersion, true);
          }
          if (dtsOverride && resolved === dtsMtsAbs) {
            return ts.createSourceFile(fileName, dtsOverride, languageVersion, true);
          }
          return esmBaseHost.getSourceFile(fileName, languageVersion, onError, shouldCreate);
        },
      };
      const prog = ts.createProgram([virtualEsmAbs], esmOpts, host);
      return ts
        .getPreEmitDiagnostics(prog)
        .filter((d) => d.file !== undefined && path.resolve(d.file.fileName) === virtualEsmAbs);
    };
    assert.strictEqual(checkPositiveEsm(null).length, 0);
    const widenedOptDiags = checkPositiveEsm(widenedDtsMts).filter((d) => d.code === 2345);
    assert.strictEqual(
      widenedOptDiags.length,
      3,
      'expected widening optimize return type to any to trigger 3 TS2345 errors in POSITIVE_ESM_SOURCE'
    );
  });
});
