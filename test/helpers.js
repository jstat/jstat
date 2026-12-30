'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const { test } = require('node:test');
const {
  createV1TestDecision,
  evaluateV2Spec,
  formatV2TestName,
  validateV2Spec,
} = require('./helpers-gate.js');

const DEFAULT_TARGET = path.resolve(__dirname, '..', 'dist', 'jstat.js');

function loadTargetLibrary() {
  const rawTarget = process.env.JSTAT_TEST_TARGET;
  const targetPath = rawTarget ? path.resolve(process.cwd(), rawTarget) : DEFAULT_TARGET;
  const loaded = require(targetPath);
  if (typeof loaded === 'function') {
    return loaded;
  }
  if (loaded && typeof loaded.default === 'function') {
    return loaded.default;
  }
  return loaded;
}

const jStat = loadTargetLibrary();
const isV2 = process.env.JSTAT_TEST_CONTRACT !== '1x';

function formatMessage(base, message) {
  return message ? `${message}: ${base}` : base;
}

function validateTolerance(value, label) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new RangeError(`${label} must be a finite non-negative number, got ${String(value)}`);
  }
}

function checkApproxScalar(actual, expected, tolerance, message, stackStartFn) {
  if (typeof actual !== 'number') {
    throw new assert.AssertionError({
      message: formatMessage(`expected actual to be a number, got ${typeof actual} (${String(actual)})`, message),
      actual,
      expected,
      operator: 'assertApproxEqual',
      stackStartFn,
    });
  }
  if (typeof expected !== 'number') {
    throw new assert.AssertionError({
      message: formatMessage(
        `expected expected-value to be a number, got ${typeof expected} (${String(expected)})`,
        message
      ),
      actual,
      expected,
      operator: 'assertApproxEqual',
      stackStartFn,
    });
  }
  if (Number.isNaN(actual) || Number.isNaN(expected)) {
    if (Number.isNaN(actual) && Number.isNaN(expected)) {
      return;
    }
    throw new assert.AssertionError({
      message: formatMessage(`expected ${actual} to match ${expected} (NaN matches only NaN)`, message),
      actual,
      expected,
      operator: 'assertApproxEqual',
      stackStartFn,
    });
  }
  if (!Number.isFinite(actual) || !Number.isFinite(expected)) {
    if (actual === expected) {
      return;
    }
    throw new assert.AssertionError({
      message: formatMessage(`expected ${actual} to match ${expected} (infinity matches only same infinity)`, message),
      actual,
      expected,
      operator: 'assertApproxEqual',
      stackStartFn,
    });
  }
  const diff = Math.abs(actual - expected);
  if (!(diff <= tolerance)) {
    throw new assert.AssertionError({
      message: formatMessage(`expected ${actual} to be within ${tolerance} of ${expected} (diff ${diff})`, message),
      actual,
      expected,
      operator: 'assertApproxEqual',
      stackStartFn,
    });
  }
}

function assertApproxEqual(actual, expected, tolerance = 1e-7, message) {
  validateTolerance(tolerance, 'tolerance');
  checkApproxScalar(actual, expected, tolerance, message, assertApproxEqual);
}

function formatPathMessage(pathStr, message) {
  if (message && pathStr) {
    return `${message} at ${pathStr}`;
  }
  if (pathStr) {
    return `at ${pathStr}`;
  }
  return message;
}

function checkApproxDeep(actual, expected, tolerance, pathStr, message) {
  if (Array.isArray(expected)) {
    if (!Array.isArray(actual)) {
      throw new assert.AssertionError({
        message: formatMessage(
          `expected an array at ${pathStr || 'root'}, got ${typeof actual}`,
          message
        ),
        actual,
        expected,
        operator: 'assertApproxDeepEqual',
        stackStartFn: assertApproxDeepEqual,
      });
    }
    if (actual.length !== expected.length) {
      throw new assert.AssertionError({
        message: formatMessage(
          `expected array length ${expected.length} at ${pathStr || 'root'}, got ${actual.length}`,
          message
        ),
        actual: actual.length,
        expected: expected.length,
        operator: 'assertApproxDeepEqual',
        stackStartFn: assertApproxDeepEqual,
      });
    }
    for (let i = 0; i < expected.length; i += 1) {
      checkApproxDeep(actual[i], expected[i], tolerance, `${pathStr}[${i}]`, message);
    }
    return;
  }
  if (Array.isArray(actual)) {
    throw new assert.AssertionError({
      message: formatMessage(`expected a number at ${pathStr || 'root'}, got an array`, message),
      actual,
      expected,
      operator: 'assertApproxDeepEqual',
      stackStartFn: assertApproxDeepEqual,
    });
  }
  checkApproxScalar(
    actual,
    expected,
    tolerance,
    formatPathMessage(pathStr, message),
    assertApproxDeepEqual
  );
}

function assertApproxDeepEqual(actual, expected, tolerance = 1e-7, message) {
  validateTolerance(tolerance, 'tolerance');
  checkApproxDeep(actual, expected, tolerance, '', message);
}

