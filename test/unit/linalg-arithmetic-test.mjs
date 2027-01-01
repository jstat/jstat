import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { after, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import * as arithmeticModule from '../../src/core/linalg/arithmetic.ts';
import {
  abs,
  add,
  angle,
  divide,
  dot,
  exp,
  log,
  multiply,
  norm,
  outer,
  pow,
  subtract,
} from '../../src/core/linalg/arithmetic.ts';

const require = createRequire(import.meta.url);
const jStat = require('../fixtures/jstat-1.9.6.js');
const { assertApproxEqual, assertApproxDeepEqual } = require('../helpers.js');
const { evaluateV2Spec } = require('../helpers-gate.js');
const linearalgebraExpectations = require('../v2-fixes/expectations/linearalgebra.js');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..', '..');
const CORE_DIR = path.join(ROOT_DIR, 'src', 'core');
const MODULE_PATH = path.join(CORE_DIR, 'linalg', 'arithmetic.ts');

const EXPECTED_EXPORTS = [
  'abs',
  'add',
  'angle',
  'divide',
  'dot',
  'exp',
  'log',
  'multiply',
  'norm',
  'outer',
  'pow',
  'subtract',
];

const EXPECTED_ARITIES = {
  add: 2,
  subtract: 2,
  divide: 2,
  multiply: 2,
  outer: 2,
  dot: 2,
  pow: 2,
  exp: 1,
  log: 1,
  abs: 1,
  norm: 2,
  angle: 2,
};

const FORBIDDEN_LEAKED_HELPERS = [
  'isReadonlyData',
  'isReadonlyMatrix',
  'toReadonlyMatrix',
  'extractFirstRow',
  'readCell',
  'normalizeDotMatrix',
  'dotRow',
];

const ASSIGNMENT_OPS = new Set([
  ts.SyntaxKind.EqualsToken,
  ts.SyntaxKind.PlusEqualsToken,
  ts.SyntaxKind.MinusEqualsToken,
  ts.SyntaxKind.AsteriskEqualsToken,
  ts.SyntaxKind.SlashEqualsToken,
  ts.SyntaxKind.PercentEqualsToken,
]);

const ORIG_MATH_RANDOM = Math.random;
const ORIG_JSTAT_RANDOM = jStat._random_fn;

after(() => {
  assert.strictEqual(Math.random, ORIG_MATH_RANDOM, 'Math.random must remain restored');
  assert.strictEqual(jStat._random_fn, ORIG_JSTAT_RANDOM, 'jStat._random_fn must remain restored');
});

function deepFreeze(value) {
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) {
      deepFreeze(value[i]);
    }
    return Object.freeze(value);
  }
  return value;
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
  const virtualFile = path.join(ROOT_DIR, 'src', 'core', 'linalg', '__arithmetic_probe__.ts');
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

  const program = ts.createProgram([virtualFile, MODULE_PATH], options, host);
  return ts.getPreEmitDiagnostics(program);
}

function findSpec(id) {
  const spec = linearalgebraExpectations.find((entry) => entry.id === id);
  assert.ok(spec, `missing v2-fixes expectation ${id}`);
  return spec;
}

