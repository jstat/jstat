'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, deferred, v1Test } = require('../helpers.js');

describe('jStat.sumsqrd', () => {
  test('return basic sumsqrd', () => {
    assert.equal(jStat.sumsqrd([1, 2, 3]), 14);
  });

  test('sumsqrd from instance', () => {
    assert.equal(jStat([1, 2, 3]).sumsqrd(), 14);
  });

  test('sumsqrd matrix cols', () => {
    assert.deepEqual(jStat([[1, 2], [3, 4]]).sumsqrd(), [10, 20]);
  });

  v1Test('sumsqrd full matrix (1.x row-wise then reapplied)', () => {
    assert.equal(jStat([[1, 2], [3, 4]]).sumsqrd(true), 650);
  });

  test('#sumsqrd vector callback', async () => {
    const instance = jStat([1, 2, 3]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.sumsqrd(cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assert.equal(value, 14);
  });

  test('#sumsqrd matrix cols callback', async () => {
    const instance = jStat([[1, 2], [3, 4]]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.sumsqrd(cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assert.deepEqual(value, [10, 20]);
  });

  v1Test('#sumsqrd full matrix callback (1.x row-wise then reapplied)', async () => {
    const instance = jStat([[1, 2], [3, 4]]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.sumsqrd(true, cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assert.equal(value, 650);
  });
});
