import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { after, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import * as hypothesisModule from '../../src/core/hypothesis.ts';
import * as arithmeticModule from '../../src/core/linalg/arithmetic.ts';
import * as decompositionModule from '../../src/core/linalg/decomposition.ts';
import * as linalgIndex from '../../src/core/linalg/index.ts';
import * as numericalModule from '../../src/core/linalg/numerical.ts';
import * as optimizeModule from '../../src/core/linalg/optimize.ts';
import * as solversModule from '../../src/core/linalg/solvers.ts';
import * as modelsModule from '../../src/core/models.ts';
import * as regressionModule from '../../src/core/regression.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..', '..');
const CORE_DIR = path.join(ROOT_DIR, 'src', 'core');
const FIXTURES_DIR = path.join(ROOT_DIR, 'test', 'fixtures');
const LINALG_INDEX_PATH = path.join(CORE_DIR, 'linalg', 'index.ts');
const DECOMPOSITION_BARREL_PATH = path.join(CORE_DIR, 'linalg', 'decomposition.ts');

const require = createRequire(import.meta.url);
const jStat = require('../fixtures/jstat-1.9.6.js');
const { EXPECTED_STATIC_KEYS } = require('../compat/api-surface-data.js');

const EXPECTED_LINALG_GROUPS = [
  {
    file: 'arithmetic.ts',
    mod: arithmeticModule,
    names: 'abs add angle divide dot exp log multiply norm outer pow subtract'.split(' '),
  },
  {
    file: 'decomposition.ts',
    mod: decompositionModule,
    names:
      'QR aug cholesky det gauss_elimination gauss_jordan householder inv lstsq lu triaLowSolve triaUpSolve'.split(
        ' '
      ),
  },
  {
    file: 'solvers.ts',
    mod: solversModule,
    names: 'PCA SOR gauss_jacobi gauss_seidel jacobi'.split(' '),
  },
  {
    file: 'numerical.ts',
    mod: numericalModule,
    names:
      'cubic_spline gauss_quadrature hermite lagrange richardson romberg rungekutta simpson'.split(
        ' '
      ),
  },
  {
    file: 'optimize.ts',
    mod: optimizeModule,
    names: ['optimize'],
  },
];

const EXPECTED_LINALG_TYPE_EXPORTS = [
  'OdeDerivative',
  'OptimizeOptions',
  'OptimizeResult',
  'RungeKuttaOptions',
  'ScalarIntegrand',
];

const EXPECTED_HYPOTHESIS_EXPORTS = (
  'anovafscore anovaftest ftest normalci oneSidedDifferenceOfProportions qscore qtest ' +
  'significant tci tscore ttest ttest2 tukeyhsd twoSidedDifferenceOfProportions ' +
  'welchDof welchttest zscore ztest'
).split(' ');

const EXPECTED_MODELS_EXPORTS = ['ols'];

const EXPECTED_REGRESSION_EXPORTS = (
  'builddxmatrix buildjxmatrix buildjymatrix buildxmatrix buildymatrix jMatYBar matrixmult ' +
  'matrixsubtract regress regresst residuals sse ssr sst xtranspx xtranspxinv'
).split(' ');

const FORBIDDEN_LINALG_HELPERS = (
  'applyJacobiRotation asMatrix buildOptimizeResult compareEigenPairsDesc computeGoldenStep ' +
  'computeParabolicStep copyMatrix dotRow dotVectors euclideanDiffNorm evalLegendre ' +
  'extractColumn extractColumnVector extractFirstRow findGridIndex findMaxOffDiagonal ' +
  'findOrthonormalCompletion findPivotRow hasEmptySolverInput householderStep isColumnMatrix ' +
  'isMatrixValue isReadonlyData isReadonlyMatrix iterateLinearSystem matAdd matMul matScale ' +
  'multiplyMatrices normalizeDotMatrix normalizeZero orthogonalizeAgainst readCell ' +
  'reorthogonalizeColumn resolveOptimizeOptions richardsonExtrapolate scalarDot scaleVector ' +
  'setCell solveUpperRankAware splitLdu subtractScaledVector swapRows toColumnMatrix ' +
  'toReadonlyMatrix unitVector validateOptimizeInputs'
).split(' ');

const FORBIDDEN_HYPOTHESIS_HELPERS = (
  'anovaFScoreFromGroups constantGroupValue differenceOfProportionsZ isAnovaFTestScoreArgs ' +
  'isSingleMatrixArg isTTestArrayArgs isWelchDofArrayArgs isZScoreArrayArgs isZTestArrayArgs ' +
  'normalizeAnovaGroups twoSampleStats welchDofFromRatios'
).split(' ');

const FORBIDDEN_MODELS_HELPERS =
  'computeFTest computeTTest fitOlsCore multiplyMatrixVector subRegress subtractVectors'.split(' ');

const FORBIDDEN_REGRESSION_HELPERS =
  'extractColumnValues extractScalar isReadonlyMatrix isReadonlyVector regressWithInv transpose2D'.split(
    ' '
  );

const EXPECTED_LINALG_FILES = [
  'linalg/arithmetic.ts',
  'linalg/decomposition.ts',
  'linalg/decomposition/elimination.ts',
  'linalg/decomposition/factorization.ts',
  'linalg/decomposition/helpers.ts',
  'linalg/decomposition/triangular.ts',
  'linalg/index.ts',
  'linalg/numerical.ts',
  'linalg/optimize.ts',
  'linalg/solvers.ts',
];

const EXPECTED_M04_FILES = [
  'hypothesis.ts',
  ...EXPECTED_LINALG_FILES,
  'models.ts',
  'regression.ts',
].sort(compareLex);

