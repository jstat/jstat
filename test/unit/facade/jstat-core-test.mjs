import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { after, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  flattenInstance,
  getActiveRandomFn,
  isJStatInstance,
  scheduleDeferred,
  toPlainNumericData,
  toRowMatrix,
} from '../../../src/facade/helpers.ts';
import { createBaseJStat } from '../../../src/facade/jstat.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..', '..', '..');
const require = createRequire(import.meta.url);
const { evaluateV2Spec } = require('../../helpers-gate.js');
const matrixExpectations = require('../../v2-fixes/expectations/matrix.js');

const ORIGINAL_MATH_RANDOM = Math.random;

after(() => {
  assert.strictEqual(Math.random, ORIGINAL_MATH_RANDOM);
});

describe('createBaseJStat identity, wiring, and isolation', () => {
  test('wires fn, jStat, _init, exact 7 static keys, and exact 9 prototype keys without extend on prototype', () => {
    const jStat = createBaseJStat();

    assert.strictEqual(typeof jStat, 'function');
    assert.strictEqual(jStat.fn, jStat.prototype);
    assert.strictEqual(jStat.jStat, jStat);
    assert.strictEqual(typeof jStat._init, 'function');
    assert.strictEqual(jStat._init.prototype, jStat.prototype);
    assert.strictEqual(jStat._init.constructor, jStat);
    assert.strictEqual(jStat.prototype.length, 0);

    assert.deepEqual(Object.keys(jStat).sort(), [
      '_init',
      '_random_fn',
      'extend',
      'fn',
      'jStat',
      'setRandom',
      'utils',
    ]);

    assert.deepEqual(Object.keys(jStat.prototype).sort(), [
      'alter',
      'cumreduce',
      'length',
      'map',
      'push',
      'slice',
      'sort',
      'splice',
      'toArray',
    ]);

    assert.strictEqual('extend' in jStat.prototype, false);
    assert.strictEqual(Object.prototype.hasOwnProperty.call(jStat.prototype, 'extend'), false);

    const directInit = new jStat._init([[1, 2, 3]]);
    assert.ok(directInit instanceof jStat);
    assert.ok(directInit instanceof jStat._init);
    assert.strictEqual(directInit.length, 1);
    assert.deepEqual(directInit.toArray(), [1, 2, 3]);

    const emptyInit = new jStat._init();
    assert.ok(emptyInit instanceof jStat);
    assert.strictEqual(emptyInit.length, 1);
    assert.deepEqual(emptyInit[0], []);
    assert.deepEqual(emptyInit.toArray(), []);
  });

  test('produces isolated factories across repeated createBaseJStat calls', () => {
    const first = createBaseJStat();
    const second = createBaseJStat();

    assert.notStrictEqual(first, second);
    assert.notStrictEqual(first.prototype, second.prototype);
    assert.notStrictEqual(first._init, second._init);

    const instA = first([1, 2]);
    assert.strictEqual(instA instanceof first, true);
    assert.strictEqual(instA instanceof second, false);

    const customRng = () => 0.25;
    first.setRandom(customRng);
    assert.strictEqual(first._random_fn, customRng);
    assert.strictEqual(second._random_fn, ORIGINAL_MATH_RANDOM);

    first.extend({ __isolatedProp: 123 });
    assert.strictEqual(first.__isolatedProp, 123);
    assert.strictEqual('__isolatedProp' in second, false);
  });
});

