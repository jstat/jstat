'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, deferred } = require('../helpers.js');

describe('jStat.unique', () => {
  test('return basic unique', () => {
    assert.deepEqual(jStat.unique([1, 2, 1]), [1, 2]);
  });

  test('unique from instance', () => {
    assert.deepEqual(jStat([1, 2, 1]).unique(), [1, 2]);
  });

  test('unique matrix cols', () => {
    assert.deepEqual(jStat([[1, 2], [1, 4]]).unique(), [[1], [2, 4]]);
  });

  test('#unique vector callback', async () => {
    const instance = jStat([1, 2, 1]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.unique(cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assert.deepEqual(value, [1, 2]);
  });

  test('#unique matrix cols callback', async () => {
    const instance = jStat([[1, 2], [1, 4]]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.unique(cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assert.deepEqual(value, [[1], [2, 4]]);
  });
});
