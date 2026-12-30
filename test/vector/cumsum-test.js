'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, deferred } = require('../helpers.js');

describe('jStat.cumsum', () => {
  test('return basic cumsum', () => {
    assert.deepEqual(jStat.cumsum([1, 2, 3]), [1, 3, 6]);
  });

  test('cumsum from instance', () => {
    assert.deepEqual(jStat([1, 2, 3]).cumsum(), [1, 3, 6]);
  });

  test('cumsum matrix cols', () => {
    assert.deepEqual(jStat([[1, 2], [3, 4]]).cumsum(), [[1, 4], [2, 6]]);
  });

  test('cumsum matrix rows', () => {
    assert.deepEqual(jStat([[1, 2], [3, 4]]).cumsum(true), [[1, 3], [3, 7]]);
  });

  test('#cumsum vector callback', async () => {
    const instance = jStat([1, 2, 3]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.cumsum(cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assert.deepEqual(value, [1, 3, 6]);
  });

  test('#cumsum matrix cols callback', async () => {
    const instance = jStat([[1, 2], [3, 4]]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.cumsum(cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assert.deepEqual(value, [[1, 4], [2, 6]]);
  });

  test('#cumsum matrix rows callback', async () => {
    const instance = jStat([[1, 2], [3, 4]]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.cumsum(true, cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assert.deepEqual(value, [[1, 3], [3, 7]]);
  });
});