describe('src/core/linalg/arithmetic.ts surface, arities, purity, Setsumei AST, and TypeScript contracts', () => {
  test('exports exactly 12 functions with zero leaked helpers and 1.x-matching arities', () => {
    const actualExports = Object.keys(arithmeticModule).sort();
    assert.deepEqual(actualExports, EXPECTED_EXPORTS);
    assert.equal(actualExports.length, 12);

    for (const name of actualExports) {
      assert.equal(typeof arithmeticModule[name], 'function', `${name} must be a function`);
      assert.equal(
        arithmeticModule[name].length,
        EXPECTED_ARITIES[name],
        `${name} must have arity ${EXPECTED_ARITIES[name]}`
      );
      assert.equal(
        arithmeticModule[name].length,
        jStat[name].length,
        `${name} arity must match frozen dist/jstat.js`
      );
    }

    for (const helper of FORBIDDEN_LEAKED_HELPERS) {
      assert.equal(
        Object.hasOwn(arithmeticModule, helper),
        false,
        `module must not leak internal helper ${helper}`
      );
    }
  });

  test('satisfies Setsumei AST, pure-leaf DAG, mutation-hygiene, and structure-ceiling invariants', () => {
    const source = fs.readFileSync(MODULE_PATH, 'utf8');
    const lines = source.split('\n');
    assert.ok(lines.length <= 800, `expected <= 800 LOC, got ${lines.length}`);

    const ast = ts.createSourceFile(MODULE_PATH, source, ts.ScriptTarget.ES2023, true);
    let functionCount = 0;
    const mutableIdentifiers = new Set();
    const memberCallReceivers = [];

    function visit(node) {
      if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
        if (node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) {
          const spec = node.moduleSpecifier.text;
          assert.equal(spec.startsWith('.'), true, `import must be relative: ${spec}`);
          assert.equal(
            spec.endsWith('.ts'),
            true,
            `import must use explicit .ts extension: ${spec}`
          );
          assert.equal(spec.startsWith('node:'), false, `must not import node built-ins: ${spec}`);
          assert.equal(spec.includes('facade'), false, `must not import facade: ${spec}`);
          const resolved = path.resolve(path.dirname(MODULE_PATH), spec);
          assert.equal(
            resolved.startsWith(CORE_DIR + path.sep),
            true,
            `import must remain within src/core/: ${spec}`
          );
        }
      }
      if (ts.isVariableDeclarationList(node) && !(node.flags & ts.NodeFlags.Const)) {
        for (const decl of node.declarations) {
          if (ts.isIdentifier(decl.name)) {
            mutableIdentifiers.add(decl.name.text);
          }
        }
      }
      if (
        ts.isBinaryExpression(node) &&
        ASSIGNMENT_OPS.has(node.operatorToken.kind) &&
        ts.isIdentifier(node.left)
      ) {
        mutableIdentifiers.add(node.left.text);
      }
      if (
        (ts.isPrefixUnaryExpression(node) || ts.isPostfixUnaryExpression(node)) &&
        (node.operator === ts.SyntaxKind.PlusPlusToken ||
          node.operator === ts.SyntaxKind.MinusMinusToken) &&
        ts.isIdentifier(node.operand)
      ) {
        mutableIdentifiers.add(node.operand.text);
      }
      if (
        ts.isCallExpression(node) &&
        ts.isPropertyAccessExpression(node.expression) &&
        ts.isIdentifier(node.expression.expression)
      ) {
        memberCallReceivers.push({
          receiver: node.expression.expression.text,
          callText: node.expression.getText(ast),
        });
      }
      if (ts.isFunctionDeclaration(node)) {
        assert.ok(node.body, 'must not declare TypeScript function overload headers');
        functionCount += 1;
        const startLine = ast.getLineAndCharacterOfPosition(node.getStart(ast)).line;
        const endLine = ast.getLineAndCharacterOfPosition(node.getEnd()).line;
        const fnLoc = endLine - startLine + 1;
        assert.ok(
          fnLoc <= 150,
          `function ${node.name?.text ?? '<anon>'} exceeded 150 LOC (${fnLoc})`
        );
      }
      if (ts.isClassDeclaration(node) || ts.isClassExpression(node)) {
        assert.fail('must not declare classes');
      }
      if (ts.isGetAccessorDeclaration(node) || ts.isSetAccessorDeclaration(node)) {
        assert.fail('must not declare getters or setters');
      }
      if (node.kind === ts.SyntaxKind.AnyKeyword) {
        assert.fail("must not contain 'any' type annotations");
      }
      if (
        ts.isVariableStatement(node) &&
        node.modifiers?.some((mod) => mod.kind === ts.SyntaxKind.ExportKeyword)
      ) {
        assert.equal(
          Boolean(node.declarationList.flags & ts.NodeFlags.Const),
          true,
          'must not export mutable let/var bindings'
        );
      }
      if (
        ts.isBinaryExpression(node) &&
        ASSIGNMENT_OPS.has(node.operatorToken.kind) &&
        ts.isElementAccessExpression(node.left)
      ) {
        assert.fail(`must not use computed-key element writes (${node.getText(ast)})`);
      }
      if (
        ts.isPropertyAccessExpression(node) &&
        ts.isIdentifier(node.expression) &&
        node.expression.text === 'Math'
      ) {
        assert.notEqual(node.name.text, 'random', 'must not reference Math.random');
        if (ts.isCallExpression(node.parent) && node.parent.arguments.includes(node)) {
          assert.fail(`must wrap Math.${node.name.text} in an explicit arrow callback`);
        }
      }
      ts.forEachChild(node, visit);
    }

    visit(ast);
    assert.ok(functionCount <= 30, `expected <= 30 functions, got ${functionCount}`);
    for (const { receiver, callText } of memberCallReceivers) {
      assert.equal(
        mutableIdentifiers.has(receiver),
        false,
        `member call '${callText}' must not share receiver identifier '${receiver}' with any mutable let/var binding (Setsumei MUTABLE_PROPERTY_CALL)`
      );
    }
  });

  test('verifies exact TypeScript signatures and invalid-argument rejection via virtual caller', () => {
    const callerSource = `
import type {
  Matrix,
  NumericData,
  ReadonlyMatrix,
  ReadonlyNumericData,
  ReadonlyVector,
  Vector,
} from '../types.ts';
import {
  abs,
  add,
  angle,
  divide,
  dot,
  exp,
  log,
  multiply,
  norm,
  outer,
  pow,
  subtract,
} from './arithmetic.ts';

type Exact<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : never;

function expectType<T extends true>(_ok: T): void {
  void _ok;
}

export function verifyArithmeticTypes(
  vec: ReadonlyVector,
  mat: ReadonlyMatrix,
  data: ReadonlyNumericData
): number {
  const addScalar = add(vec, 1);
  const addMat = add(mat, mat);
  const addData = add(data, data);
  const subScalar = subtract(vec, 1);
  const subMat = subtract(mat, vec);
  const divScalar = divide(vec, 2);
  const divMat = divide(mat, mat);
  const mulScalars = multiply(2, 3);
  const mulScalarVec = multiply(2, vec);
  const mulMatScalar = multiply(mat, 2);
  const mulMats = multiply(mat, mat);
  const outMat = outer(vec, vec);
  const dotVec = dot(vec, vec);
  const dotMat = dot(mat, mat);
  const powOut = pow(data, 2);
  const expOut = exp(data);
  const logOut = log(data);
  const absOut = abs(data);
  const normDefault = norm(vec);
  const normExplicit = norm(mat, 1);
  const normData = norm(data);
  const angleVec = angle(vec, vec);
  const angleMat = angle(mat, mat);

  expectType<Exact<typeof addScalar, NumericData>>(true);
  expectType<Exact<typeof addMat, NumericData>>(true);
  expectType<Exact<typeof addData, NumericData>>(true);
  expectType<Exact<typeof subScalar, NumericData>>(true);
  expectType<Exact<typeof subMat, NumericData>>(true);
  expectType<Exact<typeof divScalar, number | NumericData>>(true);
  expectType<Exact<typeof divMat, number | NumericData>>(true);
  expectType<Exact<typeof mulScalars, number | NumericData>>(true);
  expectType<Exact<typeof mulScalarVec, number | NumericData>>(true);
  expectType<Exact<typeof mulMatScalar, number | NumericData>>(true);
  expectType<Exact<typeof mulMats, number | NumericData>>(true);
  expectType<Exact<typeof outMat, Matrix>>(true);
  expectType<Exact<typeof dotVec, number | Vector>>(true);
  expectType<Exact<typeof dotMat, number | Vector>>(true);
  expectType<Exact<typeof powOut, NumericData>>(true);
  expectType<Exact<typeof expOut, NumericData>>(true);
  expectType<Exact<typeof logOut, NumericData>>(true);
  expectType<Exact<typeof absOut, NumericData>>(true);
  expectType<Exact<typeof normDefault, number>>(true);
  expectType<Exact<typeof normExplicit, number>>(true);
  expectType<Exact<typeof normData, number>>(true);
  expectType<Exact<typeof angleVec, number>>(true);
  expectType<Exact<typeof angleMat, number>>(true);

  // @ts-expect-error add requires array/matrix first operand
  add(5, [1]);
  // @ts-expect-error subtract requires array/matrix first operand
  subtract(5, 1);
  // @ts-expect-error divide requires array/matrix first operand
  divide(5, 2);
  // @ts-expect-error outer requires 1D vectors
  outer([[1]], [2]);
  // @ts-expect-error pow requires scalar exponent
  pow([1], [2]);
  // @ts-expect-error norm requires array/matrix input
  norm(5);
  // @ts-expect-error angle requires array/matrix operands
  angle(5, [1]);
  // @ts-expect-error exp requires array/matrix input
  exp(5);

  void addScalar;
  void addMat;
  void addData;
  void subScalar;
  void subMat;
  void divScalar;
  void divMat;
  void mulScalars;
  void mulScalarVec;
  void mulMatScalar;
  void mulMats;
  void dotVec;
  void dotMat;
  void powOut;
  void expOut;
  void logOut;
  void absOut;

  return outMat[0][0] + normDefault + normExplicit + normData + angleVec + angleMat;
}
`;

    const diagnostics = typecheckVirtualCaller(callerSource);
    assert.equal(diagnostics.length, 0, formatDiagnostics(diagnostics));
  });

  test('never invokes Math.random across any of the 12 exported functions', () => {
    const prev = Math.random;
    Math.random = () => {
      throw new Error('Math.random must not be called by linalg arithmetic functions');
    };
    try {
      assert.deepEqual(add([1, 2], [3, 4]), [4, 6]);
      assert.deepEqual(subtract([4, 6], [1, 2]), [3, 4]);
      assertApproxDeepEqual(
        divide(
          [
            [7, 10],
            [15, 22],
          ],
          [
            [1, 2],
            [3, 4],
          ]
        ),
        [
          [1, 2],
          [3, 4],
        ],
        1e-10
      );
      assert.equal(multiply([[1, 2]], [[3], [4]]), 11);
      assert.deepEqual(outer([1, 2], [3, 4]), [
        [3, 4],
        [6, 8],
      ]);
      assert.equal(dot([1, 2], [3, 4]), 11);
      assert.deepEqual(pow([2, 3], 2), [4, 9]);
      assertApproxDeepEqual(exp([0, 1]), [1, Math.E], 1e-12);
      assertApproxDeepEqual(log([1, Math.E]), [0, 1], 1e-12);
      assert.deepEqual(abs([-2, 3]), [2, 3]);
      assert.equal(norm([3, 4]), 5);
      assertApproxEqual(angle([0, 1], [2, 2]), Math.PI / 4, 1e-12);
    } finally {
      Math.random = prev;
    }
  });
});

