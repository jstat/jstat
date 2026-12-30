'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, deferred } = require('../helpers.js');

describe('jStat.dimensions', () => {
  test('returns { rows, cols } for static and immediate prototype forms', () => {
    assert.deepEqual(jStat.dimensions([[1], [4], [5]]), { rows: 3, cols: 1 });
    assert.deepEqual(jStat.dimensions([[1, 2, 3], [4, 5, 6]]), { rows: 2, cols: 3 });

    assert.deepEqual(jStat([[1], [4], [5]]).dimensions(), { rows: 3, cols: 1 });
    assert.deepEqual(jStat([1, 2, 3]).dimensions(), { rows: 1, cols: 3 });
  });

  test('prototype dimensions supports deferred callback chaining', async () => {
    const inst = jStat([[1, 2, 3], [4, 5, 6]]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = inst.dimensions(cb);
    });
    assert.equal(returned, inst);
    assert.equal(context, inst);
    assert.deepEqual(value, { rows: 2, cols: 3 });
  });
});
