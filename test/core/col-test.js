'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, deferred } = require('../helpers.js');

describe('jStat.col and jStat.cola', () => {
  test('extracts a single column or sub-matrix by index array in static and immediate prototype forms', () => {
    const mat2x2 = [[1, 2], [3, 4]];
    assert.deepEqual(jStat.col(mat2x2, 1), [[2], [4]]);
    const protoCol = jStat(mat2x2).col(1);
    assert.ok(protoCol instanceof jStat);
    assert.deepEqual(protoCol.toArray(), [[2], [4]]);

    const mat3x3 = [[1, 2, 3], [4, 5, 6], [7, 8, 9]];
    assert.deepEqual(jStat.col(mat3x3, [1, 2]), [[2, 3], [5, 6], [8, 9]]);
    assert.deepEqual(jStat.col(mat3x3, [2, 0]), [[3, 1], [6, 4], [9, 7]]);

    const protoSub = jStat(mat3x3).col([2, 0]);
    assert.ok(protoSub instanceof jStat);
    assert.deepEqual(protoSub.toArray(), [[3, 1], [6, 4], [9, 7]]);
  });

  test('jStat.cola returns the specified column as a flat array', () => {
    const mat = [[1, 2], [3, 4]];
    assert.deepEqual(jStat.cola(mat, 0), [1, 3]);
    assert.deepEqual(jStat.cola(mat, 1), [2, 4]);
  });

  test('prototype col supports deferred callback chaining for single index and index array', async () => {
    const inst = jStat([[1, 2], [3, 4]]);
    let returnedSingle;
    const single = await deferred((cb) => {
      returnedSingle = inst.col(0, cb);
    });
    assert.equal(returnedSingle, inst);
    assert.equal(single.context, inst);
    assert.ok(single.value instanceof jStat);
    assert.deepEqual(single.value.toArray(), [[1], [3]]);

    const inst3 = jStat([[1, 2, 3], [4, 5, 6], [7, 8, 9]]);
    let returnedArray;
    const multi = await deferred((cb) => {
      returnedArray = inst3.col([2, 0], cb);
    });
    assert.equal(returnedArray, inst3);
    assert.equal(multi.context, inst3);
    assert.ok(multi.value instanceof jStat);
    assert.deepEqual(multi.value.toArray(), [[3, 1], [6, 4], [9, 7]]);
  });
});
