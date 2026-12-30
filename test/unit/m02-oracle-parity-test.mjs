import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { after, describe, test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import vm from 'node:vm';
import * as matrixModule from '../../src/core/matrix.ts';
import * as specialModule from '../../src/core/special.ts';
import * as typesModule from '../../src/core/types.ts';
import * as utilsModule from '../../src/core/utils.ts';
import * as vectorModule from '../../src/core/vector.ts';
import * as versionModule from '../../src/core/version.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..', '..');
const CORE_DIR = path.join(ROOT_DIR, 'src', 'core');
const DIST_JS_PATH = path.join(ROOT_DIR, 'dist', 'jstat.js');
const DIST_MIN_PATH = path.join(ROOT_DIR, 'dist', 'jstat.min.js');

const require = createRequire(import.meta.url);
const { jStat, withOracleSeededRandom } = require('../fixtures/oracle-1.9.6.js');
const { assertRelativeEqual, createSeededRandom } = require('../helpers.js');

const EXPECTED_UTILS_EXPORTS = 'calcRdx isArray isFunction isNumber toVector'.split(' ');
const EXPECTED_MATRIX_EXPORTS = (
  'alter antidiag arange clear col cola cols copy create cumreduce diag diagonal dimensions ' +
  'identity map ones rand row rowa rows seq slice sliceAssign symmetric transpose zeros'
).split(' ');
const EXPECTED_VECTOR_EXPORTS = (
  'coeffvar corrcoeff covariance cumprod cumsum deviation diff geomean histogram kurtosis max ' +
  'mean meandev meansqerr meddev median min mode percentile percentileOfScore pooledstdev ' +
  'pooledvariance product quantiles quartiles range rank skewness spearmancoeff stanMoment ' +
  'stdev sum sumrow sumsqerr sumsqrd unique variance'
).split(' ');
const EXPECTED_SPECIAL_EXPORTS = (
  'betacf betafn betaln combination combinationln erf erfc erfcinv factorial factorialln ' +
  'gammafn gammaln gammap gammapinv ibeta ibetainv loggam lowRegGamma permutation randg randn'
).split(' ');
const EXPECTED_VERSION_EXPORTS = ['JSTAT_V2_VERSION'];
const EXPECTED_M02_ENTRYPOINTS = ['matrix', 'special', 'types', 'utils', 'vector', 'version'];
const ALL_89_MATH_NAMES = [
  ...EXPECTED_UTILS_EXPORTS,
  ...EXPECTED_MATRIX_EXPORTS,
  ...EXPECTED_VECTOR_EXPORTS,
  ...EXPECTED_SPECIAL_EXPORTS,
].sort(compareLex);

const ORIG_MATH_RANDOM = Math.random;
const ORIG_JSTAT_RANDOM = jStat._random_fn;

after(() => {
  assert.strictEqual(Math.random, ORIG_MATH_RANDOM, 'Math.random must be restored');
  assert.strictEqual(jStat._random_fn, ORIG_JSTAT_RANDOM, 'jStat._random_fn must be restored');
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
    const edges = [];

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
          edges.push(relTarget);
        }
      }
    }
    edges.sort(compareLex);
    graph.set(relPath, edges);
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

function assertBitIdentical(actual, expected, label) {
  if (Array.isArray(expected)) {
    assert.strictEqual(Array.isArray(actual), true, `${label}: expected array`);
    assert.strictEqual(actual.length, expected.length, `${label}: array length`);
    for (let i = 0; i < expected.length; i += 1) {
      assertBitIdentical(actual[i], expected[i], `${label}[${i}]`);
    }
    return;
  }
  if (expected !== null && typeof expected === 'object') {
    assert.strictEqual(actual !== null && typeof actual === 'object', true, `${label}: object`);
    const expectedKeys = Object.keys(expected).sort(compareLex);
    assert.deepStrictEqual(Object.keys(actual).sort(compareLex), expectedKeys, `${label}: keys`);
    for (const key of expectedKeys) {
      assertBitIdentical(actual[key], expected[key], `${label}.${key}`);
    }
    return;
  }
  assert.strictEqual(
    Object.is(actual, expected),
    true,
    `${label}: expected ${String(expected)}, got ${String(actual)}`
  );
}

function assertOracleClose(actual, expected, relTol, label) {
  if (
    typeof actual !== 'number' ||
    typeof expected !== 'number' ||
    Number.isNaN(actual) ||
    Number.isNaN(expected) ||
    !Number.isFinite(actual) ||
    !Number.isFinite(expected) ||
    expected === 0
  ) {
    assert.strictEqual(Object.is(actual, expected), true, `${label}: ${actual} vs ${expected}`);
    return;
  }
  assertRelativeEqual(actual, expected, relTol, label);
}

function withPoisonedMathRandomSync(fn) {
  const saved = Math.random;
  Math.random = () => {
    throw new Error('Math.random must never be invoked by src/core/**');
  };
  try {
    return fn();
  } finally {
    Math.random = saved;
  }
}

function assertSingleRowMutateParity(label, coreCall, v1Call, expected) {
  const coreIn = [[1, 2]];
  const v1In = [[1, 2]];
  const coreOut = coreCall(coreIn);
  const v1Out = v1Call(v1In);
  assert.strictEqual(coreOut, coreIn[0], `${label}: core returns arr[0]`);
  assert.notStrictEqual(coreOut, coreIn, `${label}: core unwraps outer array`);
  assert.strictEqual(v1Out, v1In[0], `${label}: 1.x returns arr[0]`);
  assert.deepStrictEqual(coreOut, expected, `${label}: expected value`);
  assert.deepStrictEqual(coreOut, v1Out, `${label}: parity with 1.x`);
  assert.deepStrictEqual(coreIn, [expected], `${label}: mutates arr[0] in place`);
}

