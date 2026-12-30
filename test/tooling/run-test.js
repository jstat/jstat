'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { findTestFiles, hasLegacyVowsRequire, runRunner, splitTestFiles } = require('../run.js');

// Build the legacy marker via concatenation so this file stays classified as active.
const REQ = 'req' + 'uire';
const VOWS_SINGLE = `var vows = ${REQ}('vows');\n`;
const VOWS_DOUBLE = `const vows = ${REQ}("vows");\n`;
const VOWS_SPACED = `const vows = ${REQ}(  'vows'  );\n`;

describe('test/run.js splitTestFiles and discovery', () => {
  test('splits active and pending entries and sorts both deterministically without mutating input', () => {
    const input = [
      { path: 'test/vector/z-test.js', content: VOWS_SINGLE },
      { path: 'test/tooling/b-test.js', content: "const { test } = require('node:test');\n" },
      { path: 'test/core/a-test.js', content: VOWS_DOUBLE },
      { path: 'test/helpers-test.js', content: "const assert = require('node:assert/strict');\n" },
      { path: 'test/distribution/m-test.js', content: VOWS_SPACED },
    ];
    const snapshot = input.map((item) => ({ ...item }));

    const result = splitTestFiles(input);

    assert.deepEqual(input, snapshot);
    assert.deepEqual(result, {
      active: ['test/helpers-test.js', 'test/tooling/b-test.js'],
      pending: [
        'test/core/a-test.js',
        'test/distribution/m-test.js',
        'test/vector/z-test.js',
      ],
    });
  });

  test('handles empty, all-active, and all-pending lists', () => {
    assert.deepEqual(splitTestFiles([]), { active: [], pending: [] });
    assert.deepEqual(
      splitTestFiles([{ path: 'test/a-test.js', content: "const { test } = require('node:test');" }]),
      { active: ['test/a-test.js'], pending: [] }
    );
    assert.deepEqual(
      splitTestFiles([{ path: 'test/b-test.js', content: VOWS_SINGLE }]),
      { active: [], pending: ['test/b-test.js'] }
    );
  });

  test('does not misclassify non-matching vows text or unrelated requires', () => {
    assert.equal(hasLegacyVowsRequire(VOWS_SINGLE), true);
    assert.equal(hasLegacyVowsRequire(VOWS_DOUBLE), true);
    assert.equal(hasLegacyVowsRequire(VOWS_SPACED), true);

    assert.equal(hasLegacyVowsRequire('// migrated from legacy vows suite\n'), false);
    assert.equal(hasLegacyVowsRequire(`const x = ${REQ}('vows");\n`), false);
    assert.equal(hasLegacyVowsRequire(`const x = my${REQ}('vows');\n`), false);
    assert.equal(hasLegacyVowsRequire(`const x = ${REQ}('vows-helper');\n`), false);
    assert.equal(hasLegacyVowsRequire("const test = require('node:test');\n"), false);
    assert.equal(hasLegacyVowsRequire(null), false);
  });

  test('classifies this test file itself as active', () => {
    const selfContent = fs.readFileSync(__filename, 'utf8');
    const result = splitTestFiles([{ path: 'test/tooling/run-test.js', content: selfContent }]);
    assert.deepEqual(result, {
      active: ['test/tooling/run-test.js'],
      pending: [],
    });
  });

  test('findTestFiles discovers nested *-test.js files in sorted POSIX order and ignores non-matching files', () => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'jstat-run-discovery-'));
    try {
      const testRoot = path.join(tmpRoot, 'test');
      fs.mkdirSync(path.join(testRoot, 'core'), { recursive: true });
      fs.mkdirSync(path.join(testRoot, 'tooling', 'nested'), { recursive: true });
      fs.mkdirSync(path.join(testRoot, 'test'), { recursive: true });

      fs.writeFileSync(path.join(testRoot, 'helpers-test.js'), '');
      fs.writeFileSync(path.join(testRoot, 'helpers.js'), '');
      fs.writeFileSync(path.join(testRoot, 'template.js'), '');
      fs.writeFileSync(path.join(testRoot, 'env.js'), '');
      fs.writeFileSync(path.join(testRoot, 'core', 'z-test.js'), '');
      fs.writeFileSync(path.join(testRoot, 'core', 'a-test.js'), '');
      fs.writeFileSync(path.join(testRoot, 'tooling', 'nested', 'deep-test.js'), '');
      fs.writeFileSync(path.join(testRoot, 'test', 'anovafscore.js'), '');

      const discovered = findTestFiles(testRoot, tmpRoot);
      assert.deepEqual(discovered, [
        'test/core/a-test.js',
        'test/core/z-test.js',
        'test/helpers-test.js',
        'test/tooling/nested/deep-test.js',
      ]);
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });

  test('rejects invalid input to splitTestFiles', () => {
    assert.throws(() => splitTestFiles(null), TypeError);
    assert.throws(() => splitTestFiles('not-an-array'), TypeError);
  });

  test('runRunner reports pending files, invokes node --test with active files, and exits non-zero when none are active', () => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'jstat-runner-cli-'));
    try {
      const testRoot = path.join(tmpRoot, 'test');
      fs.mkdirSync(path.join(testRoot, 'core'), { recursive: true });
      fs.writeFileSync(path.join(testRoot, 'core', 'pending-test.js'), VOWS_SINGLE);

      // No active files -> returns 1 without spawning
      const noActiveLogs = [];
      const noActiveErrors = [];
      let spawnCalled = false;
      const noActiveCode = runRunner({
        testDir: testRoot,
        rootDir: tmpRoot,
        log: (msg) => noActiveLogs.push(msg),
        error: (msg) => noActiveErrors.push(msg),
        spawn: () => {
          spawnCalled = true;
          return { status: 0 };
        },
      });
      assert.equal(noActiveCode, 1);
      assert.equal(spawnCalled, false);
      assert.deepEqual(noActiveLogs, [
        'Pending legacy suites (1):',
        '  test/core/pending-test.js',
      ]);
      assert.equal(noActiveErrors.length, 1);

      // With active file -> invokes execPath --test <active> and propagates status/errors
      fs.writeFileSync(
        path.join(testRoot, 'active-test.js'),
        "const { test } = require('node:test');\n"
      );

      let capturedSpawn = null;
      const passCode = runRunner({
        testDir: testRoot,
        rootDir: tmpRoot,
        execPath: '/fake/node',
        log: () => {},
        error: () => {},
        spawn: (bin, args, opts) => {
          capturedSpawn = { bin, args, opts };
          return { status: 0 };
        },
      });
      assert.equal(passCode, 0);
      assert.deepEqual(capturedSpawn, {
        bin: '/fake/node',
        args: ['--test', 'test/active-test.js'],
        opts: { stdio: 'inherit', cwd: tmpRoot },
      });

      const failCode = runRunner({
        testDir: testRoot,
        rootDir: tmpRoot,
        log: () => {},
        error: () => {},
        spawn: () => ({ status: 2 }),
      });
      assert.equal(failCode, 2);

      const signalCode = runRunner({
        testDir: testRoot,
        rootDir: tmpRoot,
        log: () => {},
        error: () => {},
        spawn: () => ({ status: null, signal: 'SIGTERM' }),
      });
      assert.equal(signalCode, 1);

      const spawnErrors = [];
      const errCode = runRunner({
        testDir: testRoot,
        rootDir: tmpRoot,
        log: () => {},
        error: (err) => spawnErrors.push(err),
        spawn: () => ({ error: new Error('spawn failed'), status: null }),
      });
      assert.equal(errCode, 1);
      assert.equal(spawnErrors.length, 1);
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });
});
