'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, deferred, v1Test } = require('../helpers.js');

describe('jStat.cols', () => {
  test('returns column count for static and immediate prototype forms', () => {
    assert.equal(jStat.cols([[1], [4], [5]]), 1);
    assert.equal(jStat.cols([[1, 2, 3], [4, 5, 6]]), 3);

    assert.equal(jStat([[1], [4], [5]]).cols(), 1);
    assert.equal(jStat([1, 2, 3]).cols(), 3);
  });

  test('prototype cols supports deferred callback chaining', async () => {
    const inst = jStat([[1, 2, 3], [4, 5, 6]]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = inst.cols(cb);
    });
    assert.equal(returned, inst);
    assert.equal(context, inst);
    assert.equal(value, 3);
  });

  v1Test('jStat.cols([]) throws TypeError on 1.x', () => {
    assert.throws(() => jStat.cols([]), TypeError);
  });
});
