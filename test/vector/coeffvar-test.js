'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const {
  jStat,
  assertApproxEqual,
  assertApproxDeepEqual,
  deferred,
  v1Test,
} = require('../helpers.js');

const TOL = 1e-12;

describe('jStat.coeffvar', () => {
  test('return basic coeffvar', () => {
    assertApproxEqual(jStat.coeffvar([1, 2, 3, 4]), 1 / Math.sqrt(5), TOL);
  });

  test('coeffvar from instance', () => {
    assertApproxEqual(jStat([1, 2, 3, 4]).coeffvar(), 1 / Math.sqrt(5), TOL);
  });

  test('coeffvar matrix cols', () => {
    assertApproxDeepEqual(jStat([[1, 2], [4, 6]]).coeffvar(), [0.6, 0.5], TOL);
  });

  test('#coeffvar vector callback', async () => {
    const instance = jStat([1, 2, 3, 4]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.coeffvar(cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assertApproxEqual(value, 1 / Math.sqrt(5), TOL);
  });

  test('#coeffvar matrix cols callback', async () => {
    const instance = jStat([[1, 2], [4, 6]]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.coeffvar(cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assertApproxDeepEqual(value, [0.6, 0.5], TOL);
  });

  v1Test('coeffvar full matrix (1.x row-wise then reapplied)', () => {
    assertApproxEqual(jStat([[1, 2], [3, 5]]).coeffvar(true), 1 / 7, TOL);
  });
});