describe('M04 v2-fixes expectations gate and 1.x oracle contrast (REQ-023 / AC-02)', () => {
  test('passes V2-LA-SUBTRACT-NAN-OPERAND and V2-LA-SUBTRACT-MISSING-OPERAND and confirms 1.x failures', async () => {
    for (const id of ['V2-LA-SUBTRACT-NAN-OPERAND', 'V2-LA-SUBTRACT-MISSING-OPERAND']) {
      const spec = findSpec(id);
      const v2Res = await evaluateV2Spec(spec, { isV2: true, api: arithmeticModule });
      assert.equal(v2Res.outcome, 'pass', `${id} must pass on v2: ${v2Res.error?.message}`);

      const v1Res = await evaluateV2Spec(spec, { isV2: false, api: jStat });
      assert.equal(
        v1Res.outcome,
        'pass',
        `${id} 1.x failure gate must remain active: ${v1Res.error?.message}`
      );
    }
  });

  test('directly observes all five v2-vs-1.x behavioral fixes side by side', () => {
    assert.deepEqual(jStat.subtract([NaN], [1]), [0]);
    assertApproxDeepEqual(subtract([NaN], [1]), [NaN], 0);

    assert.deepEqual(jStat.subtract([1, 2, 3], [1]), [0, 0, 0]);
    assertApproxDeepEqual(subtract([1, 2, 3], [1]), [0, NaN, NaN], 0);

    assert.deepEqual(jStat.dot([[1], [2], [3]], [[4], [5], [6]]), [0, 0, 0]);
    assert.equal(dot([[1], [2], [3]], [[4], [5], [6]]), 32);

    assert.equal(jStat.outer([2], [3]), 6);
    assert.deepEqual(outer([2], [3]), [[6]]);

    assert.equal(Number.isNaN(jStat.angle([7, 11, 13], [7, 11, 13])), true);
    assertApproxEqual(angle([7, 11, 13], [7, 11, 13]), 0, 1e-7);
  });
});

