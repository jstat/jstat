import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import * as hypothesisModule from '../../src/core/hypothesis.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..', '..');
const HYPOTHESIS_PATH = path.join(ROOT_DIR, 'src', 'core', 'hypothesis.ts');

const EXPECTED_RUNTIME_EXPORTS = [
  'anovafscore',
  'anovaftest',
  'ftest',
  'normalci',
  'oneSidedDifferenceOfProportions',
  'qscore',
  'qtest',
  'significant',
  'tci',
  'tscore',
  'ttest',
  'ttest2',
  'tukeyhsd',
  'twoSidedDifferenceOfProportions',
  'welchDof',
  'welchttest',
  'zscore',
  'ztest',
];

const FORBIDDEN_PRIVATE_HELPERS = [
  'anovaFScoreFromGroups',
  'constantGroupValue',
  'differenceOfProportions',
  'differenceOfProportionsZ',
  'isAnovaFTestScoreArgs',
  'isMatrix',
  'isSingleMatrixArg',
  'isTTestArrayArgs',
  'isVector',
  'isWelchDofArrayArgs',
  'isZScoreArrayArgs',
  'isZTestArrayArgs',
  'normalizeAnovaGroups',
  'qScoreFromStats',
  'twoSampleStats',
  'welchDofFromRatios',
];

const EXPECTED_IMPORTS = [
  './distributions/continuous-bounded/tukey.ts',
  './distributions/continuous-gamma/exponential-weibull-centralf.ts',
  './distributions/continuous-location/laplace-studentt-noncentralt.ts',
  './distributions/continuous-location/normal-lognormal-cauchy.ts',
  './types.ts',
  './utils.ts',
  './vector/aggregate.ts',
  './vector/dispersion.ts',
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
  const virtualFile = path.join(ROOT_DIR, 'src', 'core', '__hypothesis_signature_probe__.ts');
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

  const program = ts.createProgram([virtualFile, HYPOTHESIS_PATH], options, host);
  return ts.getPreEmitDiagnostics(program);
}

describe('src/core/hypothesis.ts export surface, AST single-declaration contract, and pure-leaf DAG', () => {
  test('exports exact 18 runtime functions and leaks zero private helpers', () => {
    const actualExports = Object.keys(hypothesisModule).sort();
    assert.deepStrictEqual(actualExports, EXPECTED_RUNTIME_EXPORTS);
    assert.strictEqual(actualExports.length, 18);

    for (const name of EXPECTED_RUNTIME_EXPORTS) {
      assert.strictEqual(typeof hypothesisModule[name], 'function', `${name} must be a function`);
    }

    for (const helper of FORBIDDEN_PRIVATE_HELPERS) {
      assert.strictEqual(
        Object.hasOwn(hypothesisModule, helper),
        false,
        `must not leak private helper '${helper}'`
      );
    }
  });

  test('declares single functions with zero TypeScript overload headers and respects structure ceilings', () => {
    const sourceText = fs.readFileSync(HYPOTHESIS_PATH, 'utf8');
    const sourceFile = ts.createSourceFile(
      HYPOTHESIS_PATH,
      sourceText,
      ts.ScriptTarget.ES2023,
      true
    );

    const exportedFunctions = [];
    const exportedTypes = [];
    const overloadSignatures = [];
    const mutableExports = [];
    let totalFunctionCount = 0;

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
        if (!stmt.body) {
          overloadSignatures.push(name);
        }
        if (isExported) {
          exportedFunctions.push({ name, hasBody: Boolean(stmt.body) });
        }
      } else if (ts.isTypeAliasDeclaration(stmt) && isExported) {
        exportedTypes.push(stmt.name.text);
      } else if (ts.isVariableStatement(stmt) && isExported) {
        if ((stmt.declarationList.flags & ts.NodeFlags.Const) === 0) {
          mutableExports.push(stmt.getText(sourceFile));
        }
      }
    }

    assert.deepStrictEqual(overloadSignatures, []);
    assert.deepStrictEqual(mutableExports, []);
    assert.deepStrictEqual(exportedTypes, ['TukeyHsdPairResult']);
    assert.deepStrictEqual(exportedFunctions.map((fn) => fn.name).sort(), EXPECTED_RUNTIME_EXPORTS);
    assert.strictEqual(
      exportedFunctions.every((fn) => fn.hasBody),
      true
    );
    assert.ok(totalFunctionCount <= 30, `function count ${totalFunctionCount} exceeds 30 ceiling`);

    const lineCount = sourceText.split(/\r?\n/).length;
    assert.ok(lineCount <= 800, `LOC ${lineCount} exceeds 800 ceiling`);
  });

  test('imports only the 8 approved sibling src/core/**/*.ts leaf modules and never references Math.random', () => {
    const sourceText = fs.readFileSync(HYPOTHESIS_PATH, 'utf8');
    const sourceFile = ts.createSourceFile(
      HYPOTHESIS_PATH,
      sourceText,
      ts.ScriptTarget.ES2023,
      true
    );

    const importSpecifiers = [];
    for (const stmt of sourceFile.statements) {
      if (ts.isImportDeclaration(stmt) && ts.isStringLiteral(stmt.moduleSpecifier)) {
        importSpecifiers.push(stmt.moduleSpecifier.text);
      }
    }

    assert.deepStrictEqual(importSpecifiers.sort(), EXPECTED_IMPORTS);
    assert.doesNotMatch(sourceText, /\bMath\s*\.\s*random\b/);
    assert.doesNotMatch(sourceText, /\barguments\b/);
  });
});