const EXPECTED_EXACT_ARITIES = [
  ['linalg.rungekutta', linalgIndex.rungekutta, 1],
  ['linalg.SOR', linalgIndex.SOR, 5],
  ['linalg.gauss_jacobi', linalgIndex.gauss_jacobi, 4],
  ['linalg.gauss_seidel', linalgIndex.gauss_seidel, 4],
  ['linalg.simpson', linalgIndex.simpson, 4],
  ['linalg.romberg', linalgIndex.romberg, 4],
  ['linalg.richardson', linalgIndex.richardson, 4],
  ['linalg.gauss_quadrature', linalgIndex.gauss_quadrature, 4],
  ['linalg.hermite', linalgIndex.hermite, 4],
  ['linalg.lagrange', linalgIndex.lagrange, 3],
  ['linalg.cubic_spline', linalgIndex.cubic_spline, 3],
  ['linalg.optimize', linalgIndex.optimize, 4],
  ['hypothesis.ftest', hypothesisModule.ftest, 3],
  ['hypothesis.tukeyhsd', hypothesisModule.tukeyhsd, 1],
  ['hypothesis.significant', hypothesisModule.significant, 2],
  [
    'hypothesis.oneSidedDifferenceOfProportions',
    hypothesisModule.oneSidedDifferenceOfProportions,
    4,
  ],
  [
    'hypothesis.twoSidedDifferenceOfProportions',
    hypothesisModule.twoSidedDifferenceOfProportions,
    4,
  ],
  ['hypothesis.welchttest', hypothesisModule.welchttest, 3],
  ['hypothesis.ttest2', hypothesisModule.ttest2, 4],
  ['models.ols', modelsModule.ols, 2],
  ['regression.regresst', regressionModule.regresst, 3],
];

const ORACLE_BASELINES = {
  'jstat-1.9.6.js': {
    size: 129959,
    sha256: '0f259c0087245bbac00916bd961216d727fb253bd00b0cd410c99768d2a881b4',
  },
  'jstat-1.9.6.min.js': {
    size: 73407,
    sha256: 'e478a6ab6324e735d927529b5e97506df97dd3a4ced8c744c8e00b90da95dcc0',
  },
};

const ORIG_MATH_RANDOM = Math.random;
const ORIG_JSTAT_RANDOM = jStat._random_fn;

after(() => {
  assert.strictEqual(Math.random, ORIG_MATH_RANDOM, 'Math.random must remain unchanged');
  assert.strictEqual(jStat._random_fn, ORIG_JSTAT_RANDOM, 'jStat._random_fn must remain unchanged');
  for (const [fileName, baseline] of Object.entries(ORACLE_BASELINES)) {
    const filePath = path.join(FIXTURES_DIR, fileName);
    assert.strictEqual(
      sha256File(filePath),
      baseline.sha256,
      `test/fixtures/${fileName} digest must remain untouched`
    );
  }
});

function compareLex(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

function sha256File(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function listCoreTsFiles(dir, rootDir = dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...listCoreTsFiles(fullPath, rootDir));
    } else if (entry.isFile() && entry.name.endsWith('.ts')) {
      results.push(path.relative(rootDir, fullPath).split(path.sep).join('/'));
    }
  }
  results.sort(compareLex);
  return results;
}