function assertRelativeEqual(actual, expected, relativeTolerance = 1e-10, message) {
  validateTolerance(relativeTolerance, 'relativeTolerance');
  if (typeof actual !== 'number') {
    throw new assert.AssertionError({
      message: formatMessage(`expected actual to be a number, got ${typeof actual} (${String(actual)})`, message),
      actual,
      expected,
      operator: 'assertRelativeEqual',
      stackStartFn: assertRelativeEqual,
    });
  }
  if (typeof expected !== 'number') {
    throw new assert.AssertionError({
      message: formatMessage(
        `expected expected-value to be a number, got ${typeof expected} (${String(expected)})`,
        message
      ),
      actual,
      expected,
      operator: 'assertRelativeEqual',
      stackStartFn: assertRelativeEqual,
    });
  }
  if (Number.isNaN(actual) || Number.isNaN(expected)) {
    if (Number.isNaN(actual) && Number.isNaN(expected)) {
      return;
    }
    throw new assert.AssertionError({
      message: formatMessage(`expected ${actual} to match ${expected} (NaN matches only NaN)`, message),
      actual,
      expected,
      operator: 'assertRelativeEqual',
      stackStartFn: assertRelativeEqual,
    });
  }
  if (!Number.isFinite(actual) || !Number.isFinite(expected)) {
    if (actual === expected) {
      return;
    }
    throw new assert.AssertionError({
      message: formatMessage(`expected ${actual} to match ${expected} (infinity matches only same infinity)`, message),
      actual,
      expected,
      operator: 'assertRelativeEqual',
      stackStartFn: assertRelativeEqual,
    });
  }
  if (expected === 0) {
    if (actual === 0) {
      return;
    }
    throw new assert.AssertionError({
      message: formatMessage(`expected exact 0 when expected is 0, got ${actual}`, message),
      actual,
      expected,
      operator: 'assertRelativeEqual',
      stackStartFn: assertRelativeEqual,
    });
  }
  const diff = Math.abs(actual - expected);
  const relError = Number.isFinite(diff)
    ? diff / Math.abs(expected)
    : Math.abs(actual / expected - 1);
  if (!(relError <= relativeTolerance)) {
    throw new assert.AssertionError({
      message: formatMessage(
        `expected ${actual} to be within relative tolerance ${relativeTolerance} of ${expected} (relative error ${relError})`,
        message
      ),
      actual,
      expected,
      operator: 'assertRelativeEqual',
      stackStartFn: assertRelativeEqual,
    });
  }
}

function normalizeSeed(seed) {
  if (typeof seed === 'number' && Number.isFinite(seed)) {
    return seed >>> 0;
  }
  if (typeof seed === 'string') {
    let hash = 2166136261 >>> 0;
    for (let i = 0; i < seed.length; i += 1) {
      hash ^= seed.charCodeAt(i);
      hash = Math.imul(hash, 16777619) >>> 0;
    }
    return hash;
  }
  throw new TypeError(`seed must be a finite number or string, got ${typeof seed}`);
}

function createSeededRandom(seed) {
  let state = normalizeSeed(seed);
  return function seededRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function isThenable(value) {
  return value !== null && (typeof value === 'object' || typeof value === 'function') && typeof value.then === 'function';
}

function withSeededRandom(seed, fn) {
  if (typeof fn !== 'function') {
    throw new TypeError('fn must be a function');
  }
  if (Object.prototype.toString.call(fn) === '[object AsyncFunction]') {
    throw new TypeError('withSeededRandom requires a synchronous function');
  }

  const rng = createSeededRandom(seed);
  const prevMathRandom = Math.random;
  const prevJStatRandom = jStat._random_fn;

  try {
    Math.random = rng;
    if (typeof jStat.setRandom === 'function') {
      jStat.setRandom(rng);
    } else {
      jStat._random_fn = rng;
    }
    const result = fn(rng);
    if (isThenable(result)) {
      throw new TypeError('withSeededRandom requires a synchronous function');
    }
    return result;
  } finally {
    Math.random = prevMathRandom;
    jStat._random_fn = prevJStatRandom;
  }
}

function deferred(start) {
  return new Promise((resolve, reject) => {
    if (typeof start !== 'function') {
      reject(new TypeError('start must be a function'));
      return;
    }
    function callback(value) {
      resolve({ value, context: this });
    }
    const maybePromise = start(callback);
    if (isThenable(maybePromise)) {
      maybePromise.then(undefined, reject);
    }
  });
}

function v1Test(name, fn) {
  const { skip } = createV1TestDecision(name, fn, isV2);
  if (skip) {
    return test(name, { skip }, fn);
  }
  return test(name, fn);
}

function v2Test(spec) {
  validateV2Spec(spec);
  const name = formatV2TestName(spec);
  if (!isV2 && spec.on1x === 'skip') {
    return test(name, { skip: spec.reason }, () => {});
  }
  return test(name, async () => {
    const result = await evaluateV2Spec(spec, { isV2, api: jStat });
    if (result.outcome === 'fail') {
      throw result.error;
    }
  });
}

module.exports = {
  jStat,
  isV2,
  assertApproxEqual,
  assertApproxDeepEqual,
  assertRelativeEqual,
  createSeededRandom,
  withSeededRandom,
  deferred,
  v1Test,
  v2Test,
};
