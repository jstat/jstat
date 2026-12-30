'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const ROOT_DIR = path.resolve(__dirname, '..');
const TEST_DIR = __dirname;
const LEGACY_VOWS_REQUIRE_RE = /\brequire\s*\(\s*(['"])vows\1\s*\)/;

function compareLex(a, b) {
  if (a < b) {
    return -1;
  }
  if (a > b) {
    return 1;
  }
  return 0;
}

function hasLegacyVowsRequire(content) {
  return typeof content === 'string' && LEGACY_VOWS_REQUIRE_RE.test(content);
}

function splitTestFiles(entries) {
  if (!Array.isArray(entries)) {
    throw new TypeError('entries must be an array of { path, content } objects');
  }

  const sorted = entries.slice().sort((a, b) => compareLex(a.path, b.path));
  const active = [];
  const pending = [];

  for (const entry of sorted) {
    if (hasLegacyVowsRequire(entry.content)) {
      pending.push(entry.path);
    } else {
      active.push(entry.path);
    }
  }

  return { active, pending };
}

function findTestFiles(testDir = TEST_DIR, rootDir = ROOT_DIR) {
  const results = [];

  function walk(dir) {
    const dirEntries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of dirEntries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (entry.isFile() && entry.name.endsWith('-test.js')) {
        const relPath = path.relative(rootDir, fullPath).split(path.sep).join('/');
        results.push(relPath);
      }
    }
  }

  walk(testDir);
  results.sort(compareLex);
  return results;
}

function runRunner(options = {}) {
  const testDir = options.testDir || TEST_DIR;
  const rootDir = options.rootDir || ROOT_DIR;
  const spawn = options.spawn || spawnSync;
  const log = options.log || console.log;
  const error = options.error || console.error;
  const execPath = options.execPath || process.execPath;

  const files = findTestFiles(testDir, rootDir);
  const entries = files.map((file) => ({
    path: file,
    content: fs.readFileSync(path.join(rootDir, file), 'utf8'),
  }));

  const { active, pending } = splitTestFiles(entries);

  log(`Pending legacy suites (${pending.length}):`);
  for (const file of pending) {
    log(`  ${file}`);
  }

  if (active.length === 0) {
    error('No active node:test suites found.');
    return 1;
  }

  const result = spawn(execPath, ['--test', ...active], {
    stdio: 'inherit',
    cwd: rootDir,
  });

  if (result.error) {
    error(result.error);
    return 1;
  }

  return typeof result.status === 'number' ? result.status : 1;
}

if (require.main === module) {
  process.exit(runRunner());
}

module.exports = {
  findTestFiles,
  hasLegacyVowsRequire,
  runRunner,
  splitTestFiles,
};
