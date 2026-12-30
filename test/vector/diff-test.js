'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, deferred, v1Test } = require('../helpers.js');

describe('jStat.diff', () => {
  test('return basic diff', () => {
    assert.deepEqual(jStat.diff([1, 2, 3]), [1, 1]);
  });

  test('diff from instance', () => {
    assert.deepEqual(jStat([1, 2, 3]).diff(), [1, 1]);
  });

  test('diff matrix cols', () => {
    assert.deepEqual(jStat([[1, 2], [3, 4]]).diff(), [[2], [2]]);
  });

  test('#diff vector callback', async () => {
    const instance = jStat([1, 2, 3]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.diff(cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assert.deepEqual(value, [1, 1]);
  });

  test('#diff matrix cols callback', async () => {
    const instance = jStat([[1, 2], [3, 4]]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.diff(cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assert.deepEqual(value, [[2], [2]]);
  });

  v1Test('diff full matrix (1.x row-wise then reapplied)', () => {
    assert.deepEqual(jStat([[1, 2], [3, 5]]).diff(true), [1]);
  });
});
