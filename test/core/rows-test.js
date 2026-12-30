'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, deferred } = require('../helpers.js');

describe('jStat.rows', () => {
  test('returns row count for static and immediate prototype forms', () => {
    assert.equal(jStat.rows([[1], [4], [5]]), 3);
    assert.equal(jStat.rows([[1, 2, 3], [4, 5, 6]]), 2);

    assert.equal(jStat([[1], [4], [5]]).rows(), 3);
    assert.equal(jStat([1, 2, 3]).rows(), 1);
  });

  test('prototype rows supports deferred callback chaining', async () => {
    const inst = jStat([[1, 2, 3], [4, 5, 6]]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = inst.rows(cb);
    });
    assert.equal(returned, inst);
    assert.equal(context, inst);
    assert.equal(value, 2);
  });
});