describe('callable jStat constructor modes (with and without new)', () => {
  test('constructs vectors and multi-row/single-row matrices with and without new', () => {
    const jStat = createBaseJStat();

    const vecNoNew = jStat([1, 2, 3]);
    const vecWithNew = new jStat([1, 2, 3]);
    assert.ok(vecNoNew instanceof jStat);
    assert.ok(vecWithNew instanceof jStat);
    assert.strictEqual(vecNoNew.length, 1);
    assert.strictEqual(vecWithNew.length, 1);
    assert.deepEqual(vecNoNew[0], [1, 2, 3]);
    assert.deepEqual(vecWithNew[0], [1, 2, 3]);
    assert.deepEqual(vecNoNew.toArray(), [1, 2, 3]);
    assert.deepEqual(vecWithNew.toArray(), [1, 2, 3]);

    const matNoNew = jStat([
      [1, 2],
      [3, 4],
    ]);
    const matWithNew = new jStat([
      [1, 2],
      [3, 4],
    ]);
    assert.ok(matNoNew instanceof jStat);
    assert.ok(matWithNew instanceof jStat);
    assert.strictEqual(matNoNew.length, 2);
    assert.strictEqual(matWithNew.length, 2);
    assert.deepEqual(matNoNew[0], [1, 2]);
    assert.deepEqual(matNoNew[1], [3, 4]);
    assert.deepEqual(matNoNew.toArray(), [
      [1, 2],
      [3, 4],
    ]);
    assert.deepEqual(matWithNew.toArray(), [
      [1, 2],
      [3, 4],
    ]);

    const singleRowMat = jStat([[1, 2, 3]]);
    assert.strictEqual(singleRowMat.length, 1);
    assert.deepEqual(singleRowMat[0], [1, 2, 3]);
    assert.deepEqual(singleRowMat.toArray(), [1, 2, 3]);

    const singleEmptyRowMat = jStat([[]]);
    assert.strictEqual(singleEmptyRowMat.length, 1);
    assert.deepEqual(singleEmptyRowMat[0], []);
    assert.deepEqual(singleEmptyRowMat.toArray(), []);
  });

  test('applies mapping callback on vectors, multi-row matrices, and single-row matrices without mutating inputs', () => {
    const jStat = createBaseJStat();

    const vecInput = [1, 2, 3];
    const mappedVec = jStat(vecInput, (val, row, col) => val * 10 + row + col);
    assert.ok(mappedVec instanceof jStat);
    assert.strictEqual(mappedVec.length, 1);
    assert.deepEqual(mappedVec.toArray(), [10, 21, 32]);
    assert.deepEqual(vecInput, [1, 2, 3]);

    const matInput = [
      [1, 2],
      [3, 4],
    ];
    const mappedMat = new jStat(matInput, (val, row, col) => val + row * 10 + col);
    assert.ok(mappedMat instanceof jStat);
    assert.strictEqual(mappedMat.length, 2);
    assert.deepEqual(mappedMat.toArray(), [
      [1, 3],
      [13, 15],
    ]);
    assert.deepEqual(matInput, [
      [1, 2],
      [3, 4],
    ]);

    const singleRowInput = [[1, 2, 3]];
    const mappedSingleRow = jStat(singleRowInput, (val, row, col) => val * 2 + row + col);
    assert.ok(mappedSingleRow instanceof jStat);
    assert.strictEqual(mappedSingleRow.length, 1);
    assert.ok(Array.isArray(mappedSingleRow[0]));
    assert.deepEqual(mappedSingleRow[0], [2, 5, 8]);
    assert.deepEqual(mappedSingleRow.toArray(), [2, 5, 8]);
    assert.deepEqual(singleRowInput, [[1, 2, 3]]);

    const emptyMatrixMapped = jStat([[]], (val) => val + 1);
    assert.strictEqual(emptyMatrixMapped.length, 1);
    assert.deepEqual(emptyMatrixMapped.toArray(), []);
  });

  test('constructs sequences with and without mapping callback', () => {
    const jStat = createBaseJStat();

    const seqNoNew = jStat(0, 0.5, 6);
    const seqWithNew = new jStat(0, 0.5, 6);
    assert.ok(seqNoNew instanceof jStat);
    assert.ok(seqWithNew instanceof jStat);
    assert.strictEqual(seqNoNew.length, 1);
    assert.deepEqual(seqNoNew.toArray(), [0, 0.1, 0.2, 0.3, 0.4, 0.5]);
    assert.deepEqual(seqWithNew.toArray(), [0, 0.1, 0.2, 0.3, 0.4, 0.5]);

    const seqMapped = jStat(0, 5, 6, (val, idx) => val * 2 + idx);
    assert.strictEqual(seqMapped.length, 1);
    assert.deepEqual(seqMapped.toArray(), [0, 3, 6, 9, 12, 15]);
  });

  test('clones existing vector, matrix, and zero-length instances into distinct instances', () => {
    const jStat = createBaseJStat();

    const vecOrig = jStat([1, 2, 3]);
    const vecClone = jStat(vecOrig);
    const vecCloneNew = new jStat(vecOrig);
    assert.notStrictEqual(vecClone, vecOrig);
    assert.notStrictEqual(vecCloneNew, vecOrig);
    assert.ok(vecClone instanceof jStat);
    assert.ok(vecCloneNew instanceof jStat);
    assert.strictEqual(vecClone.length, 1);
    assert.deepEqual(vecClone.toArray(), [1, 2, 3]);
    assert.deepEqual(vecCloneNew.toArray(), [1, 2, 3]);

    const matOrig = jStat([
      [1, 2],
      [3, 4],
    ]);
    const matClone = jStat(matOrig);
    const matCloneNew = new jStat(matOrig);
    assert.notStrictEqual(matClone, matOrig);
    assert.notStrictEqual(matCloneNew, matOrig);
    assert.ok(matClone instanceof jStat);
    assert.ok(matCloneNew instanceof jStat);
    assert.strictEqual(matClone.length, 2);
    assert.deepEqual(matClone.toArray(), [
      [1, 2],
      [3, 4],
    ]);
    assert.deepEqual(matCloneNew.toArray(), [
      [1, 2],
      [3, 4],
    ]);

    const zeroLen = jStat([1]);
    zeroLen.splice(0, 1);
    const zeroClone = jStat(zeroLen);
    assert.notStrictEqual(zeroClone, zeroLen);
    assert.strictEqual(zeroClone.length, 1);
    assert.deepEqual(zeroClone.toArray(), []);
  });

  test('constructs empty instances for omitted or fallback non-array/non-finite arguments', () => {
    const jStat = createBaseJStat();

    const cases = [
      jStat(),
      new jStat(),
      jStat(null),
      jStat(undefined),
      jStat([]),
      jStat('str'),
      jStat({}),
      jStat(NaN),
      jStat(Infinity),
      jStat(-Infinity),
    ];

    for (const inst of cases) {
      assert.ok(inst instanceof jStat);
      assert.strictEqual(inst.length, 1);
      assert.deepEqual(inst[0], []);
      assert.deepEqual(inst.toArray(), []);
    }
  });
});

