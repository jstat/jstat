import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { after, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import * as distributions from '../../src/core/distributions/index.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..', '..');
const DISTRIBUTIONS_DIR = path.join(ROOT_DIR, 'src', 'core', 'distributions');
const EXPECTATIONS_DIR = path.resolve(__dirname, '..', 'v2-fixes', 'expectations');

const require = createRequire(import.meta.url);
const jStat = require('../fixtures/jstat-1.9.6.js');
const { createSeededRandom } = require('../helpers.js');
const { evaluateV2Spec } = require('../helpers-gate.js');
const { withApiSeededRandom } = require('../v2-fixes/utils.js');

const EXPECTED_M03_SPEC_IDS = [
  'V2-DIST-ARCSINE-MODE',
  'V2-DIST-KUMARASWAMY-VAR-1-1',
  'V2-DIST-KUMARASWAMY-VAR-2-1',
  'V2-DIST-PARETO-MEAN',
  'V2-DIST-PARETO-MEDIAN',
  'V2-DIST-POISSON-SAMPLE-LARGE-RNG',
  'V2-DIST-UNIFORM-MEDIAN',
  'V2-DIST-UNIFORM-MODE',
];

const EXPECTED_DISTRIBUTION_FILES = [
  'continuous-bounded.ts',
  'continuous-bounded/beta-kumaraswamy-pareto.ts',
  'continuous-bounded/tukey.ts',
  'continuous-bounded/uniform-triangular-arcsine.ts',
  'continuous-gamma.ts',
  'continuous-gamma/exponential-weibull-centralf.ts',
  'continuous-gamma/gamma-invgamma-chisquare.ts',
  'continuous-gamma/noncentralf-beta.ts',
  'continuous-gamma/noncentralf-helpers.ts',
  'continuous-gamma/noncentralf-quad.ts',
  'continuous-gamma/noncentralf.ts',
  'continuous-location.ts',
  'continuous-location/laplace-studentt-noncentralt.ts',
  'continuous-location/noncentralt-helpers.ts',
  'continuous-location/normal-lognormal-cauchy.ts',
  'continuous-location/owens-t.ts',
  'continuous-location/skewnormal.ts',
  'discrete.ts',
  'discrete/binomial-negbin-hypgeom.ts',
  'discrete/poisson.ts',
  'index.ts',
];

const PURE_CORE_SAMPLER_CASES = [
  ['arcsine', 'sample', [0, 1]],
  ['beta', 'sample', [2, 3]],
  ['cauchy', 'sample', [0, 1]],
  ['centralF', 'sample', [5, 10]],
  ['chisquare', 'sample', [4]],
  ['exponential', 'sample', [2]],
  ['gamma', 'sample', [2, 3]],
  ['invgamma', 'sample', [3, 2]],
  ['laplace', 'sample', [0, 1]],
  ['lognormal', 'sample', [0, 1]],
  ['noncentralF', 'sample', [5, 10, 4]],
  ['noncentralF', 'sample', [0.5, 10, 4]],
  ['normal', 'sample', [0, 1]],
  ['poisson', 'sample', [4]],
  ['poisson', 'sample', [25]],
  ['poisson', 'sampleLarge', [25]],
  ['poisson', 'sampleSmall', [4]],
  ['skewnormal', 'sample', [0, 1, 4]],
  ['studentt', 'sample', [5]],
  ['triangular', 'sample', [0, 4, 1]],
  ['uniform', 'sample', [0, 1]],
  ['weibull', 'sample', [2, 1.5]],
];

const SAMPLER_METHOD_NAMES = new Set(['sample', 'sampleSmall', 'sampleLarge']);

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
  throw new Error('m03CoreAdapter requires setRandom(fn) before invoking samplers');
}

