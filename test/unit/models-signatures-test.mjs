import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import * as modelsModule from '../../src/core/models.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..', '..');
const MODELS_PATH = path.join(ROOT_DIR, 'src', 'core', 'models.ts');

const EXPECTED_RUNTIME_EXPORTS = ['ols'];

const EXPECTED_TYPE_REEXPORTS = ['OlsFTestResult', 'OlsResult', 'OlsTTestResult'];

const FORBIDDEN_PRIVATE_HELPERS = [
  'F_test',
  'computeFTest',
  'computeTTest',
  'fitOlsCore',
  'multiplyMatrixVector',
  'ols_wrap',
  'subRegress',
  'sub_regress',
  'subtractVectors',
  't_test',
];

const EXPECTED_IMPORTS = [
  './distributions/continuous-bounded/beta-kumaraswamy-pareto.ts',
  './distributions/continuous-location/laplace-studentt-noncentralt.ts',
  './linalg/decomposition.ts',
  './matrix/access.ts',
  './matrix/transform.ts',
  './types.ts',
  './vector/aggregate.ts',
];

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

function typecheckVirtualCaller(sourceText) {
  const virtualFile = path.join(ROOT_DIR, 'src', 'core', '__models_signature_probe__.ts');
  const tsconfigPath = path.join(ROOT_DIR, 'tsconfig.json');
  const configRead = ts.readConfigFile(tsconfigPath, ts.sys.readFile);
  assert.equal(configRead.error, undefined, 'expected valid tsconfig.json');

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

  const program = ts.createProgram([virtualFile, MODELS_PATH], options, host);
  return ts.getPreEmitDiagnostics(program);
}

