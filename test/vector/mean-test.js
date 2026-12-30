'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, deferred } = require('../helpers.js');

describe('jStat.mean', () => {
  test('return basic mean', () => {
    assert.equal(jStat.mean([1, 2, 3]), 2);
  });

  test('mean from instance', () => {
    assert.equal(jStat([1, 2, 3]).mean(), 2);
  });

  test('mean matrix cols', () => {
    assert.deepEqual(jStat([[1, 2], [3, 4]]).mean(), [2, 3]);
  });

  test('mean full matrix (square and rectangular)', () => {
    assert.equal(jStat([[1, 2], [3, 4]]).mean(true), 2.5);
    assert.equal(jStat([[1, 2, 3], [4, 5, 6]]).mean(true), 3.5);
  });

  test('#mean vector callback', async () => {
    const instance = jStat([1, 2, 3]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.mean(cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assert.equal(value, 2);
  });

  test('#mean matrix cols callback', async () => {
    const instance = jStat([[1, 2], [3, 4]]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.mean(cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assert.deepEqual(value, [2, 3]);
  });

  test('#mean full matrix callback', async () => {
    const instance = jStat([[1, 2], [3, 4]]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.mean(true, cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assert.equal(value, 2.5);
  });
});
