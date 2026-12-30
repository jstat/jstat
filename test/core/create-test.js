'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat } = require('../helpers.js');

describe('jStat.create', () => {
  test('creates square matrices with (n, fn) and rectangular matrices with (rows, cols, fn)', () => {
    assert.deepEqual(
      jStat.create(2, (row, col) => row + col),
      [[0, 1], [1, 2]]
    );
    assert.deepEqual(
      jStat.create(2, 3, (row, col) => row * 10 + col),
      [[0, 1, 2], [10, 11, 12]]
    );
    assert.deepEqual(
      jStat.create(3, 2, (row, col) => row + col),
      [[0, 1], [1, 2], [2, 3]]
    );
  });

  test('prototype create shortcut returns a jStat instance for square and rectangular shapes', () => {
    const square = jStat().create(2, (row, col) => row + col);
    assert.ok(square instanceof jStat);
    assert.deepEqual(square.toArray(), [[0, 1], [1, 2]]);

    const rect = jStat().create(2, 3, (row, col) => row * 10 + col);
    assert.ok(rect instanceof jStat);
    assert.deepEqual(rect.toArray(), [[0, 1, 2], [10, 11, 12]]);
  });
});
