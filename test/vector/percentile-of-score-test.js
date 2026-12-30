'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, assertApproxEqual, deferred } = require('../helpers.js');

const TOL = 1e-7;

describe('jStat.percentileOfScore', () => {
  test('return basic percentile of score (default weak mode)', () => {
    assert.equal(jStat.percentileOfScore([1, 2, 3, 4, 5, 6], 3), 0.5);
    assertApproxEqual(jStat.percentileOfScore([1, 2, 3, 4, 5, 6], 5), 5 / 6, TOL);
  });

  test('return percentile of score at left and right extremes', () => {
    assert.equal(jStat.percentileOfScore([1, 2, 3, 4, 5, 6], -1), 0);
    assert.equal(jStat.percentileOfScore([1, 2, 3, 4, 5, 6], 6), 1);
  });

  test('return percentile of score in strict and weak modes', () => {
    assertApproxEqual(jStat.percentileOfScore([1, 2, 3, 4, 5, 6], 5, 'strict'), 4 / 6, TOL);
    assert.equal(jStat.percentileOfScore([1, 2, 2, 3, 4], 2), 0.6);
    assert.equal(jStat.percentileOfScore([1, 2, 2, 3, 4], 2, 'weak'), 0.6);
    assert.equal(jStat.percentileOfScore([1, 2, 2, 3, 4], 2, 'strict'), 0.2);
  });

  test('percentile of score from instance', () => {
    assert.equal(jStat([1, 2, 3, 4, 5, 6]).percentileOfScore(3), 0.5);
  });

  test('percentile of score matrix cols', () => {
    const mat = [[1, 1], [2, 2], [3, 3], [4, 4], [5, 5], [6, 6]];
    assert.deepEqual(jStat(mat).percentileOfScore(3), [0.5, 0.5]);
  });

  test('#percentileOfScore vector callback', async () => {
    const instance = jStat([1, 2, 3, 4, 5, 6]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.percentileOfScore(3, cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assert.equal(value, 0.5);
  });

  test('#percentileOfScore matrix cols callback', async () => {
    const mat = [[1, 1], [2, 2], [3, 3], [4, 4], [5, 5], [6, 6]];
    const instance = jStat(mat);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.percentileOfScore(3, cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assert.deepEqual(value, [0.5, 0.5]);
  });
});
