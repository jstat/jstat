import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import * as decompositionModule from '../../src/core/linalg/decomposition.ts';
import * as eliminationModule from '../../src/core/linalg/decomposition/elimination.ts';
import * as factorizationModule from '../../src/core/linalg/decomposition/factorization.ts';
import { setCell } from '../../src/core/linalg/decomposition/helpers.ts';
import * as triangularModule from '../../src/core/linalg/decomposition/triangular.ts';

const require = createRequire(import.meta.url);
const jStat = require('../fixtures/jstat-1.9.6.js');
const { assertApproxEqual, assertApproxDeepEqual, assertRelativeEqual } = require('../helpers.js');
const { evaluateV2Spec } = require('../helpers-gate.js');
const linearalgebraExpectations = require('../v2-fixes/expectations/linearalgebra.js');
const { buildTridiagonalMatrix } = require('../v2-fixes/utils.js');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..', '..');
const BARREL_PATH = path.join(ROOT_DIR, 'src', 'core', 'linalg', 'decomposition.ts');
const SHARD_DIR = path.join(ROOT_DIR, 'src', 'core', 'linalg', 'decomposition');

const EXPECTED_EXPORTS = [
  'QR',
  'aug',
  'cholesky',
  'det',
  'gauss_elimination',
  'gauss_jordan',
  'householder',
  'inv',
  'lstsq',
  'lu',
  'triaLowSolve',
  'triaUpSolve',
];

const FORBIDDEN_LEAKED_HELPERS = [
  'copyMatrix',
  'setCell',
  'swapRows',
  'normalizeZero',
  'isColumnMatrix',
  'extractColumnVector',
  'toColumnMatrix',
  'findPivotRow',
  'extractColumn',
  'dotVectors',
  'subtractScaledVector',
  'unitVector',
  'scaleVector',
  'orthogonalizeAgainst',
  'reorthogonalizeColumn',
  'findOrthonormalCompletion',
  'solveUpperRankAware',
  'multiplyMatrices',
  'householderStep',
];

const ASSIGNMENT_OPS = new Set([
  ts.SyntaxKind.EqualsToken,
  ts.SyntaxKind.PlusEqualsToken,
  ts.SyntaxKind.MinusEqualsToken,
  ts.SyntaxKind.AsteriskEqualsToken,
  ts.SyntaxKind.SlashEqualsToken,
  ts.SyntaxKind.PercentEqualsToken,
]);

function deepFreeze(value) {
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) {
      deepFreeze(value[i]);
    }
    return Object.freeze(value);
  }
  return value;
}

function matMul(a, b) {
  const rows = a.length;
  const inner = a[0].length;
  const cols = b[0].length;
  const out = [];
  for (let i = 0; i < rows; i += 1) {
    const row = [];
    for (let j = 0; j < cols; j += 1) {
      let sum = 0;
      for (let k = 0; k < inner; k += 1) {
        sum += a[i][k] * b[k][j];
      }
      row.push(sum);
    }
    out.push(row);
  }
  return out;
}

function toColumn(vec) {
  return vec.map((v) => [v]);
}

function identityMat(n) {
  return Array.from({ length: n }, (_, r) =>
    Array.from({ length: n }, (__, c) => (r === c ? 1 : 0))
  );
}

function detTolerance(matrix) {
  const n = matrix.length;
  let maxAbs = 0;
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < matrix[i].length; j += 1) {
      const absVal = Math.abs(matrix[i][j]);
      if (absVal > maxAbs) {
        maxAbs = absVal;
      }
    }
  }
  return Math.max(1e-9, Math.pow(maxAbs, n) * 1e-12);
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
  const virtualFile = path.join(ROOT_DIR, 'src', 'core', 'linalg', '__decomposition_probe__.ts');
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

  const program = ts.createProgram([virtualFile, BARREL_PATH], options, host);
  return ts.getPreEmitDiagnostics(program);
}

function findSpec(id) {
  const spec = linearalgebraExpectations.find((entry) => entry.id === id);
  assert.ok(spec, `missing v2-fixes expectation ${id}`);
  return spec;
}