describe('add and subtract', () => {
  test('add handles scalar, vector, 1-row unwrap, matrix, non-finite, missing-shape, empty, and immutability with 1.x parity', () => {
    const v1 = deepFreeze([1, 2, 3]);
    const v2 = deepFreeze([4, 5, -6]);
    const row1 = deepFreeze([[1, 2, 3]]);
    const row2 = deepFreeze([[4, 5, -6]]);
    const m1 = deepFreeze([
      [1, 2],
      [3, 4],
    ]);
    const m2 = deepFreeze([
      [5, -2],
      [0, 6],
    ]);

    assert.deepEqual(add(v1, 10), [11, 12, 13]);
    assert.deepEqual(add(v1, 10), jStat.add(v1, 10));
    assert.deepEqual(add(m1, 10), [
      [11, 12],
      [13, 14],
    ]);
    assert.deepEqual(add(m1, 10), jStat.add(m1, 10));
    assert.deepEqual(add(row1, 2), [3, 4, 5]);
    assert.deepEqual(add(row1, 2), jStat.add(row1, 2));
    assert.deepEqual(add(v1, v2), [5, 7, -3]);
    assert.deepEqual(add(v1, v2), jStat.add(v1, v2));
    assert.deepEqual(add(m1, m2), [
      [6, 0],
      [3, 10],
    ]);
    assert.deepEqual(add(m1, m2), jStat.add(m1, m2));
    assert.deepEqual(add(v1, row2), [5, 7, -3]);
    assert.deepEqual(add(row1, v2), [5, 7, -3]);

    assertApproxDeepEqual(add(v1, NaN), [NaN, NaN, NaN], 0);
    assert.deepEqual(add([1, -Infinity], Infinity), [Infinity, NaN]);
    assertApproxDeepEqual(add([1, 2, 3], [1]), [2, NaN, NaN], 0);
    assertApproxDeepEqual(
      add(m1, [[1, 2]]),
      [
        [2, 4],
        [NaN, NaN],
      ],
      0
    );
    assertApproxDeepEqual(
      add(
        [
          [1, 2, 3],
          [4, 5, 6],
        ],
        [
          [1, 2],
          [4, 5],
        ]
      ),
      [
        [2, 4, NaN],
        [8, 10, NaN],
      ],
      0
    );

    assert.deepEqual(add([], 5), []);
    assert.deepEqual(add([], [1]), []);
    assertApproxDeepEqual(add([1, 2], []), [NaN, NaN], 0);
  });

  test('subtract propagates NaN, Infinity - Infinity, and missing rows/columns without mutating inputs while matching 1.x on valid shapes', () => {
    const v1 = deepFreeze([1, 2, 3]);
    const v2 = deepFreeze([4, 5, -6]);
    const row1 = deepFreeze([[1, 2, 3]]);
    const m1 = deepFreeze([
      [1, 2],
      [3, 4],
    ]);
    const m2 = deepFreeze([
      [4, 2],
      [1, 7],
    ]);

    assert.deepEqual(subtract(v1, 10), [-9, -8, -7]);
    assert.deepEqual(subtract(v1, 10), jStat.subtract(v1, 10));
    assert.deepEqual(subtract(m1, 10), [
      [-9, -8],
      [-7, -6],
    ]);
    assert.deepEqual(subtract(m1, 10), jStat.subtract(m1, 10));
    assert.deepEqual(subtract(row1, 10), [-9, -8, -7]);
    assert.deepEqual(subtract(v1, v2), [-3, -3, 9]);
    assert.deepEqual(subtract(v1, v2), jStat.subtract(v1, v2));
    assert.deepEqual(subtract(m1, m2), [
      [-3, 0],
      [2, -3],
    ]);
    assert.deepEqual(subtract(m1, m2), jStat.subtract(m1, m2));

    assertApproxDeepEqual(subtract([NaN], [1]), [NaN], 0);
    assertApproxDeepEqual(subtract([1, 2], [NaN, 1]), [NaN, 1], 0);
    assertApproxDeepEqual(subtract([NaN, 2], 1), [NaN, 1], 0);
    assertApproxDeepEqual(subtract([1, 2], NaN), [NaN, NaN], 0);
    assertApproxDeepEqual(subtract([Infinity, 2], [Infinity, 1]), [NaN, 1], 0);
    assertApproxDeepEqual(subtract([1, 2, 3], [1]), [0, NaN, NaN], 0);
    assertApproxDeepEqual(subtract([1, 2, 3], [1, 2]), [0, 0, NaN], 0);
    assertApproxDeepEqual(
      subtract(m1, [[1, 2]]),
      [
        [0, 0],
        [NaN, NaN],
      ],
      0
    );
    assertApproxDeepEqual(
      subtract(
        [
          [1, 2, 3],
          [4, 5, 6],
        ],
        [
          [1, 2],
          [4, 5],
        ]
      ),
      [
        [0, 0, NaN],
        [0, 0, NaN],
      ],
      0
    );

    assert.deepEqual(subtract([], 5), []);
    assert.deepEqual(subtract([], [1]), []);
    assertApproxDeepEqual(subtract([1, 2], []), [NaN, NaN], 0);
  });
});

