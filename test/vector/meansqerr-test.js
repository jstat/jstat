'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, deferred, v1Test } = require('../helpers.js');

describe('jStat.meansqerr', () => {
  test('return basic meansqerr', () => {
    assert.equal(jStat.meansqerr([1, 2, 3, 4]), 1.25);
  });

  test('meansqerr from instance', () => {
    assert.equal(jStat([1, 2, 3, 4]).meansqerr(), 1.25);
  });

  test('meansqerr matrix cols', () => {
    assert.deepEqual(jStat([[1, 2], [3, 4]]).meansqerr(), [1, 1]);
  });

  test('#meansqerr vector callback', async () => {
    const instance = jStat([1, 2, 3, 4]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.meansqerr(cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assert.equal(value, 1.25);
  });

  test('#meansqerr matrix cols callback', async () => {
    const instance = jStat([[1, 2], [3, 4]]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.meansqerr(cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assert.deepEqual(value, [1, 1]);
  });

  v1Test('meansqerr full matrix (1.x row-wise then reapplied)', () => {
    assert.equal(jStat([[1, 2], [3, 5]]).meansqerr(true), 0.140625);
  });
});