describe('src/core/linalg/decomposition.ts barrel, DAG, Setsumei AST, and signature contracts', () => {
  test('exports exactly 12 functions with zero leaked helpers and strict shard identity', () => {
    const actualExports = Object.keys(decompositionModule).sort();
    assert.deepEqual(actualExports, EXPECTED_EXPORTS);
    assert.equal(actualExports.length, 12);

    for (const name of actualExports) {
      assert.equal(typeof decompositionModule[name], 'function', `${name} must be a function`);
    }

    for (const helper of FORBIDDEN_LEAKED_HELPERS) {
      assert.equal(
        Object.hasOwn(decompositionModule, helper),
        false,
        `barrel must not leak internal helper ${helper}`
      );
    }

    const shards = [eliminationModule, triangularModule, factorizationModule];
    let shardTotal = 0;
    for (const shard of shards) {
      for (const [name, fn] of Object.entries(shard)) {
        shardTotal += 1;
        assert.strictEqual(
          decompositionModule[name],
          fn,
          `decomposition.${name} must strictly equal its shard export`
        );
      }
    }
    assert.equal(shardTotal, 12);
  });

  test('enforces static named barrel re-exports, zero arithmetic.ts imports, zero overloads, and zero computed element writes', () => {
    const barrelSource = fs.readFileSync(BARREL_PATH, 'utf8');
    const barrelAst = ts.createSourceFile(BARREL_PATH, barrelSource, ts.ScriptTarget.ES2023, true);
    const reexportedNames = [];

    for (const stmt of barrelAst.statements) {
      assert.equal(
        ts.isExportDeclaration(stmt),
        true,
        'barrel may contain only static export declarations'
      );
      assert.ok(stmt.exportClause && ts.isNamedExports(stmt.exportClause), 'no wildcard exports');
      assert.ok(
        stmt.moduleSpecifier && ts.isStringLiteral(stmt.moduleSpecifier),
        'expected relative module specifier'
      );
      assert.match(stmt.moduleSpecifier.text, /^\.\/decomposition\/[a-z]+\.ts$/);
      for (const elem of stmt.exportClause.elements) {
        reexportedNames.push(elem.name.text);
      }
    }
    assert.deepEqual(reexportedNames.sort(), EXPECTED_EXPORTS);

    const shardFiles = fs
      .readdirSync(SHARD_DIR)
      .filter((name) => name.endsWith('.ts'))
      .sort()
      .map((name) => path.join(SHARD_DIR, name));
    assert.equal(shardFiles.length, 4);

    for (const filePath of [BARREL_PATH, ...shardFiles]) {
      const text = fs.readFileSync(filePath, 'utf8');
      const ast = ts.createSourceFile(filePath, text, ts.ScriptTarget.ES2023, true);
      const rel = path.relative(ROOT_DIR, filePath);

      function visit(node) {
        if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
          if (node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) {
            assert.equal(
              node.moduleSpecifier.text.includes('arithmetic'),
              false,
              `${rel} must never import arithmetic.ts (DAG cycle guard)`
            );
          }
        }
        if (ts.isFunctionDeclaration(node)) {
          assert.ok(node.body, `${rel} must not declare TypeScript function overload headers`);
        }
        if (ts.isClassDeclaration(node) || ts.isClassExpression(node)) {
          assert.fail(`${rel} must not declare classes`);
        }
        if (node.kind === ts.SyntaxKind.AnyKeyword) {
          assert.fail(`${rel} must not contain 'any' type annotations`);
        }
        if (
          ts.isVariableStatement(node) &&
          node.modifiers?.some((mod) => mod.kind === ts.SyntaxKind.ExportKeyword)
        ) {
          assert.equal(
            Boolean(node.declarationList.flags & ts.NodeFlags.Const),
            true,
            `${rel} must not export mutable let/var bindings`
          );
        }
        if (
          ts.isBinaryExpression(node) &&
          ASSIGNMENT_OPS.has(node.operatorToken.kind) &&
          ts.isElementAccessExpression(node.left)
        ) {
          assert.fail(`${rel} must not use computed-key element writes (${node.getText(ast)})`);
        }
        if (
          ts.isPropertyAccessExpression(node) &&
          ts.isIdentifier(node.expression) &&
          node.expression.text === 'Math' &&
          node.name.text === 'random'
        ) {
          assert.fail(`${rel} must not reference Math.random`);
        }
        ts.forEachChild(node, visit);
      }

      visit(ast);
    }
  });

  test('infers exact Vector vs Matrix return types for triaUpSolve, triaLowSolve, and lstsq in TypeScript', () => {
    const callerSource = `
import type { Matrix, ReadonlyMatrix, ReadonlyVector, Vector } from '../types.ts';
import {
  QR,
  aug,
  cholesky,
  det,
  gauss_elimination,
  gauss_jordan,
  householder,
  inv,
  lstsq,
  lu,
  triaLowSolve,
  triaUpSolve,
} from './decomposition.ts';

type Exact<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : never;

function expectType<T extends true>(_ok: T): void {
  void _ok;
}

export function verifyDecompositionTypes(
  mat: ReadonlyMatrix,
  vec: ReadonlyVector,
  mutVec: Vector,
  mutMat: Matrix,
  either: ReadonlyVector | ReadonlyMatrix
): number {
  const aOut = aug(mat, mat);
  const gjOut = gauss_jordan(mat, mat);
  const invOut = inv(mat);
  const detOut = det(mat);
  const geOut = gauss_elimination(mat, mat);
  const luOut = lu(mat);
  const cholOut = cholesky(mat);
  const qrOut = QR(mat);
  const hhOut = householder(mat);

  expectType<Exact<typeof aOut, Matrix>>(true);
  expectType<Exact<typeof gjOut, Matrix>>(true);
  expectType<Exact<typeof invOut, Matrix>>(true);
  expectType<Exact<typeof detOut, number>>(true);
  expectType<Exact<typeof geOut, Vector>>(true);
  expectType<Exact<typeof luOut, [Matrix, Matrix]>>(true);
  expectType<Exact<typeof cholOut, Matrix>>(true);
  expectType<Exact<typeof qrOut, [Matrix, Matrix]>>(true);
  expectType<Exact<typeof hhOut, Matrix>>(true);

  const upVec = triaUpSolve(mat, vec);
  const upMutVec = triaUpSolve(mat, mutVec);
  const upMat = triaUpSolve(mat, mat);
  const upMutMat = triaUpSolve(mat, mutMat);
  const upUnion = triaUpSolve(mat, either);

  expectType<Exact<typeof upVec, Vector>>(true);
  expectType<Exact<typeof upMutVec, Vector>>(true);
  expectType<Exact<typeof upMat, Matrix>>(true);
  expectType<Exact<typeof upMutMat, Matrix>>(true);
  expectType<Exact<typeof upUnion, Vector | Matrix>>(true);

  const lowVec = triaLowSolve(mat, vec);
  const lowMat = triaLowSolve(mat, mat);
  const lowUnion = triaLowSolve(mat, either);

  expectType<Exact<typeof lowVec, Vector>>(true);
  expectType<Exact<typeof lowMat, Matrix>>(true);
  expectType<Exact<typeof lowUnion, Vector | Matrix>>(true);

  const lsVec = lstsq(mat, vec);
  const lsMat = lstsq(mat, mat);
  const lsUnion = lstsq(mat, either);

  expectType<Exact<typeof lsVec, Vector>>(true);
  expectType<Exact<typeof lsMat, Matrix>>(true);
  expectType<Exact<typeof lsUnion, Vector | Matrix>>(true);

  const unionSolverUp: (A: ReadonlyMatrix, b: ReadonlyVector | ReadonlyMatrix) => Vector | Matrix =
    triaUpSolve;
  const unionSolverLow: (A: ReadonlyMatrix, b: ReadonlyVector | ReadonlyMatrix) => Vector | Matrix =
    triaLowSolve;
  const unionSolverLs: (A: ReadonlyMatrix, b: ReadonlyVector | ReadonlyMatrix) => Vector | Matrix =
    lstsq;
  void unionSolverUp;
  void unionSolverLow;
  void unionSolverLs;

  // @ts-expect-error det requires a 2D matrix
  det([1, 2]);
  // @ts-expect-error inv requires a 2D matrix
  inv(42);
  // @ts-expect-error triaUpSolve rejects scalar RHS
  triaUpSolve(mat, 5);
  // @ts-expect-error lstsq requires a 2D design matrix
  lstsq([1, 2], [3, 4]);

  return (
    aOut[0][0] +
    gjOut[0][0] +
    invOut[0][0] +
    detOut +
    geOut[0] +
    luOut[0][0][0] +
    cholOut[0][0] +
    qrOut[0][0][0] +
    hhOut[0][0] +
    upVec[0] +
    upMutVec[0] +
    upMat[0][0] +
    upMutMat[0][0] +
    lowVec[0] +
    lowMat[0][0] +
    lsVec[0] +
    lsMat[0][0] +
    upUnion.length +
    lowUnion.length +
    lsUnion.length
  );
}
`;

    const diagnostics = typecheckVirtualCaller(callerSource);
    assert.equal(diagnostics.length, 0, formatDiagnostics(diagnostics));
  });

  test('private helper setCell rejects negative, fractional, non-finite, and out-of-bounds indices while allowing in-range writes', () => {
    const row = [10, 20, 30];
    const invalidIndices = [-1, -100, 0.5, 1.25, NaN, Infinity, -Infinity, 3, 10];

    for (const badIdx of invalidIndices) {
      setCell(row, badIdx, 999);
      assert.equal(row.length, 3, `length must remain unchanged for index ${String(badIdx)}`);
      assert.deepEqual(
        row,
        [10, 20, 30],
        `contents must remain unchanged for index ${String(badIdx)}`
      );
    }

    setCell(row, 0, 11);
    setCell(row, 1, 22);
    setCell(row, 2, 33);
    assert.equal(row.length, 3);
    assert.deepEqual(row, [11, 22, 33]);
  });
});