const CORE_CONFIG_FILES = [
  'package.json',
  'rollup.config.mjs',
  'tsconfig.json',
  'tsconfig.build.json',
];
const ARTIFACT_SUFFIXES =
  '.js .js.map .min.js .min.js.map .cjs.js .cjs.js.map .esm.mjs .esm.mjs.map .d.ts .d.mts .d.cts'.split(
    ' '
  );
const MAP_SUFFIXES = ['.js.map', '.min.js.map', '.cjs.js.map', '.esm.mjs.map'];

async function withIsolatedStagingBuild(rootDir, fn) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'jstat-m02-build-'));
  try {
    for (const fileName of CORE_CONFIG_FILES) {
      fs.copyFileSync(path.join(rootDir, fileName), path.join(tmpDir, fileName));
    }
    fs.cpSync(path.join(rootDir, 'src', 'core'), path.join(tmpDir, 'src', 'core'), {
      recursive: true,
    });

    const tmpDistDir = path.join(tmpDir, 'dist');
    fs.mkdirSync(tmpDistDir, { recursive: true });
    fs.copyFileSync(DIST_JS_PATH, path.join(tmpDistDir, 'jstat.js'));
    fs.copyFileSync(DIST_MIN_PATH, path.join(tmpDistDir, 'jstat.min.js'));

    const rootNodeModules = path.join(rootDir, 'node_modules');
    const hasFinalizedRootDeps =
      fs.existsSync(path.join(rootNodeModules, '.bin', 'rollup')) &&
      fs.existsSync(path.join(rootNodeModules, '.package-lock.json'));
    if (hasFinalizedRootDeps) {
      fs.symlinkSync(rootNodeModules, path.join(tmpDir, 'node_modules'), 'dir');
    } else {
      fs.copyFileSync(
        path.join(rootDir, 'package-lock.json'),
        path.join(tmpDir, 'package-lock.json')
      );
      execFileSync('npm', ['ci', '--prefer-offline', '--no-audit', '--no-fund'], {
        cwd: tmpDir,
        encoding: 'utf8',
        stdio: 'pipe',
        timeout: 180_000,
      });
    }

    const tmpDistJsPath = path.join(tmpDistDir, 'jstat.js');
    const tmpDistMinPath = path.join(tmpDistDir, 'jstat.min.js');
    const digestFour = () => [
      sha256File(DIST_JS_PATH),
      sha256File(DIST_MIN_PATH),
      sha256File(tmpDistJsPath),
      sha256File(tmpDistMinPath),
    ];
    const beforeDigests = digestFour();

    execFileSync('npm', ['run', 'build'], {
      cwd: tmpDir,
      encoding: 'utf8',
      stdio: 'pipe',
      timeout: 180_000,
    });

    assert.deepStrictEqual(digestFour(), beforeDigests);
    assert.deepStrictEqual(fs.readdirSync(tmpDistDir).sort(compareLex), [
      'jstat.js',
      'jstat.min.js',
    ]);

    await fn({ tmpDir, stagingDir: path.join(tmpDir, '.build-staging') });
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

function assertDtsExports(stagingDir, name, expectedSymbols) {
  for (const dtsSuffix of ['.d.ts', '.d.mts', '.d.cts']) {
    const dtsText = fs.readFileSync(path.join(stagingDir, `${name}${dtsSuffix}`), 'utf8');
    assert.ok(dtsText.trim().length > 0);
    assert.match(dtsText, /\bexport\b/);
    assert.doesNotMatch(dtsText, /\bexports\./);
    assert.doesNotMatch(dtsText, /\bmodule\.exports\b/);
    for (const symbol of expectedSymbols) {
      assert.strictEqual(
        new RegExp(`\\b${symbol}\\b`).test(dtsText),
        true,
        `expected ${name}${dtsSuffix} to declare ${symbol}`
      );
    }
  }
}

async function verifyRuntimeStagingEntry(stagingDir, spec) {
  for (const suffix of ARTIFACT_SUFFIXES) {
    assert.strictEqual(
      fs.existsSync(path.join(stagingDir, `${spec.name}${suffix}`)),
      true,
      `expected staging artifact ${spec.name}${suffix}`
    );
  }
  for (const mapSuffix of MAP_SUFFIXES) {
    const mapJson = JSON.parse(
      fs.readFileSync(path.join(stagingDir, `${spec.name}${mapSuffix}`), 'utf8')
    );
    assert.strictEqual(mapJson.version, 3);
    assert.ok(
      Array.isArray(mapJson.sources) &&
        mapJson.sources.length > 0 &&
        mapJson.sources.some((s) => s.includes('src/core/') && s.endsWith('.ts')),
      `expected ${spec.name}${mapSuffix} to reference src/core/**/*.ts`
    );
  }

  const assertLoaded = (mod) => {
    assert.deepStrictEqual(Object.keys(mod).sort(compareLex), spec.expectedExports);
    spec.smoke(mod);
  };

  const cjsPath = path.join(stagingDir, `${spec.name}.cjs.js`);
  delete require.cache[cjsPath];
  assertLoaded(require(cjsPath));

  const esmPath = path.join(stagingDir, `${spec.name}.esm.mjs`);
  assertLoaded(await import(`${pathToFileURL(esmPath).href}?t=${Date.now()}`));

  const umdGlobal = `jStatCore_${spec.name}`;
  const umdSource = fs.readFileSync(path.join(stagingDir, `${spec.name}.js`), 'utf8');
  const minSource = fs.readFileSync(path.join(stagingDir, `${spec.name}.min.js`), 'utf8');
  assert.ok(minSource.length < umdSource.length, `${spec.name}.min.js must be smaller than .js`);
  for (const [filename, src] of [
    [`${spec.name}.js`, umdSource],
    [`${spec.name}.min.js`, minSource],
  ]) {
    const ctx = vm.createContext({});
    vm.runInContext(src, ctx, { filename });
    assertLoaded(ctx[umdGlobal]);
  }

  assertDtsExports(stagingDir, spec.name, spec.expectedExports);
}

function assertSeededParity(seed, label, coreRun, v1Run) {
  assertBitIdentical(
    withPoisonedMathRandomSync(() => coreRun(createSeededRandom(seed))),
    withOracleSeededRandom(seed, v1Run),
    label
  );
}

function unary(values) {
  return values.map((v) => [v]);
}

function tuples(size, flat) {
  const out = [];
  for (let i = 0; i < flat.length; i += size) {
    out.push(flat.slice(i, i + size));
  }
  return out;
}

const MAT_2X2 = [
  [1, 2],
  [3, 4],
];
const MAT_2X3 = [
  [1, 2, 3],
  [4, 5, 6],
];
const MAT_3X3 = [
  [1, 2, 3],
  [4, 5, 6],
  [7, 8, 9],
];
const SYM_3X3 = [
  [1, 2, 3],
  [2, 4, 5],
  [3, 5, 6],
];
const V4 = [1, 2, 3, 4];
const V5 = [1, 2, 3, 4, 5];
const V8 = [1, 2, 3, 4, 5, 6, 7, 8];
const SKEW5 = [1, 2, 2, 4, 10];
const PCT5 = [15, 20, 35, 40, 50];
const POOLED_A = [
  [1, 2, 3],
  [4, 5, 6],
];
const POOLED_B = [
  [1, 3, 5],
  [2, 4, 6, 8],
];
const FN_FIXTURES = [() => {}, function fn() {}, Math.sin, Array.isArray, class C {}];
const NON_FN_FIXTURES = [true, [], {}, 'fn', 123, null, undefined];
const NUM_FIXTURES = [0, -0, 42, -1.1, 5e3, NaN, Infinity, -Infinity];
const NON_NUM_FIXTURES = ['123', '', true, null, undefined, [], {}];

const UTILS_PARITY_TABLE = {
  calcRdx: tuples(2, [
    1e5,
    1e10,
    1e10,
    1e5,
    -1e5,
    -1e10,
    0,
    1,
    0.5,
    0.25,
    1e-5,
    1e-10,
    Infinity,
    1,
    NaN,
    1,
  ]),
  isArray: unary([[], [1, 2], [[1], [2]], {}, { 0: 1, length: 1 }, '123', 123, null, undefined]),
  // Excludes ES2015 async/generator functions where v2 intentionally returns true vs 1.x false.
  isFunction: unary([...FN_FIXTURES, ...NON_FN_FIXTURES]),
  isNumber: unary([...NUM_FIXTURES, ...NON_NUM_FIXTURES]),
  toVector: unary([[], [1, 2, 3], MAT_2X2, [1, [2, 3], 4], [[]], [[1], [], [2, 3]]]),
};

const MATRIX_DECLARATIVE_PARITY = {
  arange: [
    [5],
    [1, 5],
    [5, 1, -1],
    [1, 5, 2],
    [5, 5],
    [1, 5, -1],
    [5, 1, 1],
    [1, 5, 0],
    [1, 5, NaN],
    [5, 5, 0],
  ],
  create: [
    [3, (r, c) => r * 10 + c],
    [2, 3, (r, c) => r + c],
    [0, 3, () => 1],
    [2, 0, () => 1],
  ],
  diagonal: unary([[1, 2, 3], [7], []]),
  identity: [[3], [2, 4], [4, 2], [0]],
  ones: [[3], [2, 3], [0], [2, 0]],
  seq: [
    [0, 1, 5],
    [1, 10, 4],
    [0, 1, 5, (x, idx) => x * 2 + idx],
    [-2, 2, 5],
    [5, 5, 1],
  ],
  zeros: [[3], [2, 4], [0], [2, 0]],
  // Excludes copy([1, NaN]) where 1.x throws NaN.map is not a function.
  copy: unary([[1, 2, 3], MAT_2X3, []]),
  // Excludes 1.x-throwing empty-matrix guards (cols/dimensions/diag/antidiag/symmetric/transpose).
  symmetric: unary([SYM_3X3, MAT_2X2, MAT_2X3, [[5]]]),
  transpose: unary([[1, 2, 3], [[1], [2], [3]], MAT_2X3, [[1, 2, 3]], [[42]]]),
  antidiag: unary([MAT_2X2, MAT_3X3, [[9]]]),
  col: tuples(2, [MAT_3X3, 1, MAT_3X3, [0, 2], MAT_3X3, []]),
  cola: tuples(2, [MAT_3X3, 0, MAT_3X3, 2]),
  cols: unary([MAT_2X3, [1, 2, 3], [[]]]),
  diag: unary([MAT_2X2, MAT_3X3, [[9]]]),
  dimensions: unary([MAT_2X3, [1, 2, 3]]),
  row: tuples(2, [MAT_3X3, 1, MAT_3X3, [2, 0], MAT_3X3, []]),
  rowa: tuples(2, [MAT_3X3, 0, MAT_3X3, 2]),
  rows: unary([MAT_2X3, [1, 2, 3], []]),
  slice: [
    [MAT_3X3, { row: 1, col: 2 }],
    [MAT_3X3, { row: 1, col: { start: 1 } }],
    [MAT_3X3, { row: 0, col: { start: 0, end: 3, step: 2 } }],
    [MAT_3X3, { col: 1, row: { start: 1, end: 3 } }],
    [MAT_3X3, { row: { end: 2 }, col: { start: 1 } }],
    [MAT_3X3, { row: { start: -2 }, col: { end: -1 } }],
    [MAT_3X3],
  ],
};

const MATRIX_EXPLICIT_PARITY_NAMES = ['alter', 'clear', 'cumreduce', 'map', 'rand', 'sliceAssign'];

const VECTOR_EXACT_PARITY_TABLE = {
  sum: unary([[], [5], V4, [-2.5, 0, 7.5], [1, NaN, 3]]),
  sumsqrd: unary([[], [3], V4, [-2, 3, -4]]),
  sumsqerr: unary([[], [5], V4, [2, 2, 2]]),
  sumrow: unary([[], [5], V4]),
  product: unary([[], [5], V4, [2, 0, 5], [-2, 3, -4]]),
  min: unary([[], [5], [3, -1, 7, 2], [-5, -1, -9]]),
  max: unary([[], [5], [3, -1, 7, 2], [-5, -1, -9]]),
  mean: unary([[], [5], V4, [-2, 0, 2]]),
  meansqerr: unary([[], [5], V4, [2, 2, 2]]),
  cumsum: unary([[], [5], V4, [-1, 5, -3]]),
  cumprod: unary([[], [5], V4, [2, 0, 5]]),
  diff: unary([[], [5], [1, 4, 9, 16], [10, 3, -2]]),
  range: unary([[], [5], [3, -1, 7, 2]]),
  variance: [[V4], [V4, false], [V4, true], [V4, 1], [[5]], [[5], true], [[]]],
  pooledvariance: unary([POOLED_A, POOLED_B]),
  deviation: unary([[], [5], V4]),
  stdev: [[V4], [V4, false], [V4, true], [[5]], [[]]],
  pooledstdev: unary([POOLED_A, POOLED_B]),
  meandev: unary([[], [5], V4, [2, 2, 2]]),
  coeffvar: unary([V4, [5], []]),
  stanMoment: tuples(2, [V5, 2, SKEW5, 3, SKEW5, 4, [], 3]),
  skewness: unary([V5, SKEW5, []]),
  kurtosis: unary([V5, SKEW5, []]),
  median: unary([[], [5], [3, 1, 2], [4, 1, 3, 2]]),
  meddev: unary([[], [5], V5, SKEW5]),
  mode: unary([[], [5], [1, 2, 2, 3], [3, 1, 2, 1, 3]]),
  // Excludes V2-VEC-UNIQUE-TYPE-COERCION & V2-VEC-UNIQUE-PROTO-KEY.
  unique: unary([[], [3, 1, 2, 1, 3, 4], ['a', 'b', 'a']]),
  // Excludes V2-VEC-RANK-PROTO-KEY.
  rank: unary([[], [10, 20, 30], [3, 1, 2, 1], [5, 5, 5]]),
  quartiles: unary([[], [5], V4, V8]),
  // Excludes V2-VEC-QUANTILES-EMPTY.
  quantiles: [
    [V5, [0, 0.25, 0.5, 0.75, 1]],
    [V5, [0.25, 0.75], 0.5, 0.5],
  ],
  // Excludes ADR-004 top-interval and ADR-005 exclusive out-of-range defect cases.
  percentile: [
    ...tuples(2, [PCT5, 0, PCT5, 0.25, PCT5, 0.4, PCT5, 0.5, PCT5, 1, [], 0.5]),
    [PCT5, 0.4, true],
    [PCT5, 0.5, true],
  ],
  percentileOfScore: [
    [V4, 3],
    [V4, 3, 'weak'],
    [V4, 3, 'strict'],
    [[], 3],
  ],
  // Excludes constant non-empty arrays where 1.x attaches a 'NaN' property to the array.
  histogram: [[V8], [V8, 2], [[0, 1, 2, 10], 5], [[]]],
  // Excludes arr1.length < arr2.length where 1.x omits length-mismatch checking.
  covariance: tuples(2, [V4, [2, 4, 6, 8], V4, [4, 1, 3, 2], [1], [2], [], [], [1, 2, 3], [1, 2]]),
  corrcoeff: tuples(2, [V4, [2, 4, 6, 8], V4, [8, 6, 4, 2], V4, [4, 1, 3, 2], [], []]),
  spearmancoeff: [
    [V4, [5, 6, 9, 7]],
    [
      [1, 2, 2, 4],
      [10, 20, 30, 40],
    ],
    [V4, [4, 3, 2, 1]],
    [[], []],
  ],
};

const VECTOR_EXPLICIT_PARITY_NAMES = ['geomean'];

const SPECIAL_NON_SAMPLER_PARITY_TABLE = {
  // Excludes overflow/asymptotic v2 improvements (gammap a>=172, gammafn x<=-171,
  // permutation n>170, ibeta/betacf a,b>=5000, loggam(-Infinity)).
  gammaln: unary([0.25, 0.5, 1, 2, 7, 10, 50, 100]),
  loggam: unary([0.25, 0.5, 1, 2, 5, 7, 7.5, 10, 50, 100]),
  gammafn: unary([-1.5, -0.5, -3.6e-16, 0, 0.2, 0.5, 1, 5, 10, 171.6, 171.6243769536076]),
  gammap: tuples(2, [2, 0, 2, -1, 0, 1, 5, 4, 5, 5, 5, 7]),
  lowRegGamma: tuples(2, [2, 0, 2, -1, 0, 1, 0.5, 1.5, 1, 2, 5, 5, 4, 5]),
  gammapinv: tuples(2, [0, 2, 1, 2, 0.25, 0.5, 0.5, 1, 0.9, 5]),
  factorial: unary([-1, 0, 0.5, 1, 5, 15, 170, 171]),
  factorialln: unary([-1, 0, 1, 5, 20, 171]),
  combination: tuples(2, [5, 2, 10, 0, 5, 6, 170, 2, 171, 2, 200, 3, 1100, 550]),
  combinationln: tuples(2, [5, 2, 5, 6, 200, 30, 1100, 550]),
  permutation: tuples(2, [5, 0, 5, 2, 5, 5, 5, 6, -1, 2]),
  betafn: tuples(2, [0, 1, -1, 2, 1, 1, 2, 3, 0.5, 0.5, 85, 86, 100, 100]),
  betaln: tuples(2, [1, 1, 2, 3, 0.5, 2.5, 85, 86, 1000, 1000]),
  betacf: tuples(
    3,
    [0, 2, 3, 0.2, 2, 3, 0.8, 2, 3, 0.25, 0.5, 2.5, 0.5, 2, 4, 0.5, 7, 10, 1, 8, 2]
  ),
  ibeta: tuples(3, [-0.1, 2, 3, 1.1, 2, 3, 0, 2, 3, 1, 2, 3, 0.3, 2, 5, 0.7, 5, 2]),
  ibetainv: tuples(3, [0, 2, 3, 1, 2, 3, 0.25, 0.5, 2, 0.5, 2, 3, 0.9, 5, 2]),
  erf: unary([-Infinity, -3, -1, 0, 0.5, 1, 2, Infinity]),
  erfc: unary([-2, -1, 0, 0.5, 1, 2]),
  erfcinv: unary([-0.5, 0, 0.01, 0.5, 1, 1.5, 2, 2.5]),
};

const SPECIAL_SAMPLER_PARITY_NAMES = ['randg', 'randn'];

describe('M02 pure-core export inventory and pure-leaf DAG', () => {
  test('exports exact inventory across utils, matrix, vector, special, version, and types', () => {
    const utilsKeys = Object.keys(utilsModule).sort(compareLex);
    const matrixKeys = Object.keys(matrixModule).sort(compareLex);
    const vectorKeys = Object.keys(vectorModule).sort(compareLex);
    const specialKeys = Object.keys(specialModule).sort(compareLex);

    assert.deepStrictEqual(utilsKeys, EXPECTED_UTILS_EXPORTS);
    assert.deepStrictEqual(matrixKeys, EXPECTED_MATRIX_EXPORTS);
    assert.deepStrictEqual(vectorKeys, EXPECTED_VECTOR_EXPORTS);
    assert.deepStrictEqual(specialKeys, EXPECTED_SPECIAL_EXPORTS);
    assert.deepStrictEqual(Object.keys(versionModule).sort(compareLex), EXPECTED_VERSION_EXPORTS);
    assert.deepStrictEqual(Object.keys(typesModule), []);
    assert.strictEqual(versionModule.JSTAT_V2_VERSION, '2.0.0');

    const union = new Set([...utilsKeys, ...matrixKeys, ...vectorKeys, ...specialKeys]);
    assert.strictEqual(union.size, 89);
    assert.deepStrictEqual(Array.from(union).sort(compareLex), ALL_89_MATH_NAMES);

    for (const key of utilsKeys) {
      assert.strictEqual(typeof utilsModule[key], 'function', `utils.${key}`);
      assert.strictEqual(typeof jStat.utils[key], 'function', `jStat.utils.${key}`);
    }
    for (const [modName, mod, keys] of [
      ['matrix', matrixModule, matrixKeys],
      ['vector', vectorModule, vectorKeys],
      ['special', specialModule, specialKeys],
    ]) {
      for (const key of keys) {
        assert.strictEqual(typeof mod[key], 'function', `${modName}.${key}`);
        assert.strictEqual(typeof jStat[key], 'function', `jStat.${key}`);
      }
    }
  });

  test('src/core/**/*.ts enforces pure-leaf isolation and zero circular imports', () => {
    const { files, graph, violations } = analyzeCoreModuleGraph(CORE_DIR);
    assert.ok(files.length > 0, 'expected TypeScript files under src/core/');
    for (const name of EXPECTED_M02_ENTRYPOINTS) {
      assert.strictEqual(files.includes(`${name}.ts`), true, `expected src/core/${name}.ts`);
    }
    assert.deepStrictEqual(violations, []);
    assert.deepStrictEqual(findGraphCycles(graph), []);

    // Scanner & cycle-detector self-tests.
    const multiLineSample = [
      "// import fs from 'node:fs';",
      "/* const x = require('node:path'); */",
      'const note = "import(\'node:os\')";',
      'export {\n  alpha,\n  beta,\n} from "./sub/mod.ts";',
      "import type { Vector } from './types.ts';",
    ].join('\n');
    const parsedSafe = extractModuleSpecifiers('sample.ts', multiLineSample);
    assert.deepStrictEqual(parsedSafe.forbiddenLoads, []);
    assert.deepStrictEqual(
      parsedSafe.specifiers.map((s) => s.specifier),
      ['./sub/mod.ts', './types.ts']
    );

    const parsedBad = extractModuleSpecifiers(
      'bad.ts',
      "const a = require('node:fs');\nconst b = await import('./x.ts');\n"
    );
    assert.strictEqual(parsedBad.forbiddenLoads.length, 2);

    // Isolated negative fixture exercising all 4 pure-leaf rejection rules + scanned cycle.
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'jstat-m02-dag-'));
    try {
      const tmpCore = path.join(tmpRoot, 'core');
      fs.mkdirSync(tmpCore, { recursive: true });
      fs.writeFileSync(path.join(tmpRoot, 'outside.ts'), 'export const outside = 1;\n');
      fs.writeFileSync(
        path.join(tmpCore, 'bad.ts'),
        [
          "import fs from 'node:fs';",
          "import { u } from './utils.js';",
          "import { outside } from '../outside.ts';",
          "import { missing } from './missing.ts';",
          "import { b } from './b.ts';",
          'export const bad = [fs, u, outside, missing, b];',
        ].join('\n')
      );
      fs.writeFileSync(
        path.join(tmpCore, 'b.ts'),
        "import { bad } from './bad.ts';\nexport const b = bad;\n"
      );

      const neg = analyzeCoreModuleGraph(tmpCore);
      assert.deepStrictEqual(neg.violations, [
        "bad.ts:1 non-relative import 'node:fs'",
        "bad.ts:2 missing .ts extension in './utils.js'",
        "bad.ts:3 escapes src/core via '../outside.ts'",
        "bad.ts:4 missing target './missing.ts'",
      ]);
      assert.deepStrictEqual(neg.graph.get('bad.ts'), ['b.ts']);
      assert.deepStrictEqual(neg.graph.get('b.ts'), ['bad.ts']);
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
    assert.deepStrictEqual(
      findGraphCycles(
        new Map([
          ['a.ts', ['b.ts', 'c.ts']],
          ['b.ts', ['d.ts']],
          ['c.ts', ['d.ts']],
          ['d.ts', []],
        ])
      ),
      []
    );
  });
});