describe('core prototype array-like and transform methods', () => {
  test('exposes exact Array.prototype references for push, sort, splice, slice and operates on rows', () => {
    const jStat = createBaseJStat();

    assert.strictEqual(jStat.prototype.push, Array.prototype.push);
    assert.strictEqual(jStat.prototype.sort, Array.prototype.sort);
    assert.strictEqual(jStat.prototype.splice, Array.prototype.splice);
    assert.strictEqual(jStat.prototype.slice, Array.prototype.slice);

    const pushed = jStat([
      [1, 2],
      [3, 4],
    ]);
    assert.strictEqual(pushed.push([5, 6]), 3);
    assert.strictEqual(pushed.length, 3);
    assert.deepEqual(pushed.toArray(), [
      [1, 2],
      [3, 4],
      [5, 6],
    ]);

    const sorted = jStat([
      [3, 4],
      [1, 2],
    ]);
    const sortedRet = sorted.sort((a, b) => a[0] - b[0]);
    assert.strictEqual(sortedRet, sorted);
    assert.deepEqual(sorted.toArray(), [
      [1, 2],
      [3, 4],
    ]);

    const spliced = jStat([
      [1, 2],
      [3, 4],
      [5, 6],
    ]);
    assert.deepEqual(spliced.splice(1, 1), [[3, 4]]);
    assert.strictEqual(spliced.length, 2);
    assert.deepEqual(spliced.toArray(), [
      [1, 2],
      [5, 6],
    ]);

    const slicedSrc = jStat([
      [1, 2],
      [3, 4],
      [5, 6],
    ]);
    assert.deepEqual(slicedSrc.slice(1, 3), [
      [3, 4],
      [5, 6],
    ]);
    assert.deepEqual(slicedSrc.toArray(), [
      [1, 2],
      [3, 4],
      [5, 6],
    ]);

    const zeroLen = jStat([1, 2]);
    zeroLen.splice(0, 1);
    assert.strictEqual(zeroLen.length, 0);
    assert.strictEqual(zeroLen.toArray(), undefined);
  });

  test('map supports non-mutating default, toAlter = true in-place mutation, and plain-array .call', () => {
    const jStat = createBaseJStat();

    const vecInst = jStat([1, 2, 3]);
    const vecMapped = vecInst.map((val, row, col) => val * 10 + row + col);
    assert.notStrictEqual(vecMapped, vecInst);
    assert.ok(vecMapped instanceof jStat);
    assert.deepEqual(vecMapped.toArray(), [10, 21, 32]);
    assert.deepEqual(vecInst.toArray(), [1, 2, 3]);

    const matInst = jStat([
      [1, 2],
      [3, 4],
    ]);
    const matMapped = matInst.map((val, row, col) => val * 2 + row * 10 + col);
    assert.notStrictEqual(matMapped, matInst);
    assert.deepEqual(matMapped.toArray(), [
      [2, 5],
      [16, 19],
    ]);
    assert.deepEqual(matInst.toArray(), [
      [1, 2],
      [3, 4],
    ]);

    const vecMut = jStat([1, 2, 3]);
    const vecMutRes = vecMut.map((x) => x * 2, true);
    assert.ok(vecMutRes instanceof jStat);
    assert.deepEqual(vecMutRes.toArray(), [2, 4, 6]);
    assert.deepEqual(vecMut.toArray(), [2, 4, 6]);

    const matMut = jStat([
      [1, 2],
      [3, 4],
    ]);
    const matMutRes = matMut.map((x) => x * 2, true);
    assert.ok(matMutRes instanceof jStat);
    assert.deepEqual(matMutRes.toArray(), [
      [2, 4],
      [6, 8],
    ]);
    assert.deepEqual(matMut.toArray(), [
      [2, 4],
      [6, 8],
    ]);

    const plain1D = [2, 4, 6];
    const call1D = jStat.fn.map.call(plain1D, (x) => x / 2);
    assert.ok(call1D instanceof jStat);
    assert.deepEqual(call1D.toArray(), [1, 2, 3]);
    assert.deepEqual(plain1D, [2, 4, 6]);

    const plain2D = [
      [1, 2],
      [3, 4],
    ];
    const call2D = jStat.fn.map.call(plain2D, (x) => x + 1);
    assert.ok(call2D instanceof jStat);
    assert.deepEqual(call2D.toArray(), [
      [2, 3],
      [4, 5],
    ]);
  });

  test('cumreduce handles non-mutating default, toAlter = true, empty, single-element, and plain-array .call', () => {
    const jStat = createBaseJStat();

    const vecInst = jStat([1, 2, 3, 4]);
    const vecReduced = vecInst.cumreduce((a, b) => a + b);
    assert.notStrictEqual(vecReduced, vecInst);
    assert.ok(vecReduced instanceof jStat);
    assert.deepEqual(vecReduced.toArray(), [1, 3, 6, 10]);
    assert.deepEqual(vecInst.toArray(), [1, 2, 3, 4]);

    const matInst = jStat([
      [1, 2, 3],
      [4, 5, 6],
    ]);
    const matReduced = matInst.cumreduce((a, b) => a * b);
    assert.notStrictEqual(matReduced, matInst);
    assert.deepEqual(matReduced.toArray(), [
      [1, 2, 6],
      [4, 20, 120],
    ]);
    assert.deepEqual(matInst.toArray(), [
      [1, 2, 3],
      [4, 5, 6],
    ]);

    const matMut = jStat([
      [1, 2, 3],
      [4, 5, 6],
    ]);
    const matMutRes = matMut.cumreduce((a, b) => a + b, true);
    assert.ok(matMutRes instanceof jStat);
    assert.deepEqual(matMutRes.toArray(), [
      [1, 3, 6],
      [4, 9, 15],
    ]);
    assert.deepEqual(matMut.toArray(), [
      [1, 3, 6],
      [4, 9, 15],
    ]);

    assert.deepEqual(
      jStat([])
        .cumreduce((a, b) => a + b)
        .toArray(),
      []
    );

    let invoked = false;
    const single = jStat([42]).cumreduce((a, b) => {
      invoked = true;
      return a + b;
    });
    assert.strictEqual(invoked, false);
    assert.deepEqual(single.toArray(), [42]);

    const plainCall = jStat.fn.cumreduce.call([1, 2, 3], (a, b) => a + b);
    assert.ok(plainCall instanceof jStat);
    assert.deepEqual(plainCall.toArray(), [1, 3, 6]);
  });

  test('alter mutates vectors and matrices in place and returns this', () => {
    const jStat = createBaseJStat();

    const vecInst = jStat([1, 2, 3]);
    assert.strictEqual(
      vecInst.alter((val, row, col) => val * 10 + row + col),
      vecInst
    );
    assert.deepEqual(vecInst.toArray(), [10, 21, 32]);

    const matInst = jStat([
      [1, 2],
      [3, 4],
    ]);
    assert.strictEqual(
      matInst.alter((val) => val * 2),
      matInst
    );
    assert.deepEqual(matInst.toArray(), [
      [2, 4],
      [6, 8],
    ]);

    const plainArr = [2, 3];
    const plainRet = jStat.fn.alter.call(plainArr, (x) => x * 5);
    assert.strictEqual(plainRet, plainArr);
    assert.deepEqual(plainArr, [10, 15]);
  });
});