describe('aug', () => {
  const { aug } = decompositionModule;

  test('concatenates single-column, multi-column, rectangular, and empty matrices with 1.x parity', () => {
    const a2 = deepFreeze([
      [1, 2],
      [3, 4],
    ]);
    const bCol = deepFreeze([[5], [6]]);
    const bMat = deepFreeze([
      [5, 6],
      [7, 8],
    ]);

    assert.deepEqual(aug(a2, bCol), [
      [1, 2, 5],
      [3, 4, 6],
    ]);
    assert.deepEqual(aug(a2, bMat), jStat.aug(a2, bMat));
    assert.deepEqual(
      aug(
        deepFreeze([
          [1, 2],
          [3, 4],
          [5, 6],
        ]),
        deepFreeze([
          [7, 8, 9],
          [10, 11, 12],
          [13, 14, 15],
        ])
      ),
      [
        [1, 2, 7, 8, 9],
        [3, 4, 10, 11, 12],
        [5, 6, 13, 14, 15],
      ]
    );
    assert.deepEqual(aug([], []), []);
    assert.deepEqual(aug([[], []], [[1], [2]]), [[1], [2]]);
  });

  test('returns independent arrays and never mutates frozen inputs', () => {
    const a = [
      [1, 2],
      [3, 4],
    ];
    const b = [[5], [6]];
    const out = aug(a, b);
    out[0][0] = 999;
    out[0][2] = 888;
    assert.deepEqual(a, [
      [1, 2],
      [3, 4],
    ]);
    assert.deepEqual(b, [[5], [6]]);
  });
});

