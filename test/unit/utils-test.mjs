import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { describe, test } from 'node:test';
import * as typesModule from '../../src/core/types.ts';
import * as utilsModule from '../../src/core/utils.ts';
import { calcRdx, isArray, isFunction, isNumber, toVector } from '../../src/core/utils.ts';

const require = createRequire(import.meta.url);
const jStat = require('../fixtures/jstat-1.9.6.js');

function sampleDeclaration() {
  return 1;
}

class SampleClass {}

const CALC_RDX_CASES = [
  { n: 1e5, m: 1e10, expected: 1e7 },
  { n: 1e10, m: 1e5, expected: 1e7 },
  { n: -1e5, m: -1e10, expected: 1e12 },
  { n: -1e10, m: 1e5, expected: 1e12 },
  { n: 1e5, m: -1e10, expected: 1e12 },
  { n: -1e5, m: -1e5, expected: 1e12 },
  { n: 0, m: 1, expected: 1e17 },
  { n: 0, m: 0, expected: 1e17 },
  { n: -0, m: -0, expected: 1e17 },
  { n: 0.5, m: 0.25, expected: 1e17 },
  { n: -0.5, m: -0.25, expected: 1e17 },
  { n: 1e-5, m: 1e-10, expected: 1e22 },
  { n: 1e20, m: 1e20, expected: 0.001 },
  { n: Infinity, m: 1, expected: 1e17 },
  { n: -Infinity, m: -1, expected: 1e17 },
  { n: 1, m: NaN, expected: 1e17 },
  { n: NaN, m: 1, expected: 1e17 },
  { n: NaN, m: NaN, expected: 1e17 },
];

const ARRAY_FIXTURES = [[], [1, 2], [[1], [2]], new Array(3)];

const NON_ARRAY_FIXTURES = [
  true,
  false,
  {},
  { 0: 1, length: 1 },
  '123',
  /reg/,
  1234,
  NaN,
  () => {},
  null,
  undefined,
  new Float64Array([1, 2]),
  new Int32Array(2),
  new Set([1]),
  new Map(),
  Symbol('x'),
  0n,
];

const STANDARD_FUNCTION_FIXTURES = [
  sampleDeclaration,
  function () {},
  () => {},
  Math.sin,
  Array.isArray,
  SampleClass,
  (() => {}).bind(null),
];

const ES2015_SPECIAL_FUNCTION_FIXTURES = [
  async () => {},
  function* () {
    yield 1;
  },
  async function* () {
    yield 1;
  },
];

const NON_FUNCTION_FIXTURES = [
  true,
  false,
  [],
  {},
  { call() {} },
  '123',
  /reg/,
  1234,
  NaN,
  null,
  undefined,
  Symbol('x'),
  0n,
];

const VALID_NUMBER_FIXTURES = [
  5e3,
  0xff,
  -1.1,
  0,
  -0,
  1,
  1.1,
  10,
  10.1,
  100,
  parseInt('012', 10),
  parseFloat('012'),
  Number.MAX_VALUE,
  Number.MIN_VALUE,
  Number.EPSILON,
  -Number.MAX_VALUE,
];

const NON_NUMBER_FIXTURES = [
  Infinity,
  -Infinity,
  NaN,
  '-1.1',
  '0',
  '012',
  '0xff',
  '1',
  '1.1',
  '10',
  '10.10',
  '100',
  '5e3',
  '',
  '   ',
  'foo',
  Object(1),
  0n,
  1n,
  Symbol('n'),
  null,
  undefined,
  [],
  [1],
  {},
  function () {},
  true,
  false,
];

const TO_VECTOR_CASES = [
  {
    name: '2D rectangular matrix',
    input: [
      [1, 2],
      [3, 4],
    ],
    expected: [1, 2, 3, 4],
  },
  { name: 'jagged matrix with empty row', input: [[1], [2, 3], []], expected: [1, 2, 3] },
  { name: 'nested empty rows', input: [[], []], expected: [] },
  { name: 'flat 1D vector', input: [1, 2, 3], expected: [1, 2, 3] },
  { name: 'mixed scalar and array items', input: [1, [2, 3], 4, []], expected: [1, 2, 3, 4] },
  { name: '3D nested arrays flattened one level', input: [[[1, 2]], [3]], expected: [[1, 2], 3] },
  { name: 'empty array', input: [], expected: [] },
  {
    name: 'preserves undefined entries',
    input: [undefined, [undefined]],
    expected: [undefined, undefined],
  },
];