describe('multiply and divide', () => {
  test('multiply handles scalar, vector, matrix, rectangular, scalar collapse, empty, mismatch, and immutability with 1.x parity', () => {
    const v = deepFreeze([1, 2, 3]);
    const row = deepFreeze([[1, 2, 3]]);
    const col = deepFreeze([[4], [5], [6]]);
    const A = deepFreeze([
      [1, 2],
      [3, 4],
    ]);
    const I = deepFreeze([
      [1, 0],
      [0, 1],
    ]);

    assert.equal(multiply(2, 3), 6);
    assert.equal(multiply(2, 3), jStat.multiply(2, 3));
    assert.equal(Number.isNaN(multiply(NaN, 3)), true);
    assert.equal(multiply(Infinity, -2), -Infinity);

    assert.deepEqual(multiply(v, 5), [5, 10, 15]);
    assert.deepEqual(multiply(v, 5), jStat.multiply(v, 5));
    assert.deepEqual(multiply(row, 5), [5, 10, 15]);
    assert.deepEqual(multiply(A, -2), [
      [-2, -4],
      [-6, -8],
    ]);
    assert.deepEqual(multiply(A, -2), jStat.multiply(A, -2));

    assert.deepEqual(multiply(5, v), [5, 10, 15]);
    assert.deepEqual(multiply(-2, A), [
      [-2, -4],
      [-6, -8],
    ]);

    assert.deepEqual(multiply(A, I), A);
    assert.deepEqual(multiply(A, A), [
      [7, 10],
      [15, 22],
    ]);
    assert.deepEqual(multiply(A, A), jStat.multiply(A, A));

    const r23 = deepFreeze([
      [1, 2, 3],
      [4, 5, 6],
    ]);
    const r32 = deepFreeze([
      [7, 8],
      [9, 10],
      [11, 12],
    ]);
    assert.deepEqual(multiply(r23, r32), [
      [58, 64],
      [139, 154],
    ]);
    assert.deepEqual(multiply(r23, r32), jStat.multiply(r23, r32));

    const r32b = deepFreeze([
      [1, 2],
      [3, 4],
      [5, 6],
    ]);
    const r24 = deepFreeze([
      [1, 0, 2, -1],
      [0, 1, -1, 3],
    ]);
    assert.deepEqual(multiply(r32b, r24), jStat.multiply(r32b, r24));

    const r32c = deepFreeze([
      [1, 0],
      [0, 1],
      [1, 1],
    ]);
    assert.deepEqual(multiply(row, r32c), [[4, 5]]);
    assert.deepEqual(multiply(row, r32c), jStat.multiply(row, r32c));

    assert.equal(multiply(row, col), 32);
    assert.equal(multiply(row, col), jStat.multiply(row, col));
    assert.equal(multiply(v, col), 32);

    assert.deepEqual(multiply([], 5), []);
    assert.deepEqual(multiply(5, []), []);
    assert.deepEqual(multiply([], [[1]]), []);
    assert.deepEqual(multiply([[1]], []), []);
    assert.equal(Number.isNaN(multiply([[1, 2, 3]], [[4], [5]])), true);
    assert.equal(Number.isNaN(multiply(deepFreeze([[2]]), deepFreeze([[3], [4]]))), true);
    assertApproxDeepEqual(
      multiply(A, [[5, 6]]),
      [
        [NaN, NaN],
        [NaN, NaN],
      ],
      0
    );
    assertApproxDeepEqual(
      multiply(
        A,
        deepFreeze([
          [5, 6],
          [7, 8],
          [9, 10],
        ])
      ),
      [
        [NaN, NaN],
        [NaN, NaN],
      ],
      0
    );
    assertApproxDeepEqual(
      multiply(
        deepFreeze([[1], [2]]),
        deepFreeze([
          [3, 4],
          [5, 6],
        ])
      ),
      [
        [NaN, NaN],
        [NaN, NaN],
      ],
      0
    );
  });

  test('divide handles scalar, square/rectangular right-division, 1x1 collapse, empty guards, and immutability with 1.x parity', () => {
    const v = deepFreeze([10, 20, 30]);
    const M = deepFreeze([
      [2, 4],
      [6, 8],
    ]);
    assertApproxDeepEqual(divide(v, 10), [1, 2, 3], 1e-12);
    assertApproxDeepEqual(divide(v, 10), jStat.divide(v, 10), 1e-12);
    assertApproxDeepEqual(
      divide(M, 2),
      [
        [1, 2],
        [3, 4],
      ],
      1e-12
    );
    assertApproxDeepEqual(divide(deepFreeze([[10, 20]]), 10), [1, 2], 1e-12);
    assertApproxDeepEqual(divide([1, 0, -1], 0), [Infinity, NaN, -Infinity], 0);
    assertApproxDeepEqual(divide([1, 2], NaN), [NaN, NaN], 0);
    assert.deepEqual(divide([1, -2], Infinity), [0, -0]);

    const A = deepFreeze([
      [7, 10],
      [15, 22],
    ]);
    const B = deepFreeze([
      [1, 2],
      [3, 4],
    ]);
    const Q = divide(A, B);
    assertApproxDeepEqual(
      Q,
      [
        [1, 2],
        [3, 4],
      ],
      1e-10
    );
    assertApproxDeepEqual(multiply(Q, B), A, 1e-10);
    assertApproxDeepEqual(Q, jStat.divide(A, B), 1e-10);

    const B3 = deepFreeze([
      [0, 2, 1],
      [1, -2, -3],
      [-1, 1, 2],
    ]);
    const Arect = deepFreeze([
      [1, 0, 2],
      [3, -1, 4],
    ]);
    const Qrect = divide(Arect, B3);
    assertApproxDeepEqual(multiply(Qrect, B3), Arect, 1e-10);
    assertApproxDeepEqual(Qrect, jStat.divide(Arect, B3), 1e-10);

    const rowQ = divide(deepFreeze([[5, 11]]), B);
    assertApproxDeepEqual(rowQ, [[6.5, -0.5]], 1e-10);
    assertApproxDeepEqual(rowQ, jStat.divide([[5, 11]], B), 1e-10);

    const scalar1x1 = divide(deepFreeze([[6]]), deepFreeze([[2]]));
    assert.equal(typeof scalar1x1, 'number');
    assertApproxEqual(scalar1x1, 3, 1e-12);
    assertApproxEqual(scalar1x1, jStat.divide([[6]], [[2]]), 1e-12);
    assertApproxEqual(divide(deepFreeze([6]), deepFreeze([2])), 3, 1e-12);

    assert.deepEqual(divide([], 2), []);
    assert.deepEqual(divide([], [[2]]), []);
    assert.deepEqual(divide([[6]], []), []);
    assert.deepEqual(divide([[6]], [[]]), []);
  });
});