describe('gauss_jordan', () => {
  const { gauss_jordan } = decompositionModule;

  test('reduces single-column, multi-column, identity RHS, 1x1, and empty systems without mutating inputs', () => {
    const a = deepFreeze([
      [0, 2, 1],
      [1, -2, -3],
      [-1, 1, 2],
    ]);
    const b = deepFreeze([[-8], [0], [3]]);
    const reduced = gauss_jordan(a, b);
    const left = reduced.map((row) => row.slice(0, 3));
    const right = reduced.map((row) => row.slice(3));

    assertApproxDeepEqual(left, identityMat(3), 1e-10);
    assertApproxDeepEqual(right, [[-4], [-5], [2]], 1e-10);
    assertApproxDeepEqual(matMul(a, right), b, 1e-10);
    assertApproxDeepEqual(reduced, jStat.gauss_jordan(a, b), 1e-10);

    const bMulti = deepFreeze([
      [-8, 1],
      [0, 2],
      [3, 3],
    ]);
    const reducedMulti = gauss_jordan(a, bMulti);
    assertApproxDeepEqual(
      reducedMulti.map((row) => row.slice(0, 3)),
      identityMat(3),
      1e-10
    );
    assertApproxDeepEqual(
      matMul(
        a,
        reducedMulti.map((row) => row.slice(3))
      ),
      bMulti,
      1e-10
    );
    assertApproxDeepEqual(reducedMulti, jStat.gauss_jordan(a, bMulti), 1e-10);

    const reducedId = gauss_jordan(a, identityMat(3));
    assertApproxDeepEqual(
      matMul(
        a,
        reducedId.map((row) => row.slice(3))
      ),
      identityMat(3),
      1e-10
    );

    assert.deepEqual(gauss_jordan(deepFreeze([[4]]), deepFreeze([[8]])), [[1, 2]]);
    const negDiag = gauss_jordan(
      deepFreeze([
        [-1, 0],
        [0, 1],
      ]),
      deepFreeze(identityMat(2))
    );
    assert.equal(Object.is(negDiag[0][3], 0), true);
    assert.deepEqual(gauss_jordan([], []), []);
  });

  test('explicitly zeroes eliminated pivot columns on large-scale well-conditioned systems while preserving non-finite propagation on singular pivots', () => {
    const scaledA = deepFreeze([
      [6e15, 1e15],
      [1e15, 3e15],
    ]);
    const scaledB = deepFreeze([[7], [4]]);
    const reduced = gauss_jordan(scaledA, scaledB);
    const identPart = reduced.map((row) => row.slice(0, 2));
    const solPart = reduced.map((row) => row.slice(2));

    assert.deepEqual(identPart, [
      [1, 0],
      [0, 1],
    ]);
    assertApproxDeepEqual(solPart, [[1e-15], [1e-15]], 1e-25);
    assertApproxDeepEqual(matMul(scaledA, solPart), scaledB, 1e-12);

    const singularReduced = gauss_jordan(
      deepFreeze([
        [0, 0],
        [0, 1],
      ]),
      deepFreeze([[1], [1]])
    );
    assert.equal(
      singularReduced.some((row) => row.some((v) => !Number.isFinite(v))),
      true,
      'singular zero pivot must still propagate non-finite entries'
    );
  });
});

