'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT_DIR = path.resolve(__dirname, '..', '..');
const TEST_DIR = path.join(ROOT_DIR, 'test');

// Build search tokens dynamically so this hygiene check cannot match itself.
const REQ = 'req' + 'uire';
const IMP = 'imp' + 'ort';
const VOWS_PKG = 'vo' + 'ws';
const ENV_BASENAME = 'en' + 'v';
const JS_EXT = '.j' + 's';
const JS_EXT_RE_SRC = '\\.j' + 's';
const ENV_SPEC_RE_SRC = `(?:[^'"\\n]*[\\\\/])?${ENV_BASENAME}(?:${JS_EXT_RE_SRC})?`;
const ESM_CLAUSE_RE_SRC =
  '(?:\\s+(?:type\\s+)?(?:[A-Za-z_$][\\w$]*|\\*\\s+as\\s+[A-Za-z_$][\\w$]*|\\{[^{};\'"]*\\})' +
  '(?:\\s*,\\s*(?:\\*\\s+as\\s+[A-Za-z_$][\\w$]*|\\{[^{};\'"]*\\}))?\\s+from)?';

const FORBIDDEN_LOAD_RULES = Object.freeze([
  Object.freeze({
    reason: VOWS_PKG,
    re: new RegExp(`\\b${REQ}\\s*\\(\\s*(['"])${VOWS_PKG}\\1\\s*\\)`),
  }),
  Object.freeze({
    reason: VOWS_PKG,
    re: new RegExp(`\\b${IMP}${ESM_CLAUSE_RE_SRC}\\s*(['"])${VOWS_PKG}\\1`),
  }),
  Object.freeze({
    reason: VOWS_PKG,
    re: new RegExp(`\\b${IMP}\\s*\\(\\s*(['"])${VOWS_PKG}\\1\\s*\\)`),
  }),
  Object.freeze({
    reason: `${ENV_BASENAME}${JS_EXT}`,
    re: new RegExp(`\\b${REQ}\\s*\\(\\s*(['"])${ENV_SPEC_RE_SRC}\\1\\s*\\)`),
  }),
  Object.freeze({
    reason: `${ENV_BASENAME}${JS_EXT}`,
    re: new RegExp(`\\b${IMP}${ESM_CLAUSE_RE_SRC}\\s*(['"])${ENV_SPEC_RE_SRC}\\1`),
  }),
  Object.freeze({
    reason: `${ENV_BASENAME}${JS_EXT}`,
    re: new RegExp(`\\b${IMP}\\s*\\(\\s*(['"])${ENV_SPEC_RE_SRC}\\1\\s*\\)`),
  }),
]);

const STUB_EXEC_IMPORT_RE = new RegExp(`\\b(?:${REQ}\\s*\\(|${IMP}\\s+(?:[^\\n;]+)|${IMP}\\s*\\()`);

const ALLOWED_SUPPORT_FILES = new Set([
  'test/helpers.js',
  'test/helpers-gate.js',
  'test/template.js',
  'test/compat/api-surface-data.js',
  'test/compat/surface-assert.js',
  'test/fixtures/jstat-1.9.6.js',
  'test/fixtures/jstat-1.9.6.min.js',
  'test/fixtures/oracle-1.9.6.js',
  'test/v2-fixes/utils.js',
]);

const ALLOWED_EXPECTATIONS_RE = /^test\/v2-fixes\/expectations\/[^/]+\.js$/;

// Optional-if-present stubs pending post-M01 promotion cleanup (JSTAT-CF-005).
const OPTIONAL_DEFERRED_STUBS = new Set([
  'test/run.js',
  `test/${ENV_BASENAME}${JS_EXT}`,
  'test/test/anovafscore.js',
]);

function compareLex(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

function listJsFilesUnder(testDir, rootDir) {
  const results = [];

  function walk(dir) {
    const dirEntries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of dirEntries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (entry.isFile() && entry.name.endsWith('.js')) {
        const relPath = path.relative(rootDir, fullPath).split(path.sep).join('/');
        results.push(relPath);
      }
    }
  }

  walk(testDir);
  results.sort(compareLex);
  return results;
}

