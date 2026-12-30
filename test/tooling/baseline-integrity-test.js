'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { v1Test } = require('../helpers.js');

const ROOT_DIR = path.resolve(__dirname, '..', '..');
const MAKEFILE_PATH = path.join(ROOT_DIR, 'Makefile');
const DIST_JSTAT_PATH = path.join(ROOT_DIR, 'dist', 'jstat.js');

const LEGACY_SOURCE_FILES = [
  'src/_header.js',
  'src/core.js',
  'src/vector.js',
  'src/special.js',
  'src/distribution.js',
  'src/linearalgebra.js',
  'src/test.js',
  'src/models.js',
  'src/regression.js',
  'src/_footer.js',
];

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function extractMakefileTarget(makefileText, targetName) {
  const lines = makefileText.split(/\r?\n/);
  const headerRe = new RegExp(`^${escapeRegExp(targetName)}:(.*)$`);

  for (let i = 0; i < lines.length; i += 1) {
    const match = headerRe.exec(lines[i]);
    if (!match) {
      continue;
    }

    let prereqLine = match[1];
    let idx = i;
    while (prereqLine.trimEnd().endsWith('\\') && idx + 1 < lines.length) {
      prereqLine = `${prereqLine.trimEnd().slice(0, -1)} ${lines[idx + 1]}`;
      idx += 1;
    }

    const recipe = [];
    for (let j = idx + 1; j < lines.length; j += 1) {
      const line = lines[j];
      if (line.startsWith('\t')) {
        recipe.push(line);
      } else if (line.trim() === '' || line.trim().startsWith('#')) {
        if (recipe.length > 0) {
          break;
        }
      } else {
        break;
      }
    }

    return {
      prereqs: prereqLine.trim().split(/\s+/).filter(Boolean),
      recipe,
    };
  }

  return null;
}