describe('jStat.utils delegation', () => {
  test('exposes exact 5 utility functions delegating to pure core', () => {
    const jStat = createBaseJStat();

    assert.deepEqual(Object.keys(jStat.utils).sort(), [
      'calcRdx',
      'isArray',
      'isFunction',
      'isNumber',
      'toVector',
    ]);

    assert.strictEqual(jStat.utils.calcRdx(1e5, 1e10), 1e7);
    assert.strictEqual(jStat.utils.calcRdx(0, 1), 1e17);

    assert.strictEqual(jStat.utils.isArray([1, 2]), true);
    assert.strictEqual(jStat.utils.isArray({}), false);

    assert.strictEqual(
      jStat.utils.isFunction(() => 1),
      true
    );
    assert.strictEqual(jStat.utils.isFunction(null), false);

    assert.strictEqual(jStat.utils.isNumber(42), true);
    assert.strictEqual(jStat.utils.isNumber(0), true);
    assert.strictEqual(jStat.utils.isNumber(NaN), false);
    assert.strictEqual(jStat.utils.isNumber(Infinity), false);
    assert.strictEqual(jStat.utils.isNumber('42'), false);

    const nested = [
      [1, 2],
      [3, 4],
    ];
    assert.deepEqual(jStat.utils.toVector(nested), [1, 2, 3, 4]);
    assert.deepEqual(nested, [
      [1, 2],
      [3, 4],
    ]);
  });
});

