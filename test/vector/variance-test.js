'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, assertApproxEqual, deferred, v1Test } = require('../helpers.js');

const TOL = 1e-12;

describe('jStat.variance', () => {
  test('return basic population and sample variance', () => {
    assert.equal(jStat.variance([1, 2, 3, 4]), 1.25);
    assert.equal(jStat.variance([1, 2, 3, 4], false), 1.25);
    assert.equal(jStat.variance([1, 2, 3, 4, 5], true), 2.5);
    assertApproxEqual(jStat.variance([1, 2, 3, 4], true), 5 / 3, TOL);
  });

  test('variance from instance (population and sample)', () => {
    assert.equal(jStat([1, 2, 3, 4]).variance(), 1.25);
    assert.equal(jStat([1, 2, 3, 4, 5]).variance(true), 2.5);
  });

  test('variance matrix cols', () => {
    assert.deepEqual(jStat([[1, 2], [3, 4]]).variance(), [1, 1]);
  });

  test('shift invariance and quadratic scaling for population and sample variance', () => {
    const data = [1, 2, 4, 7, 11];
    const popBase = jStat.variance(data);
    const sampleBase = jStat.variance(data, true);

    assertApproxEqual(jStat.variance(data.map((x) => x + 10)), popBase, TOL);
    assertApproxEqual(jStat.variance(data.map((x) => x - 5), true), sampleBase, TOL);

    assertApproxEqual(jStat.variance(data.map((x) => x * 3)), 9 * popBase, TOL);
    assertApproxEqual(jStat.variance(data.map((x) => x * -2), true), 4 * sampleBase, TOL);
  });

  test('#variance vector callback', async () => {
    const instance = jStat([1, 2, 3, 4]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.variance(cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assert.equal(value, 1.25);
  });

  test('#variance matrix cols callback', async () => {
    const instance = jStat([[1, 2], [3, 4]]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.variance(cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assert.deepEqual(value, [1, 1]);
  });

  v1Test('variance full matrix (1.x row-wise then reapplied)', () => {
    assert.equal(jStat([[1, 2], [3, 5]]).variance(true), 0.140625);
  });
});
