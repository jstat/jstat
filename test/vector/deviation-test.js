'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, assertApproxDeepEqual, deferred, v1Test } = require('../helpers.js');

const TOL = 1e-12;

describe('jStat.deviation', () => {
  test('return basic deviation', () => {
    assertApproxDeepEqual(jStat.deviation([1, 5, 2]), [-5 / 3, 7 / 3, -2 / 3], TOL);
  });

  test('return deviation with equal numbers', () => {
    assert.deepEqual(jStat.deviation([1, 1, 1]), [0, 0, 0]);
  });

  test('deviation from instance', () => {
    assertApproxDeepEqual(jStat([1, 5, 2]).deviation(), [-5 / 3, 7 / 3, -2 / 3], TOL);
  });

  test('deviation matrix cols', () => {
    assert.deepEqual(jStat([[1, 2], [2, 1]]).deviation(), [[-0.5, 0.5], [0.5, -0.5]]);
  });

  test('#deviation vector callback', async () => {
    const instance = jStat([1, 5, 2]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.deviation(cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assertApproxDeepEqual(value, [-5 / 3, 7 / 3, -2 / 3], TOL);
  });

  test('#deviation matrix cols callback', async () => {
    const instance = jStat([[1, 2], [2, 1]]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.deviation(cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assert.deepEqual(value, [[-0.5, 0.5], [0.5, -0.5]]);
  });

  v1Test('deviation full matrix (1.x row-wise then reapplied)', () => {
    assert.deepEqual(jStat([[1, 2], [3, 5]]).deviation(true), [-0.5, 0.5, -1, 1]);
  });
});
