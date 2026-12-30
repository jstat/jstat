'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, deferred } = require('../helpers.js');

describe('jStat.cumprod', () => {
  test('return basic cumprod', () => {
    assert.deepEqual(jStat.cumprod([1, 2, 3]), [1, 2, 6]);
  });

  test('cumprod from instance', () => {
    assert.deepEqual(jStat([1, 2, 3]).cumprod(), [1, 2, 6]);
  });

  test('cumprod matrix cols', () => {
    assert.deepEqual(jStat([[1, 2], [3, 4]]).cumprod(), [[1, 3], [2, 8]]);
  });

  test('cumprod matrix rows', () => {
    assert.deepEqual(jStat([[1, 2], [3, 4]]).cumprod(true), [[1, 2], [3, 12]]);
  });

  test('#cumprod vector callback', async () => {
    const instance = jStat([1, 2, 3]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.cumprod(cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assert.deepEqual(value, [1, 2, 6]);
  });

  test('#cumprod matrix cols callback', async () => {
    const instance = jStat([[1, 2], [3, 4]]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.cumprod(cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assert.deepEqual(value, [[1, 3], [2, 8]]);
  });

  test('#cumprod matrix rows callback', async () => {
    const instance = jStat([[1, 2], [3, 4]]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.cumprod(true, cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assert.deepEqual(value, [[1, 2], [3, 12]]);
  });
});