describe('baseline integrity and Makefile safety', () => {
  const makefileText = fs.readFileSync(MAKEFILE_PATH, 'utf8');

  v1Test('dist/jstat.js is byte-identical to the 10-file src concatenation on 1.x', () => {
    const concatenated = Buffer.concat(
      LEGACY_SOURCE_FILES.map((relPath) => fs.readFileSync(path.join(ROOT_DIR, relPath)))
    );
    const committedDist = fs.readFileSync(DIST_JSTAT_PATH);
    assert.equal(Buffer.compare(concatenated, committedDist), 0);
  });

  v1Test('Makefile core, jstat.js, and jstat.min.js recipes stay intact on 1.x', () => {
    const coreTarget = extractMakefileTarget(makefileText, 'core');
    assert.ok(coreTarget, 'core target must exist');
    assert.deepEqual(coreTarget.prereqs, ['jstat.js', 'jstat.min.js']);

    const jstatTarget = extractMakefileTarget(makefileText, 'jstat.js');
    assert.ok(jstatTarget, 'jstat.js target must exist');
    assert.deepEqual(jstatTarget.prereqs, LEGACY_SOURCE_FILES);
    assert.ok(
      jstatTarget.recipe.some((line) => line.includes('cat $^ > $(DIST_DIR)/$@')),
      'jstat.js recipe must concatenate prerequisites into $(DIST_DIR)/$@'
    );

    const minTarget = extractMakefileTarget(makefileText, 'jstat.min.js');
    assert.ok(minTarget, 'jstat.min.js target must exist');
    assert.deepEqual(minTarget.prereqs, ['jstat.js']);
    assert.ok(
      minTarget.recipe.some((line) => line.includes('$(JS_COMPILER)')),
      'jstat.min.js recipe must use $(JS_COMPILER)'
    );
  });

  v1Test('Makefile clean recipe removes only $(DIST_DIR)/docs on 1.x', () => {
    const cleanTarget = extractMakefileTarget(makefileText, 'clean');
    assert.ok(cleanTarget, 'clean target must exist');
    const rmLines = cleanTarget.recipe.filter((line) => /\brm\b/.test(line));
    assert.equal(rmLines.length, 1);
    assert.match(rmLines[0], /^\t@?rm\s+-rf\s+\$\(DIST_DIR\)\/docs\s*$/);
  });

  test('Makefile removes unused JS_TESTER variable', () => {
    assert.equal(/\bJS_TESTER\b/.test(makefileText), false);
  });

  test('Makefile test target has no prerequisites and runs npm test', () => {
    const testTarget = extractMakefileTarget(makefileText, 'test');
    assert.ok(testTarget, 'test target must exist');
    assert.deepEqual(testTarget.prereqs, []);
    assert.ok(
      testTarget.recipe.some((line) => /^\t@?npm\s+test\s*$/.test(line)),
      'test recipe must invoke npm test'
    );
  });

  test('Makefile clean target removes $(DIST_DIR)/docs and never removes dist or committed bundles', () => {
    const cleanTarget = extractMakefileTarget(makefileText, 'clean');
    assert.ok(cleanTarget, 'clean target must exist');

    const recipeText = cleanTarget.recipe.join('\n');
    assert.ok(
      recipeText.includes('$(DIST_DIR)/docs'),
      'clean recipe must target $(DIST_DIR)/docs'
    );

    for (const line of cleanTarget.recipe) {
      assert.equal(
        /\brm\b[^\n]*(?:\s|^)(?:\.\/)?dist(?:\s|$)/.test(line),
        false,
        `clean recipe must not remove dist directory: ${line}`
      );
      assert.equal(
        /\brm\b[^\n]*(?:\s|^)\$\(DIST_DIR\)(?:\s|$)/.test(line),
        false,
        `clean recipe must not remove $(DIST_DIR): ${line}`
      );
      assert.equal(
        /\brm\b[^\n]*jstat\.(?:(?:min|cjs)\.js|esm\.mjs|d\.(?:ts|mts|cts))/.test(line),
        false,
        `clean recipe must not remove committed bundles: ${line}`
      );
      assert.equal(
        /\brm\b[^\n]*jstat(?:\.min)?\.js/.test(line),
        false,
        `clean recipe must not remove committed bundles: ${line}`
      );
    }
  });

  test('Makefile v2 core target delegates directly to npm run build with no legacy prerequisites', () => {
    const coreTarget = extractMakefileTarget(makefileText, 'core');
    assert.ok(coreTarget, 'core target must exist');
    assert.deepEqual(coreTarget.prereqs, []);
    assert.ok(
      coreTarget.recipe.some((line) => /^\t@?npm\s+run\s+build\s*$/.test(line)),
      'core recipe must invoke npm run build'
    );
  });

  test('Makefile v2 clean removes $(DIST_DIR)/docs and .build-staging and drops legacy recipes', () => {
    const cleanTarget = extractMakefileTarget(makefileText, 'clean');
    assert.ok(cleanTarget, 'clean target must exist');
    const rmLines = cleanTarget.recipe.filter((line) => /\brm\b/.test(line));
    assert.equal(rmLines.length, 1);
    assert.ok(rmLines[0].includes('$(DIST_DIR)/docs'));
    assert.ok(rmLines[0].includes('.build-staging'));

    assert.equal(/\bJS_COMPILER\b/.test(makefileText), false);
    assert.equal(/\buglifyjs\b/.test(makefileText), false);
    assert.equal(/cat\s+\$\^/.test(makefileText), false);
    assert.equal(extractMakefileTarget(makefileText, 'jstat.js'), null);
    assert.equal(extractMakefileTarget(makefileText, 'jstat.min.js'), null);
    for (const legacyFile of LEGACY_SOURCE_FILES) {
      assert.equal(
        makefileText.includes(legacyFile),
        false,
        `Makefile must not reference removed legacy file ${legacyFile}`
      );
    }

    const phonyTarget = extractMakefileTarget(makefileText, '.PHONY');
    assert.ok(phonyTarget, '.PHONY target must exist');
    for (const name of ['all', 'clean', 'core', 'doc', 'test']) {
      assert.equal(
        phonyTarget.prereqs.includes(name),
        true,
        `.PHONY must include ${name}`
      );
    }
  });

  test('Makefile doc recipe stays intact', () => {
    const docTarget = extractMakefileTarget(makefileText, 'doc');
    assert.ok(docTarget, 'doc target must exist');
    const recipeText = docTarget.recipe.join('\n');
    assert.ok(recipeText.includes('$(DIST_DIR)/docs/assets'));
    assert.ok(recipeText.includes('$(BUILD_DIR)/doctool.js'));
  });
});
