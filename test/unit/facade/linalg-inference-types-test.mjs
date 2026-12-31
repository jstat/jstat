import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..', '..', '..');

const SOURCE_FILES = [
  'src/facade/linalg-methods.ts',
  'src/facade/linalg/helpers.ts',
  'src/facade/linalg/arithmetic.ts',
  'src/facade/linalg/decomposition.ts',
  'src/facade/linalg/numerical.ts',
  'src/facade/linalg/prototype.ts',
  'src/facade/inference-methods.ts',
  'src/facade/inference/helpers.ts',
  'src/facade/inference/hypothesis-statics.ts',
  'src/facade/inference/hypothesis-prototype.ts',
  'src/facade/inference/models-regression.ts',
];

const TEST_FILES = [
  'test/unit/facade/linalg-inference-methods-test.mjs',
  'test/unit/facade/linalg-inference-hypothesis-regression-test.mjs',
  'test/unit/facade/linalg-inference-types-test.mjs',
];

const PROBE_SOURCE = `
import type { Matrix, OlsResult, RegressTResult, Vector } from '../core/types.ts';
import type { OptimizeOptions, OptimizeResult } from '../core/linalg/index.ts';
import type { JStatInstance, JStatStatic } from './types.ts';
import { createBaseJStat } from './jstat.ts';
import { attachLinalgMethods } from './linalg-methods.ts';
import { attachInferenceMethods } from './inference-methods.ts';

type Exact<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : never;

function expectType<T extends true>(_ok: T): void {
  void _ok;
}

export function verifyBuilderAttachment(): void {
  const builder = createBaseJStat();
  attachLinalgMethods(builder);
  attachInferenceMethods(builder);

  if (
    builder.rungekutta &&
    builder.optimize &&
    builder.lstsq &&
    builder.models &&
    builder.regresst &&
    builder.matrixmult &&
    builder.xtranspxinv &&
    builder.welchDof &&
    builder.welchttest &&
    builder.ttest2
  ) {
    const rk = builder.rungekutta((t, u) => -2 * t * u, 0.0625, 0.9375, 0, 1, 4);
    const opt = builder.optimize((x) => x * x, 0, 1, { tol: 1e-8, maximum: false, maxIter: 100 });
    const solVec = builder.lstsq([[1, 0], [1, 1]], [1, 2]);
    const solMat = builder.lstsq([[1, 0], [1, 1]], [[1], [2]]);
    const fit = builder.models.ols([1, 2, 3], [[1, 0], [1, 1], [1, 2]]);
    const reg = builder.regresst([[1, 0], [1, 1], [1, 2]], [[1], [2], [3]], 2);
    const prod = builder.matrixmult([[1, 2]], [[3], [4]]);
    const inv = builder.xtranspxinv([[1, 0], [1, 1]]);
    const wdArr = builder.welchDof([1, 2, 3], [4, 5, 6]);
    const wdStat = builder.welchDof(1.5, 5, 2.5, 10);
    const wt = builder.welchttest([1, 2, 3], [4, 5, 6], 2);
    const t2 = builder.ttest2([1, 2, 3], [4, 5, 6], 2, true);
    expectType<Exact<typeof rk, number>>(true);
    expectType<Exact<typeof opt, OptimizeResult>>(true);
    expectType<Exact<typeof solVec, Vector>>(true);
    expectType<Exact<typeof solMat, Matrix>>(true);
    expectType<Exact<typeof fit, OlsResult>>(true);
    expectType<Exact<typeof reg, RegressTResult<JStatInstance>>>(true);
    expectType<Exact<typeof prod, JStatInstance | undefined>>(true);
    expectType<Exact<typeof inv, Matrix>>(true);
    expectType<Exact<typeof wdArr, number>>(true);
    expectType<Exact<typeof wdStat, number>>(true);
    expectType<Exact<typeof wt, number>>(true);
    expectType<Exact<typeof t2, number>>(true);
  }
}

export function verifyDomainContracts(jStat: JStatStatic, inst: JStatInstance): void {
  const rk = jStat.rungekutta((t, u) => t + u, 0.1, 1, 0, 1, 2);
  const optDefault = jStat.optimize((x) => x * x, 0, 1);
  const optNum = jStat.optimize((x) => x * x, 0, 1, 1e-8);
  const optOpts: OptimizeOptions = { tol: 1e-8, maximum: true, maxIter: 200 };
  const optObj = jStat.optimize((x) => x * x, 0, 1, optOpts);
  expectType<Exact<typeof rk, number>>(true);
  expectType<Exact<typeof optDefault, OptimizeResult>>(true);
  expectType<Exact<typeof optNum, OptimizeResult>>(true);
  expectType<Exact<typeof optObj, OptimizeResult>>(true);

  const upVec = jStat.triaUpSolve([[1, 2], [0, 3]], [1, 2]);
  const upMat = jStat.triaUpSolve([[1, 2], [0, 3]], inst);
  const lowVec = jStat.triaLowSolve([[1, 0], [2, 3]], [1, 2]);
  const lowMat = jStat.triaLowSolve([[1, 0], [2, 3]], [[1], [2]]);
  expectType<Exact<typeof upVec, Vector>>(true);
  expectType<Exact<typeof upMat, Matrix>>(true);
  expectType<Exact<typeof lowVec, Vector>>(true);
  expectType<Exact<typeof lowMat, Matrix>>(true);

  const divSync = inst.divide(2);
  const divDefer = inst.divide(2, function (_res) {
    void _res;
  });
  const mulSync = inst.multiply(2);
  const mulDefer = inst.multiply(2, function (_res) {
    void _res;
  });
  const dotSync = inst.dot([1, 2]);
  const dotDefer = inst.dot([1, 2], function (_res) {
    void _res;
  });
  const normSync = inst.norm();
  const normDefer = inst.norm(undefined, function (_res) {
    void _res;
  });
  const angleSync = inst.angle([1, 0]);
  const angleDefer = inst.angle([1, 0], function (_res) {
    void _res;
  });
  const expSync = inst.exp();
  const expDefer = inst.exp(undefined, function (_res) {
    void _res;
  });
  expectType<Exact<typeof divSync, number | JStatInstance>>(true);
  expectType<Exact<typeof divDefer, JStatInstance>>(true);
  expectType<Exact<typeof mulSync, number | JStatInstance>>(true);
  expectType<Exact<typeof mulDefer, JStatInstance>>(true);
  expectType<Exact<typeof dotSync, number | JStatInstance>>(true);
  expectType<Exact<typeof dotDefer, JStatInstance>>(true);
  expectType<Exact<typeof normSync, number>>(true);
  expectType<Exact<typeof normDefer, JStatInstance>>(true);
  expectType<Exact<typeof angleSync, number>>(true);
  expectType<Exact<typeof angleDefer, JStatInstance>>(true);
  expectType<Exact<typeof expSync, JStatInstance>>(true);
  expectType<Exact<typeof expDefer, JStatInstance>>(true);

  const anovaAlias = inst.anovaftest();
  const anovaLegacy = inst.anovaftes();
  expectType<Exact<typeof anovaAlias, number>>(true);
  expectType<Exact<typeof anovaLegacy, number>>(true);

  const fit = jStat.models.ols([1, 2], [[1, 0], [1, 1]]);
  const reg = jStat.regresst(inst, inst, 2);
  const prod = jStat.matrixmult(inst, inst);
  const inv = jStat.xtranspxinv(inst);
  const wd1 = jStat.welchDof([1, 2, 3], [4, 5, 6]);
  const wd2 = jStat.welchDof(1.5, 5, 2.5, 10);
  const wt1 = jStat.welchttest([1, 2, 3], [4, 5, 6]);
  const wt2 = jStat.welchttest([1, 2, 3], [4, 5, 6], 1);
  const t2a = jStat.ttest2([1, 2, 3], [4, 5, 6]);
  const t2b = jStat.ttest2([1, 2, 3], [4, 5, 6], 1);
  const t2c = jStat.ttest2([1, 2, 3], [4, 5, 6], 2, true);
  expectType<Exact<typeof fit, OlsResult>>(true);
  expectType<Exact<typeof reg, RegressTResult<JStatInstance>>>(true);
  expectType<Exact<typeof prod, JStatInstance | undefined>>(true);
  expectType<Exact<typeof inv, Matrix>>(true);
  expectType<Exact<typeof wd1, number>>(true);
  expectType<Exact<typeof wd2, number>>(true);
  expectType<Exact<typeof wt1, number>>(true);
  expectType<Exact<typeof wt2, number>>(true);
  expectType<Exact<typeof t2a, number>>(true);
  expectType<Exact<typeof t2b, number>>(true);
  expectType<Exact<typeof t2c, number>>(true);

  // @ts-expect-error facade rungekutta requires 6 positional arguments, not an options object
  jStat.rungekutta({ f: (t: number, u: number) => t + u, h: 0.1, p: 1, t0: 0, u0: 1, order: 4 });
  // @ts-expect-error facade rungekutta only accepts order 2 | 4
  jStat.rungekutta((t, u) => t + u, 0.1, 1, 0, 1, 3);
  // @ts-expect-error facade welchDof rejects 3 arguments
  jStat.welchDof(1, 5, 2);
  // @ts-expect-error facade welchDof rejects mixed array and number
  jStat.welchDof([1, 2, 3], 5);
  // @ts-expect-error facade welchttest sides must be numeric
  jStat.welchttest([1, 2, 3], [4, 5, 6], true);
  // @ts-expect-error facade ttest2 equalVar must be boolean
  jStat.ttest2([1, 2, 3], [4, 5, 6], 2, 1);
  // @ts-expect-error facade optimize requires lower and upper bounds
  jStat.optimize((x) => x * x, 0);
  // @ts-expect-error facade optimize tol must be numeric
  jStat.optimize((x) => x * x, 0, 1, { tol: '1e-8' });
  // @ts-expect-error facade optimize maximum must be boolean
  jStat.optimize((x) => x * x, 0, 1, { maximum: 1 });
  // @ts-expect-error facade optimize maxIter must be numeric
  jStat.optimize((x) => x * x, 0, 1, { maxIter: '10' });
}
`;

