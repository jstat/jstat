'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, assertApproxDeepEqual, deferred, v1Test } = require('../helpers.js');

const TOL = 1e-7;

describe('jStat.quantiles', () => {
  test('return basic quantiles', () => {
    assert.deepEqual(
      jStat.quantiles([1, 2, 3, 4, 5, 6], [0.25, 0.5, 0.75]),
      [1.9375, 3.5, 5.0625]
    );
  });

  test('return quantiles with explicit alphap and betap', () => {
    const data = [1, 2, 3, 4, 5, 6];
    const probs = [0.25, 0.5, 0.75];
    assertApproxDeepEqual(jStat.quantiles(data, probs, 0, 0), [1.75, 3.5, 5.25], 1e-12);
    assertApproxDeepEqual(jStat.quantiles(data, probs, 1, 1), [2.25, 3.5, 4.75], 1e-12);
    assertApproxDeepEqual(jStat.quantiles(data, probs, 0.5, 0.5), [2, 3.5, 5], 1e-12);
  });

  test('does not mutate input array', () => {
    const input = [6, 2, 5, 1, 4, 3];
    const snapshot = input.slice();
    assert.deepEqual(jStat.quantiles(input, [0.25, 0.5, 0.75]), [1.9375, 3.5, 5.0625]);
    assert.deepEqual(input, snapshot);
  });

  test('quantiles from instance', () => {
    assert.deepEqual(
      jStat([1, 2, 3, 4, 5, 6]).quantiles([0.25, 0.5, 0.75]),
      [1.9375, 3.5, 5.0625]
    );
  });

  test('returns single observation for length-1 arrays and NaN for NaN probabilities', () => {
    assert.deepEqual(jStat.quantiles([7], [0, 0.5, 1]), [7, 7, 7]);
    const nanProb = jStat.quantiles([7], [NaN]);
    assert.equal(nanProb.length, 1);
    assert.equal(Number.isNaN(nanProb[0]), true);
    assert.deepEqual(jStat([7]).quantiles([0, 0.5, 1]), [7, 7, 7]);
  });

  test('quantiles matrix cols', () => {
    assert.deepEqual(
      jStat([[1, 2], [3, 4], [5, 6]]).quantiles([0.25, 0.5, 0.75]),
      [[1.375, 3, 4.625], [2.375, 4, 5.625]]
    );
  });

  test('quantiles normal dist', () => {
    const arr = [
      -2.57313203, 9.84802638, 6.13625057, 8.41780777,
      1.06749265, 2.1530631, 4.46082094, 8.26291053,
      -9.28064583, 0.13434825,
    ];
    const probs = [0.1, 0.3, 0.5, 0.8];
    const expected = [-6.59764031, 0.55426323, 3.30694202, 8.35197644];
    assertApproxDeepEqual(jStat(arr).quantiles(probs), expected, TOL);
  });

  test('quantiles gamma dist with explicit alphap and betap', () => {
    const arr = [
      6.20504472, 7.18983495, 6.29331634, 7.72493799,
      6.44628893, 7.73877221, 8.26542627, 7.00870595,
      6.72238426, 7.09363385, 6.60325838, 5.90180641,
      5.79957376, 13.07687722, 6.65942804, 6.75392592,
      6.41813748, 7.97086739, 9.36773336,
    ];
    const probs = [0.83, 0.1, 0.3, 0.5, 0.8];
    const expected = [8.06983917, 5.99884267, 6.47140404, 6.75392592, 7.91516455];
    assertApproxDeepEqual(jStat(arr).quantiles(probs, 0.4, 0.4), expected, TOL);
  });

  test('#quantiles vector callback', async () => {
    const instance = jStat([1, 2, 3, 4, 5, 6]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.quantiles([0.25, 0.5, 0.75], cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assert.deepEqual(value, [1.9375, 3.5, 5.0625]);
  });

  test('#quantiles matrix cols callback', async () => {
    const instance = jStat([[1, 2], [3, 4], [5, 6]]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.quantiles([0.25, 0.5, 0.75], cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assert.deepEqual(value, [[1.375, 3, 4.625], [2.375, 4, 5.625]]);
  });

  v1Test('quantiles with empty quantilesArray returns [0] on 1.x', () => {
    assert.deepEqual(jStat.quantiles([1, 2, 3], []), [0]);
  });
});
