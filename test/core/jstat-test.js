'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat } = require('../helpers.js');

describe('jStat constructor, prototype, and core instance methods', () => {
  test('prototype and _init wiring match the 1.x contract', () => {
    assert.equal(jStat.fn, jStat.prototype);
    assert.equal(typeof jStat._init, 'function');
    assert.equal(jStat._init.prototype, jStat.prototype);
    assert.equal(jStat._init.constructor, jStat);
    assert.equal(jStat.prototype.length, 0);

    assert.equal(typeof jStat.prototype.toArray, 'function');
    assert.equal(typeof jStat.prototype.push, 'function');
    assert.equal(typeof jStat.prototype.sort, 'function');
    assert.equal(typeof jStat.prototype.splice, 'function');
    assert.equal(typeof jStat.prototype.slice, 'function');
    assert.equal(typeof jStat.prototype.map, 'function');
    assert.equal(typeof jStat.prototype.cumreduce, 'function');
    assert.equal(typeof jStat.prototype.alter, 'function');

    const directInit = new jStat._init([[1, 2, 3]]);
    assert.ok(directInit instanceof jStat);
    assert.equal(directInit.length, 1);
    assert.deepEqual(directInit.toArray(), [1, 2, 3]);
  });

  test('constructs vectors and matrices with and without new', () => {
    const vecNoNew = jStat([1, 2, 3]);
    const vecWithNew = new jStat([1, 2, 3]);
    assert.ok(vecNoNew instanceof jStat);
    assert.ok(vecWithNew instanceof jStat);
    assert.equal(vecNoNew.length, 1);
    assert.equal(vecWithNew.length, 1);
    assert.deepEqual(vecNoNew[0], [1, 2, 3]);
    assert.deepEqual(vecWithNew[0], [1, 2, 3]);
    assert.deepEqual(vecNoNew.toArray(), [1, 2, 3]);
    assert.deepEqual(vecWithNew.toArray(), [1, 2, 3]);

    const matNoNew = jStat([[1, 2], [3, 4]]);
    const matWithNew = new jStat([[1, 2], [3, 4]]);
    assert.ok(matNoNew instanceof jStat);
    assert.ok(matWithNew instanceof jStat);
    assert.equal(matNoNew.length, 2);
    assert.equal(matWithNew.length, 2);
    assert.deepEqual(matNoNew[0], [1, 2]);
    assert.deepEqual(matNoNew[1], [3, 4]);
    assert.deepEqual(matWithNew[0], [1, 2]);
    assert.deepEqual(matWithNew[1], [3, 4]);
    assert.deepEqual(matNoNew.toArray(), [[1, 2], [3, 4]]);
    assert.deepEqual(matWithNew.toArray(), [[1, 2], [3, 4]]);
  });

  test('constructs vectors and matrices with a mapping callback without mutating inputs', () => {
    const vecInput = [1, 2, 3];
    const mappedVec = jStat(vecInput, (val, row, col) => val * 10 + row + col);
    assert.ok(mappedVec instanceof jStat);
    assert.equal(mappedVec.length, 1);
    assert.deepEqual(mappedVec.toArray(), [10, 21, 32]);
    assert.deepEqual(vecInput, [1, 2, 3]);

    const matInput = [[1, 2], [3, 4]];
    const mappedMat = new jStat(matInput, (val, row, col) => val + row * 10 + col);
    assert.ok(mappedMat instanceof jStat);
    assert.equal(mappedMat.length, 2);
    assert.deepEqual(mappedMat.toArray(), [[1, 3], [13, 15]]);
    assert.deepEqual(matInput, [[1, 2], [3, 4]]);
  });

  test('constructs sequences with and without a mapping function', () => {
    const seqNoNew = jStat(0, 0.5, 6);
    const seqWithNew = new jStat(0, 0.5, 6);
    assert.ok(seqNoNew instanceof jStat);
    assert.ok(seqWithNew instanceof jStat);
    assert.equal(seqNoNew.length, 1);
    assert.deepEqual(seqNoNew.toArray(), [0, 0.1, 0.2, 0.3, 0.4, 0.5]);
    assert.deepEqual(seqWithNew.toArray(), [0, 0.1, 0.2, 0.3, 0.4, 0.5]);

    const seqMapped = jStat(0, 5, 6, (val, idx) => val * 2 + idx);
    assert.equal(seqMapped.length, 1);
    assert.deepEqual(seqMapped.toArray(), [0, 3, 6, 9, 12, 15]);
  });

  test('clones existing vector and matrix instances into new instances with equal contents', () => {
    const vecOrig = jStat([1, 2, 3]);
    const vecClone = jStat(vecOrig);
    const vecCloneNew = new jStat(vecOrig);
    assert.notEqual(vecClone, vecOrig);
    assert.notEqual(vecCloneNew, vecOrig);
    assert.ok(vecClone instanceof jStat);
    assert.ok(vecCloneNew instanceof jStat);
    assert.equal(vecClone.length, vecOrig.length);
    assert.deepEqual(vecClone[0], [1, 2, 3]);
    assert.deepEqual(vecClone.toArray(), [1, 2, 3]);
    assert.deepEqual(vecCloneNew.toArray(), [1, 2, 3]);

    const matOrig = jStat([[1, 2], [3, 4]]);
    const matClone = jStat(matOrig);
    const matCloneNew = new jStat(matOrig);
    assert.notEqual(matClone, matOrig);
    assert.notEqual(matCloneNew, matOrig);
    assert.ok(matClone instanceof jStat);
    assert.ok(matCloneNew instanceof jStat);
    assert.equal(matClone.length, matOrig.length);
    assert.deepEqual(matClone[0], [1, 2]);
    assert.deepEqual(matClone[1], [3, 4]);
    assert.deepEqual(matClone.toArray(), [[1, 2], [3, 4]]);
    assert.deepEqual(matCloneNew.toArray(), [[1, 2], [3, 4]]);
  });

  test('constructs empty instances for omitted or non-array/non-number arguments', () => {
    const cases = [
      jStat(),
      new jStat(),
      jStat(null),
      jStat(undefined),
      jStat([]),
      jStat('str'),
      jStat({}),
      jStat(NaN),
    ];

    for (const inst of cases) {
      assert.ok(inst instanceof jStat);
      assert.equal(inst.length, 1);
      assert.deepEqual(inst[0], []);
      assert.deepEqual(inst.toArray(), []);
    }
  });

  test('instance array-like methods push, sort, splice, and slice operate on rows', () => {
    const pushed = jStat([[1, 2], [3, 4]]);
    const newLen = pushed.push([5, 6]);
    assert.equal(newLen, 3);
    assert.equal(pushed.length, 3);
    assert.deepEqual(pushed[2], [5, 6]);
    assert.deepEqual(pushed.toArray(), [[1, 2], [3, 4], [5, 6]]);

    const sorted = jStat([[3, 4], [1, 2]]);
    sorted.sort((a, b) => a[0] - b[0]);
    assert.deepEqual(sorted.toArray(), [[1, 2], [3, 4]]);

    const spliced = jStat([[1, 2], [3, 4], [5, 6]]);
    const removed = spliced.splice(1, 1);
    assert.deepEqual(removed, [[3, 4]]);
    assert.equal(spliced.length, 2);
    assert.deepEqual(spliced.toArray(), [[1, 2], [5, 6]]);

    const slicedSrc = jStat([[1, 2], [3, 4], [5, 6]]);
    const sliced = slicedSrc.slice(1, 3);
    assert.deepEqual(sliced, [[3, 4], [5, 6]]);
    assert.deepEqual(slicedSrc.toArray(), [[1, 2], [3, 4], [5, 6]]);
  });

  test('instance map and alter transform elements and alter returns the same instance', () => {
    const mapSrc = jStat([[1, 2], [3, 4]]);
    const mapped = mapSrc.map((x) => x * 2);
    assert.notEqual(mapped, mapSrc);
    assert.ok(mapped instanceof jStat);
    assert.deepEqual(mapped.toArray(), [[2, 4], [6, 8]]);
    assert.deepEqual(mapSrc.toArray(), [[1, 2], [3, 4]]);

    const vecInst = jStat([1, 2, 3]);
    const vecAltered = vecInst.alter((x) => x * 3);
    assert.equal(vecAltered, vecInst);
    assert.deepEqual(vecInst.toArray(), [3, 6, 9]);

    const matInst = jStat([[1, 2], [3, 4]]);
    const matAltered = matInst.alter((x) => x * 2);
    assert.equal(matAltered, matInst);
    assert.deepEqual(matInst.toArray(), [[2, 4], [6, 8]]);
  });

  test('jStat.cumreduce and prototype cumreduce reduce vectors and matrices', () => {
    const vec = [1, 2, 3, 4];
    assert.deepEqual(jStat.cumreduce(vec, (a, b) => a + b), [1, 3, 6, 10]);
    assert.deepEqual(vec, [1, 2, 3, 4]);

    const vecToAlter = [1, 2, 3, 4];
    const alteredVec = jStat.cumreduce(vecToAlter, (a, b) => a + b, true);
    assert.equal(alteredVec, vecToAlter);
    assert.deepEqual(vecToAlter, [1, 3, 6, 10]);

    const mat = [[1, 2, 3], [4, 5, 6]];
    assert.deepEqual(jStat.cumreduce(mat, (a, b) => a + b), [[1, 3, 6], [4, 9, 15]]);
    assert.deepEqual(mat, [[1, 2, 3], [4, 5, 6]]);

    assert.deepEqual(jStat.cumreduce([], (a, b) => a + b), []);
    let called = false;
    assert.deepEqual(
      jStat.cumreduce([42], (a, b) => {
        called = true;
        return a + b;
      }),
      [42]
    );
    assert.equal(called, false);

    const vecInst = jStat([1, 2, 3, 4]);
    const vecReduced = vecInst.cumreduce((a, b) => a + b);
    assert.notEqual(vecReduced, vecInst);
    assert.ok(vecReduced instanceof jStat);
    assert.deepEqual(vecReduced.toArray(), [1, 3, 6, 10]);
    assert.deepEqual(vecInst.toArray(), [1, 2, 3, 4]);

    const matInst = jStat([[1, 2, 3], [4, 5, 6]]);
    const matReduced = matInst.cumreduce((a, b) => a * b);
    assert.notEqual(matReduced, matInst);
    assert.ok(matReduced instanceof jStat);
    assert.deepEqual(matReduced.toArray(), [[1, 2, 6], [4, 20, 120]]);
    assert.deepEqual(matInst.toArray(), [[1, 2, 3], [4, 5, 6]]);

    const matMut = jStat([[1, 2, 3], [4, 5, 6]]);
    const matMutReduced = matMut.cumreduce((a, b) => a + b, true);
    assert.ok(matMutReduced instanceof jStat);
    assert.deepEqual(matMutReduced.toArray(), [[1, 3, 6], [4, 9, 15]]);
    assert.deepEqual(matMut.toArray(), [[1, 3, 6], [4, 9, 15]]);
  });
});