describe('inv', () => {
  const { inv } = decompositionModule;

  test('inverts 1x1, 2x2, 3x3, identity, and row-swap matrices with A * inv(A) = inv(A) * A = I', () => {
    assertApproxDeepEqual(inv(deepFreeze([[2]])), [[0.5]], 1e-12);
    assertApproxDeepEqual(inv(deepFreeze(identityMat(3))), identityMat(3), 1e-12);

    const cases = [
      [
        [4, 7],
        [2, 6],
      ],
      [
        [2, -1, 0],
        [-1, 2, -1],
        [0, -1, 2],
      ],
      [
        [0, 1],
        [1, 0],
      ],
      [
        [0, 2, 1],
        [1, -2, -3],
        [-1, 1, 2],
      ],
      [
        [-1, 0],
        [0, 2],
      ],
    ];

    for (const raw of cases) {
      const mat = deepFreeze(raw);
      const n = mat.length;
      const inverted = inv(mat);
      assertApproxDeepEqual(matMul(mat, inverted), identityMat(n), 1e-10);
      assertApproxDeepEqual(matMul(inverted, mat), identityMat(n), 1e-10);
      assertApproxDeepEqual(inverted, jStat.inv(mat), 1e-10);
    }

    assert.deepEqual(inv([]), []);
    assert.deepEqual(inv([[]]), []);
  });
});