function formatDiagnostics(diagnostics) {
  const lines = [];
  for (let i = 0; i < diagnostics.length; i += 1) {
    const diag = diagnostics[i];
    const message = ts.flattenDiagnosticMessageText(diag.messageText, '\n');
    if (diag.file && diag.start !== undefined) {
      const { line, character } = diag.file.getLineAndCharacterOfPosition(diag.start);
      lines.push(
        `${path.relative(ROOT_DIR, diag.file.fileName)}:${line + 1}:${character + 1} TS${diag.code}: ${message}`
      );
    } else {
      lines.push(`TS${diag.code}: ${message}`);
    }
  }
  return lines.join('\n');
}

function compileVirtualFacadeCaller(sourceText, tsconfigName) {
  const virtualFile = path.join(ROOT_DIR, 'src', 'facade', '__linalg_inference_probe__.ts');
  const tsconfigPath = path.join(ROOT_DIR, tsconfigName);
  const configRead = ts.readConfigFile(tsconfigPath, ts.sys.readFile);
  assert.strictEqual(configRead.error, undefined, `expected valid ${tsconfigName}`);

  const parsed = ts.parseJsonConfigFileContent(configRead.config, ts.sys, ROOT_DIR);
  const options = { ...parsed.options, noEmit: true };
  const baseHost = ts.createCompilerHost(options);

  const host = {
    ...baseHost,
    fileExists(fileName) {
      if (path.resolve(fileName) === virtualFile) {
        return true;
      }
      return baseHost.fileExists(fileName);
    },
    readFile(fileName) {
      if (path.resolve(fileName) === virtualFile) {
        return sourceText;
      }
      return baseHost.readFile(fileName);
    },
    getSourceFile(fileName, languageVersion, onError, shouldCreateNewSourceFile) {
      if (path.resolve(fileName) === virtualFile) {
        return ts.createSourceFile(fileName, sourceText, languageVersion, true);
      }
      return baseHost.getSourceFile(fileName, languageVersion, onError, shouldCreateNewSourceFile);
    },
  };

  const program = ts.createProgram(
    [
      virtualFile,
      path.join(ROOT_DIR, 'src', 'facade', 'linalg-methods.ts'),
      path.join(ROOT_DIR, 'src', 'facade', 'inference-methods.ts'),
    ],
    options,
    host
  );
  return ts.getPreEmitDiagnostics(program);
}

