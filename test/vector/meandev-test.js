'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, deferred, v1Test } = require('../helpers.js');

describe('jStat.meandev', () => {
  test('return basic meandev', () => {
    assert.equal(jStat.meandev([4, 5, 7, 22, 90, 1, 4, 5]), 19.375);
  });

  test('meandev from instance', () => {
    assert.equal(jStat([1, 2, 3, 4]).meandev(), 1);
  });

  test('meandev matrix cols', () => {
    assert.deepEqual(jStat([[1, 2], [3, 4]]).meandev(), [1, 1]);
  });

  test('#meandev vector callback', async () => {
    const instance = jStat([1, 2, 3, 4]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.meandev(cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assert.equal(value, 1);
  });

  test('#meandev matrix cols callback', async () => {
    const instance = jStat([[1, 2], [3, 4]]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.meandev(cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assert.deepEqual(value, [1, 1]);
  });

  v1Test('meandev full matrix (1.x row-wise then reapplied)', () => {
    assert.equal(jStat([[1, 2], [3, 5]]).meandev(true), 0.25);
  });
});
