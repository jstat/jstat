'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, deferred, v1Test } = require('../helpers.js');

describe('jStat.meddev', () => {
  test('return basic meddev', () => {
    assert.equal(jStat.meddev([4, 5, 7, 22, 90, 1, 4, 5]), 1.5);
  });

  test('meddev from instance', () => {
    assert.equal(jStat([1, 2, 3, 4]).meddev(), 1);
  });

  test('meddev matrix cols', () => {
    assert.deepEqual(jStat([[1, 2], [3, 4]]).meddev(), [1, 1]);
  });

  test('#meddev vector callback', async () => {
    const instance = jStat([1, 2, 3, 4]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.meddev(cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assert.equal(value, 1);
  });

  test('#meddev matrix cols callback', async () => {
    const instance = jStat([[1, 2], [3, 4]]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.meddev(cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assert.deepEqual(value, [1, 1]);
  });

  v1Test('meddev full matrix (1.x row-wise then reapplied)', () => {
    assert.equal(jStat([[1, 2], [3, 5]]).meddev(true), 0.25);
  });
});
