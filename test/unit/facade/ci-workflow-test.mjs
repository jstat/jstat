import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..', '..', '..');
const CI_WORKFLOW_PATH = path.join(ROOT_DIR, '.github', 'workflows', 'ci.yml');
const PACKAGE_JSON_PATH = path.join(ROOT_DIR, 'package.json');

function extractYamlSection(lines, key, indent) {
  const prefix = `${' '.repeat(indent)}${key}:`;
  const startIdx = lines.findIndex(
    (line) =>
      line.startsWith(prefix) && (line.length === prefix.length || /\s/.test(line[prefix.length]))
  );
  if (startIdx === -1) {
    return null;
  }

  const body = [];
  for (let i = startIdx + 1; i < lines.length; i += 1) {
    const line = lines[i];
    if (line.trim().length === 0) {
      body.push(line);
      continue;
    }
    const leadingSpaces = line.match(/^ */)[0].length;
    if (leadingSpaces <= indent) {
      break;
    }
    body.push(line);
  }
  return body;
}

function unwrapQuotes(value) {
  return value.trim().replace(/^(['"])(.*)\1$/, '$2');
}

function assertUnrestrictedPullRequestTrigger(onLines) {
  const prHeaderLine = onLines.find((line) => /^ {2}pull_request:(?:\s|$)/.test(line));
  assert.ok(prHeaderLine, 'expected pull_request: trigger under on:');

  const inlinePart = prHeaderLine.slice('  pull_request:'.length).replace(/#.*$/, '').trim();
  assert.ok(
    inlinePart === '' || inlinePart === '{}',
    `expected unrestricted pull_request trigger without inline filter, got: ${inlinePart}`
  );

  const prBody = extractYamlSection(onLines, 'pull_request', 2);
  const nestedEntries = (prBody ?? [])
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('#'));
  assert.deepEqual(
    nestedEntries,
    [],
    'expected unrestricted pull_request trigger without nested filters'
  );
}

function extractExecutableRunLines(sectionLines, indent) {
  const prefix = `${' '.repeat(indent)}run:`;
  const executable = [];
  for (let i = 0; i < sectionLines.length; i += 1) {
    const line = sectionLines[i];
    if (!line.startsWith(prefix)) {
      continue;
    }
    const inlineValue = line.slice(prefix.length).trim();
    if (inlineValue.length > 0 && !inlineValue.startsWith('|')) {
      if (!inlineValue.startsWith('#')) {
        executable.push(inlineValue);
      }
      continue;
    }
    for (let j = i + 1; j < sectionLines.length; j += 1) {
      const bodyLine = sectionLines[j];
      const trimmed = bodyLine.trim();
      if (trimmed.length === 0) {
        continue;
      }
      const leadingSpaces = bodyLine.match(/^ */)[0].length;
      if (leadingSpaces <= indent) {
        break;
      }
      if (!trimmed.startsWith('#') && !trimmed.startsWith('//')) {
        executable.push(trimmed);
      }
    }
  }
  return executable;
}

function assertNode20CompatibilityRun(postNode20Lines) {
  const executableLines = extractExecutableRunLines(postNode20Lines, 8);
  assert.ok(
    executableLines.includes('node --test test/umd/commonjs-test.js test/umd/umd-loading-test.js'),
    'expected executable UMD and minified UMD test command on Node 20'
  );
  assert.ok(
    executableLines.some((line) => /^node\s+--input-type=module(?:\s|$)/.test(line)),
    'expected executable ESM/CJS bundle smoke check on Node 20'
  );
  for (const token of [
    './dist/jstat.esm.mjs',
    "from 'jstat'",
    './dist/jstat.cjs.js',
    "req('jstat')",
  ]) {
    assert.ok(
      executableLines.some((line) => line.includes(token)),
      `expected executable Node 20 consumer compatibility check to verify ${token}`
    );
  }
}

const workflowExists = fs.existsSync(CI_WORKFLOW_PATH);
const workflowText = workflowExists ? fs.readFileSync(CI_WORKFLOW_PATH, 'utf8') : '';
const workflowLines = workflowText.split(/\r?\n/);

describe('CI workflow file integrity and triggers', () => {
  test('exists, is non-empty, uses space indentation without tabs, and defines core top-level sections', () => {
    assert.equal(workflowExists, true, 'expected .github/workflows/ci.yml to exist');
    assert.ok(workflowText.trim().length > 0, 'expected .github/workflows/ci.yml to be non-empty');
    assert.equal(
      workflowText.includes('\t'),
      false,
      'workflow YAML must not contain tab characters'
    );
    assert.ok(
      workflowLines.some((line) => /^name:\s+\S/.test(line)),
      'expected top-level workflow name'
    );

    for (const key of ['on', 'permissions', 'concurrency', 'jobs']) {
      assert.notEqual(
        extractYamlSection(workflowLines, key, 0),
        null,
        `expected top-level ${key}: section`
      );
    }
  });

  test('triggers on push for 2.x, main, and master branches and on pull_request', () => {
    const onLines = extractYamlSection(workflowLines, 'on', 0);
    assert.ok(onLines, 'expected top-level on: section');

    const pushLines = extractYamlSection(onLines, 'push', 2);
    assert.ok(pushLines, 'expected push: trigger under on:');

    const branchLines = extractYamlSection(pushLines, 'branches', 4);
    assert.ok(branchLines, 'expected branches: list under on.push:');

    const branches = branchLines
      .map((line) => /^ {6}-\s+(.+)$/.exec(line))
      .filter(Boolean)
      .map((match) => unwrapQuotes(match[1]));
    assert.deepEqual(branches, ['2.x', 'main', 'master']);

    assertUnrestrictedPullRequestTrigger(onLines);
  });

  test('rejects inline and block-form pull_request branch filters', () => {
    assert.throws(
      () => assertUnrestrictedPullRequestTrigger(['  pull_request: { branches: [main] }']),
      assert.AssertionError
    );
    assert.throws(
      () =>
        assertUnrestrictedPullRequestTrigger(['  pull_request:', '    branches:', '      - main']),
      assert.AssertionError
    );
  });
});

describe('CI workflow permissions and concurrency', () => {
  test('sets minimal top-level permissions to contents: read with no write escalations', () => {
    const permissionsLines = extractYamlSection(workflowLines, 'permissions', 0);
    assert.ok(permissionsLines, 'expected top-level permissions: section');

    const permissionEntries = permissionsLines
      .map((line) => line.trim())
      .filter((line) => line.length > 0 && !line.startsWith('#'));
    assert.deepEqual(permissionEntries, ['contents: read']);

    const jobsLines = extractYamlSection(workflowLines, 'jobs', 0);
    assert.ok(jobsLines, 'expected top-level jobs: section');
    assert.equal(
      jobsLines.some((line) => /^\s*permissions:/.test(line)),
      false,
      'jobs must not override minimal top-level permissions'
    );
    assert.equal(
      workflowLines.some(
        (line) =>
          !line.trimStart().startsWith('#') && /^\s*[a-z-]+:\s*(?:write|write-all)\b/i.test(line)
      ),
      false,
      'workflow must not grant write permissions'
    );
  });

  test('configures concurrency cancellation for stale pull request runs', () => {
    const concurrencyLines = extractYamlSection(workflowLines, 'concurrency', 0);
    assert.ok(concurrencyLines, 'expected top-level concurrency: section');

    const groupMatch = concurrencyLines
      .map((line) => /^ {2}group:\s+(.+)$/.exec(line))
      .find(Boolean);
    assert.ok(groupMatch, 'expected concurrency.group');
    assert.match(groupMatch[1], /github\.workflow/);
    assert.match(groupMatch[1], /github\.(?:event\.pull_request\.number|ref)/);

    const cancelMatch = concurrencyLines
      .map((line) => /^ {2}cancel-in-progress:\s+(.+)$/.exec(line))
      .find(Boolean);
    assert.ok(cancelMatch, 'expected concurrency.cancel-in-progress');
    const cancelValue = cancelMatch[1].trim();
    assert.ok(
      cancelValue === 'true' ||
        /^\$\{\{\s*github\.event_name\s*==\s*['"]pull_request['"]\s*\}\}$/.test(cancelValue),
      `unexpected cancel-in-progress value: ${cancelValue}`
    );
  });
});

describe('CI quality-gate job and Node 20 consumer compatibility', () => {
  const jobsLines = extractYamlSection(workflowLines, 'jobs', 0) ?? [];
  const qualityGateLines = extractYamlSection(jobsLines, 'quality-gate', 2) ?? [];
  const setupNodeIndices = qualityGateLines.reduce((indices, line, idx) => {
    if (/^ {8}uses:\s+actions\/setup-node@v4\s*$/.test(line)) {
      indices.push(idx);
    }
    return indices;
  }, []);

  test('runs on ubuntu-latest with actions/checkout@v4 and actions/setup-node@v4 for Node 22+ with npm cache', () => {
    assert.ok(qualityGateLines.length > 0, 'expected jobs.quality-gate section');
    assert.ok(
      qualityGateLines.some((line) => /^ {4}runs-on:\s+ubuntu-latest\s*$/.test(line)),
      'expected quality-gate to run on ubuntu-latest'
    );

    const checkoutIdx = qualityGateLines.findIndex((line) =>
      /^ {8}uses:\s+actions\/checkout@v4\s*$/.test(line)
    );
    assert.ok(checkoutIdx >= 0, 'expected actions/checkout@v4 step');
    assert.ok(setupNodeIndices.length >= 1, 'expected actions/setup-node@v4 step');
    assert.ok(
      setupNodeIndices[0] > checkoutIdx,
      'expected actions/setup-node@v4 after actions/checkout@v4'
    );

    const withLines = extractYamlSection(qualityGateLines.slice(setupNodeIndices[0]), 'with', 8);
    assert.ok(withLines, 'expected with: configuration on Node 22 setup step');

    const nodeVersionMatch = withLines
      .map((line) => /^ {10}node-version:\s+['"]?(\d+)['"]?\s*$/.exec(line))
      .find(Boolean);
    assert.ok(nodeVersionMatch, 'expected integer node-version on primary setup-node step');
    const majorVersion = Number.parseInt(nodeVersionMatch[1], 10);
    assert.ok(majorVersion >= 22, `expected Node 22+, got ${majorVersion}`);

    assert.ok(
      withLines.some((line) => /^ {10}cache:\s+['"]?npm['"]?\s*$/.test(line)),
      'expected cache: npm on primary setup-node step'
    );
  });

  test('runs npm ci followed by all 5 required quality-gate commands matching package.json scripts', () => {
    assert.ok(setupNodeIndices.length >= 2, 'expected Node 22 and Node 20 setup-node steps');
    const gateSlice = qualityGateLines.slice(setupNodeIndices[0], setupNodeIndices[1]);
    const gateCommands = gateSlice
      .map((line) => /^ {8}run:\s+(?!\|)(.+)$/.exec(line))
      .filter(Boolean)
      .map((match) => match[1].trim());

    assert.deepEqual(gateCommands, [
      'npm ci',
      'npm run build',
      'npm run typecheck',
      'npm run lint',
      'npm run format:check',
      'npm test',
    ]);

    const pkg = JSON.parse(fs.readFileSync(PACKAGE_JSON_PATH, 'utf8'));
    for (const scriptName of ['build', 'typecheck', 'lint', 'format:check', 'test']) {
      assert.equal(
        typeof pkg.scripts[scriptName],
        'string',
        `expected package.json script '${scriptName}'`
      );
      assert.ok(
        pkg.scripts[scriptName].trim().length > 0,
        `expected non-empty package.json script '${scriptName}'`
      );
    }
  });

  test('never invokes npm install anywhere in the workflow (ADR-010)', () => {
    for (let i = 0; i < workflowLines.length; i += 1) {
      const line = workflowLines[i];
      if (line.trimStart().startsWith('#')) {
        continue;
      }
      assert.equal(
        /\bnpm\s+(?:install|i)(?:\s|$)/i.test(line),
        false,
        `forbidden npm install invocation on line ${i + 1}: ${line.trim()}`
      );
    }
  });

  test('switches to Node 20 after npm test to verify ES2020 UMD, CJS, and ESM dist bundles (ADR-007)', () => {
    const npmTestIdx = qualityGateLines.findIndex((line) => /^ {8}run:\s+npm test\s*$/.test(line));
    assert.ok(npmTestIdx >= 0, 'expected run: npm test step in quality-gate');
    assert.ok(
      setupNodeIndices.length >= 2,
      'expected second actions/setup-node@v4 step for Node 20'
    );

    const setupNode20Idx = setupNodeIndices[1];
    assert.ok(setupNode20Idx > npmTestIdx, 'expected Node 20 setup step after npm test');

    const withLines = extractYamlSection(qualityGateLines.slice(setupNode20Idx), 'with', 8);
    assert.ok(withLines, 'expected with: configuration on Node 20 setup step');
    assert.ok(
      withLines.some((line) => /^ {10}node-version:\s+['"]?20['"]?\s*$/.test(line)),
      'expected node-version: 20 on consumer-compatibility setup-node step'
    );

    const postNode20Lines = qualityGateLines.slice(setupNode20Idx);
    assert.equal(
      postNode20Lines.some((line) => /\bnpm\s+ci\b/.test(line)),
      false,
      'Node 20 consumer compatibility check must not reinstall devDependencies with npm ci'
    );

    assertNode20CompatibilityRun(postNode20Lines);
  });

  test('rejects commented-out Node 20 UMD verification commands', () => {
    const setupNode20Idx = setupNodeIndices[1];
    assert.ok(setupNode20Idx !== undefined, 'expected Node 20 setup step');

    const postNode20Lines = qualityGateLines.slice(setupNode20Idx);
    const commentedLines = postNode20Lines.map((line) =>
      line.replace(
        'node --test test/umd/commonjs-test.js test/umd/umd-loading-test.js',
        '# node --test test/umd/commonjs-test.js test/umd/umd-loading-test.js'
      )
    );
    assert.notDeepEqual(commentedLines, postNode20Lines);
    assert.throws(() => assertNode20CompatibilityRun(commentedLines), assert.AssertionError);
  });
});
