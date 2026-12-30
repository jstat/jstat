'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, assertApproxEqual, deferred, v1Test } = require('../helpers.js');

const TOL = 1e-12;

describe('jStat.stdev', () => {
  test('return basic population and sample stdev', () => {
    assertApproxEqual(jStat.stdev([1, 2, 3, 4]), Math.sqrt(1.25), TOL);
    assertApproxEqual(jStat.stdev([1, 2, 3, 4], false), Math.sqrt(1.25), TOL);
    assertApproxEqual(jStat.stdev([1, 2, 3, 4, 5], true), Math.sqrt(2.5), TOL);
  });

  test('stdev from instance (population and sample)', () => {
    assertApproxEqual(jStat([1, 2, 3, 4]).stdev(), Math.sqrt(1.25), TOL);
    assertApproxEqual(jStat([1, 2, 3, 4, 5]).stdev(true), Math.sqrt(2.5), TOL);
  });

  test('stdev matrix cols', () => {
    assert.deepEqual(jStat([[1, 2], [3, 4]]).stdev(), [1, 1]);
  });

  test('#stdev vector callback', async () => {
    const instance = jStat([1, 2, 3, 4]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.stdev(cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assertApproxEqual(value, Math.sqrt(1.25), TOL);
  });

  test('#stdev matrix cols callback', async () => {
    const instance = jStat([[1, 2], [3, 4]]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.stdev(cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assert.deepEqual(value, [1, 1]);
  });

  v1Test('stdev full matrix (1.x row-wise then reapplied)', () => {
    assert.equal(jStat([[1, 2], [3, 5]]).stdev(true), 0.25);
  });
});
