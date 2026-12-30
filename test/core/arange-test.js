'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat } = require('../helpers.js');

describe('jStat.arange', () => {
  test('supports one-argument and two-argument forms with default step 1', () => {
    assert.deepEqual(jStat.arange(5), [0, 1, 2, 3, 4]);
    assert.deepEqual(jStat.arange(0), []);
    assert.deepEqual(jStat.arange(-3), []);

    assert.deepEqual(jStat.arange(1, 5), [1, 2, 3, 4]);
    assert.deepEqual(jStat.arange(5, 5), []);
    assert.deepEqual(jStat.arange(5, 1), []);
  });

  test('supports positive and negative steps and returns empty array for inconsistent directions', () => {
    assert.deepEqual(jStat.arange(0, 10, 2), [0, 2, 4, 6, 8]);
    assert.deepEqual(jStat.arange(0, 10, 3), [0, 3, 6, 9]);
    assert.deepEqual(jStat.arange(5, 1, -1), [5, 4, 3, 2]);
    assert.deepEqual(jStat.arange(5, 1, -2), [5, 3]);

    assert.deepEqual(jStat.arange(1, 5, -1), []);
    assert.deepEqual(jStat.arange(5, 1, 1), []);
  });
});
