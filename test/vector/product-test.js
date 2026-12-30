'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, deferred } = require('../helpers.js');

describe('jStat.product', () => {
  test('return basic product', () => {
    assert.equal(jStat.product([1, 2, 3]), 6);
  });

  test('product from instance', () => {
    assert.equal(jStat([1, 2, 3]).product(), 6);
  });

  test('product matrix cols', () => {
    assert.deepEqual(jStat([[1, 2], [3, 4]]).product(), [3, 8]);
  });

  test('product full matrix', () => {
    assert.equal(jStat([[1, 2], [3, 4]]).product(true), 24);
  });

  test('#product vector callback', async () => {
    const instance = jStat([1, 2, 3]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.product(cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assert.equal(value, 6);
  });

  test('#product matrix cols callback', async () => {
    const instance = jStat([[1, 2], [3, 4]]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.product(cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assert.deepEqual(value, [3, 8]);
  });

  test('#product full matrix callback', async () => {
    const instance = jStat([[1, 2], [3, 4]]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.product(true, cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assert.equal(value, 24);
  });
});