describe('M02 89-function differential oracle parity against 1.x dist/jstat.js', () => {
  test('utils (5/5): calcRdx, isArray, isFunction, isNumber, toVector match dist/jstat.js', () => {
    for (const [name, argSets] of Object.entries(UTILS_PARITY_TABLE)) {
      for (let i = 0; i < argSets.length; i += 1) {
        assertBitIdentical(
          utilsModule[name](...argSets[i]),
          jStat.utils[name](...argSets[i]),
          `utils.${name}#${i}`
        );
      }
    }
  });

  test('matrix (26/26): creation, access, arange(1, 5, 0), sliceAssign, and transforms', () => {
    assert.deepStrictEqual(matrixModule.arange(1, 5, 0), [1, 2, 3, 4]);
    assert.deepStrictEqual(matrixModule.arange(1, 5, 0), jStat.arange(1, 5, 0));

    for (const [name, argSets] of Object.entries(MATRIX_DECLARATIVE_PARITY)) {
      for (let i = 0; i < argSets.length; i += 1) {
        const coreArgs = argSets[i].map((a) => (typeof a === 'function' ? a : structuredClone(a)));
        const v1Args = argSets[i].map((a) => (typeof a === 'function' ? a : structuredClone(a)));
        assertBitIdentical(
          matrixModule[name](...coreArgs),
          jStat[name](...v1Args),
          `matrix.${name}#${i}`
        );
      }
    }

    // Clone A and rcSlice per call because 1.x sliceAssign mutates rcSlice in place.
    const sliceAssignCases = [
      [{ row: 1, col: 2 }, 99],
      [{ row: 0, col: { start: 1, end: 3 } }, [10, 20]],
      [{ col: 2, row: { start: 0, end: 2 } }, [30, 40]],
      [
        { row: { start: 1, end: 3 }, col: { start: 1, end: 3 } },
        [
          [7, 8],
          [9, 10],
        ],
      ],
    ];
    for (let i = 0; i < sliceAssignCases.length; i += 1) {
      const [spec, values] = sliceAssignCases[i];
      const coreMat = structuredClone(MAT_3X3);
      const v1Mat = structuredClone(MAT_3X3);
      const coreSpec = structuredClone(spec);
      const coreRet = matrixModule.sliceAssign(coreMat, coreSpec, structuredClone(values));
      const v1Ret = jStat.sliceAssign(v1Mat, structuredClone(spec), structuredClone(values));
      assertBitIdentical(coreRet, v1Ret, `sliceAssign ret#${i}`);
      assertBitIdentical(coreMat, v1Mat, `sliceAssign mat#${i}`);
      assert.deepStrictEqual(coreSpec, spec, `sliceAssign must not mutate rcSlice#${i}`);
    }

    // Multi-row and 1D parity for map, cumreduce, alter, clear.
    const mapFn = (val, r, c) => val * 10 + r * 3 + c;
    const sumFn = (acc, val) => acc + val;
    for (const fixture of [[1, 2, 3], MAT_2X3]) {
      assertBitIdentical(
        matrixModule.map(structuredClone(fixture), mapFn, false),
        jStat.map(structuredClone(fixture), mapFn, false),
        'map non-mutating'
      );
      assertBitIdentical(
        matrixModule.cumreduce(structuredClone(fixture), sumFn, false),
        jStat.cumreduce(structuredClone(fixture), sumFn, false),
        'cumreduce non-mutating'
      );
      const coreAlterIn = structuredClone(fixture);
      const v1AlterIn = structuredClone(fixture);
      assert.strictEqual(matrixModule.alter(coreAlterIn, mapFn), coreAlterIn);
      assert.strictEqual(jStat.alter(v1AlterIn, mapFn), v1AlterIn);
      assertBitIdentical(coreAlterIn, v1AlterIn, 'alter multi-row/1D');

      const coreClearIn = structuredClone(fixture);
      const v1ClearIn = structuredClone(fixture);
      assert.strictEqual(matrixModule.clear(coreClearIn), coreClearIn);
      assert.strictEqual(jStat.clear(v1ClearIn), v1ClearIn);
      assertBitIdentical(coreClearIn, v1ClearIn, 'clear multi-row/1D');
    }
  });

  test('matrix single-row unwrapping parity: map, cumreduce, alter, and clear on [[1, 2]]', () => {
    const mapFn = (val, r, c) => val * 10 + r + c;
    const sumFn = (acc, val) => acc + val;

    const mapFalseIn = [[1, 2]];
    const mapFalseOut = matrixModule.map(mapFalseIn, mapFn, false);
    assert.deepStrictEqual(mapFalseOut, [10, 21]);
    assert.deepStrictEqual(mapFalseOut, jStat.map([[1, 2]], mapFn, false));
    assert.deepStrictEqual(mapFalseIn, [[1, 2]]);
    assert.notStrictEqual(mapFalseOut, mapFalseIn[0]);

    const cumFalseIn = [[1, 2]];
    const cumFalseOut = matrixModule.cumreduce(cumFalseIn, sumFn, false);
    assert.deepStrictEqual(cumFalseOut, [1, 3]);
    assert.deepStrictEqual(cumFalseOut, jStat.cumreduce([[1, 2]], sumFn, false));
    assert.deepStrictEqual(cumFalseIn, [[1, 2]]);
    assert.notStrictEqual(cumFalseOut, cumFalseIn[0]);

    for (const [label, coreCall, v1Call, expected] of [
      [
        'map(true)',
        (a) => matrixModule.map(a, mapFn, true),
        (a) => jStat.map(a, mapFn, true),
        [10, 21],
      ],
      [
        'cumreduce(true)',
        (a) => matrixModule.cumreduce(a, sumFn, true),
        (a) => jStat.cumreduce(a, sumFn, true),
        [1, 3],
      ],
      ['alter', (a) => matrixModule.alter(a, mapFn), (a) => jStat.alter(a, mapFn), [10, 21]],
      ['clear', (a) => matrixModule.clear(a), (a) => jStat.clear(a), [0, 0]],
    ]) {
      assertSingleRowMutateParity(label, coreCall, v1Call, expected);
    }
  });

  test('vector (37/37): aggregate, dispersion, order, and association match dist/jstat.js', () => {
    for (const [name, argSets] of Object.entries(VECTOR_EXACT_PARITY_TABLE)) {
      for (let i = 0; i < argSets.length; i += 1) {
        assertBitIdentical(
          vectorModule[name](...structuredClone(argSets[i])),
          jStat[name](...structuredClone(argSets[i])),
          `vector.${name}#${i}`
        );
      }
    }
    // geomean uses compensated log-space summation (REQ-020): relative tolerance on positives.
    for (const vec of [[1, 2, 4, 8], [2, 8], [1.5, 3.5, 9.25], [5]]) {
      assertOracleClose(vectorModule.geomean(vec), jStat.geomean(vec), 1e-12, `geomean(${vec})`);
    }
    for (const edgeVec of [[], [0, 4], [Infinity, 4], [0, Infinity], [1, NaN], [-1, 4]]) {
      assertBitIdentical(
        vectorModule.geomean(edgeVec),
        jStat.geomean(edgeVec),
        `geomean(${edgeVec})`
      );
    }
  });

  test('special (19/19 non-samplers): gamma, combinatorics, beta, and erf match 1.x', () => {
    for (const [name, argSets] of Object.entries(SPECIAL_NON_SAMPLER_PARITY_TABLE)) {
      for (let i = 0; i < argSets.length; i += 1) {
        assertBitIdentical(
          specialModule[name](...argSets[i]),
          jStat[name](...argSets[i]),
          `special.${name}(${argSets[i].join(', ')})`
        );
      }
    }
  });

  test('seeded samplers (3/3): exact draw-order parity for rand, randn, and scalar randg', () => {
    const samplerCases = [
      ['m02-rand-sq', 'rand(3)', (r) => matrixModule.rand(3, r), () => jStat.rand(3)],
      ['m02-rand-rect', 'rand(2, 4)', (r) => matrixModule.rand(2, 4, r), () => jStat.rand(2, 4)],
      [
        'm02-rand-nan',
        'rand(2, NaN)',
        (r) => matrixModule.rand(2, NaN, r),
        () => jStat.rand(2, NaN),
      ],
      ['m02-rand-zero', 'rand(0)', (r) => matrixModule.rand(0, r), () => jStat.rand(0)],
      [
        'm02-randn-scalar',
        'randn scalar stream',
        (r) => Array.from({ length: 10 }, () => specialModule.randn(r)),
        () => Array.from({ length: 10 }, () => jStat.randn()),
      ],
      ['m02-randn-sq', 'randn(3)', (r) => specialModule.randn(3, r), () => jStat.randn(3)],
      [
        'm02-randn-rect',
        'randn(2, 4)',
        (r) => specialModule.randn(2, 4, r),
        () => jStat.randn(2, 4),
      ],
      [
        'm02-randn-undef',
        'randn(2, undefined)',
        (r) => specialModule.randn(2, undefined, r),
        () => jStat.randn(2, undefined),
      ],
    ];
    for (const [seed, label, coreRun, v1Run] of samplerCases) {
      assertSeededParity(seed, label, coreRun, v1Run);
    }

    for (const shape of [0.25, 0.5, 1, 2.5, 5]) {
      assertSeededParity(
        `m02-randg-scalar-${shape}`,
        `randg(${shape})`,
        (rng) => Array.from({ length: 10 }, () => specialModule.randg(shape, rng)),
        () => Array.from({ length: 10 }, () => jStat.randg(shape))
      );
    }

    // Separate v2 boundary contracts excluded from 1.x parity:
    // 1.x randn(0) falls into scalar branch and randn(2, 0) coerces m=0 to 2;
    // 1.x randg(undefined/0) captures oalph before defaulting shape to 1.
    let zeroDimDraws = 0;
    const spyRng = () => {
      zeroDimDraws += 1;
      return 0.5;
    };
    assert.deepStrictEqual(specialModule.randn(0, spyRng), []);
    assert.deepStrictEqual(specialModule.randn(2, 0, spyRng), [[], []]);
    assert.strictEqual(zeroDimDraws, 0);

    const seed = 'm02-randg-default-v2';
    const expectedUnit = specialModule.randg(1, createSeededRandom(seed));
    assert.strictEqual(specialModule.randg(createSeededRandom(seed)), expectedUnit);
    assert.strictEqual(specialModule.randg(undefined, createSeededRandom(seed)), expectedUnit);
    assert.strictEqual(specialModule.randg(0, createSeededRandom(seed)), expectedUnit);
  });

  test('differential parity catalog covers all 89 pure-core functions without omission', () => {
    const covered = new Set([
      ...Object.keys(UTILS_PARITY_TABLE),
      ...Object.keys(MATRIX_DECLARATIVE_PARITY),
      ...MATRIX_EXPLICIT_PARITY_NAMES,
      ...Object.keys(VECTOR_EXACT_PARITY_TABLE),
      ...VECTOR_EXPLICIT_PARITY_NAMES,
      ...Object.keys(SPECIAL_NON_SAMPLER_PARITY_TABLE),
      ...SPECIAL_SAMPLER_PARITY_NAMES,
    ]);
    assert.strictEqual(covered.size, 89);
    assert.deepStrictEqual(Array.from(covered).sort(compareLex), ALL_89_MATH_NAMES);
  });
});

