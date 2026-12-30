'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, deferred } = require('../helpers.js');

describe('jStat.mode', () => {
  test('return basic single mode', () => {
    assert.equal(jStat.mode([1, 2, 3, 3]), 3);
  });

  test('return multiple modes and do not mutate input array', () => {
    const input = [4, 2, 3, 2, 3, 1];
    const snapshot = input.slice();
    assert.deepEqual(jStat.mode(input), [2, 3]);
    assert.deepEqual(input, snapshot);
  });

  test('mode from instance', () => {
    assert.equal(jStat([1, 2, 3, 3]).mode(), 3);
  });

  test('mode matrix cols', () => {
    assert.deepEqual(jStat([[1, 2], [1, 4]]).mode(), [1, [2, 4]]);
  });

  test('mode full matrix (legacy examples agree with flattened)', () => {
    assert.equal(jStat([[1, 2], [1, 4], [1, 4]]).mode(true), 1);
    assert.equal(jStat([[5, 2], [5, 4], [5, 4]]).mode(true), 5);
  });

  test('#mode vector callback', async () => {
    const instance = jStat([1, 2, 3, 3]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.mode(cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assert.equal(value, 3);
  });

  test('#mode matrix cols callback', async () => {
    const instance = jStat([[1, 2], [1, 4]]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.mode(cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assert.deepEqual(value, [1, [2, 4]]);
  });
});