describe('src/core/hypothesis.ts TypeScript compile-time signature verification', () => {
  test('accepts all valid overloads (including regression.ts calls) with exact return types and rejects invalid shapes', () => {
    const callerSource = `
import type { ReadonlyMatrix, ReadonlyVector } from './types.ts';
import type { TukeyHsdPairResult } from './hypothesis.ts';
import {
  anovafscore,
  anovaftest,
  ftest,
  normalci,
  oneSidedDifferenceOfProportions,
  qscore,
  qtest,
  significant,
  tci,
  tscore,
  ttest,
  ttest2,
  tukeyhsd,
  twoSidedDifferenceOfProportions,
  welchDof,
  welchttest,
  zscore,
  ztest,
} from './hypothesis.ts';

type Exact<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : never;

function expectType<T extends true>(_ok: T): void {
  void _ok;
}

export function verifyHypothesisSignatures(
  vec: ReadonlyVector,
  vec2: ReadonlyVector,
  groups: ReadonlyMatrix,
  maybeSides: number | undefined,
  maybeFlag: boolean | undefined
): number {
  const zs1 = zscore(7, 5, 2);
  const zs2 = zscore(7, vec);
  const zs3 = zscore(7, vec, true);
  const zs4 = zscore(7, vec, maybeFlag);
  expectType<Exact<typeof zs1, number>>(true);
  expectType<Exact<typeof zs2, number>>(true);
  expectType<Exact<typeof zs3, number>>(true);
  expectType<Exact<typeof zs4, number>>(true);

  const zt1 = ztest(1.96);
  const zt2 = ztest(1.96, 1);
  const zt3 = ztest(1.96, maybeSides);
  const zt4 = ztest(7, 5, 2);
  const zt5 = ztest(7, 5, 2, 1);
  const zt6 = ztest(7, 5, 2, maybeSides);
  const zt7 = ztest(7, vec);
  const zt8 = ztest(7, vec, 2);
  const zt9 = ztest(7, vec, 1, true);
  const zt10 = ztest(7, vec, maybeSides, maybeFlag);
  expectType<Exact<typeof zt1, number>>(true);
  expectType<Exact<typeof zt2, number>>(true);
  expectType<Exact<typeof zt3, number>>(true);
  expectType<Exact<typeof zt4, number>>(true);
  expectType<Exact<typeof zt5, number>>(true);
  expectType<Exact<typeof zt6, number>>(true);
  expectType<Exact<typeof zt7, number>>(true);
  expectType<Exact<typeof zt8, number>>(true);
  expectType<Exact<typeof zt9, number>>(true);
  expectType<Exact<typeof zt10, number>>(true);

  const ts1 = tscore(7, 5, 2, 4);
  const ts2 = tscore(7, vec);
  expectType<Exact<typeof ts1, number>>(true);
  expectType<Exact<typeof ts2, number>>(true);

  const tt1 = ttest(1.8, 10);
  const tt2 = ttest(1.8, 10, 1);
  const tt3 = ttest(1.8, 10, maybeSides);
  const tt4 = ttest(7, vec);
  const tt5 = ttest(7, vec, 2);
  const tt6 = ttest(7, 5, 2, 4);
  const tt7 = ttest(7, 5, 2, 4, 1);
  const tt8 = ttest(7, 5, 2, 4, maybeSides);
  expectType<Exact<typeof tt1, number>>(true);
  expectType<Exact<typeof tt2, number>>(true);
  expectType<Exact<typeof tt3, number>>(true);
  expectType<Exact<typeof tt4, number>>(true);
  expectType<Exact<typeof tt5, number>>(true);
  expectType<Exact<typeof tt6, number>>(true);
  expectType<Exact<typeof tt7, number>>(true);
  expectType<Exact<typeof tt8, number>>(true);

  const af1 = anovafscore(groups);
  const af2 = anovafscore(vec, vec2);
  const af3 = anovafscore(...groups);
  expectType<Exact<typeof af1, number>>(true);
  expectType<Exact<typeof af2, number>>(true);
  expectType<Exact<typeof af3, number>>(true);

  const aft1 = anovaftest(7.5, 2, 5);
  const aft2 = anovaftest(groups);
  const aft3 = anovaftest(vec, vec2);
  const aft4 = anovaftest(...groups);
  expectType<Exact<typeof aft1, number>>(true);
  expectType<Exact<typeof aft2, number>>(true);
  expectType<Exact<typeof aft3, number>>(true);
  expectType<Exact<typeof aft4, number>>(true);

  const ft1 = ftest(7.5, 2, 5);
  expectType<Exact<typeof ft1, number>>(true);

  const qs1 = qscore(2, 5, 3, 3, 2);
  const qs2 = qscore(vec, vec2, 2);
  expectType<Exact<typeof qs1, number>>(true);
  expectType<Exact<typeof qs2, number>>(true);

  const qt1 = qtest(3.5, 15, 3);
  const qt2 = qtest(vec, vec2, 2, 15, 3);
  const qt3 = qtest(2, 5, 3, 3, 2, 15, 3);
  expectType<Exact<typeof qt1, number>>(true);
  expectType<Exact<typeof qt2, number>>(true);
  expectType<Exact<typeof qt3, number>>(true);

  const hsd = tukeyhsd(groups);
  expectType<Exact<typeof hsd, TukeyHsdPairResult[]>>(true);

  const nci1 = normalci(10, 0.05, 2, 4);
  const nci2 = normalci(10, 0.05, vec);
  expectType<Exact<typeof nci1, [number, number]>>(true);
  expectType<Exact<typeof nci2, [number, number]>>(true);

  const tci1 = tci(10, 0.05, 2, 4);
  const tci2 = tci(10, 0.05, vec);
  expectType<Exact<typeof tci1, [number, number]>>(true);
  expectType<Exact<typeof tci2, [number, number]>>(true);

  const sig = significant(0.04, 0.05);
  expectType<Exact<typeof sig, boolean>>(true);

  const dop1 = oneSidedDifferenceOfProportions(0.12, 500, 0.14, 1000);
  const dop2 = twoSidedDifferenceOfProportions(0.12, 500, 0.14, 1000);
  expectType<Exact<typeof dop1, number>>(true);
  expectType<Exact<typeof dop2, number>>(true);

  const wd1 = welchDof(vec, vec2);
  const wd2 = welchDof(2.5, 10, 1.5, 12);
  expectType<Exact<typeof wd1, number>>(true);
  expectType<Exact<typeof wd2, number>>(true);

  const wt1 = welchttest(vec, vec2);
  const wt2 = welchttest(vec, vec2, 1);
  const wt3 = welchttest(vec, vec2, maybeSides);
  expectType<Exact<typeof wt1, number>>(true);
  expectType<Exact<typeof wt2, number>>(true);
  expectType<Exact<typeof wt3, number>>(true);

  const t2a = ttest2(vec, vec2);
  const t2b = ttest2(vec, vec2, 1);
  const t2c = ttest2(vec, vec2, 2, true);
  const t2d = ttest2(vec, vec2, maybeSides, maybeFlag);
  expectType<Exact<typeof t2a, number>>(true);
  expectType<Exact<typeof t2b, number>>(true);
  expectType<Exact<typeof t2c, number>>(true);
  expectType<Exact<typeof t2d, number>>(true);

  // @ts-expect-error zscore requires arguments
  zscore();
  // @ts-expect-error zscore array flag must be boolean
  zscore(7, vec, 1);
  // @ts-expect-error ztest requires arguments
  ztest();
  // @ts-expect-error ztest sides must be numeric
  ztest(7, vec, true);
  // @ts-expect-error tscore rejects 3 arguments
  tscore(7, 5, 2);
  // @ts-expect-error ttest requires at least 2 arguments
  ttest(1.8);
  // @ts-expect-error ttest rejects 6 arguments
  ttest(7, 5, 2, 4, 2, 1);
  // @ts-expect-error anovafscore rejects scalar arguments
  anovafscore(1, 2);
  // @ts-expect-error anovaftest requires 3 numbers for F-score overload
  anovaftest(7.5, 2);
  // @ts-expect-error ftest requires df2
  ftest(7.5, 2);
  // @ts-expect-error qscore rejects 4 arguments
  qscore(2, 5, 3, 3);
  // @ts-expect-error qtest rejects 2 arguments
  qtest(3.5, 15);
  // @ts-expect-error tukeyhsd requires matrix input
  tukeyhsd(vec);
  // @ts-expect-error normalci requires array or (sd, n)
  normalci(10, 0.05);
  // @ts-expect-error tci requires n when given sd
  tci(10, 0.05, 2);
  // @ts-expect-error significant requires alpha
  significant(0.04);
  // @ts-expect-error oneSidedDifferenceOfProportions requires 4 arguments
  oneSidedDifferenceOfProportions(0.12, 500, 0.14);
  // @ts-expect-error twoSidedDifferenceOfProportions requires 4 arguments
  twoSidedDifferenceOfProportions(0.12, 500, 0.14);
  // @ts-expect-error welchDof rejects single argument
  welchDof(vec);
  // @ts-expect-error welchDof rejects 3 arguments
  welchDof(1, 5, 2);
  // @ts-expect-error welchDof rejects mixed vector and scalar
  welchDof(vec, 5);
  // @ts-expect-error welchttest requires 2 vectors
  welchttest(vec);
  // @ts-expect-error welchttest sides must be numeric
  welchttest(vec, vec2, true);
  // @ts-expect-error ttest2 requires 2 vectors
  ttest2(vec);
  // @ts-expect-error ttest2 equalVar must be boolean
  ttest2(vec, vec2, 2, 1);

  return (
    zs1 +
    zs2 +
    zs3 +
    zs4 +
    zt1 +
    zt2 +
    zt3 +
    zt4 +
    zt5 +
    zt6 +
    zt7 +
    zt8 +
    zt9 +
    zt10 +
    ts1 +
    ts2 +
    tt1 +
    tt2 +
    tt3 +
    tt4 +
    tt5 +
    tt6 +
    tt7 +
    tt8 +
    af1 +
    af2 +
    af3 +
    aft1 +
    aft2 +
    aft3 +
    aft4 +
    ft1 +
    qs1 +
    qs2 +
    qt1 +
    qt2 +
    qt3 +
    hsd[0][1] +
    nci1[0] +
    nci2[1] +
    tci1[0] +
    tci2[1] +
    (sig ? 1 : 0) +
    dop1 +
    dop2 +
    wd1 +
    wd2 +
    wt1 +
    wt2 +
    wt3 +
    t2a +
    t2b +
    t2c +
    t2d
  );
}
`;

    const diagnostics = typecheckVirtualCaller(callerSource);
    assert.strictEqual(diagnostics.length, 0, formatDiagnostics(diagnostics));
  });
});
