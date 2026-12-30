'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, deferred } = require('../helpers.js');

describe('jStat.clear', () => {
  test('sets matrix and vector elements to zero in place', () => {
    const mat = [[1, 2], [3, 4]];
    const matRes = jStat.clear(mat);
    assert.equal(matRes, mat);
    assert.deepEqual(mat, [[0, 0], [0, 0]]);

    const vec = [1, 2, 3];
    const vecRes = jStat.clear(vec);
    assert.equal(vecRes, vec);
    assert.deepEqual(vec, [0, 0, 0]);
  });

  test('prototype clear zeroes matrix and vector instances in immediate mode', () => {
    const matInst = jStat([[1, 2], [3, 4]]);
    const matRes = matInst.clear();
    assert.ok(matRes instanceof jStat);
    assert.deepEqual(matRes.toArray(), [[0, 0], [0, 0]]);
    assert.deepEqual(matInst.toArray(), [[0, 0], [0, 0]]);

    const vecInst = jStat([1, 2, 3]);
    const vecRes = vecInst.clear();
    assert.ok(vecRes instanceof jStat);
    assert.deepEqual(vecRes.toArray(), [0, 0, 0]);
    assert.deepEqual(vecInst.toArray(), [0, 0, 0]);
  });

  test('prototype clear supports deferred callback chaining', async () => {
    const matInst = jStat([[1, 2], [3, 4]]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = matInst.clear(cb);
    });
    assert.equal(returned, matInst);
    assert.equal(context, matInst);
    assert.ok(value instanceof jStat);
    assert.deepEqual(value.toArray(), [[0, 0], [0, 0]]);
    assert.deepEqual(matInst.toArray(), [[0, 0], [0, 0]]);
  });
});
