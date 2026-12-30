'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, deferred, v1Test } = require('../helpers.js');

describe('jStat.quartiles', () => {
  test('return basic quartiles', () => {
    assert.deepEqual(jStat.quartiles([1, 2, 3, 4, 5, 6]), [2, 3, 5]);
  });

  test('does not mutate input array', () => {
    const input = [6, 2, 5, 1, 4, 3];
    const snapshot = input.slice();
    assert.deepEqual(jStat.quartiles(input), [2, 3, 5]);
    assert.deepEqual(input, snapshot);
  });

  test('quartiles from instance', () => {
    assert.deepEqual(jStat([1, 2, 3, 4, 5, 6]).quartiles(), [2, 3, 5]);
  });

  test('quartiles matrix cols', () => {
    assert.deepEqual(
      jStat([[1, 2], [3, 4], [5, 6]]).quartiles(),
      [[1, 3, 3], [2, 4, 4]]
    );
  });

  test('#quartiles vector callback', async () => {
    const instance = jStat([1, 2, 3, 4, 5, 6]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.quartiles(cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assert.deepEqual(value, [2, 3, 5]);
  });

  test('#quartiles matrix cols callback', async () => {
    const instance = jStat([[1, 2], [3, 4], [5, 6]]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.quartiles(cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assert.deepEqual(value, [[1, 3, 3], [2, 4, 4]]);
  });

  v1Test('quartiles full matrix (1.x row-wise then reapplied)', () => {
    assert.deepEqual(jStat([[1, 2, 3, 4], [5, 6, 7, 8]]).quartiles(true), [2, 3, 6]);
  });
});
