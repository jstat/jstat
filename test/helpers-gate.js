'use strict';

const assert = require('node:assert/strict');

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function formatV2TestName(spec) {
  return `[${spec.id}] ${spec.title}`;
}

function describeFailsWith(failsWith) {
  return failsWith === 'assertion' ? 'AssertionError' : String(failsWith);
}

function formatCaughtError(err) {
  if (err instanceof Error) {
    return err.message ? `${err.name}: ${err.message}` : err.name;
  }
  return String(err);
}

function validateV2Spec(spec) {
  if (!spec || typeof spec !== 'object' || Array.isArray(spec)) {
    throw new TypeError('v2Test spec must be a non-null object');
  }
  if (!isNonEmptyString(spec.id)) {
    throw new TypeError('v2Test spec.id must be a non-empty string');
  }
  if (!isNonEmptyString(spec.title)) {
    throw new TypeError('v2Test spec.title must be a non-empty string');
  }
  if (typeof spec.run !== 'function') {
    throw new TypeError('v2Test spec.run must be a function');
  }
  if (spec.on1x !== 'expect-failure' && spec.on1x !== 'skip') {
    throw new TypeError("v2Test spec.on1x must be 'expect-failure' or 'skip'");
  }
  if (spec.on1x === 'expect-failure') {
    const validMatcher = spec.failsWith === 'assertion' || spec.failsWith instanceof RegExp;
    if (!validMatcher) {
      throw new TypeError("v2Test spec.failsWith must be 'assertion' or a RegExp");
    }
  }
  if (spec.on1x === 'skip' && !isNonEmptyString(spec.reason)) {
    throw new TypeError("v2Test spec.reason must be a non-empty string when on1x is 'skip'");
  }
}

function matchesExpectedFailure(err, failsWith) {
  if (failsWith === 'assertion') {
    return err instanceof assert.AssertionError;
  }
  if (failsWith instanceof RegExp) {
    const testPattern = (text) => new RegExp(failsWith.source, failsWith.flags).test(text);
    if (testPattern(String(err))) {
      return true;
    }
    return Boolean(err && typeof err.message === 'string' && testPattern(err.message));
  }
  return false;
}

async function evaluateV2Spec(spec, options) {
  validateV2Spec(spec);
  const { isV2, api } = options || {};
  const name = formatV2TestName(spec);

  if (!isV2 && spec.on1x === 'skip') {
    return { outcome: 'skip', name, reason: spec.reason };
  }

  if (isV2) {
    try {
      await spec.run(api);
      return { outcome: 'pass', name };
    } catch (err) {
      return { outcome: 'fail', name, stale: false, error: err };
    }
  }

  try {
    await spec.run(api);
  } catch (err) {
    if (matchesExpectedFailure(err, spec.failsWith)) {
      return { outcome: 'pass', name, matchedError: err };
    }
    const error = new assert.AssertionError({
      message:
        `Stale v2Test gate ${name}: expected ${describeFailsWith(spec.failsWith)} ` +
        `on 1.x, but failed with ${formatCaughtError(err)}.`,
      actual: err,
      expected: spec.failsWith,
      operator: 'v2Test',
    });
    error.cause = err;
    return { outcome: 'fail', name, stale: true, error };
  }

  const error = new assert.AssertionError({
    message:
      `Stale v2Test gate ${name}: expected failure on 1.x ` +
      `(${describeFailsWith(spec.failsWith)}), but run() passed.`,
    operator: 'v2Test',
  });
  return { outcome: 'fail', name, stale: true, error };
}

function createV1TestDecision(name, fn, isV2) {
  if (!isNonEmptyString(name)) {
    throw new TypeError('v1Test name must be a non-empty string');
  }
  if (typeof fn !== 'function') {
    throw new TypeError('v1Test fn must be a function');
  }
  return {
    skip: isV2 ? '1.x-only expectation (skipped on v2)' : false,
  };
}

module.exports = {
  createV1TestDecision,
  evaluateV2Spec,
  formatV2TestName,
  matchesExpectedFailure,
  validateV2Spec,
};