describe('random state and setRandom validation', () => {
  test('defaults _random_fn to Math.random', () => {
    const jStat = createBaseJStat();
    assert.strictEqual(jStat._random_fn, ORIGINAL_MATH_RANDOM);
    assert.strictEqual(getActiveRandomFn(jStat), ORIGINAL_MATH_RANDOM);
  });

  test('setRandom rejects non-functions with TypeError and updates _random_fn dynamically for valid functions', () => {
    const jStat = createBaseJStat();
    const invalidInputs = [null, undefined, 42, 'fn', {}, []];

    for (const bad of invalidInputs) {
      assert.throws(() => jStat.setRandom(bad), {
        name: 'TypeError',
        message: 'fn is not a function',
      });
      assert.strictEqual(jStat._random_fn, ORIGINAL_MATH_RANDOM);
    }

    let state = 1;
    const seededRng = () => {
      state = (state * 16807) % 2147483647;
      return state / 2147483647;
    };

    jStat.setRandom(seededRng);
    assert.strictEqual(jStat._random_fn, seededRng);
    assert.strictEqual(getActiveRandomFn(jStat), seededRng);
    assert.strictEqual(getActiveRandomFn(jStat)(), 16807 / 2147483647);

    // Invalid call after valid setRandom must preserve previously configured RNG.
    assert.throws(() => jStat.setRandom(123), {
      name: 'TypeError',
      message: 'fn is not a function',
    });
    assert.strictEqual(jStat._random_fn, seededRng);

    // Direct _random_fn reassignment must be observed dynamically.
    const directRng = () => 0.75;
    jStat._random_fn = directRng;
    assert.strictEqual(getActiveRandomFn(jStat), directRng);
    assert.strictEqual(getActiveRandomFn(jStat)(), 0.75);
  });
});