describe('M02 ES2020 Rollup staging build verification (isolated, non-clobbering)', () => {
  test('npm run build compiles all 6 M02 entrypoints into .build-staging/ safely', async () => {
    const mkSpec = (name, expectedExports, smoke) => ({ name, expectedExports, smoke });
    const runtimeSpecs = [
      mkSpec('utils', EXPECTED_UTILS_EXPORTS, (m) => assert.strictEqual(m.isNumber(42), true)),
      mkSpec('matrix', EXPECTED_MATRIX_EXPORTS, (m) => assert.strictEqual(m.cols([]), 1)),
      mkSpec('vector', EXPECTED_VECTOR_EXPORTS, (m) => assert.strictEqual(m.sum([1, 2, 3]), 6)),
      mkSpec('special', EXPECTED_SPECIAL_EXPORTS, (m) => assert.strictEqual(m.factorial(5), 120)),
      mkSpec('version', EXPECTED_VERSION_EXPORTS, (m) =>
        assert.strictEqual(m.JSTAT_V2_VERSION, '2.0.0')
      ),
    ];

    await withIsolatedStagingBuild(ROOT_DIR, async ({ stagingDir }) => {
      for (const spec of runtimeSpecs) {
        await verifyRuntimeStagingEntry(stagingDir, spec);
      }

      // Type-only entrypoint (`types.ts`): verify artifacts, v3 sourcemaps, and declarations.
      for (const suffix of ARTIFACT_SUFFIXES) {
        assert.strictEqual(fs.existsSync(path.join(stagingDir, `types${suffix}`)), true);
      }
      for (const mapSuffix of MAP_SUFFIXES) {
        const mapJson = JSON.parse(
          fs.readFileSync(path.join(stagingDir, `types${mapSuffix}`), 'utf8')
        );
        assert.strictEqual(mapJson.version, 3);
        assert.strictEqual(Array.isArray(mapJson.sources), true);
      }
      const coreTypes =
        'Vector Matrix Rng Dimensions MatrixSliceSpec OlsResult RegressTResult'.split(' ');
      assertDtsExports(stagingDir, 'types', coreTypes);
    });
  });
});
