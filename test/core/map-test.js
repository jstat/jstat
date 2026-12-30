'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat } = require('../helpers.js');

describe('jStat.map', () => {
  test('maps over vectors and matrices with (val, row, col) without mutating by default', () => {
    const vec = [1, 2, 3];
    const mappedVec = jStat.map(vec, (val, row, col) => val * 10 + row + col);
    assert.deepEqual(mappedVec, [10, 21, 32]);
    assert.deepEqual(vec, [1, 2, 3]);

    const mat = [[1, 2], [3, 4]];
    const mappedMat = jStat.map(mat, (val, row, col) => val * 2 + row * 10 + col);
    assert.deepEqual(mappedMat, [[2, 5], [16, 19]]);
    assert.deepEqual(mat, [[1, 2], [3, 4]]);
  });

  test('supports toAlter = true to mutate arrays in place', () => {
    const vec = [1, 2, 3];
    const vecReturned = jStat.map(vec, (x) => x * 2, true);
    assert.equal(vecReturned, vec);
    assert.deepEqual(vec, [2, 4, 6]);

    const mat = [[1, 2], [3, 4]];
    const returned = jStat.map(mat, (x) => x * 2, true);
    assert.equal(returned, mat);
    assert.deepEqual(mat, [[2, 4], [6, 8]]);
  });

  test('prototype map returns a new jStat instance by default and supports toAlter = true', () => {
    const vecInst = jStat([1, 2, 3]);
    const vecMapped = vecInst.map((x) => x + 5);
    assert.notEqual(vecMapped, vecInst);
    assert.ok(vecMapped instanceof jStat);
    assert.deepEqual(vecMapped.toArray(), [6, 7, 8]);
    assert.deepEqual(vecInst.toArray(), [1, 2, 3]);

    const matInst = jStat([[1, 2], [3, 4]]);
    const matMapped = matInst.map((x) => x * 2);
    assert.notEqual(matMapped, matInst);
    assert.ok(matMapped instanceof jStat);
    assert.deepEqual(matMapped.toArray(), [[2, 4], [6, 8]]);
    assert.deepEqual(matInst.toArray(), [[1, 2], [3, 4]]);

    const vecMut = jStat([1, 2, 3]);
    const vecMutResult = vecMut.map((x) => x * 2, true);
    assert.ok(vecMutResult instanceof jStat);
    assert.deepEqual(vecMutResult.toArray(), [2, 4, 6]);
    assert.deepEqual(vecMut.toArray(), [2, 4, 6]);

    const matMut = jStat([[1, 2], [3, 4]]);
    const matMutResult = matMut.map((x) => x * 2, true);
    assert.ok(matMutResult instanceof jStat);
    assert.deepEqual(matMutResult.toArray(), [[2, 4], [6, 8]]);
    assert.deepEqual(matMut.toArray(), [[2, 4], [6, 8]]);
  });
});
