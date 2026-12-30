'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, deferred } = require('../helpers.js');

describe('jStat.sumrow', () => {
  test('return basic sumrow', () => {
    assert.equal(jStat.sumrow([1, 2, 3]), 6);
  });

  test('sumrow from instance', () => {
    assert.equal(jStat([1, 2, 3]).sumrow(), 6);
  });

  test('sumrow matrix rows', () => {
    assert.deepEqual(jStat([[1, 2], [3, 4]]).sumrow(), [3, 7]);
  });

  test('sumrow full matrix', () => {
    assert.equal(jStat([[1, 2], [3, 4]]).sumrow(true), 10);
  });

  test('#sumrow vector callback', async () => {
    const instance = jStat([1, 2, 3]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.sumrow(cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assert.equal(value, 6);
  });

  test('#sumrow matrix rows callback', async () => {
    const instance = jStat([[1, 2], [3, 4]]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.sumrow(cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assert.deepEqual(value, [3, 7]);
  });

  test('#sumrow full matrix callback', async () => {
    const instance = jStat([[1, 2], [3, 4]]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.sumrow(true, cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assert.equal(value, 10);
  });
});
