'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, deferred, v1Test } = require('../helpers.js');

describe('jStat.sumsqerr', () => {
  test('return basic sumsqerr', () => {
    assert.equal(jStat.sumsqerr([1, 2, 3]), 2);
  });

  test('sumsqerr from instance', () => {
    assert.equal(jStat([1, 2, 3]).sumsqerr(), 2);
  });

  test('sumsqerr matrix cols', () => {
    assert.deepEqual(jStat([[1, 2], [3, 4]]).sumsqerr(), [2, 2]);
  });

  test('#sumsqerr vector callback', async () => {
    const instance = jStat([1, 2, 3]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.sumsqerr(cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assert.equal(value, 2);
  });

  test('#sumsqerr matrix cols callback', async () => {
    const instance = jStat([[1, 2], [3, 4]]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.sumsqerr(cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assert.deepEqual(value, [2, 2]);
  });

  v1Test('sumsqerr full matrix (1.x row-wise then reapplied)', () => {
    assert.equal(jStat([[1, 2], [3, 5]]).sumsqerr(true), 1.125);
  });
});
