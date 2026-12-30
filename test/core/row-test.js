'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, deferred } = require('../helpers.js');

describe('jStat.row and jStat.rowa', () => {
  test('extracts a single row or sub-matrix by index array in static and immediate prototype forms', () => {
    const mat2x2 = [[1, 2], [3, 4]];
    assert.deepEqual(jStat.row(mat2x2, 1), [3, 4]);
    const protoRow = jStat(mat2x2).row(1);
    assert.ok(protoRow instanceof jStat);
    assert.deepEqual(protoRow.toArray(), [3, 4]);

    const mat3x3 = [[1, 2, 3], [4, 5, 6], [7, 8, 9]];
    assert.deepEqual(jStat.row(mat3x3, [1, 2]), [[4, 5, 6], [7, 8, 9]]);
    assert.deepEqual(jStat.row(mat3x3, [2, 0]), [[7, 8, 9], [1, 2, 3]]);

    const protoSub = jStat(mat3x3).row([2, 0]);
    assert.ok(protoSub instanceof jStat);
    assert.deepEqual(protoSub.toArray(), [[7, 8, 9], [1, 2, 3]]);
  });

  test('jStat.rowa returns the specified row as an array', () => {
    const mat = [[1, 2], [3, 4]];
    assert.deepEqual(jStat.rowa(mat, 0), [1, 2]);
    assert.deepEqual(jStat.rowa(mat, 1), [3, 4]);
  });

  test('prototype row supports deferred callback chaining for single index and index array', async () => {
    const inst = jStat([[1, 2], [3, 4]]);
    let returnedSingle;
    const single = await deferred((cb) => {
      returnedSingle = inst.row(0, cb);
    });
    assert.equal(returnedSingle, inst);
    assert.equal(single.context, inst);
    assert.ok(single.value instanceof jStat);
    assert.deepEqual(single.value.toArray(), [1, 2]);

    const inst3 = jStat([[1, 2, 3], [4, 5, 6], [7, 8, 9]]);
    let returnedArray;
    const multi = await deferred((cb) => {
      returnedArray = inst3.row([2, 0], cb);
    });
    assert.equal(returnedArray, inst3);
    assert.equal(multi.context, inst3);
    assert.ok(multi.value instanceof jStat);
    assert.deepEqual(multi.value.toArray(), [[7, 8, 9], [1, 2, 3]]);
  });
});