describe('det (REQ-021 / AC-02)', () => {
  const { det } = decompositionModule;

  test('passes V2-LA-DET-1X1 and V2-LA-DET-20X20-TRIDIAGONAL and contrasts with 1.x oracle', async () => {
    const spec1x1 = findSpec('V2-LA-DET-1X1');
    const v2One = await evaluateV2Spec(spec1x1, { isV2: true, api: decompositionModule });
    assert.equal(v2One.outcome, 'pass', v2One.error?.message);

    const v1One = await evaluateV2Spec(spec1x1, { isV2: false, api: jStat });
    assert.equal(v1One.outcome, 'pass', v1One.error?.message);

    const spec20 = findSpec('V2-LA-DET-20X20-TRIDIAGONAL');
    const startMs = performance.now();
    const v2Twenty = await evaluateV2Spec(spec20, { isV2: true, api: decompositionModule });
    const elapsedMs = performance.now() - startMs;
    assert.equal(v2Twenty.outcome, 'pass', v2Twenty.error?.message);
    assert.ok(elapsedMs < 500, `expected 20x20 det to finish rapidly, took ${elapsedMs}ms`);

    const v1Twenty = await evaluateV2Spec(spec20, { isV2: false, api: jStat });
    assert.equal(v1Twenty.outcome, 'skip');

    const mat20 = deepFreeze(buildTridiagonalMatrix(20, 2, -1));
    assertApproxEqual(det(mat20), 21, 1e-10);
  });

  test('computes exact/high-precision determinants, singular #270, sign flips, tiny scale, NaN, and +0 normalization', () => {
    assert.equal(det([]), 1);
    assert.equal(det(deepFreeze([[5]])), 5);
    assert.equal(Object.is(det(deepFreeze([[-0]])), 0), true);
    const zero2 = deepFreeze([
      [0, 0],
      [0, 0],
    ]);
    const negZero2 = deepFreeze([
      [-0, 0],
      [0, 1],
    ]);
    assert.equal(Object.is(det(zero2), 0), true);
    assert.equal(Object.is(det(negZero2), 0), true);

    const a2 = deepFreeze([
      [4, 6],
      [3, 8],
    ]);
    assertApproxEqual(det(a2), 14, detTolerance(a2));
    assertApproxEqual(det(a2), jStat.det(a2), 1e-12);

    const a3 = deepFreeze([
      [1, 2, 3],
      [4, 5, -6],
      [7, -8, 9],
    ]);
    assertApproxEqual(det(a3), -360, detTolerance(a3));
    assertApproxEqual(det(a3), jStat.det(a3), 1e-10);

    const bug270 = deepFreeze([
      [310, -228, -190, 108],
      [-228, 310, 108, -190],
      [-190, 108, 310, -228],
      [108, -190, -228, 310],
    ]);
    assertApproxEqual(det(bug270), 0, detTolerance(bug270));

    const m4 = deepFreeze([
      [3, 2, 0, 1],
      [4, 0, 1, 2],
      [3, 0, 2, 1],
      [9, 2, 3, 1],
    ]);
    const m4Swapped = deepFreeze([m4[1], m4[0], m4[2], m4[3]]);
    assertApproxEqual(det(m4), 24, detTolerance(m4));
    assertApproxEqual(det(m4Swapped), -24, detTolerance(m4Swapped));
    assertApproxEqual(det(m4), jStat.det(m4), 1e-10);

    const m5 = deepFreeze([
      [2, 1, 0, 0, 0],
      [1, 2, 1, 0, 0],
      [0, 1, 2, 1, 0],
      [0, 0, 1, 2, 1],
      [0, 0, 0, 1, 2],
    ]);
    assertApproxEqual(det(m5), 6, detTolerance(m5));
    assertApproxEqual(det(m5), jStat.det(m5), 1e-10);

    assert.equal(
      det(
        deepFreeze([
          [0, 0, 1],
          [0, 1, 0],
          [1, 0, 0],
        ])
      ),
      -1
    );
    assert.equal(
      Object.is(
        det(
          deepFreeze([
            [0, 1, 0],
            [0, 0, 0],
            [1, 0, 0],
          ])
        ),
        0
      ),
      true
    );

    const tiny = deepFreeze([
      [1e-20, 0, 0],
      [0, 1e-20, 0],
      [0, 0, 1e-20],
    ]);
    assertRelativeEqual(det(tiny), 1e-60, 1e-12);

    assert.equal(Number.isNaN(det(deepFreeze([[NaN]]))), true);
    assert.equal(
      Number.isNaN(
        det(
          deepFreeze([
            [0, 1],
            [NaN, 1],
          ])
        )
      ),
      true
    );
    assert.equal(
      Number.isNaN(
        det(
          deepFreeze([
            [0, 1, 0],
            [NaN, 1, 0],
            [0, 0, 1],
          ])
        )
      ),
      true
    );
    assert.equal(
      Number.isNaN(
        det(
          deepFreeze([
            [NaN, 1, 0],
            [0, 1, 0],
            [0, 0, 1],
          ])
        )
      ),
      true
    );
  });
});