describe('jStat.extend own-property contract and V2-MAT-EXTEND-OWN-ONLY', () => {
  test('handles 0-arg, 1-arg, multi-arg precedence, null/undefined sources, null-proto sources, and prototype extension', () => {
    const jStat = createBaseJStat();

    assert.strictEqual(jStat.extend(), undefined);

    const selfRet = jStat.extend({ customA: 1, customB: 'ok' });
    assert.strictEqual(selfRet, jStat);
    assert.strictEqual(jStat.customA, 1);
    assert.strictEqual(jStat.customB, 'ok');
    assert.strictEqual(jStat.extend(null), jStat);
    assert.strictEqual(jStat.extend(undefined), jStat);

    const target = { a: 1, b: 2 };
    const nullProtoSrc = Object.create(null);
    nullProtoSrc.d = 4;
    const multiRet = jStat.extend(
      target,
      null,
      { a: 'overridden', c: 3 },
      undefined,
      42,
      { c: 30 },
      nullProtoSrc
    );
    assert.strictEqual(multiRet, target);
    assert.deepEqual(target, { a: 'overridden', b: 2, c: 30, d: 4 });

    const protoRet = jStat.extend(jStat.fn, {
      rowCountPlusOne() {
        return this.length + 1;
      },
    });
    assert.strictEqual(protoRet, jStat.fn);
    assert.strictEqual(
      jStat([
        [1, 2],
        [3, 4],
      ]).rowCountPlusOne(),
      3
    );
  });

  test('extend copies own properties only, ignores inherited prototype properties, and passes V2-MAT-EXTEND-OWN-ONLY', async () => {
    const jStat = createBaseJStat();

    const proto = { inherited: 'from-proto' };
    const source = Object.create(proto);
    source.own = 'from-own';

    // Multi-argument form ignores inherited prototype properties.
    const target = { existing: 1 };
    const multiResult = jStat.extend(target, source);
    assert.strictEqual(multiResult, target);
    assert.strictEqual(target.existing, 1);
    assert.strictEqual(target.own, 'from-own');
    assert.strictEqual(Object.prototype.hasOwnProperty.call(target, 'inherited'), false);
    assert.strictEqual(target.inherited, undefined);

    // 1-argument self-extension form also ignores inherited prototype properties.
    const singleResult = jStat.extend(source);
    assert.strictEqual(singleResult, jStat);
    assert.strictEqual(jStat.own, 'from-own');
    assert.strictEqual(Object.prototype.hasOwnProperty.call(jStat, 'inherited'), false);
    assert.strictEqual(jStat.inherited, undefined);

    // Evaluate the official V2-MAT-EXTEND-OWN-ONLY expectation against a fresh base instance.
    const extendSpec = matrixExpectations.find((spec) => spec.id === 'V2-MAT-EXTEND-OWN-ONLY');
    assert.ok(extendSpec, 'expected V2-MAT-EXTEND-OWN-ONLY spec');
    const freshBase = createBaseJStat();
    const evaluation = await evaluateV2Spec(extendSpec, { isV2: true, api: freshBase });
    assert.strictEqual(
      evaluation.outcome,
      'pass',
      evaluation.error ? String(evaluation.error) : 'expected V2-MAT-EXTEND-OWN-ONLY to pass'
    );
  });

  test('extend copies own enumerable __proto__ as a data property without mutating target prototype', () => {
    const jStat = createBaseJStat();
    const payload = JSON.parse('{"__proto__":{"inherited":1},"own":2}');

    // Multi-argument form copies __proto__ as an own data property without mutating target's prototype.
    const target = {};
    const targetProto = Object.getPrototypeOf(target);
    const multiResult = jStat.extend(target, payload);
    assert.strictEqual(multiResult, target);
    assert.strictEqual(Object.getPrototypeOf(target), targetProto);
    assert.strictEqual(Object.prototype.hasOwnProperty.call(target, '__proto__'), true);
    assert.deepEqual(Object.getOwnPropertyDescriptor(target, '__proto__'), {
      value: { inherited: 1 },
      writable: true,
      enumerable: true,
      configurable: true,
    });
    assert.strictEqual(target.own, 2);
    assert.strictEqual('inherited' in target, false);
    assert.strictEqual(target.inherited, undefined);

    // Later source overwriting own __proto__ also preserves prototype identity.
    const secondPayload = JSON.parse('{"__proto__":{"other":99}}');
    jStat.extend(target, secondPayload);
    assert.strictEqual(Object.getPrototypeOf(target), targetProto);
    assert.deepEqual(Object.getOwnPropertyDescriptor(target, '__proto__')?.value, { other: 99 });
    assert.strictEqual('other' in target, false);

    // 1-argument self-extension form copies own __proto__ onto jStat without mutating jStat's prototype.
    const selfBase = createBaseJStat();
    const selfProto = Object.getPrototypeOf(selfBase);
    const singleResult = selfBase.extend(payload);
    assert.strictEqual(singleResult, selfBase);
    assert.strictEqual(Object.getPrototypeOf(selfBase), selfProto);
    assert.strictEqual(Object.prototype.hasOwnProperty.call(selfBase, '__proto__'), true);
    assert.deepEqual(Object.getOwnPropertyDescriptor(selfBase, '__proto__'), {
      value: { inherited: 1 },
      writable: true,
      enumerable: true,
      configurable: true,
    });
    assert.strictEqual(selfBase.own, 2);
    assert.strictEqual('inherited' in selfBase, false);
    assert.strictEqual(selfBase.inherited, undefined);
  });

  test('extend copies own enumerable properties from callable function sources while excluding inherited function properties', () => {
    const jStat = createBaseJStat();

    const customFnProto = Object.create(Function.prototype);
    customFnProto.inheritedFnProp = 'from-fn-proto';

    function callableSource() {
      return 1;
    }
    Object.setPrototypeOf(callableSource, customFnProto);
    callableSource.ownStatic = 'from-fn-own';
    callableSource.ownCount = 7;

    // Multi-argument form copies own enumerable statics from callable source and excludes inherited properties.
    const target = { existing: true };
    const multiResult = jStat.extend(target, callableSource);
    assert.strictEqual(multiResult, target);
    assert.strictEqual(target.existing, true);
    assert.strictEqual(target.ownStatic, 'from-fn-own');
    assert.strictEqual(target.ownCount, 7);
    assert.strictEqual(Object.prototype.hasOwnProperty.call(target, 'inheritedFnProp'), false);
    assert.strictEqual(target.inheritedFnProp, undefined);
    assert.strictEqual(Object.prototype.hasOwnProperty.call(target, 'call'), false);
    assert.strictEqual(Object.prototype.hasOwnProperty.call(target, 'name'), false);

    // 1-argument form also copies own enumerable statics from callable source and excludes inherited properties.
    const selfBase = createBaseJStat();
    const singleResult = selfBase.extend(callableSource);
    assert.strictEqual(singleResult, selfBase);
    assert.strictEqual(selfBase.ownStatic, 'from-fn-own');
    assert.strictEqual(selfBase.ownCount, 7);
    assert.strictEqual(Object.prototype.hasOwnProperty.call(selfBase, 'inheritedFnProp'), false);
    assert.strictEqual(selfBase.inheritedFnProp, undefined);
  });
});

