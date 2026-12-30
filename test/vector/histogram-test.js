'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, deferred, v1Test } = require('../helpers.js');

describe('jStat.histogram', () => {
  test('returns histogram with default bins', () => {
    assert.deepEqual(
      jStat.histogram([1, 1, 2, 2, 3, 4, 5, 5, 6, 7, 8]),
      [4, 2, 3, 2]
    );
  });

  test('returns histogram with explicit bin count', () => {
    assert.deepEqual(
      jStat.histogram([100, 101, 102, 230, 304, 305, 400], 3),
      [3, 1, 3]
    );
  });

  test('histogram from instance (default and explicit bins)', () => {
    assert.deepEqual(
      jStat([1, 1, 2, 2, 3, 4, 5, 5, 6, 7, 8]).histogram(),
      [4, 2, 3, 2]
    );
    assert.deepEqual(
      jStat([1, 1, 2, 2, 3, 4, 5, 5, 6, 7, 8, 10]).histogram(10),
      [2, 2, 1, 1, 2, 1, 1, 1, 0, 1]
    );
    assert.deepEqual(
      jStat([0.1, 0.1, 0.3, 0.5]).histogram(3),
      [2, 1, 1]
    );
  });

  test('histogram matrix cols', () => {
    const mat = [[1, 10], [2, 20], [3, 30], [4, 40], [5, 50]];
    assert.deepEqual(jStat(mat).histogram(), [[1, 1, 1, 2], [1, 1, 1, 2]]);
  });

  test('#histogram vector callback', async () => {
    const instance = jStat([1, 1, 2, 2, 3, 4, 5, 5, 6, 7, 8]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.histogram(cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assert.deepEqual(value, [4, 2, 3, 2]);
  });

  test('#histogram matrix cols callback', async () => {
    const mat = [[1, 10], [2, 20], [3, 30], [4, 40], [5, 50]];
    const instance = jStat(mat);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = instance.histogram(cb);
    });
    assert.equal(returned, instance);
    assert.equal(context, instance);
    assert.deepEqual(value, [[1, 1, 1, 2], [1, 1, 1, 2]]);
  });

  v1Test('histogram full matrix (1.x row-wise then reapplied)', () => {
    assert.deepEqual(jStat([[1, 2], [3, 4]]).histogram(true), [4, 0, 0, 4]);
  });
});