function isIdentStart(ch) {
  return (ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || ch === '_' || ch === '$';
}

function isIdentPart(ch) {
  return isIdentStart(ch) || (ch >= '0' && ch <= '9');
}

function readStringLike(source, startIndex, startLine, quote, isTplStart = false) {
  let idx = startIndex;
  let line = startLine;
  let value = '';
  while (idx < source.length) {
    const ch = source[idx];
    if (ch === '\\' && idx + 1 < source.length) {
      if (source[idx + 1] === '\n') {
        line += 1;
      }
      value += source[idx + 1];
      idx += 2;
      continue;
    }
    if (quote === '`' && ch === '$' && source[idx + 1] === '{') {
      return {
        token: { kind: 'template_part', value, line: startLine },
        enterExpr: true,
        nextIndex: idx + 2,
        nextLine: line,
      };
    }
    if (ch === quote) {
      const kind = quote === '`' && !isTplStart ? 'template_tail' : 'string';
      return {
        token: { kind, value, line: startLine },
        enterExpr: false,
        nextIndex: idx + 1,
        nextLine: line,
      };
    }
    if (ch === '\n') {
      line += 1;
    }
    value += ch;
    idx += 1;
  }
  return {
    token: { kind: 'string', value, line: startLine },
    enterExpr: false,
    nextIndex: idx,
    nextLine: line,
  };
}

function tokenizeTs(source) {
  const tokens = [];
  const tplDepths = [];
  let idx = 0;
  let line = 1;

  while (idx < source.length) {
    const ch = source[idx];
    const next = source[idx + 1];
    if (ch === '\n') {
      line += 1;
      idx += 1;
    } else if (ch <= ' ') {
      idx += 1;
    } else if (ch === '/' && next === '/') {
      idx += 2;
      while (idx < source.length && source[idx] !== '\n') {
        idx += 1;
      }
    } else if (ch === '/' && next === '*') {
      idx += 2;
      while (idx < source.length && !(source[idx] === '*' && source[idx + 1] === '/')) {
        if (source[idx] === '\n') {
          line += 1;
        }
        idx += 1;
      }
      idx += 2;
    } else if (ch === "'" || ch === '"' || ch === '`') {
      const res = readStringLike(source, idx + 1, line, ch, true);
      tokens.push(res.token);
      if (res.enterExpr) {
        tplDepths.push(0);
      }
      idx = res.nextIndex;
      line = res.nextLine;
    } else if (ch === '{' && tplDepths.length > 0) {
      tplDepths[tplDepths.length - 1] += 1;
      tokens.push({ kind: 'punct', value: '{', line });
      idx += 1;
    } else if (ch === '}' && tplDepths.length > 0) {
      const top = tplDepths[tplDepths.length - 1];
      if (top === 0) {
        tplDepths.pop();
        const res = readStringLike(source, idx + 1, line, '`', false);
        tokens.push(res.token);
        if (res.enterExpr) {
          tplDepths.push(0);
        }
        idx = res.nextIndex;
        line = res.nextLine;
      } else {
        tplDepths[tplDepths.length - 1] = top - 1;
        tokens.push({ kind: 'punct', value: '}', line });
        idx += 1;
      }
    } else if (isIdentStart(ch)) {
      const start = idx;
      idx += 1;
      while (idx < source.length && isIdentPart(source[idx])) {
        idx += 1;
      }
      tokens.push({ kind: 'ident', value: source.slice(start, idx), line });
    } else if (ch === '?' && next === '.' && !(source[idx + 2] >= '0' && source[idx + 2] <= '9')) {
      tokens.push({ kind: 'punct', value: '?.', line });
      idx += 2;
    } else {
      tokens.push({ kind: 'punct', value: ch, line });
      idx += 1;
    }
  }

  return tokens;
}

function skipBalancedBraces(tokens, openIndex) {
  let depth = 0;
  for (let i = openIndex; i < tokens.length; i += 1) {
    if (tokens[i].kind === 'punct' && tokens[i].value === '{') {
      depth += 1;
    } else if (tokens[i].kind === 'punct' && tokens[i].value === '}') {
      depth -= 1;
      if (depth === 0) {
        return i;
      }
    }
  }
  return tokens.length - 1;
}

function extractModuleSpecifiers(filePath, source) {
  const tokens = tokenizeTs(source);
  const specifiers = [];
  const forbiddenLoads = [];

  for (let i = 0; i < tokens.length; i += 1) {
    const prev = i > 0 ? tokens[i - 1] : null;
    const tok = tokens[i];
    const next = tokens[i + 1];
    if (
      tok.kind !== 'ident' ||
      (prev && prev.kind === 'punct' && (prev.value === '.' || prev.value === '?.'))
    ) {
      continue;
    }

    if (tok.value === 'require' && next?.kind === 'punct' && next.value === '(') {
      forbiddenLoads.push({ file: filePath, line: tok.line, kind: 'require' });
    } else if (tok.value === 'import') {
      if (next?.kind === 'punct' && next.value === '(') {
        forbiddenLoads.push({ file: filePath, line: tok.line, kind: 'dynamic-import' });
      } else if (next?.kind === 'string') {
        specifiers.push({ specifier: next.value, line: tok.line });
        i += 1;
      } else {
        let j = i + 1;
        while (j < tokens.length && !(tokens[j].kind === 'punct' && tokens[j].value === ';')) {
          const cur = tokens[j];
          if (cur.kind === 'ident' && cur.value === 'require' && tokens[j + 1]?.value === '(') {
            forbiddenLoads.push({ file: filePath, line: cur.line, kind: 'import-equals-require' });
            break;
          }
          if (cur.kind === 'punct' && cur.value === '{') {
            j = skipBalancedBraces(tokens, j) + 1;
            continue;
          }
          if (cur.kind === 'ident' && cur.value === 'from' && tokens[j + 1]?.kind === 'string') {
            specifiers.push({ specifier: tokens[j + 1].value, line: cur.line });
            j += 1;
            break;
          }
          j += 1;
        }
        i = j;
      }
    } else if (tok.value === 'export') {
      let j = i + 1;
      if (tokens[j]?.kind === 'ident' && tokens[j].value === 'type') {
        j += 1;
      }
      if (tokens[j]?.kind === 'punct' && tokens[j].value === '{') {
        j = skipBalancedBraces(tokens, j) + 1;
      } else if (tokens[j]?.kind === 'punct' && tokens[j].value === '*') {
        j += tokens[j + 1]?.kind === 'ident' && tokens[j + 1].value === 'as' ? 3 : 1;
      } else {
        continue;
      }
      if (
        tokens[j]?.kind === 'ident' &&
        tokens[j].value === 'from' &&
        tokens[j + 1]?.kind === 'string'
      ) {
        specifiers.push({ specifier: tokens[j + 1].value, line: tokens[j].line });
        i = j + 1;
      }
    }
  }

  return { specifiers, forbiddenLoads };
}

function analyzeCoreModuleGraph(coreDir) {
  const files = listCoreTsFiles(coreDir);
  const graph = new Map();
  const violations = [];

  for (const relPath of files) {
    const fullPath = path.join(coreDir, relPath);
    const { specifiers, forbiddenLoads } = extractModuleSpecifiers(
      relPath,
      fs.readFileSync(fullPath, 'utf8')
    );
    const edges = new Set();

    for (const load of forbiddenLoads) {
      violations.push(`${load.file}:${load.line} forbidden ${load.kind}`);
    }
    for (const { specifier, line } of specifiers) {
      if (!specifier.startsWith('./') && !specifier.startsWith('../')) {
        violations.push(`${relPath}:${line} non-relative import '${specifier}'`);
      } else if (!specifier.endsWith('.ts')) {
        violations.push(`${relPath}:${line} missing .ts extension in '${specifier}'`);
      } else {
        const resolved = path.resolve(path.dirname(fullPath), specifier);
        const relTarget = path.relative(coreDir, resolved).split(path.sep).join('/');
        if (relTarget.startsWith('..') || path.isAbsolute(relTarget)) {
          violations.push(`${relPath}:${line} escapes src/core via '${specifier}'`);
        } else if (!fs.existsSync(resolved)) {
          violations.push(`${relPath}:${line} missing target '${specifier}'`);
        } else {
          edges.add(relTarget);
        }
      }
    }
    graph.set(relPath, Array.from(edges).sort(compareLex));
  }

  return { files, graph, violations };
}

function findGraphCycles(graph) {
  const state = new Map();
  const stack = [];
  const cycles = [];

  function dfs(node) {
    state.set(node, 1);
    stack.push(node);
    for (const next of graph.get(node) ?? []) {
      const nextState = state.get(next) ?? 0;
      if (nextState === 1) {
        cycles.push([...stack.slice(stack.indexOf(next)), next]);
      } else if (nextState === 0) {
        dfs(next);
      }
    }
    stack.pop();
    state.set(node, 2);
  }

  for (const node of Array.from(graph.keys()).sort(compareLex)) {
    if ((state.get(node) ?? 0) === 0) {
      dfs(node);
    }
  }
  return cycles;
}

function parseBarrelReexports(source) {
  const tokens = tokenizeTs(source);
  const valueExports = [];
  const typeExports = [];
  const sources = new Set();

  let i = 0;
  while (i < tokens.length) {
    const startTok = tokens[i];
    if (startTok.kind !== 'ident' || startTok.value !== 'export') {
      throw new Error(`unexpected top-level token '${startTok.value}' at line ${startTok.line}`);
    }
    i += 1;

    let isType = false;
    if (tokens[i]?.kind === 'ident' && tokens[i].value === 'type') {
      isType = true;
      i += 1;
    }

    if (tokens[i]?.kind !== 'punct' || tokens[i].value !== '{') {
      const got = tokens[i]?.value ?? 'EOF';
      const atLine = tokens[i]?.line ?? startTok.line;
      throw new Error(`expected named re-export list at line ${atLine}, got '${got}'`);
    }
    i += 1;

    const names = [];
    while (i < tokens.length && !(tokens[i].kind === 'punct' && tokens[i].value === '}')) {
      const nameTok = tokens[i];
      if (nameTok.kind !== 'ident') {
        throw new Error(`expected identifier in export list at line ${nameTok.line}`);
      }
      names.push(nameTok.value);
      i += 1;
      if (tokens[i]?.kind === 'punct' && tokens[i].value === ',') {
        i += 1;
      } else if (tokens[i]?.kind !== 'punct' || tokens[i].value !== '}') {
        throw new Error(`expected ',' or '}' in export list at line ${tokens[i]?.line ?? 'EOF'}`);
      }
    }

    if (names.length === 0 || tokens[i]?.kind !== 'punct' || tokens[i].value !== '}') {
      throw new Error(`unterminated or empty export list at line ${startTok.line}`);
    }
    i += 1;

    if (tokens[i]?.kind !== 'ident' || tokens[i].value !== 'from') {
      throw new Error(`expected 'from' clause in barrel re-export at line ${startTok.line}`);
    }
    i += 1;

    const specTok = tokens[i];
    if (
      specTok?.kind !== 'string' ||
      !specTok.value.startsWith('./') ||
      !specTok.value.endsWith('.ts')
    ) {
      throw new Error(`expected relative .ts specifier at line ${specTok?.line ?? startTok.line}`);
    }
    sources.add(specTok.value);
    i += 1;

    if (tokens[i]?.kind !== 'punct' || tokens[i].value !== ';') {
      throw new Error(`expected ';' after barrel re-export at line ${specTok.line}`);
    }
    i += 1;

    if (isType) {
      typeExports.push(...names);
    } else {
      valueExports.push(...names);
    }
  }

  return {
    valueExports: valueExports.sort(compareLex),
    typeExports: typeExports.sort(compareLex),
    sources: Array.from(sources).sort(compareLex),
  };
}

function objectPatternExtractsRandom(tokens, openIndex, closeIndex) {
  let depth = 0;
  for (let i = openIndex + 1; i < closeIndex; i += 1) {
    const tok = tokens[i];
    if (tok.kind === 'punct' && (tok.value === '{' || tok.value === '[' || tok.value === '(')) {
      depth += 1;
      continue;
    }
    if (tok.kind === 'punct' && (tok.value === '}' || tok.value === ']' || tok.value === ')')) {
      depth -= 1;
      continue;
    }
    if (depth !== 0) {
      continue;
    }
    const prev = tokens[i - 1];
    const atPropStart = prev.kind === 'punct' && (prev.value === '{' || prev.value === ',');
    if (atPropStart && (tok.kind === 'ident' || tok.kind === 'string') && tok.value === 'random') {
      return true;
    }
  }
  return false;
}

function findMathRandomViolations(filePath, source) {
  const tokens = tokenizeTs(source);
  const violations = [];

  for (let i = 0; i < tokens.length; i += 1) {
    const tok = tokens[i];
    let match = null;
    if (tok.kind === 'ident' && tok.value === 'Math') {
      const [t1, t2, t3, t4] = [tokens[i + 1], tokens[i + 2], tokens[i + 3], tokens[i + 4]];
      if (t1?.kind === 'punct' && (t1.value === '.' || t1.value === '?.')) {
        if (t2?.kind === 'ident' && t2.value === 'random') {
          match = `Math${t1.value}random`;
        } else if (
          t1.value === '?.' &&
          t2?.value === '[' &&
          t3?.kind === 'string' &&
          t3.value === 'random' &&
          t4?.value === ']'
        ) {
          match = "Math?.['random']";
        }
      } else if (
        t1?.value === '[' &&
        t2?.kind === 'string' &&
        t2.value === 'random' &&
        t3?.value === ']'
      ) {
        match = "Math['random']";
      }
    } else if (tok.kind === 'punct' && tok.value === '{') {
      const closeIndex = skipBalancedBraces(tokens, i);
      const eqTok = tokens[closeIndex + 1];
      const rhsTok = tokens[closeIndex + 2];
      const afterRhs = tokens[closeIndex + 3];
      const isMember =
        afterRhs?.kind === 'punct' && (afterRhs.value === '.' || afterRhs.value === '?.');
      if (
        eqTok?.value === '=' &&
        rhsTok?.kind === 'ident' &&
        rhsTok.value === 'Math' &&
        !isMember &&
        objectPatternExtractsRandom(tokens, i, closeIndex)
      ) {
        match = '{ random } = Math';
      }
    }

    if (match !== null) {
      violations.push({ file: filePath, line: tok.line, text: match });
    }
  }

  return violations;
}

function formatDiagnostics(diagnostics) {
  return diagnostics
    .map((diag) => {
      const message = ts.flattenDiagnosticMessageText(diag.messageText, '\n');
      if (diag.file && diag.start !== undefined) {
        const { line, character } = diag.file.getLineAndCharacterOfPosition(diag.start);
        const rel = path.relative(ROOT_DIR, diag.file.fileName);
        return `${rel}:${line + 1}:${character + 1} TS${diag.code}: ${message}`;
      }
      return `TS${diag.code}: ${message}`;
    })
    .join('\n');
}

function typecheckVirtualCaller(sourceText) {
  const virtualFile = path.join(CORE_DIR, '__m04_barrel_probe__.ts');
  const tsconfigPath = path.join(ROOT_DIR, 'tsconfig.json');
  const configRead = ts.readConfigFile(tsconfigPath, ts.sys.readFile);
  assert.strictEqual(configRead.error, undefined, 'expected valid tsconfig.json');

  const parsed = ts.parseJsonConfigFileContent(configRead.config, ts.sys, ROOT_DIR);
  const options = { ...parsed.options, noEmit: true };
  const baseHost = ts.createCompilerHost(options);

  const host = {
    ...baseHost,
    fileExists(fileName) {
      return path.resolve(fileName) === virtualFile ? true : baseHost.fileExists(fileName);
    },
    readFile(fileName) {
      return path.resolve(fileName) === virtualFile ? sourceText : baseHost.readFile(fileName);
    },
    getSourceFile(fileName, languageVersion, onError, shouldCreateNewSourceFile) {
      if (path.resolve(fileName) === virtualFile) {
        return ts.createSourceFile(fileName, sourceText, languageVersion, true);
      }
      return baseHost.getSourceFile(fileName, languageVersion, onError, shouldCreateNewSourceFile);
    },
  };

  const program = ts.createProgram([virtualFile, LINALG_INDEX_PATH], options, host);
  return ts.getPreEmitDiagnostics(program);
}

describe('M04 export inventory, barrel referential identity, and zero leaked helpers', () => {
  test('exports exact 38 linalg, 18 hypothesis, 1 models, and 16 regression functions with zero leaks', () => {
    const expectedStaticSet = new Set(EXPECTED_STATIC_KEYS);
    const unionLinalgNames = [];

    for (const group of EXPECTED_LINALG_GROUPS) {
      const actualKeys = Object.keys(group.mod).sort(compareLex);
      assert.deepStrictEqual(actualKeys, [...group.names].sort(compareLex), group.file);

      for (const name of group.names) {
        unionLinalgNames.push(name);
        assert.strictEqual(typeof group.mod[name], 'function', `${group.file}.${name}`);
        assert.strictEqual(
          linalgIndex[name],
          group.mod[name],
          `linalg/index.ts.${name} must match ${group.file}.${name}`
        );
        assert.strictEqual(expectedStaticSet.has(name), true, `1.x static inventory '${name}'`);
      }

      for (const helper of FORBIDDEN_LINALG_HELPERS) {
        assert.strictEqual(Object.hasOwn(group.mod, helper), false, `${group.file} leak ${helper}`);
      }
    }

    const indexKeys = Object.keys(linalgIndex).sort(compareLex);
    assert.strictEqual(indexKeys.length, 38);
    assert.strictEqual(new Set(unionLinalgNames).size, 38);
    assert.deepStrictEqual(indexKeys, [...unionLinalgNames].sort(compareLex));
    for (const helper of FORBIDDEN_LINALG_HELPERS) {
      assert.strictEqual(Object.hasOwn(linalgIndex, helper), false, `index.ts leak ${helper}`);
    }

    const moduleChecks = [
      ['hypothesis', hypothesisModule, EXPECTED_HYPOTHESIS_EXPORTS, FORBIDDEN_HYPOTHESIS_HELPERS],
      ['models', modelsModule, EXPECTED_MODELS_EXPORTS, FORBIDDEN_MODELS_HELPERS],
      ['regression', regressionModule, EXPECTED_REGRESSION_EXPORTS, FORBIDDEN_REGRESSION_HELPERS],
    ];
    let extraCount = 0;
    for (const [label, mod, expectedNames, forbiddenHelpers] of moduleChecks) {
      const keys = Object.keys(mod).sort(compareLex);
      assert.deepStrictEqual(keys, expectedNames, `${label} export keys`);
      for (const name of keys) {
        assert.strictEqual(typeof mod[name], 'function', `${label}.${name}`);
      }
      for (const helper of forbiddenHelpers) {
        assert.strictEqual(Object.hasOwn(mod, helper), false, `${label} leak ${helper}`);
      }
      extraCount += keys.length;
    }

    assert.strictEqual(indexKeys.length + extraCount, 73);
  });

  test('linalg/index.ts and decomposition.ts use strictly static named value/type re-exports', () => {
    const indexParsed = parseBarrelReexports(fs.readFileSync(LINALG_INDEX_PATH, 'utf8'));
    const expectedLinalgValues = EXPECTED_LINALG_GROUPS.flatMap((g) => g.names).sort(compareLex);

    assert.deepStrictEqual(indexParsed.valueExports, expectedLinalgValues);
    assert.deepStrictEqual(indexParsed.typeExports, EXPECTED_LINALG_TYPE_EXPORTS);
    assert.deepStrictEqual(indexParsed.sources, [
      './arithmetic.ts',
      './decomposition.ts',
      './numerical.ts',
      './optimize.ts',
      './solvers.ts',
    ]);

    const decompParsed = parseBarrelReexports(fs.readFileSync(DECOMPOSITION_BARREL_PATH, 'utf8'));
    assert.deepStrictEqual(
      decompParsed.valueExports,
      [...EXPECTED_LINALG_GROUPS[1].names].sort(compareLex)
    );
    assert.deepStrictEqual(decompParsed.typeExports, []);
    assert.deepStrictEqual(decompParsed.sources, [
      './decomposition/elimination.ts',
      './decomposition/factorization.ts',
      './decomposition/triangular.ts',
    ]);

    assert.throws(
      () => parseBarrelReexports("export * from './arithmetic.ts';"),
      /named re-export/
    );
    assert.throws(() => parseBarrelReexports('export const leak = 1;'), /named re-export/);
    assert.throws(() => parseBarrelReexports('export let mutable = 1;'), /named re-export/);
    assert.throws(
      () => parseBarrelReexports("import { det } from './decomposition.ts'; export { det };"),
      /unexpected top-level token/
    );
  });

  test('linalg/index.ts re-exports all 38 runtime symbols and 5 public types cleanly in TS', () => {
    const allNames = EXPECTED_LINALG_GROUPS.flatMap((g) => g.names).sort(compareLex);
    const callerSource = [
      "import type { OdeDerivative, OptimizeOptions, OptimizeResult, RungeKuttaOptions, ScalarIntegrand } from './linalg/index.ts';",
      `import { ${allNames.join(', ')} } from './linalg/index.ts';`,
      'export function verifyLinalgBarrelTypes(): number {',
      '  const integrand: ScalarIntegrand = (x) => x * x;',
      '  const deriv: OdeDerivative = (t, u) => -2 * t * u;',
      '  const rkOpts: RungeKuttaOptions = { f: deriv, h: 0.25, p: 0.5, t0: 0, u0: 1, order: 4 };',
      '  const rkOut: number = rungekutta(rkOpts);',
      '  const quadOut: number = gauss_quadrature(integrand, 0, 1, 3);',
      '  const spOut: number = cubic_spline([0, 1, 2], [0, 1, 0], 0.5);',
      '  const optOpts: OptimizeOptions = { tol: 1e-8, maximum: false, maxIter: 100 };',
      '  const optOut: OptimizeResult = optimize(integrand, 0, 1, optOpts);',
      '  const optShort: OptimizeResult = optimize(integrand, 0, 1, 1e-8);',
      '  // @ts-expect-error order must be 2 | 4',
      '  const badOrder: RungeKuttaOptions = { f: deriv, h: 0.25, p: 0.5, t0: 0, u0: 1, order: 3 };',
      '  // @ts-expect-error tol must be numeric',
      "  const badOpt: OptimizeOptions = { tol: '1e-8' };",
      '  void badOrder;',
      '  void badOpt;',
      `  const refs = [${allNames.join(', ')}];`,
      '  return rkOut + quadOut + spOut + optOut.x + optShort.objective + refs.length;',
      '}',
    ].join('\n');

    const diagnostics = typecheckVirtualCaller(callerSource);
    assert.strictEqual(diagnostics.length, 0, formatDiagnostics(diagnostics));
  });
});

function inspectM04SourceAst(fileName, sourceText) {
  const sourceFile = ts.createSourceFile(fileName, sourceText, ts.ScriptTarget.ES2023, true);
  let functionCount = 0;
  const violations = [];

  function visit(node) {
    if (ts.isFunctionDeclaration(node)) {
      functionCount += 1;
      const fnName = node.name ? node.name.text : '<anonymous>';
      if (node.parameters.length > 5) {
        violations.push({
          kind: 'param-limit',
          file: fileName,
          name: fnName,
          count: node.parameters.length,
        });
      }
      if (!node.body) {
        violations.push({ kind: 'overload-header', file: fileName, name: fnName });
      }
    } else if (
      ts.isVariableStatement(node) &&
      node.modifiers?.some((mod) => mod.kind === ts.SyntaxKind.ExportKeyword)
    ) {
      const flags = node.declarationList.flags;
      if ((flags & ts.NodeFlags.Const) === 0) {
        const declaration = (flags & ts.NodeFlags.Let) !== 0 ? 'let' : 'var';
        violations.push({ kind: 'mutable-export', file: fileName, declaration });
      }
    }
    ts.forEachChild(node, visit);
  }

  visit(sourceFile);
  return { functionCount, violations };
}

describe('M04 parameter-count ceiling (<= 5) and ADR-006 rungekutta contract', () => {
  test('enforces rungekutta.length === 1 (vs 1.x 6) and <= 5 params across all M04 functions', () => {
    assert.strictEqual(linalgIndex.rungekutta.length, 1);
    assert.strictEqual(jStat.rungekutta.length, 6);

    for (const [label, fn, expectedArity] of EXPECTED_EXACT_ARITIES) {
      assert.strictEqual(fn.length, expectedArity, `${label} runtime arity`);
    }

    for (const [prefix, mod] of [
      ['linalg', linalgIndex],
      ['hypothesis', hypothesisModule],
      ['models', modelsModule],
      ['regression', regressionModule],
    ]) {
      for (const [name, fn] of Object.entries(mod)) {
        assert.ok(fn.length <= 5, `${prefix}.${name} exceeds 5 runtime params (${fn.length})`);
      }
    }

    let inspectedFunctionCount = 0;
    const astViolations = [];
    for (const relPath of EXPECTED_M04_FILES) {
      const fullPath = path.join(CORE_DIR, relPath);
      const sourceText = fs.readFileSync(fullPath, 'utf8');
      const report = inspectM04SourceAst(relPath, sourceText);
      inspectedFunctionCount += report.functionCount;
      astViolations.push(...report.violations);
    }
    assert.deepStrictEqual(astViolations, []);
    assert.ok(inspectedFunctionCount >= 73, 'expected at least 73 M04 function declarations');

    // In-memory self-tests confirming recursive AST checks catch each violation and pass valid 5-param functions.
    const validFiveParam = inspectM04SourceAst(
      'valid.ts',
      [
        'export const OK = 1;',
        'export function outerFive(a: number, b: number, c: number, d: number, e: number): number {',
        '  function innerFive(v: number, w: number, x: number, y: number, z: number): number {',
        '    return v + w + x + y + z;',
        '  }',
        '  return innerFive(a, b, c, d, e);',
        '}',
      ].join('\n')
    );
    assert.strictEqual(validFiveParam.functionCount, 2);
    assert.deepStrictEqual(validFiveParam.violations, []);

    const nestedSixParam = inspectM04SourceAst(
      'bad-nested.ts',
      [
        'export function outer(a: number): number {',
        '  function tooMany(p1: number, p2: number, p3: number, p4: number, p5: number, p6: number): number {',
        '    return p1 + p2 + p3 + p4 + p5 + p6;',
        '  }',
        '  return tooMany(a, 1, 2, 3, 4, 5);',
        '}',
      ].join('\n')
    );
    assert.deepStrictEqual(nestedSixParam.violations, [
      { kind: 'param-limit', file: 'bad-nested.ts', name: 'tooMany', count: 6 },
    ]);

    const overloadHeader = inspectM04SourceAst(
      'bad-overload.ts',
      [
        'export function ov(x: number): number;',
        'export function ov(x: number): number {',
        '  return x;',
        '}',
      ].join('\n')
    );
    assert.deepStrictEqual(overloadHeader.violations, [
      { kind: 'overload-header', file: 'bad-overload.ts', name: 'ov' },
    ]);

    const mutableLet = inspectM04SourceAst('bad-let.ts', 'export let mutableCount = 0;\n');
    assert.deepStrictEqual(mutableLet.violations, [
      { kind: 'mutable-export', file: 'bad-let.ts', declaration: 'let' },
    ]);

    const mutableVar = inspectM04SourceAst('bad-var.ts', 'export var legacyCount = 0;\n');
    assert.deepStrictEqual(mutableVar.violations, [
      { kind: 'mutable-export', file: 'bad-var.ts', declaration: 'var' },
    ]);
  });
});

describe('M04 pure-leaf DAG isolation, cross-module edges, zero Math.random, and oracle integrity', () => {
  test('src/core/**/*.ts enforces pure-leaf DAG isolation, zero cycles, and M04 edges', () => {
    const { files, graph, violations } = analyzeCoreModuleGraph(CORE_DIR);
    const linalgFiles = files.filter((f) => f.startsWith('linalg/'));

    assert.deepStrictEqual(linalgFiles, EXPECTED_LINALG_FILES);
    for (const m04File of EXPECTED_M04_FILES) {
      assert.strictEqual(files.includes(m04File), true, `missing expected M04 file ${m04File}`);
    }
    assert.deepStrictEqual(violations, []);
    assert.deepStrictEqual(findGraphCycles(graph), []);

    assert.deepStrictEqual(graph.get('linalg/index.ts'), [
      'linalg/arithmetic.ts',
      'linalg/decomposition.ts',
      'linalg/numerical.ts',
      'linalg/optimize.ts',
      'linalg/solvers.ts',
    ]);

    const arithmeticEdges = graph.get('linalg/arithmetic.ts');
    assert.strictEqual(arithmeticEdges.includes('linalg/decomposition.ts'), true);
    assert.strictEqual(arithmeticEdges.includes('linalg/solvers.ts'), false);
    assert.strictEqual(arithmeticEdges.includes('linalg/numerical.ts'), false);
    assert.strictEqual(arithmeticEdges.includes('linalg/index.ts'), false);

    for (const shard of [
      'linalg/decomposition/elimination.ts',
      'linalg/decomposition/factorization.ts',
      'linalg/decomposition/helpers.ts',
      'linalg/decomposition/triangular.ts',
    ]) {
      assert.strictEqual(
        graph.get(shard).includes('linalg/arithmetic.ts'),
        false,
        `${shard} must not import linalg/arithmetic.ts`
      );
    }

    const solverEdges = graph.get('linalg/solvers.ts');
    assert.strictEqual(solverEdges.includes('linalg/arithmetic.ts'), true);
    assert.strictEqual(solverEdges.includes('linalg/decomposition.ts'), true);
    assert.strictEqual(graph.get('linalg/numerical.ts').includes('internal/invoke.ts'), true);
    assert.strictEqual(graph.get('linalg/optimize.ts').includes('internal/invoke.ts'), true);

    const modelsEdges = graph.get('models.ts');
    assert.strictEqual(modelsEdges.includes('linalg/decomposition.ts'), true);
    assert.strictEqual(modelsEdges.includes('linalg/arithmetic.ts'), false);

    const regressionEdges = graph.get('regression.ts');
    assert.strictEqual(regressionEdges.includes('linalg/decomposition.ts'), true);
    assert.strictEqual(regressionEdges.includes('hypothesis.ts'), true);

    const hypothesisEdges = graph.get('hypothesis.ts');
    for (const distLeaf of [
      'distributions/continuous-bounded/tukey.ts',
      'distributions/continuous-gamma/exponential-weibull-centralf.ts',
      'distributions/continuous-location/laplace-studentt-noncentralt.ts',
      'distributions/continuous-location/normal-lognormal-cauchy.ts',
    ]) {
      assert.strictEqual(hypothesisEdges.includes(distLeaf), true, `hypothesis -> ${distLeaf}`);
    }

    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'jstat-m04-dag-'));
    try {
      const tmpCore = path.join(tmpRoot, 'core');
      fs.mkdirSync(tmpCore, { recursive: true });
      fs.writeFileSync(path.join(tmpRoot, 'outside.ts'), 'export const outside = 1;\n');
      fs.writeFileSync(
        path.join(tmpCore, 'bad.ts'),
        [
          "import fs from 'node:fs';",
          "import 'node:os';",
          "import { u } from './utils.js';",
          "import { outside } from '../outside.ts';",
          "import { missing } from './missing.ts';",
          "const cjs = require('node:path');",
          "import cjsEq = require('node:fs');",
          "const dyn = () => import('./b.ts');",
          "import { b } from './b.ts';",
          'export const bad = [fs, u, outside, missing, cjs, cjsEq, dyn, b];',
        ].join('\n')
      );
      fs.writeFileSync(
        path.join(tmpCore, 'b.ts'),
        "import { bad } from './bad.ts';\nexport const b = bad;\n"
      );

      const neg = analyzeCoreModuleGraph(tmpCore);
      assert.deepStrictEqual(neg.violations, [
        'bad.ts:6 forbidden require',
        'bad.ts:7 forbidden import-equals-require',
        'bad.ts:8 forbidden dynamic-import',
        "bad.ts:1 non-relative import 'node:fs'",
        "bad.ts:2 non-relative import 'node:os'",
        "bad.ts:3 missing .ts extension in './utils.js'",
        "bad.ts:4 escapes src/core via '../outside.ts'",
        "bad.ts:5 missing target './missing.ts'",
      ]);
      assert.deepStrictEqual(findGraphCycles(neg.graph), [['b.ts', 'bad.ts', 'b.ts']]);
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }

    const threeNodeCycle = new Map([
      ['a.ts', ['b.ts']],
      ['b.ts', ['c.ts']],
      ['c.ts', ['a.ts']],
    ]);
    assert.strictEqual(findGraphCycles(threeNodeCycle).length, 1);

    const acyclicDiamond = new Map([
      ['a.ts', ['b.ts', 'c.ts']],
      ['b.ts', ['d.ts']],
      ['c.ts', ['d.ts']],
      ['d.ts', []],
    ]);
    assert.deepStrictEqual(findGraphCycles(acyclicDiamond), []);
  });

  test('all 13 M04 TypeScript source files contain zero static Math.random references', () => {
    const violations = [];
    for (const relPath of EXPECTED_M04_FILES) {
      const source = fs.readFileSync(path.join(CORE_DIR, relPath), 'utf8');
      violations.push(...findMathRandomViolations(`src/core/${relPath}`, source));
    }
    assert.deepStrictEqual(violations, []);

    for (const badSnippet of [
      'export const x = Math.random();',
      'export const x = Math?.random?.();',
      "export const x = Math['random']();",
      'export const x = Math[`random`]();',
      "export const x = Math?.['random']();",
      'const { random: r } = Math; const x = r();',
      'export const x = `${Math.random()}`;',
    ]) {
      assert.strictEqual(findMathRandomViolations('syn.ts', badSnippet).length, 1, badSnippet);
    }

    assert.deepStrictEqual(
      findMathRandomViolations(
        'safe.ts',
        [
          '// Math.random() in line comment',
          '/* Math["random"]() and const { random } = Math in block comment */',
          "export const label = 'Math.random()';",
          'export const tpl = `Math.random()`;',
        ].join('\n')
      ),
      []
    );
  });

  test('preserves frozen 1.x oracle fixtures jstat-1.9.6.js and jstat-1.9.6.min.js', () => {
    for (const [fileName, baseline] of Object.entries(ORACLE_BASELINES)) {
      const filePath = path.join(FIXTURES_DIR, fileName);
      assert.strictEqual(
        fs.statSync(filePath).size,
        baseline.size,
        `test/fixtures/${fileName} byte size`
      );
      assert.strictEqual(sha256File(filePath), baseline.sha256, `test/fixtures/${fileName} sha256`);
    }
  });
});