describe('shared facade helpers (src/facade/helpers.ts)', () => {
  test('isJStatInstance distinguishes instances of ctor from primitives, arrays, objects, and other factories', () => {
    const jStatA = createBaseJStat();
    const jStatB = createBaseJStat();

    assert.strictEqual(isJStatInstance(jStatA([1, 2]), jStatA), true);
    assert.strictEqual(isJStatInstance(new jStatA([[1], [2]]), jStatA), true);
    assert.strictEqual(isJStatInstance(jStatB([1, 2]), jStatA), false);
    assert.strictEqual(isJStatInstance([1, 2], jStatA), false);
    assert.strictEqual(isJStatInstance({ 0: [1, 2], length: 1 }, jStatA), false);
    assert.strictEqual(isJStatInstance(null, jStatA), false);
    assert.strictEqual(isJStatInstance(undefined, jStatA), false);
    assert.strictEqual(isJStatInstance(42, jStatA), false);
    assert.strictEqual(isJStatInstance('abc', jStatA), false);
  });

  test('toRowMatrix extracts rows preserving exact row references and handles zero-length instances', () => {
    const jStat = createBaseJStat();

    const row0 = [1, 2];
    const row1 = [3, 4];
    const matInst = jStat([row0, row1]);
    const rows = toRowMatrix(matInst);
    assert.deepEqual(rows, [
      [1, 2],
      [3, 4],
    ]);
    assert.strictEqual(rows[0], row0);
    assert.strictEqual(rows[1], row1);

    rows[0][0] = 99;
    assert.strictEqual(matInst[0][0], 99);

    const vecInst = jStat([5, 6]);
    const vecRows = toRowMatrix(vecInst);
    assert.deepEqual(vecRows, [[5, 6]]);
    assert.strictEqual(vecRows[0], vecInst[0]);

    const zeroLen = jStat([1]);
    zeroLen.splice(0, 1);
    assert.deepEqual(toRowMatrix(zeroLen), []);
  });

  test('toPlainNumericData preserves 2D shape for jStat instances and returns plain arrays unchanged', () => {
    const jStat = createBaseJStat();

    const singleRowMat = jStat([[10, 20, 30]]);
    assert.deepEqual(toPlainNumericData(singleRowMat, jStat), [[10, 20, 30]]);

    const oneByOne = jStat([[5]]);
    assert.deepEqual(toPlainNumericData(oneByOne, jStat), [[5]]);

    const vecInst = jStat([1, 2, 3]);
    assert.deepEqual(toPlainNumericData(vecInst, jStat), [[1, 2, 3]]);

    const multiRow = jStat([
      [1, 2],
      [3, 4],
    ]);
    assert.deepEqual(toPlainNumericData(multiRow, jStat), [
      [1, 2],
      [3, 4],
    ]);

    const plain1D = [1, 2, 3];
    const plain2D = [
      [1, 2],
      [3, 4],
    ];
    assert.strictEqual(toPlainNumericData(plain1D, jStat), plain1D);
    assert.strictEqual(toPlainNumericData(plain2D, jStat), plain2D);
  });

  test('flattenInstance produces a fresh 1D vector for rectangular, jagged, empty, and zero-length instances', () => {
    const jStat = createBaseJStat();

    const rect = jStat([
      [1, 2],
      [3, 4],
    ]);
    const flatRect = flattenInstance(rect);
    assert.deepEqual(flatRect, [1, 2, 3, 4]);
    flatRect[0] = 999;
    assert.deepEqual(rect.toArray(), [
      [1, 2],
      [3, 4],
    ]);

    const jagged = jStat([[1], [2, 3, 4], [], [5]]);
    assert.deepEqual(flattenInstance(jagged), [1, 2, 3, 4, 5]);

    assert.deepEqual(flattenInstance(jStat([7, 8, 9])), [7, 8, 9]);
    assert.deepEqual(flattenInstance(jStat([])), []);

    const zeroLen = jStat([1]);
    zeroLen.splice(0, 1);
    assert.deepEqual(flattenInstance(zeroLen), []);

    const abnormal = jStat([
      [1, 2],
      [3, 4],
    ]);
    abnormal[1] = undefined;
    assert.deepEqual(flattenInstance(abnormal), [1, 2]);
  });

  test('scheduleDeferred runs compute lazily, binds this to context, returns context synchronously, and honors omitted vs explicit delayMs', (t) => {
    const jStat = createBaseJStat();
    const ctx = jStat([1, 2, 3]);

    t.mock.timers.enable({ apis: ['setTimeout'] });
    try {
      // Omitted delayMs runs on the default timer.
      let computedDefault = false;
      let calledDefault = false;
      let receivedThisDefault;
      let receivedValueDefault;
      const returnedDefault = scheduleDeferred(
        ctx,
        function onDone(result) {
          calledDefault = true;
          receivedThisDefault = this;
          receivedValueDefault = result;
        },
        () => {
          computedDefault = true;
          return 42;
        }
      );
      assert.strictEqual(returnedDefault, ctx);
      assert.strictEqual(computedDefault, false);
      assert.strictEqual(calledDefault, false);

      t.mock.timers.tick(1);
      assert.strictEqual(computedDefault, true);
      assert.strictEqual(calledDefault, true);
      assert.strictEqual(receivedThisDefault, ctx);
      assert.strictEqual(receivedValueDefault, 42);

      // Explicit delayMs = 10 remains pending at 9 ms and fires at 10 ms.
      let computedDelayed = false;
      let calledDelayed = false;
      let receivedThisDelayed;
      let receivedValueDelayed;
      const returnedDelayed = scheduleDeferred(
        ctx,
        function onDelayedDone(result) {
          calledDelayed = true;
          receivedThisDelayed = this;
          receivedValueDelayed = result;
        },
        () => {
          computedDelayed = true;
          return 'delayed-ok';
        },
        10
      );
      assert.strictEqual(returnedDelayed, ctx);
      assert.strictEqual(computedDelayed, false);
      assert.strictEqual(calledDelayed, false);

      t.mock.timers.tick(9);
      assert.strictEqual(computedDelayed, false);
      assert.strictEqual(calledDelayed, false);

      t.mock.timers.tick(1);
      assert.strictEqual(computedDelayed, true);
      assert.strictEqual(calledDelayed, true);
      assert.strictEqual(receivedThisDelayed, ctx);
      assert.strictEqual(receivedValueDelayed, 'delayed-ok');
    } finally {
      t.mock.timers.reset();
    }
  });
});

describe('ES2020 compatibility and static-safety invariants', () => {
  test('src/facade/jstat.ts and src/facade/helpers.ts contain no Object.hasOwn, eval, or new Function', () => {
    const files = [
      path.join(ROOT_DIR, 'src', 'facade', 'jstat.ts'),
      path.join(ROOT_DIR, 'src', 'facade', 'helpers.ts'),
    ];
    for (const filePath of files) {
      const source = fs.readFileSync(filePath, 'utf8');
      assert.doesNotMatch(
        source,
        /\bObject\.hasOwn\b/,
        `${filePath} must remain ES2020-compatible`
      );
      assert.doesNotMatch(source, /\beval\s*\(/, `${filePath} must not use eval()`);
      assert.doesNotMatch(source, /\bnew\s+Function\b/, `${filePath} must not use new Function()`);
    }
  });
});