describe('outer and dot', () => {
  test('outer computes equal, rectangular, 1x1 Matrix, and empty outer products without mutating inputs', () => {
    const a = deepFreeze([1, 2, 3]);
    const b = deepFreeze([4, 5, 6]);
    assert.deepEqual(outer(a, b), [
      [4, 5, 6],
      [8, 10, 12],
      [12, 15, 18],
    ]);
    assert.deepEqual(outer(a, b), jStat.outer(a, b));

    const c = deepFreeze([2, -3]);
    const d = deepFreeze([4, 0, 5]);
    assert.deepEqual(outer(c, d), [
      [8, 0, 10],
      [-12, 0, -15],
    ]);
    assert.deepEqual(outer(c, d), jStat.outer(c, d));

    assert.deepEqual(outer(deepFreeze([2]), deepFreeze([3])), [[6]]);
    assert.equal(Object.is(outer(deepFreeze([-3]), deepFreeze([0]))[0][0], 0), true);
    assert.deepEqual(outer([], [1, 2]), []);
    assert.deepEqual(outer([1, 2], []), [[], []]);
    assert.deepEqual(outer([], []), []);
  });

  test('dot supports 1D, 1-row, column-vector, multi-row, empty, and mismatched shapes without mutating inputs', () => {
    const v1 = deepFreeze([1, 2, 3]);
    const v2 = deepFreeze([5, -2, 10]);
    const row1 = deepFreeze([[1, 2, 3]]);
    const row2 = deepFreeze([[5, -2, 10]]);
    const col1 = deepFreeze([[1], [2], [3]]);
    const col2 = deepFreeze([[4], [5], [6]]);

    assert.equal(dot(v1, v2), 31);
    assert.equal(dot(v1, v2), jStat.dot(v1, v2));
    assert.equal(dot([1, -2, 1], [2, 1, 0]), 0);
    assert.equal(dot(row1, row2), 31);
    assert.equal(dot(row1, row2), jStat.dot(row1, row2));
    assert.equal(dot(v1, row2), 31);
    assert.equal(dot(row1, v2), 31);

    assert.equal(dot(col1, col2), 32);
    assert.equal(dot(v1, col2), 32);
    assert.equal(dot(col1, [4, 5, 6]), 32);
    assert.equal(dot(deepFreeze([[5]]), deepFreeze([[6]])), 30);

    const M1 = deepFreeze([
      [1, 2],
      [3, 4],
    ]);
    const M2 = deepFreeze([
      [5, 6],
      [7, 8],
    ]);
    assert.deepEqual(dot(M1, M2), [17, 53]);
    assert.deepEqual(dot(M1, M2), jStat.dot(M1, M2));

    assert.equal(dot([], []), 0);
    assert.equal(dot([[]], [[]]), 0);
    assert.equal(Number.isNaN(dot([1, 2, 3], [4, 5])), true);
    assertApproxDeepEqual(dot(M1, [[5, 6]]), [17, NaN], 0);
    assert.equal(Number.isNaN(dot([1, 2], [])), true);
  });
});

