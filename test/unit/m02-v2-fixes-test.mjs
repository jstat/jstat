import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { after, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import * as matrixModule from '../../src/core/matrix.ts';
import * as specialModule from '../../src/core/special.ts';
import * as utilsModule from '../../src/core/utils.ts';
import * as vectorModule from '../../src/core/vector.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..', '..');
const CORE_DIR = path.join(ROOT_DIR, 'src', 'core');
const EXPECTATIONS_DIR = path.resolve(__dirname, '..', 'v2-fixes', 'expectations');

const require = createRequire(import.meta.url);
const jStat = require('../fixtures/jstat-1.9.6.js');
const { createSeededRandom } = require('../helpers.js');
const { evaluateV2Spec } = require('../helpers-gate.js');
const { withApiSeededRandom } = require('../v2-fixes/utils.js');

const EXPECTED_M02_SPEC_IDS = [
  'V2-MAT-COLS-EMPTY',
  'V2-SPEC-RANDG-MATRIX',
  'V2-VEC-PERCENTILE-EXCL-LOW',
  'V2-VEC-PERCENTILE-EXCL-ONE',
  'V2-VEC-PERCENTILE-EXCL-ZERO',
  'V2-VEC-PERCENTILE-TOP-EXCL',
  'V2-VEC-PERCENTILE-TOP-INCL',
  'V2-VEC-QUANTILES-EMPTY',
  'V2-VEC-RANK-PROTO-KEY',
  'V2-VEC-UNIQUE-PROTO-KEY',
  'V2-VEC-UNIQUE-TYPE-COERCION',
];

const EXPECTED_M02_CORE_ENTRYPOINTS = [
  'matrix.ts',
  'special.ts',
  'types.ts',
  'utils.ts',
  'vector.ts',
  'version.ts',
];

const ORIG_MATH_RANDOM = Math.random;
const ORIG_JSTAT_RANDOM = jStat._random_fn;

after(() => {
  assert.strictEqual(Math.random, ORIG_MATH_RANDOM, 'Math.random must be restored');
  assert.strictEqual(jStat._random_fn, ORIG_JSTAT_RANDOM, 'jStat._random_fn must be restored');
});

