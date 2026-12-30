import assert from 'node:assert/strict';
import path from 'node:path';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import * as regressionModule from '../../src/core/regression.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..', '..');
const REGRESSION_PATH = path.join(ROOT_DIR, 'src', 'core', 'regression.ts');

const EXPECTED_RUNTIME_EXPORTS = [
  'builddxmatrix',
  'buildjxmatrix',
  'buildjymatrix',
  'buildxmatrix',
  'buildymatrix',
  'jMatYBar',
  'matrixmult',
  'matrixsubtract',
  'regress',
  'regresst',
  'residuals',
  'sse',
  'ssr',
  'sst',
  'xtranspx',
  'xtranspxinv',
];

const FORBIDDEN_PRIVATE_HELPERS = [
  'extractColumnValues',
  'extractScalar',
  'isReadonlyMatrix',
  'isReadonlyVector',
  'regressWithInv',
  'transpose2D',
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
  const virtualFile = path.join(ROOT_DIR, 'src', 'core', '__regression_signature_probe__.ts');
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

  const program = ts.createProgram([virtualFile, REGRESSION_PATH], options, host);
  return ts.getPreEmitDiagnostics(program);
}

describe('src/core/regression.ts public runtime export surface', () => {
  test('exports exact 16 runtime functions and leaks zero internal helpers', () => {
    const actualExports = Object.keys(regressionModule).sort();
    assert.deepStrictEqual(actualExports, EXPECTED_RUNTIME_EXPORTS);
    assert.strictEqual(actualExports.length, 16);

    for (const name of EXPECTED_RUNTIME_EXPORTS) {
      assert.strictEqual(typeof regressionModule[name], 'function', `${name} must be a function`);
    }

    for (const helper of FORBIDDEN_PRIVATE_HELPERS) {
      assert.strictEqual(
        Object.hasOwn(regressionModule, helper),
        false,
        `must not leak private helper '${helper}'`
      );
    }
  });
});