describe('element-wise math: pow, exp, log, abs', () => {
  test('pow, exp, log, and abs handle vectors, matrices, 1-row unwrapping, empty arrays, and IEEE-754 specials with 1.x parity', () => {
    const vPow = deepFreeze([2, 3, 4]);
    const mPow = deepFreeze([
      [1, 4],
      [9, 16],
    ]);
    assertApproxDeepEqual(pow(vPow, 3), [8, 27, 64], 1e-12);
    assertApproxDeepEqual(pow(vPow, 3), jStat.pow(vPow, 3), 1e-12);
    assertApproxDeepEqual(pow(deepFreeze([[2, 3]]), 2), [4, 9], 1e-12);
    assertApproxDeepEqual(
      pow(mPow, 0),
      [
        [1, 1],
        [1, 1],
      ],
      1e-12
    );
    assertApproxDeepEqual(pow([2, 4, 8], -1), [0.5, 0.25, 0.125], 1e-12);
    assertApproxDeepEqual(
      pow(mPow, 0.5),
      [
        [1, 2],
        [3, 4],
      ],
      1e-12
    );
    assertApproxDeepEqual(pow([-4, 4], 0.5), [NaN, 2], 0);
    assert.deepEqual(pow([], 2), []);

    const vExp = deepFreeze([0, 1, -1]);
    const mExp = deepFreeze([
      [-1, 0],
      [1, 2],
    ]);
    assertApproxDeepEqual(exp(vExp), [1, Math.E, Math.exp(-1)], 1e-12);
    assertApproxDeepEqual(exp(vExp), jStat.exp(vExp), 1e-12);
    assertApproxDeepEqual(exp(mExp), jStat.exp(mExp), 1e-12);
    assertApproxDeepEqual(exp(deepFreeze([[0, 1]])), [1, Math.E], 1e-12);
    assertApproxDeepEqual(exp([-Infinity, 0, Infinity, NaN]), [0, 1, Infinity, NaN], 0);
    assert.deepEqual(exp([]), []);

    const vLog = deepFreeze([1, Math.E, Math.exp(2)]);
    const mLog = deepFreeze([
      [1, Math.E],
      [Math.exp(5), Math.exp(10)],
    ]);
    assertApproxDeepEqual(log(vLog), [0, 1, 2], 1e-12);
    assertApproxDeepEqual(log(vLog), jStat.log(vLog), 1e-12);
    assertApproxDeepEqual(log(mLog), jStat.log(mLog), 1e-12);
    assertApproxDeepEqual(log(deepFreeze([[1, Math.E]])), [0, 1], 1e-12);
    assertApproxDeepEqual(log([0, -1, Infinity, NaN]), [-Infinity, NaN, Infinity, NaN], 0);
    assert.deepEqual(log([]), []);

    const vAbs = deepFreeze([-3, -0, 0, 2.5, -Infinity, NaN]);
    const mAbs = deepFreeze([
      [-1, 2],
      [0, -10],
    ]);
    const absVecRes = abs(vAbs);
    assertApproxDeepEqual(absVecRes, [3, 0, 0, 2.5, Infinity, NaN], 0);
    assert.equal(Object.is(absVecRes[1], 0), true, 'abs(-0) must produce +0');
    assert.deepEqual(abs(mAbs), [
      [1, 2],
      [0, 10],
    ]);
    assert.deepEqual(abs(mAbs), jStat.abs(mAbs));
    assert.deepEqual(abs(deepFreeze([[-2, 3]])), [2, 3]);
    assert.deepEqual(abs([]), []);
  });
});

