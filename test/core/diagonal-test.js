'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat } = require('../helpers.js');

describe('jStat.diagonal', () => {
  test('creates a square diagonal matrix from a vector', () => {
    assert.deepEqual(jStat.diagonal(jStat.arange(3)), [
      [0, 0, 0],
      [0, 1, 0],
      [0, 0, 2],
    ]);
    assert.deepEqual(jStat.diagonal([5]), [[5]]);
    assert.deepEqual(jStat.diagonal([]), []);
  });
});