describe('src/core/models.ts export surface, AST single-declaration contract, and pure-leaf DAG', () => {
  test('exports exact single runtime function ols and leaks zero private helpers', () => {
    const actualExports = Object.keys(modelsModule).sort();
    assert.deepStrictEqual(actualExports, EXPECTED_RUNTIME_EXPORTS);
    assert.strictEqual(typeof modelsModule.ols, 'function');

    for (const helper of FORBIDDEN_PRIVATE_HELPERS) {
      assert.strictEqual(
        Object.hasOwn(modelsModule, helper),
        false,
        `must not leak private helper '${helper}'`
      );
    }
  });

  test('declares single ols function with zero overload headers, exact type re-exports, and respects ceilings', () => {
    const sourceText = fs.readFileSync(MODELS_PATH, 'utf8');
    const sourceFile = ts.createSourceFile(MODELS_PATH, sourceText, ts.ScriptTarget.ES2023, true);

    const exportedFunctions = [];
    const overloadSignatures = [];
    const mutableExports = [];
    const reExportDecls = [];
    let totalFunctionCount = 0;
    let forbiddenConstructCount = 0;

    function visitForForbiddenConstructs(node) {
      if (
        ts.isClassDeclaration(node) ||
        ts.isClassExpression(node) ||
        ts.isGetAccessorDeclaration(node) ||
        ts.isSetAccessorDeclaration(node)
      ) {
        forbiddenConstructCount += 1;
      }
      ts.forEachChild(node, visitForForbiddenConstructs);
    }
    visitForForbiddenConstructs(sourceFile);

    for (const stmt of sourceFile.statements) {
      const isExported = Boolean(
        stmt.modifiers?.some((mod) => mod.kind === ts.SyntaxKind.ExportKeyword)
      );

      if (ts.isFunctionDeclaration(stmt)) {
        totalFunctionCount += 1;
        const name = stmt.name ? stmt.name.text : '<anonymous>';
        assert.ok(
          stmt.parameters.length <= 5,
          `${name} exceeds 5 positional parameters (${stmt.parameters.length})`
        );
        const startLine = sourceFile.getLineAndCharacterOfPosition(stmt.getStart(sourceFile)).line;
        const endLine = sourceFile.getLineAndCharacterOfPosition(stmt.getEnd()).line;
        const fnLoc = endLine - startLine + 1;
        assert.ok(fnLoc <= 150, `${name} LOC ${fnLoc} exceeds 150 ceiling`);
        if (!stmt.body) {
          overloadSignatures.push(name);
        }
        if (isExported) {
          exportedFunctions.push({ name, hasBody: Boolean(stmt.body) });
        }
      } else if (ts.isVariableStatement(stmt) && isExported) {
        if ((stmt.declarationList.flags & ts.NodeFlags.Const) === 0) {
          mutableExports.push(stmt.getText(sourceFile));
        }
      } else if (ts.isExportDeclaration(stmt) && stmt.moduleSpecifier) {
        reExportDecls.push(stmt);
      }
    }

    assert.strictEqual(forbiddenConstructCount, 0);
    assert.deepStrictEqual(overloadSignatures, []);
    assert.deepStrictEqual(mutableExports, []);
    assert.deepStrictEqual(exportedFunctions.map((fn) => fn.name).sort(), EXPECTED_RUNTIME_EXPORTS);
    assert.strictEqual(
      exportedFunctions.every((fn) => fn.hasBody),
      true
    );
    assert.ok(totalFunctionCount <= 30, `function count ${totalFunctionCount} exceeds 30 ceiling`);

    assert.strictEqual(reExportDecls.length, 1);
    const typeReExport = reExportDecls[0];
    assert.strictEqual(typeReExport.isTypeOnly, true);
    assert.ok(ts.isStringLiteral(typeReExport.moduleSpecifier));
    assert.strictEqual(typeReExport.moduleSpecifier.text, './types.ts');
    assert.ok(typeReExport.exportClause && ts.isNamedExports(typeReExport.exportClause));
    const reExportedNames = typeReExport.exportClause.elements.map((el) => el.name.text).sort();
    assert.deepStrictEqual(reExportedNames, EXPECTED_TYPE_REEXPORTS);

    const lineCount = sourceText.split(/\r?\n/).length;
    assert.ok(lineCount <= 800, `LOC ${lineCount} exceeds 800 ceiling`);
  });

  test('imports only the 7 approved sibling src/core/**/*.ts leaf modules and upholds Setsumei hygiene', () => {
    const sourceText = fs.readFileSync(MODELS_PATH, 'utf8');
    const sourceFile = ts.createSourceFile(MODELS_PATH, sourceText, ts.ScriptTarget.ES2023, true);

    const importSpecifiers = [];
    for (const stmt of sourceFile.statements) {
      if (ts.isImportDeclaration(stmt) && ts.isStringLiteral(stmt.moduleSpecifier)) {
        importSpecifiers.push(stmt.moduleSpecifier.text);
      }
    }

    assert.deepStrictEqual(importSpecifiers.sort(), EXPECTED_IMPORTS);
    assert.doesNotMatch(sourceText, /linalg\/arithmetic\.ts/);
    assert.doesNotMatch(sourceText, /\bMath\s*\.\s*random\b/);
    assert.doesNotMatch(sourceText, /\barguments\b/);
    assert.doesNotMatch(sourceText, /\bObject\s*\.\s*assign\b/);
    assert.doesNotMatch(sourceText, /\.\s*(call|apply|bind)\s*\(/);
  });
});

describe('src/core/models.ts TypeScript compile-time signature verification', () => {
  test('accepts ReadonlyVector/ReadonlyMatrix and mutable inputs with exact OlsResult types and rejects invalid calls', () => {
    const callerSource = `
import type { Matrix, ReadonlyMatrix, ReadonlyVector, Vector } from './types.ts';
import type { OlsFTestResult, OlsResult, OlsTTestResult } from './models.ts';
import { ols } from './models.ts';

type Exact<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : never;

function expectType<T extends true>(_ok: T): void {
  void _ok;
}

export function verifyModelsSignatures(
  readonlyVec: ReadonlyVector,
  readonlyMat: ReadonlyMatrix,
  mutableVec: Vector,
  mutableMat: Matrix
): number {
  const r1 = ols(readonlyVec, readonlyMat);
  const r2 = ols(mutableVec, mutableMat);
  expectType<Exact<typeof r1, OlsResult>>(true);
  expectType<Exact<typeof r2, OlsResult>>(true);

  expectType<Exact<typeof r1.exog, Matrix>>(true);
  expectType<Exact<typeof r1.endog, Vector>>(true);
  expectType<Exact<typeof r1.nobs, number>>(true);
  expectType<Exact<typeof r1.df_model, number>>(true);
  expectType<Exact<typeof r1.df_resid, number>>(true);
  expectType<Exact<typeof r1.coef, Vector>>(true);
  expectType<Exact<typeof r1.predict, Vector>>(true);
  expectType<Exact<typeof r1.resid, Vector>>(true);
  expectType<Exact<typeof r1.ybar, number>>(true);
  expectType<Exact<typeof r1.SST, number>>(true);
  expectType<Exact<typeof r1.SSE, number>>(true);
  expectType<Exact<typeof r1.SSR, number>>(true);
  expectType<Exact<typeof r1.R2, number>>(true);
  expectType<Exact<typeof r1.adjust_R2, number>>(true);

  expectType<Exact<typeof r1.t, OlsTTestResult>>(true);
  expectType<Exact<typeof r1.t.se, Vector>>(true);
  expectType<Exact<typeof r1.t.t, Vector>>(true);
  expectType<Exact<typeof r1.t.p, Vector>>(true);
  expectType<Exact<typeof r1.t.sigmaHat, number>>(true);
  expectType<Exact<typeof r1.t.interval95, [number, number][]>>(true);

  expectType<Exact<typeof r1.f, OlsFTestResult>>(true);
  expectType<Exact<typeof r1.f.F_statistic, number>>(true);
  expectType<Exact<typeof r1.f.pvalue, number>>(true);

  // @ts-expect-error ols requires endog and exog arguments
  ols();
  // @ts-expect-error ols requires exog matrix argument
  ols(readonlyVec);
  // @ts-expect-error ols rejects 1D vector as exog
  ols(readonlyVec, readonlyVec);
  // @ts-expect-error ols rejects 2D matrix as endog
  ols(readonlyMat, readonlyMat);
  // @ts-expect-error ols rejects extra third argument
  ols(readonlyVec, readonlyMat, true);
  // @ts-expect-error OlsResult fields are readonly
  r1.R2 = 0;
  // @ts-expect-error OlsTTestResult fields are readonly
  r1.t.sigmaHat = 0;
  // @ts-expect-error OlsFTestResult fields are readonly
  r1.f.pvalue = 0;

  return r1.R2 + r2.adjust_R2 + r1.t.sigmaHat + r1.f.F_statistic;
}
`;

    const diagnostics = typecheckVirtualCaller(callerSource);
    assert.strictEqual(diagnostics.length, 0, formatDiagnostics(diagnostics));
  });
});
