'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, deferred } = require('../helpers.js');

describe('jStat.median', () => {
  test('return basic median (odd and even lengths)', () => {
    assert.equal(jStat.median([1, 2, 3]), 2);
    assert.equal(jStat.median([4, 1, 3, 2]), 2.5);
  });

  test('does not mutate input array', () => {
    const input = [4, 1, 3, 2];
    const snapshot = input.slice();
    assert.equal(jStat.median(input), 2.5);
    assert.deepEqual(input, snapshot);
  });

  test('median from instance', () => {
    assert.equal(jStat([1, 2, 3]).median(), 2);
  });

  test('median matrix cols', () => {
    assert.deepEqual(jStat([[1, 2], [3, 4]]).median(), [2, 3]);
  });

  test('median full matrix (legacy example agrees with flattened)', () => {
    assert.equal(jStat([[1, 2], [3, 4]]).median(true), 2.5);
  });

  test('#median vector callback', async () => {
    const instance = jStat([1, 2, 3]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.median(cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assert.equal(value, 2);
  });

  test('#median matrix cols callback', async () => {
    const instance = jStat([[1, 2], [3, 4]]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.median(cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assert.deepEqual(value, [2, 3]);
  });

  test('#median full matrix callback', async () => {
    const instance = jStat([[1, 2], [3, 4]]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.median(true, cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assert.equal(value, 2.5);
  });
});