function auditAstStructure(relPath, scriptKind) {
  const absPath = path.join(ROOT_DIR, relPath);
  const text = fs.readFileSync(absPath, 'utf8');
  const lineCount = text.split('\n').length;
  const sf = ts.createSourceFile(absPath, text, ts.ScriptTarget.ESNext, true, scriptKind);
  let functionCount = 0;
  let maxFunctionLoc = 0;

  function visit(node) {
    const isFnWithBody =
      (ts.isFunctionDeclaration(node) && node.body !== undefined) ||
      ts.isFunctionExpression(node) ||
      ts.isArrowFunction(node) ||
      (ts.isMethodDeclaration(node) && node.body !== undefined);

    if (isFnWithBody) {
      functionCount += 1;
      const startLine = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line;
      const endLine = sf.getLineAndCharacterOfPosition(node.getEnd()).line;
      const fnLoc = endLine - startLine + 1;
      if (fnLoc > maxFunctionLoc) {
        maxFunctionLoc = fnLoc;
      }
    }
    ts.forEachChild(node, visit);
  }

  visit(sf);
  return { lineCount, functionCount, maxFunctionLoc };
}

describe('TypeScript compile-time contracts for linalg and inference facade modules', () => {
  test('compiles builder attachment, narrowed builder calls, and exact domain signatures under tsconfig.json and tsconfig.build.json', () => {
    const configs = ['tsconfig.json', 'tsconfig.build.json'];
    for (let i = 0; i < configs.length; i += 1) {
      const diagnostics = compileVirtualFacadeCaller(PROBE_SOURCE, configs[i]);
      assert.strictEqual(
        diagnostics.length,
        0,
        `${configs[i]}:\n${formatDiagnostics(diagnostics)}`
      );
    }
  });
});

