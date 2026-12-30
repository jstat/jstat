'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, deferred, v1Test } = require('../helpers.js');

describe('jStat.rank', () => {
  test('return basic rank', () => {
    assert.deepEqual(jStat.rank([1, 5, 2]), [1, 3, 2]);
  });

  test('return rank with ties', () => {
    assert.deepEqual(jStat.rank([5, 5, 2]), [2.5, 2.5, 1]);
    assert.deepEqual(jStat.rank([4, 2, 4, 1, 2]), [4.5, 2.5, 4.5, 1, 2.5]);
    assert.deepEqual(jStat.rank([7, 7, 7, 7]), [2.5, 2.5, 2.5, 2.5]);
  });

  test('rank from instance', () => {
    assert.deepEqual(jStat([1, 5, 2]).rank(), [1, 3, 2]);
  });

  test('rank matrix cols', () => {
    assert.deepEqual(jStat([[1, 2], [2, 4]]).rank(), [[1, 2], [1, 2]]);
  });

  test('#rank vector callback', async () => {
    const instance = jStat([1, 5, 2]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.rank(cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assert.deepEqual(value, [1, 3, 2]);
  });

  test('#rank matrix cols callback', async () => {
    const instance = jStat([[1, 2], [2, 4]]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.rank(cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assert.deepEqual(value, [[1, 2], [1, 2]]);
  });

  v1Test('rank full matrix (1.x row-wise then reapplied)', () => {
    assert.deepEqual(jStat([[1, 2], [3, 5]]).rank(true), [1.5, 3.5, 1.5, 3.5]);
  });
});