describe('src/core/regression.ts TypeScript compile-time signature verification', () => {
  test('exports RegressionAnovaResult and RegressTResult and enforces exact function signatures', () => {
    const callerSource = `
import type {
  Matrix,
  ReadonlyMatrix,
  ReadonlyNumericData,
  ReadonlyVector,
} from './types.ts';
import type { RegressionAnovaResult, RegressTResult } from './regression.ts';
import {
  builddxmatrix,
  buildjxmatrix,
  buildjymatrix,
  buildxmatrix,
  buildymatrix,
  jMatYBar,
  matrixmult,
  matrixsubtract,
  regress,
  regresst,
  residuals,
  sse,
  ssr,
  sst,
  xtranspx,
  xtranspxinv,
} from './regression.ts';

type Exact<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : never;

function expectType<T extends true>(_ok: T): void {
  void _ok;
}

export function verifyRegressionSignatures(
  vec: ReadonlyVector,
  mat: ReadonlyMatrix,
  data: ReadonlyNumericData,
  maybeSides: number | undefined
): number {
  const bx1 = buildxmatrix(1, 2, 3);
  const bx2 = buildxmatrix(vec, [4, 5]);
  const bx3 = buildxmatrix();
  expectType<Exact<typeof bx1, Matrix>>(true);
  expectType<Exact<typeof bx2, Matrix>>(true);
  expectType<Exact<typeof bx3, Matrix>>(true);

  const bdx1 = builddxmatrix(vec);
  const bdx2 = builddxmatrix(mat);
  expectType<Exact<typeof bdx1, Matrix>>(true);
  expectType<Exact<typeof bdx2, Matrix>>(true);

  const bjx = buildjxmatrix(mat);
  expectType<Exact<typeof bjx, Matrix>>(true);

  const by = buildymatrix(vec);
  expectType<Exact<typeof by, Matrix>>(true);

  const bjy1 = buildjymatrix(vec);
  const bjy2 = buildjymatrix(mat);
  const bjy3 = buildjymatrix(data);
  expectType<Exact<typeof bjy1, Matrix>>(true);
  expectType<Exact<typeof bjy2, Matrix>>(true);
  expectType<Exact<typeof bjy3, Matrix>>(true);

  const mm = matrixmult(mat, mat);
  expectType<Exact<typeof mm, Matrix | undefined>>(true);

  const ms = matrixsubtract(mat, mat);
  expectType<Exact<typeof ms, Matrix>>(true);

  const xtx = xtranspx(mat);
  expectType<Exact<typeof xtx, Matrix>>(true);

  const xtxi = xtranspxinv(mat);
  expectType<Exact<typeof xtxi, Matrix>>(true);

  const beta = regress(mat, mat);
  expectType<Exact<typeof beta, Matrix>>(true);

  const yBar = jMatYBar(mat, beta);
  expectType<Exact<typeof yBar, Matrix>>(true);

  const res = residuals(mat, yBar);
  expectType<Exact<typeof res, Matrix>>(true);

  const ssr1 = ssr(yBar, 8);
  const ssr2 = ssr(yBar, vec);
  const ssr3 = ssr(vec, 8);
  const ssr4 = ssr(vec, vec);
  expectType<Exact<typeof ssr1, number>>(true);
  expectType<Exact<typeof ssr2, number>>(true);
  expectType<Exact<typeof ssr3, number>>(true);
  expectType<Exact<typeof ssr4, number>>(true);

  const sse1 = sse(mat, yBar);
  const sse2 = sse(vec, vec);
  const sse3 = sse(mat, vec);
  const sse4 = sse(vec, yBar);
  expectType<Exact<typeof sse1, number>>(true);
  expectType<Exact<typeof sse2, number>>(true);
  expectType<Exact<typeof sse3, number>>(true);
  expectType<Exact<typeof sse4, number>>(true);

  const sst1 = sst(mat, 8);
  const sst2 = sst(mat, vec);
  const sst3 = sst(vec, 8);
  const sst4 = sst(vec, vec);
  expectType<Exact<typeof sst1, number>>(true);
  expectType<Exact<typeof sst2, number>>(true);
  expectType<Exact<typeof sst3, number>>(true);
  expectType<Exact<typeof sst4, number>>(true);

  const rt1 = regresst(mat, mat);
  const rt2 = regresst(mat, mat, 2);
  const rt3 = regresst(mat, mat, maybeSides);
  expectType<Exact<typeof rt1, RegressTResult<Matrix>>>(true);
  expectType<Exact<typeof rt2, RegressTResult<Matrix>>>(true);
  expectType<Exact<typeof rt3, RegressTResult<Matrix>>>(true);

  const anova: RegressionAnovaResult<Matrix> = rt1.anova;
  expectType<Exact<typeof anova.residuals, Matrix>>(true);
  expectType<Exact<typeof rt1.stats, [[number], number, number, number][]>>(true);

  // @ts-expect-error buildjxmatrix requires a 2D matrix, not a 1D vector
  buildjxmatrix(vec);
  // @ts-expect-error buildymatrix requires a 1D vector, not a 2D matrix
  buildymatrix(mat);
  // @ts-expect-error matrixmult requires 2D matrices
  matrixmult(vec, mat);
  // @ts-expect-error matrixsubtract requires 2D matrices
  matrixsubtract(mat, vec);
  // @ts-expect-error xtranspx requires a 2D matrix
  xtranspx(vec);
  // @ts-expect-error xtranspxinv requires a 2D matrix
  xtranspxinv(vec);
  // @ts-expect-error regress requires 2D matrices
  regress(mat, vec);
  // @ts-expect-error jMatYBar requires 2D matrices
  jMatYBar(mat, vec);
  // @ts-expect-error residuals requires 2D matrices
  residuals(vec, mat);
  // @ts-expect-error regresst sides must be numeric
  regresst(mat, mat, 'two');
  // @ts-expect-error ssr rejects 2D matrix as yAverage
  ssr(yBar, mat);

  return (
    ssr1 +
    ssr2 +
    ssr3 +
    ssr4 +
    sse1 +
    sse2 +
    sse3 +
    sse4 +
    sst1 +
    sst2 +
    sst3 +
    sst4 +
    anova.r2 +
    rt2.anova.pvalue +
    rt3.stats.length +
    (mm ? mm.length : 0) +
    ms.length +
    xtx.length +
    xtxi.length +
    res.length +
    bx1.length +
    bx2.length +
    bx3.length +
    bdx1.length +
    bdx2.length +
    bjx.length +
    by.length +
    bjy1.length +
    bjy2.length +
    bjy3.length
  );
}
`;

    const diagnostics = typecheckVirtualCaller(callerSource);
    assert.strictEqual(diagnostics.length, 0, formatDiagnostics(diagnostics));
  });
});
