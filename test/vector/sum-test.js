'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, deferred } = require('../helpers.js');

describe('jStat.sum', () => {
  test('return basic sum', () => {
    assert.equal(jStat.sum([1, 2, 3]), 6);
  });

  test('sum from instance', () => {
    assert.equal(jStat([1, 2, 3]).sum(), 6);
  });

  test('sum matrix cols', () => {
    assert.deepEqual(jStat([[1, 2], [3, 4]]).sum(), [4, 6]);
  });

  test('sum full matrix', () => {
    assert.equal(jStat([[1, 2], [3, 4]]).sum(true), 10);
  });

  test('#sum vector callback', async () => {
    const instance = jStat([1, 2, 3]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.sum(cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assert.equal(value, 6);
  });

  test('#sum matrix cols callback', async () => {
    const instance = jStat([[1, 2], [3, 4]]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.sum(cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assert.deepEqual(value, [4, 6]);
  });

  test('#sum full matrix callback', async () => {
    const instance = jStat([[1, 2], [3, 4]]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.sum(true, cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assert.equal(value, 10);
  });
});
