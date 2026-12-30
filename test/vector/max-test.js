'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, deferred } = require('../helpers.js');

describe('jStat.max', () => {
  test('return basic max', () => {
    assert.equal(jStat.max([1, 2, 3]), 3);
  });

  test('max from instance', () => {
    assert.equal(jStat([1, 2, 3]).max(), 3);
  });

  test('max matrix cols', () => {
    assert.deepEqual(jStat([[1, 2], [3, 4]]).max(), [3, 4]);
  });

  test('max full matrix', () => {
    assert.equal(jStat([[1, 2], [3, 4]]).max(true), 4);
  });

  test('#max vector callback', async () => {
    const instance = jStat([1, 2, 3]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.max(cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assert.equal(value, 3);
  });

  test('#max matrix cols callback', async () => {
    const instance = jStat([[1, 2], [3, 4]]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.max(cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assert.deepEqual(value, [3, 4]);
  });

  test('#max full matrix callback', async () => {
    const instance = jStat([[1, 2], [3, 4]]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.max(true, cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assert.equal(value, 4);
  });
});
