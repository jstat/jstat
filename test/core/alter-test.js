'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat } = require('../helpers.js');

describe('jStat.alter', () => {
  test('mutates vectors and matrices in place with (val, row, col) and returns the same array', () => {
    const vec = [1, 2, 3];
    const vecRes = jStat.alter(vec, (val, row, col) => val * 10 + row + col);
    assert.equal(vecRes, vec);
    assert.deepEqual(vec, [10, 21, 32]);

    const mat = [[1, 2], [3, 4]];
    const matRes = jStat.alter(mat, (val, row, col) => val * 2 + row + col);
    assert.equal(matRes, mat);
    assert.deepEqual(mat, [[2, 5], [7, 10]]);
  });

  test('prototype alter mutates in place and returns the same jStat instance', () => {
    const vecInst = jStat([1, 2, 3]);
    const vecRes = vecInst.alter((x) => x * 3);
    assert.equal(vecRes, vecInst);
    assert.deepEqual(vecInst.toArray(), [3, 6, 9]);

    const matInst = jStat([[1, 2], [3, 4]]);
    const matRes = matInst.alter((x) => x * 2);
    assert.equal(matRes, matInst);
    assert.deepEqual(matInst.toArray(), [[2, 4], [6, 8]]);
  });
});
