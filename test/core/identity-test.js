'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat } = require('../helpers.js');

describe('jStat.identity', () => {
  test('creates square and rectangular identity matrices', () => {
    assert.deepEqual(jStat.identity(1), [[1]]);
    assert.deepEqual(jStat.identity(2), [[1, 0], [0, 1]]);
    assert.deepEqual(jStat.identity(3), [[1, 0, 0], [0, 1, 0], [0, 0, 1]]);
    assert.deepEqual(jStat.identity(2, 3), [[1, 0, 0], [0, 1, 0]]);
    assert.deepEqual(jStat.identity(3, 2), [[1, 0], [0, 1], [0, 0]]);
  });

  test('prototype identity shortcut returns a jStat instance for square and rectangular shapes', () => {
    const square = jStat().identity(2);
    assert.ok(square instanceof jStat);
    assert.deepEqual(square.toArray(), [[1, 0], [0, 1]]);

    const rect = jStat().identity(2, 3);
    assert.ok(rect instanceof jStat);
    assert.deepEqual(rect.toArray(), [[1, 0, 0], [0, 1, 0]]);
  });
});
