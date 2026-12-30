'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, deferred } = require('../helpers.js');

describe('jStat.min', () => {
  test('return basic min', () => {
    assert.equal(jStat.min([1, 2, 3]), 1);
  });

  test('min from instance', () => {
    assert.equal(jStat([1, 2, 3]).min(), 1);
  });

  test('min matrix cols', () => {
    assert.deepEqual(jStat([[1, 2], [3, 4]]).min(), [1, 2]);
  });

  test('min full matrix', () => {
    assert.equal(jStat([[1, 2], [3, 4]]).min(true), 1);
  });

  test('#min vector callback', async () => {
    const instance = jStat([1, 2, 3]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.min(cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assert.equal(value, 1);
  });

  test('#min matrix cols callback', async () => {
    const instance = jStat([[1, 2], [3, 4]]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.min(cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assert.deepEqual(value, [1, 2]);
  });

  test('#min full matrix callback', async () => {
    const instance = jStat([[1, 2], [3, 4]]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.min(true, cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assert.equal(value, 1);
  });
});
