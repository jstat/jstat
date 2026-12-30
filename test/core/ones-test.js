'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat } = require('../helpers.js');

describe('jStat.ones', () => {
  test('creates square and rectangular ones matrices', () => {
    assert.deepEqual(jStat.ones(2), [[1, 1], [1, 1]]);
    assert.deepEqual(jStat.ones(2, 3), [[1, 1, 1], [1, 1, 1]]);
    assert.deepEqual(jStat.ones(3, 2), [[1, 1], [1, 1], [1, 1]]);
  });

  test('prototype ones shortcut returns a jStat instance for square and rectangular shapes', () => {
    const square = jStat().ones(2);
    assert.ok(square instanceof jStat);
    assert.deepEqual(square.toArray(), [[1, 1], [1, 1]]);

    const rect = jStat().ones(2, 3);
    assert.ok(rect instanceof jStat);
    assert.deepEqual(rect.toArray(), [[1, 1, 1], [1, 1, 1]]);
  });
});
