import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { after, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import * as solversModule from '../../src/core/linalg/solvers.ts';
import { PCA, SOR, gauss_jacobi, gauss_seidel, jacobi } from '../../src/core/linalg/solvers.ts';

const require = createRequire(import.meta.url);
const jStat = require('../fixtures/jstat-1.9.6.js');
const { assertApproxEqual, assertApproxDeepEqual } = require('../helpers.js');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..', '..');
const CORE_DIR = path.join(ROOT_DIR, 'src', 'core');
const MODULE_PATH = path.join(CORE_DIR, 'linalg', 'solvers.ts');

const EXPECTED_EXPORTS = ['PCA', 'SOR', 'gauss_jacobi', 'gauss_seidel', 'jacobi'];

const EXPECTED_ARITIES = {
  gauss_jacobi: 4,
  gauss_seidel: 4,
  SOR: 5,
  jacobi: 1,
  PCA: 1,
};

const ALLOWED_IMPORTS = new Set([
  '../types.ts',
  '../matrix/create.ts',
  '../matrix/transform.ts',
  '../vector/aggregate.ts',
  './decomposition.ts',
  './arithmetic.ts',
]);

const FORBIDDEN_LEAKED_HELPERS = [
  'isMatrixValue',
  'asMatrix',
  'normalizeZero',
  'setCell',
  'scalarDot',
  'matAdd',
  'matMul',
  'matScale',
  'hasEmptySolverInput',
  'splitLdu',
  'euclideanDiffNorm',
  'iterateLinearSystem',
  'findMaxOffDiagonal',
  'applyJacobiRotation',
  'compareEigenPairsDesc',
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

function matMul(a, b) {
  const rows = a.length;
  const inner = a[0].length;
  const cols = b[0].length;
  const out = [];
  for (let i = 0; i < rows; i += 1) {
    const row = [];
    for (let j = 0; j < cols; j += 1) {
      let acc = 0;
      for (let k = 0; k < inner; k += 1) {
        acc += a[i][k] * b[k][j];
      }
      row.push(acc);
    }
    out.push(row);
  }
  return out;
}

function transposeMat(a) {
  const rows = a.length;
  const cols = a[0].length;
  const out = [];
  for (let j = 0; j < cols; j += 1) {
    const row = [];
    for (let i = 0; i < rows; i += 1) {
      row.push(a[i][j]);
    }
    out.push(row);
  }
  return out;
}

function identityMat(n) {
  return Array.from({ length: n }, (_, r) =>
    Array.from({ length: n }, (__, c) => (r === c ? 1 : 0))
  );
}

function traceOf(mat) {
  let acc = 0;
  for (let i = 0; i < mat.length; i += 1) {
    acc += mat[i][i];
  }
  return acc;
}

function residualNorm2(a, x, b) {
  const ax = matMul(a, x);
  let sumSq = 0;
  for (let i = 0; i < b.length; i += 1) {
    for (let j = 0; j < b[i].length; j += 1) {
      const diff = ax[i][j] - b[i][j];
      sumSq += diff * diff;
    }
  }
  return Math.sqrt(sumSq);
}

function rowMean(vec) {
  let acc = 0;
  for (let i = 0; i < vec.length; i += 1) {
    acc += vec[i];
  }
  return acc / vec.length;
}

function sampleCovariance(u, v) {
  const mu = rowMean(u);
  const mv = rowMean(v);
  let acc = 0;
  for (let i = 0; i < u.length; i += 1) {
    acc += (u[i] - mu) * (v[i] - mv);
  }
  return acc / (u.length - 1);
}

function sampleVariance(u) {
  return sampleCovariance(u, u);
}

function assertEigenDecomposition(a, eigenvectors, eigenvalues, tol) {
  const n = a.length;
  assert.equal(eigenvectors.length, n);
  assert.equal(eigenvalues.length, n);

  for (let k = 0; k < n; k += 1) {
    const colVec = eigenvectors.map((row) => [row[k]]);
    const av = matMul(a, colVec);
    for (let i = 0; i < n; i += 1) {
      assertApproxEqual(
        av[i][0],
        eigenvalues[k] * colVec[i][0],
        tol,
        `A*v = lambda*v for eigenpair ${k}, row ${i}`
      );
    }
  }

  const vtv = matMul(transposeMat(eigenvectors), eigenvectors);
  assertApproxDeepEqual(vtv, identityMat(n), tol, 'orthonormal V^T * V = I');

  const eigSum = eigenvalues.reduce((acc, v) => acc + v, 0);
  assertApproxEqual(eigSum, traceOf(a), tol, 'trace preservation');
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
  const virtualFile = path.join(ROOT_DIR, 'src', 'core', 'linalg', '__solvers_probe__.ts');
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

describe('src/core/linalg/solvers.ts surface, AST, and TypeScript contracts', () => {
  test('exports exactly 5 functions with 1.x-matching arities and zero leaked helpers', () => {
    const actualExports = Object.keys(solversModule).sort();
    assert.deepEqual(actualExports, EXPECTED_EXPORTS);

    for (const name of actualExports) {
      assert.equal(typeof solversModule[name], 'function', `${name} must be a function`);
      assert.equal(
        solversModule[name].length,
        EXPECTED_ARITIES[name],
        `${name} must have arity ${EXPECTED_ARITIES[name]}`
      );
      assert.equal(
        solversModule[name].length,
        jStat[name].length,
        `${name} arity must match frozen dist/jstat.js`
      );
    }

    for (const helper of FORBIDDEN_LEAKED_HELPERS) {
      assert.equal(
        Object.hasOwn(solversModule, helper),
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
    const seenImports = [];

    function visit(node) {
      if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
        if (node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) {
          const spec = node.moduleSpecifier.text;
          seenImports.push(spec);
          assert.equal(spec.startsWith('.'), true, `import must be relative: ${spec}`);
          assert.equal(spec.endsWith('.ts'), true, `import must use .ts extension: ${spec}`);
          assert.equal(spec.startsWith('node:'), false, `must not import node built-ins: ${spec}`);
          assert.equal(spec.includes('facade'), false, `must not import facade: ${spec}`);
          assert.equal(
            ALLOWED_IMPORTS.has(spec),
            true,
            `import must be in allowed pure-leaf set: ${spec}`
          );
          const resolved = path.resolve(path.dirname(MODULE_PATH), spec);
          assert.equal(
            resolved.startsWith(CORE_DIR + path.sep),
            true,
            `import must stay inside src/core/: ${spec}`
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
        assert.ok(
          node.parameters.length <= 5,
          `function ${node.name?.text ?? '<anon>'} exceeded 5 params (${node.parameters.length})`
        );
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
    assert.equal(seenImports.length, ALLOWED_IMPORTS.size);
    assert.ok(functionCount <= 30, `expected <= 30 functions, got ${functionCount}`);
    for (const { receiver, callText } of memberCallReceivers) {
      assert.equal(
        mutableIdentifiers.has(receiver),
        false,
        `member call '${callText}' must not share receiver identifier '${receiver}' with mutable binding`
      );
    }
  });

  test('verifies exact TypeScript signatures and invalid-argument rejection via virtual caller', () => {
    const callerSource = `
import type { Matrix, ReadonlyMatrix, Vector } from '../types.ts';
import { PCA, SOR, gauss_jacobi, gauss_seidel, jacobi } from './solvers.ts';

type Exact<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : never;

function expectType<T extends true>(_ok: T): void {
  void _ok;
}

export function verifySolverTypes(
  a: ReadonlyMatrix,
  b: ReadonlyMatrix,
  x: ReadonlyMatrix
): void {
  const gj = gauss_jacobi(a, b, x, 1e-12);
  const gs = gauss_seidel(a, b, x, 1e-12);
  const sor = SOR(a, b, x, 1e-12, 1.1);
  const eig = jacobi(a);
  const pca = PCA(a);

  expectType<Exact<typeof gj, Matrix>>(true);
  expectType<Exact<typeof gs, Matrix>>(true);
  expectType<Exact<typeof sor, Matrix>>(true);
  expectType<Exact<typeof eig, [Matrix, Vector]>>(true);
  expectType<Exact<typeof pca, [Matrix, Vector, Matrix, Matrix]>>(true);

  // @ts-expect-error gauss_jacobi rejects 1D vector input
  gauss_jacobi([1, 2], b, x, 1e-12);
  // @ts-expect-error SOR requires relaxation factor w
  SOR(a, b, x, 1e-12);
  // @ts-expect-error jacobi rejects scalar input
  jacobi(42);
  // @ts-expect-error PCA rejects 1D vector input
  PCA([1, 2, 3]);
}
`;
    const diagnostics = typecheckVirtualCaller(callerSource);
    assert.equal(diagnostics.length, 0, formatDiagnostics(diagnostics));
  });

  test('never invokes Math.random across all 5 exported functions', () => {
    const prev = Math.random;
    Math.random = () => {
      throw new Error('Math.random must not be called by pure core solvers');
    };
    try {
      const a = [
        [4, -1],
        [-1, 4],
      ];
      const b = [[3], [3]];
      const x0 = [[0], [0]];
      assert.equal(gauss_jacobi(a, b, x0, 1e-10).length, 2);
      assert.equal(gauss_seidel(a, b, x0, 1e-10).length, 2);
      assert.equal(SOR(a, b, x0, 1e-10, 1.1).length, 2);
      assert.equal(jacobi(a)[1].length, 2);
      const pcaInput = [
        [1, 3, 5],
        [2, 4, 7],
      ];
      assert.equal(PCA(pcaInput)[1].length, 2);
    } finally {
      Math.random = prev;
    }
  });
});

describe('iterative linear solvers: gauss_jacobi, gauss_seidel, SOR', () => {
  // Coupled strictly diagonally dominant 3x3 system with exact solution [1, -2, 3]^T.
  const A = [
    [4, -1, 1],
    [2, 6, -1],
    [-1, 1, 5],
  ];
  const b = [[9], [-13], [12]];
  const x0 = [[0], [0], [0]];
  const expected = [[1], [-2], [3]];

  test('solves coupled diagonally dominant 3x3 system with residual <= 1e-9', () => {
    const gj = gauss_jacobi(A, b, x0, 1e-12);
    const gs = gauss_seidel(A, b, x0, 1e-12);
    const sor = SOR(A, b, x0, 1e-12, 1.1);

    for (const [label, sol, oracle] of [
      ['gauss_jacobi', gj, jStat.gauss_jacobi(A, b, x0, 1e-12)],
      ['gauss_seidel', gs, jStat.gauss_seidel(A, b, x0, 1e-12)],
      ['SOR', sor, jStat.SOR(A, b, x0, 1e-12, 1.1)],
    ]) {
      assertApproxDeepEqual(sol, expected, 1e-9, `${label} solution`);
      assert.ok(residualNorm2(A, sol, b) <= 1e-9, `${label} residual exceeded 1e-9`);
      assertApproxDeepEqual(sol, oracle, 1e-9, `${label} parity with dist/jstat.js`);
    }
  });

  test('fixes 1.x first-row-only stopping defect when row 0 is already converged', () => {
    const mat = [
      [4, 0, 0],
      [0, 4, -1],
      [0, -1, 4],
    ];
    const rhs = [[4], [3], [3]];
    const init = [[1], [0], [0]];
    const exact = [[1], [1], [1]];

    const gj = gauss_jacobi(mat, rhs, init, 1e-12);
    const gs = gauss_seidel(mat, rhs, init, 1e-12);
    const sor = SOR(mat, rhs, init, 1e-12, 1.1);

    for (const [label, sol] of [
      ['gauss_jacobi', gj],
      ['gauss_seidel', gs],
      ['SOR', sor],
    ]) {
      assertApproxDeepEqual(sol, exact, 1e-9, `v2 ${label} must converge on all rows`);
      assert.ok(residualNorm2(mat, sol, rhs) <= 1e-9, `v2 ${label} residual exceeded 1e-9`);
    }

    // Contrast directly against frozen 1.x oracle exiting after 1 step per solver.
    const oracleGj = jStat.gauss_jacobi(mat, rhs, init, 1e-12);
    const oracleGs = jStat.gauss_seidel(mat, rhs, init, 1e-12);
    const oracleSor = jStat.SOR(mat, rhs, init, 1e-12, 1.1);

    assertApproxDeepEqual(oracleGj, [[1], [0.75], [0.75]], 1e-12, '1.x gauss_jacobi early exit');
    assertApproxDeepEqual(oracleGs, [[1], [0.75], [0.9375]], 1e-12, '1.x gauss_seidel early exit');
    assertApproxDeepEqual(oracleSor, [[1], [0.825], [1.051875]], 1e-12, '1.x SOR early exit');
    assert.ok(residualNorm2(mat, oracleGj, rhs) > 0.1);
    assert.ok(residualNorm2(mat, oracleGs, rhs) > 0.1);
    assert.ok(residualNorm2(mat, oracleSor, rhs) > 0.1);
  });

  test('SOR handles under/over-relaxation, w=1 equivalence, and w=0 copy', () => {
    const gs = gauss_seidel(A, b, x0, 1e-12);
    const sor1 = SOR(A, b, x0, 1e-12, 1.0);
    assertApproxDeepEqual(sor1, gs, 1e-14, 'SOR(w=1) must match gauss_seidel');

    for (const w of [0.7, 1.1, 1.2]) {
      const sol = SOR(A, b, x0, 1e-12, w);
      assertApproxDeepEqual(sol, expected, 1e-9, `SOR at w=${w}`);
      assert.ok(residualNorm2(A, sol, b) <= 1e-9, `SOR residual at w=${w}`);
    }

    const customX0 = [[5], [-3], [2]];
    const sorZero = SOR(A, b, customX0, 1e-12, 0);
    assert.deepEqual(sorZero, customX0);
    assert.notStrictEqual(sorZero, customX0);
    for (let i = 0; i < customX0.length; i += 1) {
      assert.notStrictEqual(sorZero[i], customX0[i]);
    }

    // Exact w=0 preserves x without 1/49 rounding drift or zero-diagonal NaN inversion.
    const driftX = [[1e6]];
    const sorZeroDrift = SOR([[49]], [[2]], driftX, 1e-12, 0);
    assert.deepEqual(sorZeroDrift, [[1e6]]);
    assert.notStrictEqual(sorZeroDrift, driftX);
    assert.notStrictEqual(sorZeroDrift[0], driftX[0]);

    const singZeroX = [[2], [3]];
    const sorZeroSing = SOR(
      [
        [0, 1],
        [1, 0],
      ],
      [[1], [1]],
      singZeroX,
      1e-12,
      0
    );
    assert.deepEqual(sorZeroSing, [[2], [3]]);
    assert.notStrictEqual(sorZeroSing, singZeroX);
    assert.notStrictEqual(sorZeroSing[0], singZeroX[0]);
    assert.notStrictEqual(sorZeroSing[1], singZeroX[1]);
  });

  test('handles 1x1, multi-column RHS, exact guess, empty, and r boundaries', () => {
    assertApproxDeepEqual(gauss_jacobi([[4]], [[8]], [[0]], 1e-12), [[2]], 1e-12);
    assertApproxDeepEqual(gauss_seidel([[4]], [[8]], [[0]], 1e-12), [[2]], 1e-12);
    assertApproxDeepEqual(SOR([[4]], [[8]], [[0]], 1e-12, 1.1), [[2]], 1e-12);

    // Multi-column 3x2 RHS: column 0 solves to [1, -2, 3]^T, column 1 solves to [2, 1, -1]^T.
    const bMulti = [
      [9, 6],
      [-13, 11],
      [12, -6],
    ];
    const x0Multi = [
      [0, 0],
      [0, 0],
      [0, 0],
    ];
    const expectedMulti = [
      [1, 2],
      [-2, 1],
      [3, -1],
    ];
    for (const sol of [
      gauss_jacobi(A, bMulti, x0Multi, 1e-12),
      gauss_seidel(A, bMulti, x0Multi, 1e-12),
      SOR(A, bMulti, x0Multi, 1e-12, 1.05),
    ]) {
      assertApproxDeepEqual(sol, expectedMulti, 1e-9);
      assert.ok(residualNorm2(A, sol, bMulti) <= 1e-9);
    }

    // Already-exact initial guess returns a fresh unaliased Matrix.
    const exactCopy = [[1], [-2], [3]];
    const fromExact = gauss_jacobi(A, b, exactCopy, 1e-12);
    assertApproxDeepEqual(fromExact, expected, 1e-12);
    assert.notStrictEqual(fromExact, exactCopy);
    assert.notStrictEqual(fromExact[0], exactCopy[0]);

    // Empty and zero-column inputs return [] (independently testing b[0] and x[0] guards).
    assert.deepEqual(gauss_jacobi([], [], [], 1e-12), []);
    assert.deepEqual(gauss_seidel([[]], [[]], [[]], 1e-12), []);
    assert.deepEqual(SOR(A, [], x0, 1e-12, 1.1), []);
    assert.deepEqual(SOR(A, b, [], 1e-12, 1.1), []);
    assert.deepEqual(gauss_jacobi(A, [[], [], []], x0, 1e-12), []);
    assert.deepEqual(gauss_seidel(A, b, [[], [], []], 1e-12), []);
    assert.deepEqual(SOR(A, [[], [], []], x0, 1e-12, 1.1), []);
    assert.deepEqual(SOR(A, b, [[], [], []], 1e-12, 1.1), []);

    // All RHS columns contribute jointly to the Euclidean stopping norm:
    // column 0 is stationary, column 1 steps by [1, 1] (norm sqrt(2) > 1.2) -> next step [1.5, 1.5].
    const multiColNormSol = gauss_jacobi(
      [
        [1, -0.5],
        [-0.5, 1],
      ],
      [
        [0, 1],
        [0, 1],
      ],
      [
        [0, 0],
        [0, 0],
      ],
      1.2
    );
    assertApproxDeepEqual(
      multiColNormSol,
      [
        [0, 1.5],
        [0, 1.5],
      ],
      1e-12
    );

    // r = 0 converges cleanly to fixed point; r = NaN exits after exact 1st Jacobi iterate.
    const zeroTolSol = gauss_seidel(A, b, x0, 0);
    assertApproxDeepEqual(zeroTolSol, expected, 1e-12);
    const nanTolSol = gauss_jacobi(A, b, x0, NaN);
    assertApproxDeepEqual(nanTolSol, [[2.25], [-13 / 6], [2.4]], 1e-15);

    // Mismatched x0 dimensions terminate cleanly after 1 step without throwing.
    const mismatched = gauss_jacobi(A, b, [[0], [0]], 1e-12);
    assert.equal(mismatched.length, 3);
  });

  test('terminates safely on divergent/oscillatory/singular inputs and deepFreeze', () => {
    // Divergent overflow system.
    const divA = [
      [1, 10],
      [10, 1],
    ];
    const divRes = gauss_jacobi(divA, [[1], [1]], [[0], [0]], 1e-12);
    assert.equal(divRes.length, 2);

    // Bounded oscillatory system (hits MAX_SOLVER_ITERATIONS safely).
    const oscA = [
      [1, 1],
      [1, 1],
    ];
    const oscRes = gauss_jacobi(oscA, [[0], [0]], [[1], [0]], 1e-12);
    assert.equal(oscRes.length, 2);
    assert.ok(Number.isFinite(oscRes[0][0]) && Number.isFinite(oscRes[1][0]));

    // Singular zero-diagonal system terminates cleanly without throwing or hanging.
    const singA = [
      [0, 1],
      [1, 0],
    ];
    for (const sol of [
      gauss_jacobi(singA, [[1], [1]], [[0], [0]], 1e-12),
      gauss_seidel(singA, [[1], [1]], [[0], [0]], 1e-12),
      SOR(singA, [[1], [1]], [[0], [0]], 1e-12, 1.1),
    ]) {
      assert.equal(sol.length, 2);
    }

    // Immutability check with deepFreeze.
    const frozenA = deepFreeze(A.map((row) => row.slice()));
    const frozenB = deepFreeze(b.map((row) => row.slice()));
    const frozenX = deepFreeze(x0.map((row) => row.slice()));
    assertApproxDeepEqual(gauss_jacobi(frozenA, frozenB, frozenX, 1e-12), expected, 1e-9);
    assertApproxDeepEqual(gauss_seidel(frozenA, frozenB, frozenX, 1e-12), expected, 1e-9);
    assertApproxDeepEqual(SOR(frozenA, frozenB, frozenX, 1e-12, 1.1), expected, 1e-9);
  });
});

describe('jacobi symmetric eigensolver', () => {
  test('handles empty, 1x1, and already-diagonal matrices without unnecessary rotations', () => {
    assert.deepEqual(jacobi([]), [[], []]);
    assert.deepEqual(jacobi([[]]), [[], []]);
    assert.deepEqual(jacobi([[7]]), [[[1]], [7]]);

    const [negZeroVec, negZeroVal] = jacobi([[-0]]);
    assert.deepEqual(negZeroVec, [[1]]);
    assert.equal(Object.is(negZeroVal[0], 0), true);

    const [diagVecs, diagVals] = jacobi([
      [3, 0],
      [0, 5],
    ]);
    assert.deepEqual(diagVecs, identityMat(2));
    assert.deepEqual(diagVals, [3, 5]);

    const [scalarVecs, scalarVals] = jacobi([
      [3, 0],
      [0, 3],
    ]);
    assert.deepEqual(scalarVecs, identityMat(2));
    assert.deepEqual(scalarVals, [3, 3]);

    const [subTolVecs, subTolVals] = jacobi([
      [3, 1e-14],
      [1e-14, 5],
    ]);
    assert.deepEqual(subTolVecs, identityMat(2));
    assert.deepEqual(subTolVals, [3, 5]);
  });

  test('computes full-precision eigenpairs for 2x2, 3x3, and 4x4 matrices', () => {
    const a2 = [
      [5, 2],
      [2, 2],
    ];
    const [v2, d2] = jacobi(a2);
    assertApproxDeepEqual(
      d2.slice().sort((x, y) => x - y),
      [1, 6],
      1e-10
    );
    assertEigenDecomposition(a2, v2, d2, 1e-10);

    // 3x3 with negative a[0][1] and row-0/col-0 coupling (exposes 1.x missed row-0/col-0 defect).
    const a3 = [
      [4, -1, 0],
      [-1, 4, 0.2],
      [0, 0.2, 4],
    ];
    const [v3, d3] = jacobi(a3);
    const exact3 = [4 - Math.sqrt(1.04), 4, 4 + Math.sqrt(1.04)];
    assertApproxDeepEqual(
      d3.slice().sort((x, y) => x - y),
      exact3,
      1e-10
    );
    assertEigenDecomposition(a3, v3, d3, 1e-10);

    // Verify frozen 1.x oracle suffers significant error on this same 3x3 matrix.
    const [, oracleD3] = jStat.jacobi(a3);
    const sortedOracleD3 = oracleD3.slice().sort((x, y) => x - y);
    const maxOracleErr3 = Math.max(
      ...sortedOracleD3.map((val, idx) => Math.abs(val - exact3[idx]))
    );
    assert.ok(maxOracleErr3 > 1e-2, `expected 1.x error > 1e-2, got ${maxOracleErr3}`);

    // 4x4 symmetric matrix from legacy suite (v2 achieves <= 1e-10 vs 1.x ~1e-3).
    const a4 = [
      [4, 1, -2, 2],
      [1, 2, 0, 1],
      [-2, 0, 3, -2],
      [2, 1, -2, -1],
    ];
    const [v4, d4] = jacobi(a4);
    assertEigenDecomposition(a4, v4, d4, 1e-10);
  });

  test('handles degenerate, negative-definite, 6x6, large tau, non-finite, frozen', () => {
    // Degenerate eigenvalues: [1, 1, 4].
    const degen = [
      [2, 1, 1],
      [1, 2, 1],
      [1, 1, 2],
    ];
    const [vDeg, dDeg] = jacobi(degen);
    assertApproxDeepEqual(
      dDeg.slice().sort((x, y) => x - y),
      [1, 1, 4],
      1e-10
    );
    assertEigenDecomposition(degen, vDeg, dDeg, 1e-10);

    // Negative-definite tridiagonal matrix: [-4 - sqrt(2), -4, -4 + sqrt(2)].
    const negDef = [
      [-4, 1, 0],
      [1, -4, 1],
      [0, 1, -4],
    ];
    const [vNeg, dNeg] = jacobi(negDef);
    const expectedNeg = [-4 - Math.SQRT2, -4, -4 + Math.SQRT2];
    assertApproxDeepEqual(
      dNeg.slice().sort((x, y) => x - y),
      expectedNeg,
      1e-10
    );
    assertEigenDecomposition(negDef, vNeg, dNeg, 1e-10);

    // Larger 6x6 dense symmetric matrix.
    const a6 = [
      [6, 1, -1, 2, 0, 1],
      [1, 5, 2, -1, 1, 0],
      [-1, 2, 4, 1, -2, 1],
      [2, -1, 1, 7, 1, -1],
      [0, 1, -2, 1, 3, 2],
      [1, 0, 1, -1, 2, 5],
    ];
    const [v6, d6] = jacobi(a6);
    assertEigenDecomposition(a6, v6, d6, 1e-10);

    // Huge diagonal separation exercising |tau| > 1e154 branch without overflow.
    const [vBig, dBig] = jacobi([
      [1e200, 1],
      [1, -1e200],
    ]);
    assert.equal(Number.isFinite(dBig[0]) && Number.isFinite(dBig[1]), true);
    assertApproxDeepEqual(matMul(transposeMat(vBig), vBig), identityMat(2), 1e-12);

    // Non-finite inputs terminate cleanly without hanging.
    const [, nanOffD] = jacobi([
      [1, NaN],
      [NaN, 2],
    ]);
    assert.equal(nanOffD.length, 2);

    const [, nanDiagD] = jacobi([
      [NaN, 1],
      [1, 2],
    ]);
    assert.equal(Number.isNaN(nanDiagD[0]), true);

    // NaN elsewhere must stop before rotating an independent finite off-diagonal block.
    const [nanBlockVecs, nanBlockVals] = jacobi([
      [4, 1, 0],
      [1, 3, 0],
      [0, 0, NaN],
    ]);
    assert.deepEqual(nanBlockVecs, identityMat(3));
    assert.equal(nanBlockVals.length, 3);
    assert.equal(nanBlockVals[0], 4);
    assert.equal(nanBlockVals[1], 3);
    assert.equal(Number.isNaN(nanBlockVals[2]), true);

    const [, infD] = jacobi([
      [1, Infinity],
      [Infinity, 2],
    ]);
    assert.equal(infD.length, 2);

    const [, infDiagD] = jacobi([
      [Infinity, 1],
      [1, 2],
    ]);
    assert.equal(infDiagD[0], Infinity);

    // Immutability check with deepFreeze.
    const frozen = deepFreeze(a6.map((row) => row.slice()));
    const [vFrozen, dFrozen] = jacobi(frozen);
    assertEigenDecomposition(frozen, vFrozen, dFrozen, 1e-10);
  });
});

describe('PCA principal component analysis', () => {
  test('matches analytic PCA invariants, immutability, and 1.x parity on 2x5 data', () => {
    const X = [
      [1, 3, 5, 7, 9],
      [2, 1, 4, 7, 6],
    ];
    const disc = Math.sqrt(208.25);
    const exactD = [(16.5 + disc) / 2, (16.5 - disc) / 2];

    const [outX, D, Vt, Y] = PCA(X);

    assert.deepEqual(outX, X);
    assert.notStrictEqual(outX, X, 'PCA must return an independent copy of X');
    assert.notStrictEqual(outX[0], X[0], 'PCA must deep-copy rows of X');

    assert.equal(D.length, 2);
    assert.ok(D[0] >= D[1], 'eigenvalues must be sorted descending');
    assertApproxDeepEqual(D, exactD, 1e-10);

    assertApproxDeepEqual(matMul(Vt, transposeMat(Vt)), identityMat(2), 1e-10);

    const inputTotalVar = sampleVariance(X[0]) + sampleVariance(X[1]);
    assertApproxEqual(D[0] + D[1], inputTotalVar, 1e-10, 'total variance preserved in D');

    assert.equal(Y.length, 2);
    assert.equal(Y[0].length, 5);
    assert.equal(Y[1].length, 5);
    assertApproxEqual(rowMean(Y[0]), 0, 1e-10);
    assertApproxEqual(rowMean(Y[1]), 0, 1e-10);
    const scoreVars = [sampleVariance(Y[0]), sampleVariance(Y[1])];
    assertApproxDeepEqual(scoreVars, D, 1e-10, 'projected score variances match D');
    assertApproxEqual(scoreVars[0] + scoreVars[1], inputTotalVar, 1e-10);
    assertApproxEqual(sampleCovariance(Y[0], Y[1]), 0, 1e-10, 'scores are uncorrelated');

    const centered = X.map((row) => {
      const m = rowMean(row);
      return row.map((v) => v - m);
    });
    assertApproxDeepEqual(matMul(transposeMat(Vt), Y), centered, 1e-10, 'Vt^T * Y = B');

    // Parity with frozen dist/jstat.js on eigenvalues and centered reconstruction.
    const [, oracleD, oracleVt, oracleY] = jStat.PCA(X);
    assertApproxDeepEqual(D, oracleD, 1e-10);
    assertApproxDeepEqual(matMul(transposeMat(oracleVt), oracleY), centered, 1e-10);
  });

  test('supports 1x5 single-feature fix and 1x1, 0x0, 2x0 edge shapes', () => {
    const x1x5 = [[1, 3, 5, 7, 9]];
    assert.throws(() => jStat.PCA(x1x5), TypeError, '1.x PCA throws on 1x5 input');

    const [outX, D, Vt, Y] = PCA(x1x5);
    assert.deepEqual(outX, x1x5);
    assert.notStrictEqual(outX, x1x5);
    assert.notStrictEqual(outX[0], x1x5[0]);
    assertApproxDeepEqual(D, [10], 1e-12);
    assert.deepEqual(Vt, [[1]]);
    assertApproxDeepEqual(Y, [[-4, -2, 0, 2, 4]], 1e-12);

    // 1x1 (n = 1 -> sample variance 0 / 0 = NaN, scores [[0]]).
    const x1x1 = [[42]];
    const [out1, d1, vt1, y1] = PCA(x1x1);
    assert.deepEqual(out1, [[42]]);
    assert.notStrictEqual(out1, x1x1);
    assert.equal(d1.length, 1);
    assert.equal(Number.isNaN(d1[0]), true);
    assert.deepEqual(vt1, [[1]]);
    assert.deepEqual(y1, [[0]]);

    // 0x0 empty input.
    assert.deepEqual(PCA([]), [[], [], [], []]);

    // 2x0 (m > 0, n = 0) returns deep copy of X and empty PCA outputs.
    const x2x0 = [[], []];
    const [out2x0, d2x0, vt2x0, y2x0] = PCA(x2x0);
    assert.deepEqual(out2x0, [[], []]);
    assert.notStrictEqual(out2x0, x2x0);
    assert.notStrictEqual(out2x0[0], x2x0[0]);
    assert.deepEqual(d2x0, []);
    assert.deepEqual(vt2x0, []);
    assert.deepEqual(y2x0, []);
  });

  test('handles 3x6, collinear, isotropic, NaN-feature, and frozen inputs', () => {
    const x3x6 = [
      [2, 4, 6, 8, 10, 12],
      [1, 5, 3, 9, 7, 11],
      [9, 8, 4, 5, 2, 1],
    ];
    const [, d3, vt3, y3] = PCA(x3x6);
    assert.equal(d3.length, 3);
    assert.ok(d3[0] >= d3[1] && d3[1] >= d3[2], 'eigenvalues must be descending');
    assertApproxDeepEqual(matMul(vt3, transposeMat(vt3)), identityMat(3), 1e-10);

    const totalVar3 = sampleVariance(x3x6[0]) + sampleVariance(x3x6[1]) + sampleVariance(x3x6[2]);
    assertApproxEqual(d3[0] + d3[1] + d3[2], totalVar3, 1e-10);
    assertApproxDeepEqual(
      [sampleVariance(y3[0]), sampleVariance(y3[1]), sampleVariance(y3[2])],
      d3,
      1e-10
    );
    assertApproxEqual(sampleCovariance(y3[0], y3[1]), 0, 1e-10);
    assertApproxEqual(sampleCovariance(y3[0], y3[2]), 0, 1e-10);
    assertApproxEqual(sampleCovariance(y3[1], y3[2]), 0, 1e-10);

    const centered3 = x3x6.map((row) => {
      const m = rowMean(row);
      return row.map((v) => v - m);
    });
    assertApproxDeepEqual(matMul(transposeMat(vt3), y3), centered3, 1e-10);

    // Rank-deficient/collinear features: row 2 = 2*row0 - row1 + 5.
    const r0 = [1, 2, 4, 5, 8];
    const r1 = [3, 1, 5, 2, 4];
    const r2 = r0.map((v, idx) => 2 * v - r1[idx] + 5);
    const xCollinear = [r0, r1, r2];
    const [, dCol, vtCol, yCol] = PCA(xCollinear);
    assert.ok(dCol[0] >= dCol[1] && dCol[1] >= dCol[2]);
    assert.ok(Math.abs(dCol[2]) <= 1e-10, `expected trailing eigenvalue ~0, got ${dCol[2]}`);
    assertApproxDeepEqual(matMul(vtCol, transposeMat(vtCol)), identityMat(3), 1e-10);
    const centeredCol = xCollinear.map((row) => {
      const m = rowMean(row);
      return row.map((v) => v - m);
    });
    assertApproxDeepEqual(matMul(transposeMat(vtCol), yCol), centeredCol, 1e-10);

    // Isotropic equal-variance uncorrelated features.
    const xIso = [
      [1, -1, 1, -1],
      [1, 1, -1, -1],
    ];
    const [, dIso, vtIso, yIso] = PCA(xIso);
    assertApproxDeepEqual(dIso, [4 / 3, 4 / 3], 1e-10);
    assert.deepEqual(vtIso, identityMat(2));
    assertApproxDeepEqual(yIso, xIso, 1e-10);

    // NaN in one feature sorts NaN eigenvalues last without hanging.
    const xNaN = [
      [NaN, 1, 2],
      [1, 3, 5],
      [NaN, 2, 4],
    ];
    const [, dNaN] = PCA(xNaN);
    assert.equal(dNaN.length, 3);
    assertApproxEqual(dNaN[0], 4, 1e-10);
    assert.equal(Number.isNaN(dNaN[1]), true);
    assert.equal(Number.isNaN(dNaN[2]), true);

    // Immutability check with deepFreeze.
    const frozenX = deepFreeze(x3x6.map((row) => row.slice()));
    const [outFrozen, dFrozen] = PCA(frozenX);
    assert.deepEqual(outFrozen, x3x6);
    assert.notStrictEqual(outFrozen, frozenX);
    assertApproxDeepEqual(dFrozen, d3, 1e-10);
  });
});