describe('ES2020 compatibility, static safety, and structure ceilings across all 14 M05:T006 files', () => {
  test('contains no ES2022+ Object.hasOwn, eval, new Function, any, CJS require, mutable exports, or dynamic call loops in src/facade/**', () => {
    const forbidden = [
      { re: /\bObject\.hasOwn\b/, label: 'Object.hasOwn (ES2022+)' },
      { re: /\beval\s*\(/, label: 'eval()' },
      { re: /\bnew\s+Function\b/, label: 'new Function()' },
      { re: /:\s*any\b|\bas\s+any\b|<any>/, label: 'explicit any' },
      { re: /\brequire\s*\(/, label: 'CommonJS require()' },
      { re: /\bexport\s+(?:let|var)\b/, label: 'mutable export' },
      { re: /\.(?:call|apply|bind)\s*\(/, label: '.call/.apply/.bind' },
      { re: /\.split\s*\(\s*['"] ['"]\s*\)/, label: 'string-split dynamic loop' },
    ];

    for (let i = 0; i < SOURCE_FILES.length; i += 1) {
      const relPath = SOURCE_FILES[i];
      const source = fs.readFileSync(path.join(ROOT_DIR, relPath), 'utf8');
      for (let j = 0; j < forbidden.length; j += 1) {
        assert.doesNotMatch(
          source,
          forbidden[j].re,
          `${relPath} must not contain ${forbidden[j].label}`
        );
      }
    }
  });

  test('enforces <= 800 LOC, <= 30 functions/file, and <= 150 LOC/function on all 11 .ts and 3 .mjs files', () => {
    for (let i = 0; i < SOURCE_FILES.length; i += 1) {
      const relPath = SOURCE_FILES[i];
      const stats = auditAstStructure(relPath, ts.ScriptKind.TS);
      assert.ok(stats.lineCount <= 800, `${relPath} LOC ${stats.lineCount} > 800`);
      assert.ok(stats.functionCount <= 30, `${relPath} functions ${stats.functionCount} > 30`);
      assert.ok(stats.maxFunctionLoc <= 150, `${relPath} max fn LOC ${stats.maxFunctionLoc} > 150`);
    }

    for (let i = 0; i < TEST_FILES.length; i += 1) {
      const relPath = TEST_FILES[i];
      const stats = auditAstStructure(relPath, ts.ScriptKind.JS);
      assert.ok(stats.lineCount <= 800, `${relPath} LOC ${stats.lineCount} > 800`);
      assert.ok(stats.functionCount <= 30, `${relPath} functions ${stats.functionCount} > 30`);
      assert.ok(stats.maxFunctionLoc <= 150, `${relPath} max fn LOC ${stats.maxFunctionLoc} > 150`);
    }
  });
});
