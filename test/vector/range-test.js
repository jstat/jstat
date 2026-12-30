'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, deferred, v1Test } = require('../helpers.js');

describe('jStat.range', () => {
  test('return basic range', () => {
    assert.equal(jStat.range([1, 2, 3]), 2);
  });

  test('range from instance', () => {
    assert.equal(jStat([1, 2, 3]).range(), 2);
  });

  test('range matrix cols', () => {
    assert.deepEqual(jStat([[1, 2], [3, 4]]).range(), [2, 2]);
  });

  test('#range vector callback', async () => {
    const instance = jStat([1, 2, 3]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.range(cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assert.equal(value, 2);
  });

  test('#range matrix cols callback', async () => {
    const instance = jStat([[1, 2], [3, 4]]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.range(cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assert.deepEqual(value, [2, 2]);
  });

  v1Test('range full matrix (1.x row-wise then reapplied)', () => {
    assert.equal(jStat([[1, 2], [3, 5]]).range(true), 1);
  });
});