describe('gauss_elimination (REQ-022 / AC-02)', () => {
  const { gauss_elimination } = decompositionModule;

  test('passes V2-LA-GAUSS-ELIM-NEG-PIVOT with exact +0 normalization and contrasts with 1.x oracle', async () => {
    const spec = findSpec('V2-LA-GAUSS-ELIM-NEG-PIVOT');
    const v2Res = await evaluateV2Spec(spec, { isV2: true, api: decompositionModule });
    assert.equal(v2Res.outcome, 'pass', v2Res.error?.message);

    const v1Res = await evaluateV2Spec(spec, { isV2: false, api: jStat });
    assert.equal(v1Res.outcome, 'pass', v1Res.error?.message);

    const direct = gauss_elimination(
      deepFreeze([
        [-1, 1],
        [0, 1],
      ]),
      deepFreeze([[1], [1]])
    );
    assert.equal(Object.is(direct[0], 0), true);
    assert.equal(direct[1], 1);
  });

  test('solves negative-pivot, positive-pivot, row-swap, identity, 1x1, and empty systems without mutating inputs', () => {
    const systems = [
      {
        label: 'legacy negative-pivot example 1',
        A: [
          [1, -3, 1],
          [2, -8, 8],
          [-6, 3, -15],
        ],
        b: [[4], [-2], [9]],
        expected: [3, -1, -2],
      },
      {
        label: 'negative-pivot upper triangular',
        A: [
          [-5, 2, 1],
          [0, -4, 1],
          [0, 0, -2],
        ],
        b: [[2], [-5], [-6]],
        expected: [1, 2, 3],
      },
      {
        label: 'negative-pivot row swap',
        A: [
          [0, 1],
          [-2, 1],
        ],
        b: [[3], [-1]],
        expected: [2, 3],
      },
      {
        label: 'legacy example 2',
        A: [
          [1, 1],
          [3, -2],
        ],
        b: [[3], [4]],
        expected: [2, 1],
      },
      {
        label: 'identity 4x4',
        A: identityMat(4),
        b: [[1], [2], [3], [4]],
        expected: [1, 2, 3, 4],
      },
      {
        label: 'strictly diagonally dominant 3x3',
        A: [
          [4, 1, 1],
          [1, 5, 2],
          [1, 2, 6],
        ],
        b: [[9], [17], [23]],
        expected: [1, 2, 3],
      },
      {
        label: 'positive-pivot row swap 3x3',
        A: [
          [0, 4, 1],
          [5, 1, 1],
          [1, 1, 6],
        ],
        b: [[11], [10], [21]],
        expected: [1, 2, 3],
      },
    ];

    for (const sys of systems) {
      const aFrozen = deepFreeze(sys.A);
      const bFrozen = deepFreeze(sys.b);
      const x = gauss_elimination(aFrozen, bFrozen);
      assertApproxDeepEqual(x, sys.expected, 1e-10, sys.label);
      assertApproxDeepEqual(matMul(aFrozen, toColumn(x)), bFrozen, 1e-10, `${sys.label} residual`);
    }

    const oneByOne = gauss_elimination(deepFreeze([[-2]]), deepFreeze([[0]]));
    assert.equal(Object.is(oneByOne[0], 0), true);
    assert.deepEqual(gauss_elimination([], []), []);
    assert.deepEqual(gauss_elimination([[]], [[]]), []);
  });
});