describe('norm and angle', () => {
  test('norm computes p-norms across default/NaN/explicit p, matrix first-row, zero, empty, and NaN without mutating inputs', () => {
    const v = deepFreeze([-3, 4]);
    const mat = deepFreeze([
      [3, 4],
      [1, 2],
    ]);

    assertApproxEqual(norm(deepFreeze([3, 4])), 5, 1e-12);
    assertApproxEqual(norm(v), 5, 1e-12);
    assertApproxEqual(norm(v, undefined), 5, 1e-12);
    assertApproxEqual(norm(v, NaN), 5, 1e-12);
    assertApproxEqual(norm(v, 1), 7, 1e-12);
    assertApproxEqual(norm(v, 1), jStat.norm(v, 1), 1e-12);
    assertApproxEqual(norm(deepFreeze([1, 2, 3]), 1), 6, 1e-12);
    assertApproxEqual(norm(deepFreeze([1, -2, 3]), 3), Math.cbrt(36), 1e-12);
    assertApproxEqual(norm(deepFreeze([1, -2, 3]), 3), jStat.norm([1, -2, 3], 3), 1e-12);
    assertApproxEqual(norm(deepFreeze([1, 2]), 4), Math.pow(17, 0.25), 1e-12);
    assertApproxEqual(norm(deepFreeze([1, 4]), 0.5), 9, 1e-12);
    assert.equal(norm(deepFreeze([0, 0, 0]), 2), 0);

    assertApproxEqual(norm(mat), 5, 1e-12);
    assertApproxEqual(norm(mat), jStat.norm(mat), 1e-12);
    assertApproxEqual(norm(mat, 1), 7, 1e-12);
    assert.equal(norm([]), 0);
    assert.equal(norm([[]]), 0);
    assert.equal(Number.isNaN(norm([3, NaN])), true);
    assert.equal(norm(deepFreeze([-3 * 2 ** 600, 4 * 2 ** 600])), 5 * 2 ** 600);
    assert.equal(norm(deepFreeze([3 * 2 ** -600, 4 * 2 ** -600]), 2), 5 * 2 ** -600);
    assert.equal(norm(deepFreeze([0, 0])), 0);
    assert.equal(norm(deepFreeze([1, -Infinity])), Infinity);
    assert.equal(Number.isNaN(norm(deepFreeze([Infinity, NaN]))), true);
    assert.equal(Number.isNaN(norm(deepFreeze([NaN, Infinity]))), true);
  });

  test('angle computes standard angles, clamps finite cosine round-off, handles matrix first-row, and preserves NaN without mutating inputs', () => {
    const a = deepFreeze([0, 1]);
    const b = deepFreeze([2, 2]);
    assertApproxEqual(angle(a, b), Math.PI / 4, 1e-12);
    assertApproxEqual(angle(a, b), jStat.angle(a, b), 1e-12);
    assertApproxEqual(angle(deepFreeze([[0, 1]]), deepFreeze([[2, 2]])), Math.PI / 4, 1e-12);
    assertApproxEqual(angle(deepFreeze([1, 1, 0]), deepFreeze([1, 0, 1])), Math.PI / 3, 1e-12);
    assertApproxEqual(angle(deepFreeze([1, 2]), deepFreeze([-2, 1])), Math.PI / 2, 1e-12);
    assertApproxEqual(angle(deepFreeze([1, 0, 0]), deepFreeze([0, 1, 0])), Math.PI / 2, 1e-12);
    assertApproxEqual(angle(deepFreeze([3, 4]), deepFreeze([6, 8])), 0, 1e-12);
    assertApproxEqual(angle(deepFreeze([1, 1]), deepFreeze([2, 2])), 0, 1e-7);
    assert.equal(angle(deepFreeze([1, 1]), deepFreeze([2, 2])), jStat.angle([1, 1], [2, 2]));
    assertApproxEqual(angle(deepFreeze([3, 4]), deepFreeze([-6, -8])), Math.PI, 1e-12);

    assertApproxEqual(angle(deepFreeze([7, 11, 13]), deepFreeze([7, 11, 13])), 0, 1e-7);
    assertApproxEqual(angle(deepFreeze([7, 11, 13]), deepFreeze([-7, -11, -13])), Math.PI, 1e-7);
    assert.equal(angle(deepFreeze([1, 1, 1]), deepFreeze([1, 1, 1])), 0);
    assert.equal(angle(deepFreeze([1, 1, 1]), deepFreeze([-1, -1, -1])), Math.PI);

    assertApproxEqual(
      angle(
        deepFreeze([
          [0, 1],
          [10, 20],
        ]),
        deepFreeze([
          [2, 2],
          [30, 40],
        ])
      ),
      Math.PI / 4,
      1e-12
    );
    assert.equal(angle(deepFreeze([[3], [4]]), deepFreeze([[6], [8]])), 0);

    assert.equal(Number.isNaN(angle(deepFreeze([0, 0]), deepFreeze([1, 2]))), true);
    assert.equal(Number.isNaN(angle(deepFreeze([0, 0]), deepFreeze([0, 0]))), true);
    assert.equal(Number.isNaN(angle([], [])), true);
    assert.equal(angle(deepFreeze([1e-200, 0]), deepFreeze([1e100, 0])), 0);
    assert.equal(Number.isNaN(angle(deepFreeze([1e300, 0]), deepFreeze([1e300, 0]))), true);
    assert.equal(Number.isNaN(angle(deepFreeze([Infinity, 0]), deepFreeze([1, 0]))), true);
    assert.equal(Number.isNaN(angle(deepFreeze([NaN, 1]), deepFreeze([1, 0]))), true);
    assert.equal(Number.isNaN(angle(deepFreeze([1, 2, 3]), deepFreeze([4, 5]))), true);
    assert.equal(Number.isNaN(angle(deepFreeze([1]), deepFreeze([1, 1]))), true);
    assert.equal(
      Number.isNaN(
        angle(
          deepFreeze([
            [1, 2],
            [3, 4],
          ]),
          deepFreeze([
            [5, 6, 7],
            [8, 9, 10],
          ])
        )
      ),
      true
    );
  });
});
