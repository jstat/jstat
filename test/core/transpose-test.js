'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, deferred } = require('../helpers.js');

describe('jStat.transpose', () => {
  test('transposes square, rectangular, vector, column-vector, and empty inputs', () => {
    assert.deepEqual(jStat.transpose([[1, 2], [3, 4]]), [[1, 3], [2, 4]]);
    assert.deepEqual(jStat.transpose([[1, 2, 3], [4, 5, 6]]), [[1, 4], [2, 5], [3, 6]]);
    assert.deepEqual(jStat.transpose([1, 2, 3]), [[1], [2], [3]]);
    assert.deepEqual(jStat.transpose([[1], [2], [3]]), [1, 2, 3]);
    assert.deepEqual(jStat.transpose([]), []);

    const protoTrans = jStat([[1, 2], [3, 4]]).transpose();
    assert.ok(protoTrans instanceof jStat);
    assert.deepEqual(protoTrans.toArray(), [[1, 3], [2, 4]]);
  });

  test('prototype transpose supports deferred callback chaining', async () => {
    const inst = jStat([[1, 2], [3, 4]]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = inst.transpose(cb);
    });
    assert.equal(returned, inst);
    assert.equal(context, inst);
    assert.ok(value instanceof jStat);
    assert.deepEqual(value.toArray(), [[1, 3], [2, 4]]);
  });
});
