'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const {
  jStat,
  assertApproxEqual,
  assertApproxDeepEqual,
  deferred,
} = require('../helpers.js');

const TOL = 1e-12;

describe('jStat.geomean', () => {
  test('return basic geomean', () => {
    assertApproxEqual(jStat.geomean([1, 2, 3]), Math.cbrt(6), TOL);
  });

  test('geomean from instance', () => {
    assertApproxEqual(jStat([1, 2, 3]).geomean(), Math.cbrt(6), TOL);
  });

  test('geomean matrix cols', () => {
    assertApproxDeepEqual(
      jStat([[1, 2], [3, 4]]).geomean(),
      [Math.sqrt(3), Math.sqrt(8)],
      TOL
    );
  });

  test('geomean full matrix (square and rectangular)', () => {
    assertApproxEqual(jStat([[1, 2], [3, 4]]).geomean(true), Math.pow(24, 0.25), TOL);
    assertApproxEqual(jStat([[1, 2, 3], [4, 5, 6]]).geomean(true), Math.pow(720, 1 / 6), TOL);
  });

  test('#geomean vector callback', async () => {
    const instance = jStat([1, 2, 3]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.geomean(cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assertApproxEqual(value, Math.cbrt(6), TOL);
  });

  test('#geomean matrix cols callback', async () => {
    const instance = jStat([[1, 2], [3, 4]]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.geomean(cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assertApproxDeepEqual(value, [Math.sqrt(3), Math.sqrt(8)], TOL);
  });

  test('#geomean full matrix callback', async () => {
    const instance = jStat([[1, 2], [3, 4]]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.geomean(true, cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assertApproxEqual(value, Math.pow(24, 0.25), TOL);
  });
});