function readJsEntries(testDir, rootDir) {
  const relPaths = listJsFilesUnder(testDir, rootDir);
  return relPaths.map((relPath) => ({
    path: relPath,
    content: fs.readFileSync(path.join(rootDir, relPath), 'utf8'),
  }));
}

function stripJsComments(source) {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/[^\n]*/g, '');
}

function findForbiddenLegacyLoads(entries) {
  const findings = [];
  for (const entry of entries) {
    const matchedReasons = new Set();
    for (const rule of FORBIDDEN_LOAD_RULES) {
      if (rule.re.test(entry.content)) {
        matchedReasons.add(rule.reason);
      }
    }
    for (const reason of Array.from(matchedReasons).sort(compareLex)) {
      findings.push({ path: entry.path, reason });
    }
  }
  return findings;
}

function isAllowedTestJsPath(relPath) {
  return (
    relPath.endsWith('-test.js') ||
    ALLOWED_SUPPORT_FILES.has(relPath) ||
    ALLOWED_EXPECTATIONS_RE.test(relPath) ||
    OPTIONAL_DEFERRED_STUBS.has(relPath)
  );
}

function findDisallowedJsPaths(relPaths) {
  return relPaths.filter((relPath) => !isAllowedTestJsPath(relPath)).sort(compareLex);
}

function findActiveDeferredStubs(entries) {
  const offending = [];
  for (const entry of entries) {
    if (!OPTIONAL_DEFERRED_STUBS.has(entry.path)) {
      continue;
    }
    if (STUB_EXEC_IMPORT_RE.test(stripJsComments(entry.content))) {
      offending.push(entry.path);
    }
  }
  return offending.sort(compareLex);
}

