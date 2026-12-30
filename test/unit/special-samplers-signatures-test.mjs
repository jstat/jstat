import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import * as samplersModule from '../../src/core/special/samplers.ts';
import { randg, randn } from '../../src/core/special.ts';

const require = createRequire(import.meta.url);
const { createSeededRandom } = require('../helpers.js');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..', '..');
const SAMPLERS_PATH = path.join(ROOT_DIR, 'src', 'core', 'special', 'samplers.ts');

function assertFiniteMatrix(mat, rows, cols, predicate, label) {
  assert.equal(Array.isArray(mat), true, `${label}: expected matrix array`);
  assert.equal(mat.length, rows, `${label}: row count`);
  for (let r = 0; r < rows; r += 1) {
    assert.equal(Array.isArray(mat[r]), true, `${label}[${r}]: expected row array`);
    assert.equal(mat[r].length, cols, `${label}[${r}]: col count`);
    for (let c = 0; c < cols; c += 1) {
      const value = mat[r][c];
      assert.equal(typeof value, 'number', `${label}[${r}][${c}]: number`);
      assert.equal(Number.isFinite(value), true, `${label}[${r}][${c}]: finite`);
      assert.equal(predicate(value), true, `${label}[${r}][${c}]: predicate`);
    }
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

function typecheckVirtualCaller(sourceText) {
  const virtualFile = path.join(ROOT_DIR, 'src', 'core', '__samplers_signature_probe__.ts');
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

  const program = ts.createProgram([virtualFile, SAMPLERS_PATH], options, host);
  return ts.getPreEmitDiagnostics(program);
}

describe('src/core/special/samplers.ts single-declaration contract', () => {
  test('declares single randn and randg functions with zero TypeScript overload signatures', () => {
    const sourceText = fs.readFileSync(SAMPLERS_PATH, 'utf8');
    const sourceFile = ts.createSourceFile(SAMPLERS_PATH, sourceText, ts.ScriptTarget.ES2023, true);

    const exportedFunctions = [];
    const overloadSignatures = [];

    for (const stmt of sourceFile.statements) {
      if (ts.isFunctionDeclaration(stmt)) {
        const name = stmt.name ? stmt.name.text : '<anonymous>';
        const isExported = Boolean(
          stmt.modifiers?.some((mod) => mod.kind === ts.SyntaxKind.ExportKeyword)
        );
        if (!stmt.body) {
          overloadSignatures.push(name);
        }
        if (isExported) {
          exportedFunctions.push({ name, hasBody: Boolean(stmt.body) });
        }
      }
    }

    assert.deepEqual(overloadSignatures, []);
    assert.deepEqual(exportedFunctions, [
      { name: 'randn', hasBody: true },
      { name: 'randg', hasBody: true },
    ]);
    assert.deepEqual(Object.keys(samplersModule).sort(), ['randg', 'randn']);
  });

  test('infers exact number vs Matrix return types and rejects invalid call shapes in TypeScript', () => {
    const callerSource = `
import type { Matrix, Rng } from './types.ts';
import { randg, randn } from './special.ts';

type Exact<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : never;

function expectType<T extends true>(_ok: T): void {
  void _ok;
}

export function verifySignatures(
  rng: Rng,
  n: number,
  m: number,
  maybeShape: number | undefined,
  maybeCols: number | undefined
): number {
  const nScalar = randn(rng);
  const nSquare = randn(2, rng);
  const nRect = randn(2, 3, rng);
  const nRectVar = randn(n, m, rng);
  const nRectOptCols = randn(2, undefined, rng);
  const nRectMaybeCols = randn(n, maybeCols, rng);
  const nInline = randn(() => 0.5);

  expectType<Exact<typeof nScalar, number>>(true);
  expectType<Exact<typeof nSquare, Matrix>>(true);
  expectType<Exact<typeof nRect, Matrix>>(true);
  expectType<Exact<typeof nRectVar, Matrix>>(true);
  expectType<Exact<typeof nRectOptCols, Matrix>>(true);
  expectType<Exact<typeof nRectMaybeCols, Matrix>>(true);
  expectType<Exact<typeof nInline, number>>(true);

  const gDefault = randg(rng);
  const gHalf = randg(0.5, rng);
  const gUndef = randg(undefined, rng);
  const gMaybe = randg(maybeShape, rng);
  const gSquare = randg(2, 2, rng);
  const gSquareUndef = randg(undefined, 2, rng);
  const gRect = randg(2, 2, 3, rng);
  const gRectUndef = randg(undefined, 2, 3, rng);
  const gRectOptCols = randg(2, 2, undefined, rng);
  const gRectMaybeCols = randg(maybeShape, n, maybeCols, rng);
  const gInline = randg(0.5, () => 0.5);

  expectType<Exact<typeof gDefault, number>>(true);
  expectType<Exact<typeof gHalf, number>>(true);
  expectType<Exact<typeof gUndef, number>>(true);
  expectType<Exact<typeof gMaybe, number>>(true);
  expectType<Exact<typeof gSquare, Matrix>>(true);
  expectType<Exact<typeof gSquareUndef, Matrix>>(true);
  expectType<Exact<typeof gRect, Matrix>>(true);
  expectType<Exact<typeof gRectUndef, Matrix>>(true);
  expectType<Exact<typeof gRectOptCols, Matrix>>(true);
  expectType<Exact<typeof gRectMaybeCols, Matrix>>(true);
  expectType<Exact<typeof gInline, number>>(true);

  // @ts-expect-error randn requires rng
  randn();
  // @ts-expect-error randn(n) requires rng
  randn(2);
  // @ts-expect-error randn(n, m) requires rng
  randn(2, 3);
  // @ts-expect-error randn rejects rng followed by dimensions
  randn(rng, 2);
  // @ts-expect-error randg requires rng
  randg();
  // @ts-expect-error randg(shape) requires rng
  randg(0.5);
  // @ts-expect-error randg(shape, n) requires rng
  randg(2, 2);
  // @ts-expect-error randg(shape, n, m) requires rng
  randg(2, 2, 3);
  // @ts-expect-error randg rejects undefined row dimension
  randg(2, undefined, rng);
  // @ts-expect-error randg rejects undefined row dimension with cols
  randg(2, undefined, 3, rng);
  // @ts-expect-error randg rejects rng followed by dimensions
  randg(rng, 2);

  return (
    nScalar +
    nSquare[0][0] +
    nRect[0][0] +
    nRectVar[0][0] +
    nRectOptCols[0][0] +
    nRectMaybeCols[0][0] +
    nInline +
    gDefault +
    gHalf +
    gUndef +
    gMaybe +
    gSquare[0][0] +
    gSquareUndef[0][0] +
    gRect[0][0] +
    gRectUndef[0][0] +
    gRectOptCols[0][0] +
    gRectMaybeCols[0][0] +
    gInline
  );
}
`;

    const diagnostics = typecheckVirtualCaller(callerSource);
    assert.equal(diagnostics.length, 0, formatDiagnostics(diagnostics));
  });
});

describe('randn and randg runtime call forms', () => {
  test('supports all scalar and matrix call forms for randn with deterministic row-major draw order', () => {
    const scalar = randn(createSeededRandom('sig-randn-scalar'));
    assert.equal(typeof scalar, 'number');
    assert.equal(Number.isFinite(scalar), true);
    assert.equal(scalar, randn(createSeededRandom('sig-randn-scalar')));

    const square = randn(2, createSeededRandom('sig-randn-sq'));
    assertFiniteMatrix(square, 2, 2, () => true, 'randn(2, rng)');
    const seqSqRng = createSeededRandom('sig-randn-sq');
    assert.deepEqual(square, [
      [randn(seqSqRng), randn(seqSqRng)],
      [randn(seqSqRng), randn(seqSqRng)],
    ]);

    const rect = randn(2, 3, createSeededRandom('sig-randn-rect'));
    assertFiniteMatrix(rect, 2, 3, () => true, 'randn(2, 3, rng)');
    const seqRectRng = createSeededRandom('sig-randn-rect');
    assert.deepEqual(rect, [
      [randn(seqRectRng), randn(seqRectRng), randn(seqRectRng)],
      [randn(seqRectRng), randn(seqRectRng), randn(seqRectRng)],
    ]);

    assert.deepEqual(randn(2, undefined, createSeededRandom('sig-randn-sq')), square);
  });

  test('supports all scalar and matrix call forms for randg with shape defaulting and row-major order', () => {
    const defaultScalar = randg(createSeededRandom('sig-randg-default'));
    const unitScalar = randg(1, createSeededRandom('sig-randg-default'));
    const undefScalar = randg(undefined, createSeededRandom('sig-randg-default'));
    assert.equal(typeof defaultScalar, 'number');
    assert.equal(Number.isFinite(defaultScalar) && defaultScalar > 0, true);
    assert.equal(defaultScalar, unitScalar);
    assert.equal(undefScalar, unitScalar);

    const subUnitScalar = randg(0.5, createSeededRandom('sig-randg-half'));
    assert.equal(typeof subUnitScalar, 'number');
    assert.equal(Number.isFinite(subUnitScalar) && subUnitScalar > 0, true);
    assert.equal(subUnitScalar, randg(0.5, createSeededRandom('sig-randg-half')));

    const square = randg(2, 2, createSeededRandom('sig-randg-sq'));
    assertFiniteMatrix(square, 2, 2, (v) => v > 0, 'randg(2, 2, rng)');
    const seqSqRng = createSeededRandom('sig-randg-sq');
    assert.deepEqual(square, [
      [randg(2, seqSqRng), randg(2, seqSqRng)],
      [randg(2, seqSqRng), randg(2, seqSqRng)],
    ]);
    assert.deepEqual(randg(2, 2, undefined, createSeededRandom('sig-randg-sq')), square);
    assert.deepEqual(
      randg(undefined, 2, createSeededRandom('sig-randg-sq-def')),
      randg(1, 2, createSeededRandom('sig-randg-sq-def'))
    );

    const rect = randg(2, 2, 3, createSeededRandom('sig-randg-rect'));
    assertFiniteMatrix(rect, 2, 3, (v) => v > 0, 'randg(2, 2, 3, rng)');
    const seqRectRng = createSeededRandom('sig-randg-rect');
    assert.deepEqual(rect, [
      [randg(2, seqRectRng), randg(2, seqRectRng), randg(2, seqRectRng)],
      [randg(2, seqRectRng), randg(2, seqRectRng), randg(2, seqRectRng)],
    ]);
    assert.deepEqual(
      randg(undefined, 2, 3, createSeededRandom('sig-randg-rect-def')),
      randg(1, 2, 3, createSeededRandom('sig-randg-rect-def'))
    );
  });

  test('preserves boundary and error guards for missing rng, undefined dimensions, and zero shapes', () => {
    let draws = 0;
    const spyRng = () => {
      draws += 1;
      return 0.5;
    };

    assert.deepEqual(randn(0, spyRng), []);
    assert.deepEqual(randn(0, 3, spyRng), []);
    assert.deepEqual(randn(2, 0, spyRng), [[], []]);
    assert.deepEqual(randg(2, 0, spyRng), []);
    assert.deepEqual(randg(2, 0, 3, spyRng), []);
    assert.deepEqual(randg(2, 3, 0, spyRng), [[], [], []]);
    assert.equal(draws, 0);

    const rng = createSeededRandom('sig-errors');
    assert.throws(() => randn(), TypeError);
    assert.throws(() => randn(2), TypeError);
    assert.throws(() => randn(2, 3), TypeError);
    assert.throws(() => randn(undefined, rng), RangeError);
    assert.throws(() => randn(undefined, 2, rng), RangeError);

    assert.throws(() => randg(), TypeError);
    assert.throws(() => randg(0.5), TypeError);
    assert.throws(() => randg(2, 2), TypeError);
    assert.throws(() => randg(2, 2, 3), TypeError);
    assert.throws(() => randg(2, undefined, rng), RangeError);
    assert.throws(() => randg(2, undefined, 3, rng), RangeError);
  });
});