describe('src/core/types.ts and src/core/utils.ts module surface', () => {
  test('types.ts loads cleanly under native Node ESM with zero runtime exports', () => {
    assert.deepEqual(Object.keys(typesModule), []);
  });

  test('utils.ts exports exactly the 5 jStat.utils functions and hides private helpers', () => {
    const exportedKeys = Object.keys(utilsModule).sort();
    const expectedKeys = ['calcRdx', 'isArray', 'isFunction', 'isNumber', 'toVector'];
    assert.deepEqual(exportedKeys, expectedKeys);
    assert.deepEqual(exportedKeys, Object.keys(jStat.utils).sort());
    assert.equal(Object.hasOwn(utilsModule, 'isReadonlyArray'), false);

    for (const key of exportedKeys) {
      assert.equal(typeof utilsModule[key], 'function');
    }
  });
});

describe('src/core/utils.ts unit tests', () => {
  test('calcRdx computes IEEE scaling radix across scales, signs, zero, and special values', () => {
    for (const { n, m, expected } of CALC_RDX_CASES) {
      assert.equal(Object.is(calcRdx(n, m), expected), true, `calcRdx(${n}, ${m})`);
    }
  });

  test('isArray identifies arrays and rejects primitives, array-likes, and typed arrays', () => {
    for (const value of ARRAY_FIXTURES) {
      assert.equal(isArray(value), true);
    }
    for (const value of NON_ARRAY_FIXTURES) {
      assert.equal(isArray(value), false);
    }
  });

  test('isFunction identifies callables including ES2015+ async and generator functions', () => {
    for (const fn of STANDARD_FUNCTION_FIXTURES) {
      assert.equal(isFunction(fn), true);
    }
    for (const fn of ES2015_SPECIAL_FUNCTION_FIXTURES) {
      assert.equal(isFunction(fn), true);
    }
    for (const value of NON_FUNCTION_FIXTURES) {
      assert.equal(isFunction(value), false);
    }
  });

  test('isNumber identifies finite numbers and rejects non-finite and non-number values', () => {
    for (const num of VALID_NUMBER_FIXTURES) {
      assert.equal(isNumber(num), true);
    }
    for (const value of NON_NUMBER_FIXTURES) {
      assert.equal(isNumber(value), false);
    }
  });

  test('toVector flattens one level of nested arrays without mutating inputs', () => {
    for (const { name, input, expected } of TO_VECTOR_CASES) {
      const output = toVector(input);
      assert.deepEqual(output, expected, name);
      assert.notEqual(output, input, `${name} returns fresh array`);
    }

    const rowA = Object.freeze([1, 2]);
    const rowB = Object.freeze([3, 4]);
    const frozenMatrix = Object.freeze([rowA, rowB]);
    const flattened = toVector(frozenMatrix);

    assert.deepEqual(flattened, [1, 2, 3, 4]);
    flattened[0] = 99;
    flattened.push(5);
    assert.deepEqual(frozenMatrix, [
      [1, 2],
      [3, 4],
    ]);
  });
});

describe('differential parity with 1.x dist/jstat.js jStat.utils', () => {
  test('calcRdx matches 1.x oracle across all test pairs', () => {
    for (const { n, m } of CALC_RDX_CASES) {
      assert.equal(
        Object.is(calcRdx(n, m), jStat.utils.calcRdx(n, m)),
        true,
        `parity mismatch for calcRdx(${n}, ${m})`
      );
    }
  });

  test('isArray matches 1.x oracle across all array and non-array fixtures', () => {
    for (const value of [...ARRAY_FIXTURES, ...NON_ARRAY_FIXTURES]) {
      assert.equal(isArray(value), jStat.utils.isArray(value));
    }
  });

  test('isFunction matches 1.x oracle on standard callables and handles async/generators', () => {
    for (const value of [...STANDARD_FUNCTION_FIXTURES, ...NON_FUNCTION_FIXTURES]) {
      assert.equal(isFunction(value), jStat.utils.isFunction(value));
    }
    for (const fn of ES2015_SPECIAL_FUNCTION_FIXTURES) {
      assert.equal(isFunction(fn), true);
      assert.equal(jStat.utils.isFunction(fn), false);
    }
  });

  test('isNumber matches 1.x oracle across all valid and invalid fixtures', () => {
    for (const value of [...VALID_NUMBER_FIXTURES, ...NON_NUMBER_FIXTURES]) {
      assert.equal(isNumber(value), jStat.utils.isNumber(value));
    }
  });

  test('toVector matches 1.x oracle across all matrix and vector shapes', () => {
    for (const { name, input } of TO_VECTOR_CASES) {
      assert.deepEqual(toVector(input), jStat.utils.toVector(input), name);
    }
  });
});