function compareLex(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

function unseededSentinelRng() {
  throw new Error('m02CoreAdapter requires setRandom(fn) before invoking samplers');
}

function createM02CoreAdapter(initialRng = unseededSentinelRng) {
  if (typeof initialRng !== 'function') {
    throw new TypeError('initialRng must be a function');
  }
  let currentRng = initialRng;

  return {
    utils: { ...utilsModule },
    ...matrixModule,
    ...vectorModule,
    ...specialModule,
    setRandom(nextRng) {
      if (typeof nextRng !== 'function') {
        throw new TypeError('setRandom requires a function');
      }
      const prev = currentRng;
      currentRng = nextRng;
      return prev;
    },
    getCurrentRng() {
      return currentRng;
    },
    rand(rows, cols) {
      return cols === undefined
        ? matrixModule.rand(rows, currentRng)
        : matrixModule.rand(rows, cols, currentRng);
    },
    randn(n, m) {
      if (n === undefined && m === undefined) {
        return specialModule.randn(currentRng);
      }
      if (m === undefined) {
        return specialModule.randn(n, currentRng);
      }
      return specialModule.randn(n, m, currentRng);
    },
    randg(shape, n, m) {
      if (n === undefined && m === undefined) {
        return specialModule.randg(shape, currentRng);
      }
      if (m === undefined) {
        return specialModule.randg(shape, n, currentRng);
      }
      return specialModule.randg(shape, n, m, currentRng);
    },
  };
}

function loadM02Expectations() {
  const fileNames = fs
    .readdirSync(EXPECTATIONS_DIR, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.js'))
    .map((entry) => entry.name)
    .sort(compareLex);

  const m02Specs = [];
  for (const fileName of fileNames) {
    const specs = require(path.join(EXPECTATIONS_DIR, fileName));
    for (const spec of specs) {
      if (spec.milestone === 'M02') {
        m02Specs.push(spec);
      }
    }
  }

  return { fileNames, m02Specs };
}

async function withPoisonedMathRandom(fn) {
  const saved = Math.random;
  Math.random = () => {
    throw new Error('Math.random must never be invoked by src/core/**');
  };
  try {
    return await fn();
  } finally {
    Math.random = saved;
  }
}

function listCoreTsFiles(dir, rootDir = dir) {
  const results = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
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

function skipTrivia(source, startIndex, startLine) {
  let idx = startIndex;
  let line = startLine;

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
    } else {
      break;
    }
  }

  return { nextIndex: idx, nextLine: line };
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

function readCodeToken(source, idx, line) {
  const ch = source[idx];
  if (isIdentStart(ch)) {
    let end = idx + 1;
    while (end < source.length && isIdentPart(source[end])) {
      end += 1;
    }
    return { token: { kind: 'ident', value: source.slice(idx, end), line }, nextIndex: end };
  }
  if (
    ch === '?' &&
    source[idx + 1] === '.' &&
    !(source[idx + 2] >= '0' && source[idx + 2] <= '9')
  ) {
    return { token: { kind: 'punct', value: '?.', line }, nextIndex: idx + 2 };
  }
  return { token: { kind: 'punct', value: ch, line }, nextIndex: idx + 1 };
}

function tokenizeTs(source) {
  const tokens = [];
  const tplDepths = [];
  let idx = 0;
  let line = 1;

  while (idx < source.length) {
    const trivia = skipTrivia(source, idx, line);
    idx = trivia.nextIndex;
    line = trivia.nextLine;
    if (idx >= source.length) {
      break;
    }
    const ch = source[idx];
    if (ch === "'" || ch === '"' || ch === '`') {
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
    } else if (ch === '}' && tplDepths.length > 0 && tplDepths[tplDepths.length - 1] === 0) {
      tplDepths.pop();
      const res = readStringLike(source, idx + 1, line, '`', false);
      tokens.push(res.token);
      if (res.enterExpr) {
        tplDepths.push(0);
      }
      idx = res.nextIndex;
      line = res.nextLine;
    } else {
      if (ch === '}' && tplDepths.length > 0) {
        tplDepths[tplDepths.length - 1] -= 1;
      }
      const code = readCodeToken(source, idx, line);
      tokens.push(code.token);
      idx = code.nextIndex;
    }
  }

  return tokens;
}

function findMatchingBrace(tokens, openIndex) {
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
  return -1;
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

function matchMathRandomAccess(tokens, index) {
  const tok = tokens[index];
  if (tok.kind !== 'ident' || tok.value !== 'Math') {
    return null;
  }
  const t1 = tokens[index + 1];
  const t2 = tokens[index + 2];
  const t3 = tokens[index + 3];
  const t4 = tokens[index + 4];
  if (t1?.kind === 'punct' && (t1.value === '.' || t1.value === '?.')) {
    if (t2?.kind === 'ident' && t2.value === 'random') {
      return `Math${t1.value}random`;
    }
    if (
      t1.value === '?.' &&
      t2?.kind === 'punct' &&
      t2.value === '[' &&
      t3?.kind === 'string' &&
      t3.value === 'random' &&
      t4?.kind === 'punct' &&
      t4.value === ']'
    ) {
      return "Math?.['random']";
    }
  }
  if (
    t1?.kind === 'punct' &&
    t1.value === '[' &&
    t2?.kind === 'string' &&
    t2.value === 'random' &&
    t3?.kind === 'punct' &&
    t3.value === ']'
  ) {
    return "Math['random']";
  }
  return null;
}

function matchMathRandomDestructure(tokens, openIndex) {
  if (tokens[openIndex].kind !== 'punct' || tokens[openIndex].value !== '{') {
    return null;
  }
  const closeIndex = findMatchingBrace(tokens, openIndex);
  if (closeIndex === -1) {
    return null;
  }
  const eqTok = tokens[closeIndex + 1];
  const rhsTok = tokens[closeIndex + 2];
  const afterRhs = tokens[closeIndex + 3];
  const isMemberAfterRhs =
    afterRhs?.kind === 'punct' && (afterRhs.value === '.' || afterRhs.value === '?.');
  const isDirectMathRhs =
    eqTok?.kind === 'punct' &&
    eqTok.value === '=' &&
    rhsTok?.kind === 'ident' &&
    rhsTok.value === 'Math' &&
    !isMemberAfterRhs;
  if (isDirectMathRhs && objectPatternExtractsRandom(tokens, openIndex, closeIndex)) {
    return '{ random } = Math';
  }
  return null;
}

function findMathRandomViolations(filePath, source) {
  const tokens = tokenizeTs(source);
  const violations = [];

  for (let i = 0; i < tokens.length; i += 1) {
    const match = matchMathRandomAccess(tokens, i) ?? matchMathRandomDestructure(tokens, i);
    if (match !== null) {
      violations.push({ file: filePath, line: tokens[i].line, text: match });
    }
  }

  return violations;
}

const { fileNames: expectationFileNames, m02Specs } = loadM02Expectations();

describe('M02 v2-fixes expectation discovery and inventory', () => {
  test('dynamically enumerates expectations/*.js and discovers exactly the 11 M02 specs', () => {
    assert.ok(expectationFileNames.length > 0, 'expected expectations/*.js modules on disk');
    assert.strictEqual(m02Specs.length, 11);

    const discoveredIds = m02Specs.map((spec) => spec.id).sort(compareLex);
    assert.deepStrictEqual(discoveredIds, EXPECTED_M02_SPEC_IDS);

    for (const spec of m02Specs) {
      assert.strictEqual(
        spec.requiresFacade,
        false,
        `M02 spec ${spec.id} must not require the 1.x facade`
      );
      assert.strictEqual(
        spec.on1x,
        'expect-failure',
        `M02 spec ${spec.id} must declare on1x: 'expect-failure'`
      );
    }
  });
});

describe('M02 v2-fixes gate execution against src/core (isV2: true)', () => {
  const sentinelRng = function sharedSentinelRng() {
    throw new Error('unexpected unseeded RNG call during M02 gate run');
  };
  const m02CoreAdapter = createM02CoreAdapter(sentinelRng);

  after(() => {
    assert.strictEqual(
      m02CoreAdapter.getCurrentRng(),
      sentinelRng,
      'shared M02 adapter RNG must remain restored after all gates'
    );
  });

  for (const spec of m02Specs) {
    test(`[${spec.id}] ${spec.title}`, async () => {
      const result = await withPoisonedMathRandom(() =>
        evaluateV2Spec(spec, { isV2: true, api: m02CoreAdapter })
      );
      if (result.outcome !== 'pass') {
        throw result.error;
      }
      assert.strictEqual(result.outcome, 'pass');
      assert.strictEqual(
        m02CoreAdapter.getCurrentRng(),
        sentinelRng,
        `spec ${spec.id} must leave adapter RNG restored`
      );
    });
  }
});

describe('M02 v2-fixes 1.x oracle non-staleness contrast (isV2: false)', () => {
  test('confirms all 11 M02 specs still match expected 1.x failures on dist/jstat.js', async () => {
    assert.strictEqual(m02Specs.length, 11);
    for (const spec of m02Specs) {
      const result = await evaluateV2Spec(spec, { isV2: false, api: jStat });
      if (result.outcome !== 'pass') {
        throw result.error;
      }
      assert.strictEqual(result.outcome, 'pass', `${spec.id} must remain non-stale on 1.x`);
    }
  });
});

describe('M02 thin RNG adapter and zero Math.random enforcement', () => {
  test('setRandom validates input, returns prior RNG, and restores on success and throw', () => {
    for (const invalidInit of [null, 42, 'rng', {}]) {
      assert.throws(() => createM02CoreAdapter(invalidInit), TypeError);
    }

    const unseeded = createM02CoreAdapter();
    assert.throws(() => unseeded.rand(2), /requires setRandom/);
    assert.throws(() => unseeded.randn(), /requires setRandom/);
    assert.throws(() => unseeded.randg(2), /requires setRandom/);

    const initialRng = () => 0.42;
    const adapter = createM02CoreAdapter(initialRng);

    for (const invalid of [null, undefined, 42, 'rng', {}]) {
      assert.throws(() => adapter.setRandom(invalid), TypeError);
      assert.strictEqual(adapter.getCurrentRng(), initialRng);
    }

    const customRng = () => 0.25;
    assert.strictEqual(adapter.setRandom(customRng), initialRng);
    assert.strictEqual(adapter.getCurrentRng(), customRng);
    assert.strictEqual(adapter.setRandom(initialRng), customRng);

    const okOut = withApiSeededRandom(adapter, 'adapter-restore-ok', () => adapter.rand(2));
    assert.strictEqual(okOut.length, 2);
    assert.strictEqual(adapter.getCurrentRng(), initialRng);

    assert.throws(
      () =>
        withApiSeededRandom(adapter, 'adapter-restore-throw', () => {
          throw new Error('intentional failure');
        }),
      /intentional failure/
    );
    assert.strictEqual(adapter.getCurrentRng(), initialRng);
  });

  test('binds setRandom(fn) to rand, randn, and randg under poisoned Math.random', async () => {
    await withPoisonedMathRandom(() => {
      const adapter = createM02CoreAdapter();

      function runWithSpy(seed, invoke) {
        const baseRng = createSeededRandom(seed);
        const argCounts = [];
        const spyRng = (...args) => {
          argCounts.push(args.length);
          return baseRng();
        };
        const prev = adapter.setRandom(spyRng);
        try {
          const value = invoke();
          return { value, draws: argCounts.length, argCounts };
        } finally {
          adapter.setRandom(prev);
        }
      }

      const randSq = runWithSpy('bind-rand-sq', () => adapter.rand(3));
      assert.strictEqual(randSq.draws, 9);
      assert.deepStrictEqual(
        randSq.value,
        matrixModule.rand(3, createSeededRandom('bind-rand-sq'))
      );

      const randRect = runWithSpy('bind-rand-rect', () => adapter.rand(2, 4));
      assert.strictEqual(randRect.draws, 8);
      assert.deepStrictEqual(
        randRect.value,
        matrixModule.rand(2, 4, createSeededRandom('bind-rand-rect'))
      );

      const randnScalar = runWithSpy('bind-randn-scalar', () => adapter.randn());
      assert.ok(randnScalar.draws >= 2);
      assert.strictEqual(
        randnScalar.value,
        specialModule.randn(createSeededRandom('bind-randn-scalar'))
      );

      const randnSq = runWithSpy('bind-randn-sq', () => adapter.randn(2));
      assert.ok(randnSq.draws >= 8);
      assert.deepStrictEqual(
        randnSq.value,
        specialModule.randn(2, createSeededRandom('bind-randn-sq'))
      );

      const randnRect = runWithSpy('bind-randn-rect', () => adapter.randn(2, 3));
      assert.ok(randnRect.draws >= 12);
      assert.deepStrictEqual(
        randnRect.value,
        specialModule.randn(2, 3, createSeededRandom('bind-randn-rect'))
      );

      const randgDefault = runWithSpy('bind-randg-default', () => adapter.randg());
      assert.ok(randgDefault.draws > 0);
      assert.strictEqual(
        randgDefault.value,
        specialModule.randg(createSeededRandom('bind-randg-default'))
      );

      const randgLow = runWithSpy('bind-randg-low', () => adapter.randg(0.5));
      assert.ok(randgLow.draws > 0);
      assert.strictEqual(
        randgLow.value,
        specialModule.randg(0.5, createSeededRandom('bind-randg-low'))
      );

      const randgSq = runWithSpy('bind-randg-sq', () => adapter.randg(2, 2));
      assert.ok(randgSq.draws > 0);
      assert.deepStrictEqual(
        randgSq.value,
        specialModule.randg(2, 2, createSeededRandom('bind-randg-sq'))
      );

      const randgRect = runWithSpy('bind-randg-rect', () => adapter.randg(2, 3, 4));
      assert.ok(randgRect.draws > 0);
      assert.deepStrictEqual(
        randgRect.value,
        specialModule.randg(2, 3, 4, createSeededRandom('bind-randg-rect'))
      );

      for (const run of [
        randSq,
        randRect,
        randnScalar,
        randnSq,
        randnRect,
        randgDefault,
        randgLow,
        randgSq,
        randgRect,
      ]) {
        assert.strictEqual(
          run.argCounts.every((len) => len === 0),
          true,
          'pure-core samplers must call rng with zero arguments'
        );
      }

      // Repeatability under identical seed and divergence under distinct seeds.
      const repeatRand = runWithSpy('bind-rand-rect', () => adapter.rand(2, 4));
      const diffRand = runWithSpy('bind-rand-rect-other', () => adapter.rand(2, 4));
      assert.deepStrictEqual(repeatRand.value, randRect.value);
      assert.notDeepStrictEqual(diffRand.value, randRect.value);

      const repeatRandn = runWithSpy('bind-randn-rect', () => adapter.randn(2, 3));
      const diffRandn = runWithSpy('bind-randn-rect-other', () => adapter.randn(2, 3));
      assert.deepStrictEqual(repeatRandn.value, randnRect.value);
      assert.notDeepStrictEqual(diffRandn.value, randnRect.value);

      const repeatRandg = runWithSpy('bind-randg-rect', () => adapter.randg(2, 3, 4));
      const diffRandg = runWithSpy('bind-randg-rect-other', () => adapter.randg(2, 3, 4));
      assert.deepStrictEqual(repeatRandg.value, randgRect.value);
      assert.notDeepStrictEqual(diffRandg.value, randgRect.value);
    });
  });

  test('src/core/**/*.ts contains zero static Math.random references', () => {
    const coreFiles = listCoreTsFiles(CORE_DIR);
    assert.ok(coreFiles.length > 0, 'expected TypeScript files under src/core/');
    for (const entrypoint of EXPECTED_M02_CORE_ENTRYPOINTS) {
      assert.strictEqual(
        coreFiles.includes(entrypoint),
        true,
        `expected src/core/${entrypoint} in scanned file set`
      );
    }

    const violations = [];
    for (const relPath of coreFiles) {
      const source = fs.readFileSync(path.join(CORE_DIR, relPath), 'utf8');
      violations.push(...findMathRandomViolations(`src/core/${relPath}`, source));
    }
    assert.deepStrictEqual(violations, []);

    // Detector self-tests proving real references are caught while comments/strings are ignored.
    assert.strictEqual(
      findMathRandomViolations('syn.ts', 'export const x = Math.random();').length,
      1
    );
    assert.strictEqual(
      findMathRandomViolations('syn.ts', 'export const x = Math?.random?.();').length,
      1
    );
    assert.strictEqual(
      findMathRandomViolations('syn.ts', "export const x = Math['random']();").length,
      1
    );
    assert.strictEqual(
      findMathRandomViolations('syn.ts', 'export const x = Math[`random`]();').length,
      1
    );
    assert.strictEqual(
      findMathRandomViolations('syn.ts', "export const x = Math?.['random']();").length,
      1
    );
    assert.strictEqual(
      findMathRandomViolations('syn.ts', 'const { random: r } = Math; const x = r();').length,
      1
    );
    assert.strictEqual(
      findMathRandomViolations('syn.ts', 'export const x = `${Math.random()}`;').length,
      1
    );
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
});