function createM03CoreAdapter(initialRng = unseededSentinelRng) {
  if (typeof initialRng !== 'function') {
    throw new TypeError('initialRng must be a function');
  }
  let currentRng = initialRng;

  const adapter = {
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
  };

  for (const distName of Object.keys(distributions)) {
    const srcDist = distributions[distName];
    const boundDist = { ...srcDist };
    for (const methodName of Object.keys(srcDist)) {
      if (SAMPLER_METHOD_NAMES.has(methodName)) {
        const pureFn = srcDist[methodName];
        boundDist[methodName] = (...args) => pureFn(...args, currentRng);
      }
    }
    adapter[distName] = boundDist;
  }

  return adapter;
}

function loadM03Expectations() {
  const fileNames = fs
    .readdirSync(EXPECTATIONS_DIR, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.js'))
    .map((entry) => entry.name)
    .sort(compareLex);

  const m03Specs = [];
  for (const fileName of fileNames) {
    const specs = require(path.join(EXPECTATIONS_DIR, fileName));
    for (const spec of specs) {
      if (spec.milestone === 'M03') {
        m03Specs.push(spec);
      }
    }
  }

  return { fileNames, m03Specs };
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

function listTsFiles(dir, rootDir = dir) {
  const results = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...listTsFiles(fullPath, rootDir));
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

const { fileNames: expectationFileNames, m03Specs } = loadM03Expectations();

describe('M03 v2-fixes expectation discovery and inventory', () => {
  test('dynamically enumerates expectations/*.js and discovers exactly the 8 M03 specs', () => {
    assert.ok(expectationFileNames.length > 0, 'expected expectations/*.js modules on disk');
    assert.strictEqual(m03Specs.length, 8);

    const discoveredIds = m03Specs.map((spec) => spec.id).sort(compareLex);
    assert.deepStrictEqual(discoveredIds, EXPECTED_M03_SPEC_IDS);

    for (const spec of m03Specs) {
      assert.strictEqual(
        spec.requiresFacade,
        false,
        `M03 spec ${spec.id} must not require the 1.x facade`
      );
      assert.strictEqual(
        spec.on1x,
        'expect-failure',
        `M03 spec ${spec.id} must declare on1x: 'expect-failure'`
      );
    }
  });
});

describe('M03 v2-fixes gate execution against src/core/distributions (isV2: true)', () => {
  const sentinelRng = function sharedSentinelRng() {
    throw new Error('unexpected unseeded RNG call during M03 gate run');
  };
  const m03CoreAdapter = createM03CoreAdapter(sentinelRng);

  after(() => {
    assert.strictEqual(
      m03CoreAdapter.getCurrentRng(),
      sentinelRng,
      'shared M03 adapter RNG must remain restored after all gates'
    );
  });

  for (const spec of m03Specs) {
    test(`[${spec.id}] ${spec.title}`, async () => {
      const result = await withPoisonedMathRandom(() =>
        evaluateV2Spec(spec, { isV2: true, api: m03CoreAdapter })
      );
      if (result.outcome !== 'pass') {
        throw result.error;
      }
      assert.strictEqual(result.outcome, 'pass');
      assert.strictEqual(
        m03CoreAdapter.getCurrentRng(),
        sentinelRng,
        `spec ${spec.id} must leave adapter RNG restored`
      );
    });
  }
});

describe('M03 v2-fixes 1.x oracle non-staleness contrast (isV2: false)', () => {
  test('confirms all 8 M03 specs still match expected 1.x failures on dist/jstat.js', async () => {
    assert.strictEqual(m03Specs.length, 8);
    for (const spec of m03Specs) {
      const result = await evaluateV2Spec(spec, { isV2: false, api: jStat });
      if (result.outcome !== 'pass') {
        throw result.error;
      }
      assert.strictEqual(result.outcome, 'pass', `${spec.id} must remain non-stale on 1.x`);
    }
  });
});

describe('M03 thin RNG adapter and zero Math.random enforcement', () => {
  test('setRandom validates input, returns prior RNG, and restores on success and throw', () => {
    for (const invalidInit of [null, 42, 'rng', {}]) {
      assert.throws(() => createM03CoreAdapter(invalidInit), TypeError);
    }

    const unseeded = createM03CoreAdapter();
    assert.throws(() => unseeded.normal.sample(0, 1), /requires setRandom/);
    assert.throws(() => unseeded.poisson.sampleLarge(25), /requires setRandom/);

    const initialRng = () => 0.42;
    const adapter = createM03CoreAdapter(initialRng);

    for (const invalid of [null, undefined, 42, 'rng', {}]) {
      assert.throws(() => adapter.setRandom(invalid), TypeError);
      assert.strictEqual(adapter.getCurrentRng(), initialRng);
    }

    const customRng = () => 0.25;
    assert.strictEqual(adapter.setRandom(customRng), initialRng);
    assert.strictEqual(adapter.getCurrentRng(), customRng);
    assert.strictEqual(adapter.setRandom(initialRng), customRng);

    const okOut = withApiSeededRandom(adapter, 'm03-restore-ok', () =>
      adapter.poisson.sampleLarge(25)
    );
    assert.strictEqual(Number.isInteger(okOut) && okOut >= 0, true);
    assert.strictEqual(adapter.getCurrentRng(), initialRng);

    assert.throws(
      () =>
        withApiSeededRandom(adapter, 'm03-restore-throw', () => {
          throw new Error('intentional failure');
        }),
      /intentional failure/
    );
    assert.strictEqual(adapter.getCurrentRng(), initialRng);
  });

  test('binds setRandom(fn) cleanly to all 20 pure-core distribution sampler functions under poisoned Math.random', async () => {
    const distinctSamplers = new Set(PURE_CORE_SAMPLER_CASES.map(([d, m]) => `${d}.${m}`));
    assert.strictEqual(distinctSamplers.size, 20);

    await withPoisonedMathRandom(() => {
      const adapter = createM03CoreAdapter();

      function runStreamWithSpy(seed, invoke) {
        const baseRng = createSeededRandom(seed);
        const argCounts = [];
        const spyRng = (...args) => {
          argCounts.push(args.length);
          return baseRng();
        };
        const prev = adapter.setRandom(spyRng);
        try {
          const values = Array.from({ length: 8 }, () => invoke());
          return { values, draws: argCounts.length, argCounts };
        } finally {
          adapter.setRandom(prev);
        }
      }

      for (const [distName, methodName, args] of PURE_CORE_SAMPLER_CASES) {
        const tag = `${distName}.${methodName}(${args.join(', ')})`;
        const seedA = `m03-bind-a-${tag}`;
        const seedB = `m03-bind-b-${tag}`;

        const runA = runStreamWithSpy(seedA, () => adapter[distName][methodName](...args));
        const runARepeat = runStreamWithSpy(seedA, () => adapter[distName][methodName](...args));
        const runB = runStreamWithSpy(seedB, () => adapter[distName][methodName](...args));

        const directRng = createSeededRandom(seedA);
        const directStream = Array.from({ length: 8 }, () =>
          distributions[distName][methodName](...args, directRng)
        );

        assert.ok(runA.draws > 0, `${tag} must consume injected RNG`);
        assert.strictEqual(
          runA.argCounts.every((len) => len === 0),
          true,
          `${tag} must invoke rng with zero arguments`
        );
        assert.deepStrictEqual(runA.values, directStream, `${tag} matches direct pure-core call`);
        assert.deepStrictEqual(runA.values, runARepeat.values, `${tag} repeatable under same seed`);
        assert.notDeepStrictEqual(runA.values, runB.values, `${tag} diverges under distinct seeds`);
      }
    });
  });

  test('src/core/distributions/**/*.ts contains zero static Math.random references', () => {
    const distFiles = listTsFiles(DISTRIBUTIONS_DIR);
    assert.deepStrictEqual(distFiles, EXPECTED_DISTRIBUTION_FILES);

    const violations = [];
    for (const relPath of distFiles) {
      const source = fs.readFileSync(path.join(DISTRIBUTIONS_DIR, relPath), 'utf8');
      violations.push(...findMathRandomViolations(`src/core/distributions/${relPath}`, source));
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
