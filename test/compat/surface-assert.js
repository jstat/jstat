'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');

const DEFAULT_BUNDLE_PATH = path.resolve(__dirname, '..', '..', 'dist', 'jstat.js');

function compareLex(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

function assertSortedUniqueLiteralList(list, expectedCount, label) {
  assert.ok(Array.isArray(list), `${label}: expected literal key array, got ${typeof list}`);
  assert.equal(
    list.length,
    expectedCount,
    `${label}: expected ${expectedCount} literal keys, got ${list.length}`
  );
  for (let i = 0; i < list.length; i += 1) {
    const entry = list[i];
    assert.ok(
      typeof entry === 'string' && entry.length > 0,
      `${label}[${i}]: expected non-empty string`
    );
    if (i > 0) {
      assert.ok(
        compareLex(list[i - 1], entry) < 0,
        `${label}: literal keys must be strictly sorted and unique at index ${i} ('${list[i - 1]}' >= '${entry}')`
      );
    }
  }
}

function assertExactKeys(target, expectedKeys, label) {
  assert.ok(
    target !== null && (typeof target === 'object' || typeof target === 'function'),
    `${label}: expected object or function, got ${target === null ? 'null' : typeof target}`
  );
  const actualKeys = Object.keys(target).sort(compareLex);
  const actualSet = new Set(actualKeys);
  const expectedSet = new Set(expectedKeys);
  const missing = expectedKeys.filter((key) => !actualSet.has(key));
  const unexpected = actualKeys.filter((key) => !expectedSet.has(key));
  if (missing.length > 0 || unexpected.length > 0) {
    throw new assert.AssertionError({
      message:
        `${label}: key surface mismatch ` +
        `(actual ${actualKeys.length}, expected ${expectedKeys.length}); ` +
        `missing=[${missing.join(', ')}]; unexpected=[${unexpected.join(', ')}]`,
      actual: actualKeys,
      expected: expectedKeys,
      operator: 'assertExactKeys',
      stackStartFn: assertExactKeys,
    });
  }
  assert.equal(actualKeys.length, expectedKeys.length, `${label}: key count mismatch`);
}

function assertEntryTypes(target, expectedKeys, label, typeOverrides = null) {
  for (const key of expectedKeys) {
    const expectedType =
      typeOverrides && Object.hasOwn(typeOverrides, key) ? typeOverrides[key] : 'function';
    const actualType = typeof target[key];
    if (actualType !== expectedType) {
      throw new assert.AssertionError({
        message: `${label}.${key}: expected typeof === '${expectedType}', got '${actualType}'`,
        actual: actualType,
        expected: expectedType,
        operator: 'assertEntryTypes',
        stackStartFn: assertEntryTypes,
      });
    }
  }
}

function assertExactSurface(target, expectedKeys, label, typeOverrides = null) {
  assertExactKeys(target, expectedKeys, label);
  assertEntryTypes(target, expectedKeys, label, typeOverrides);
}

function resolveTargetBundlePath(env = process.env, cwd = process.cwd()) {
  const rawTarget = env && env.JSTAT_TEST_TARGET;
  return rawTarget ? path.resolve(cwd, rawTarget) : DEFAULT_BUNDLE_PATH;
}

function cloneVmArray(value) {
  return Array.isArray(value) ? Array.from(value, cloneVmArray) : value;
}

module.exports = {
  compareLex,
  assertSortedUniqueLiteralList,
  assertExactKeys,
  assertEntryTypes,
  assertExactSurface,
  resolveTargetBundlePath,
  cloneVmArray,
};