describe('test suite hygiene', () => {
  const workspaceEntries = readJsEntries(TEST_DIR, ROOT_DIR);
  const workspacePaths = workspaceEntries.map((entry) => entry.path);

  test('no file under test/ loads legacy test runner or global env modules', () => {
    const findings = findForbiddenLegacyLoads(workspaceEntries);
    assert.deepEqual(
      findings,
      [],
      `Unexpected legacy loads: ${findings.map((f) => `${f.path} (${f.reason})`).join(', ')}`
    );
  });

  test('this hygiene test file does not trigger its own legacy-load check', () => {
    const selfRelPath = path.relative(ROOT_DIR, __filename).split(path.sep).join('/');
    const selfContent = fs.readFileSync(__filename, 'utf8');
    assert.deepEqual(
      findForbiddenLegacyLoads([{ path: selfRelPath, content: selfContent }]),
      []
    );
  });

  test('every .js file under test/ matches *-test.js or is in the explicit allowlist', () => {
    assert.ok(workspacePaths.length > 0, 'expected .js files under test/');
    const disallowed = findDisallowedJsPaths(workspacePaths);
    assert.deepEqual(
      disallowed,
      [],
      `Disallowed non-*-test.js modules: ${disallowed.join(', ')}`
    );
  });

  test('present JSTAT-CF-005 deferred stubs contain no executable module loads', () => {
    const activeStubs = findActiveDeferredStubs(workspaceEntries);
    assert.deepEqual(
      activeStubs,
      [],
      `Deferred stubs must not load modules: ${activeStubs.join(', ')}`
    );
  });

  test('rejects synthetic CJS and ESM loads of forbidden legacy modules with file paths', () => {
    const fixtures = [
      { path: 'test/a-test.js', content: `const x = ${REQ}('${VOWS_PKG}');\n`, reason: VOWS_PKG },
      { path: 'test/b-test.js', content: `const x = ${REQ}("${VOWS_PKG}");\n`, reason: VOWS_PKG },
      { path: 'test/c-test.js', content: `${IMP} x from '${VOWS_PKG}';\n`, reason: VOWS_PKG },
      { path: 'test/d-test.js', content: `const x = await ${IMP}('${VOWS_PKG}');\n`, reason: VOWS_PKG },
      { path: 'test/e-test.js', content: `${REQ}('../${ENV_BASENAME}${JS_EXT}');\n`, reason: `${ENV_BASENAME}${JS_EXT}` },
      { path: 'test/f-test.js', content: `${REQ}('./${ENV_BASENAME}');\n`, reason: `${ENV_BASENAME}${JS_EXT}` },
      { path: 'test/g-test.js', content: `${IMP} '../${ENV_BASENAME}${JS_EXT}';\n`, reason: `${ENV_BASENAME}${JS_EXT}` },
      {
        path: 'test/h-test.js',
        content: `${IMP} {\n  test,\n} from '${VOWS_PKG}';\n`,
        reason: VOWS_PKG,
      },
      {
        path: 'test/i-test.js',
        content: `${IMP} {\n  jStat\n} from '../${ENV_BASENAME}${JS_EXT}';\n`,
        reason: `${ENV_BASENAME}${JS_EXT}`,
      },
    ];

    const findings = findForbiddenLegacyLoads(fixtures);
    assert.deepEqual(
      findings,
      fixtures.map(({ path: filePath, reason }) => ({ path: filePath, reason }))
    );
  });

  test('does not flag unrelated packages, similar filenames, or plain comments', () => {
    const safeFixtures = [
      { path: 'test/safe1-test.js', content: `const h = ${REQ}('${VOWS_PKG}-helper');\n` },
      { path: 'test/safe2-test.js', content: `const e = ${REQ}('./${ENV_BASENAME}ironment${JS_EXT}');\n` },
      { path: 'test/safe3-test.js', content: `// migrated from legacy ${VOWS_PKG} and ${ENV_BASENAME} setup\n` },
      { path: 'test/safe4-test.js', content: `const s = ${REQ}('./my-${ENV_BASENAME}${JS_EXT}');\n` },
      {
        path: 'test/safe5-test.js',
        content: `${IMP} { test } from 'node:test';\nconst label = '${VOWS_PKG}';\n`,
      },
    ];

    assert.deepEqual(findForbiddenLegacyLoads(safeFixtures), []);
  });

  test('rejects unallowlisted non-*-test.js filenames and active deferred stubs', () => {
    const disallowed = findDisallowedJsPaths([
      'test/helpers.js',
      'test/fixtures/jstat-1.9.6.js',
      'test/fixtures/jstat-1.9.6.min.js',
      'test/fixtures/oracle-1.9.6.js',
      'test/fixtures/unapproved.js',
      'test/fixtures/nested/jstat-1.9.6.js',
      'test/v2-fixes/expectations/vector.js',
      'test/vector/orphan.js',
      'test/v2-fixes/expectations/nested/bad.js',
    ]);
    assert.deepEqual(disallowed, [
      'test/fixtures/nested/jstat-1.9.6.js',
      'test/fixtures/unapproved.js',
      'test/v2-fixes/expectations/nested/bad.js',
      'test/vector/orphan.js',
    ]);

    const active = findActiveDeferredStubs([
      { path: 'test/run.js', content: `'use strict';\n${REQ}('./helpers.js');\n` },
      { path: `test/${ENV_BASENAME}${JS_EXT}`, content: `'use strict';\n// stub only\n` },
      { path: 'test/helpers.js', content: `'use strict';\n${REQ}('node:path');\n` },
    ]);
    assert.deepEqual(active, ['test/run.js']);
  });

  test('remains green after post-M01 removal of optional deferred stubs and ignores non-JS files', () => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'jstat-hygiene-'));
    try {
      const testRoot = path.join(tmpRoot, 'test');
      fs.mkdirSync(testRoot, { recursive: true });
      fs.writeFileSync(
        path.join(testRoot, 'sample-test.js'),
        "'use strict';\nconst assert = require('node:assert/strict');\n"
      );
      fs.writeFileSync(path.join(testRoot, 'index.html'), '<!doctype html>\n');

      const discovered = listJsFilesUnder(testRoot, tmpRoot);
      assert.deepEqual(discovered, ['test/sample-test.js']);
      assert.deepEqual(findDisallowedJsPaths(discovered), []);
      const entries = readJsEntries(testRoot, tmpRoot);
      assert.deepEqual(findForbiddenLegacyLoads(entries), []);
      assert.deepEqual(findActiveDeferredStubs(entries), []);
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });
});
