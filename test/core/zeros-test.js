'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat } = require('../helpers.js');

describe('jStat.zeros', () => {
  test('creates square and rectangular zero matrices', () => {
    assert.deepEqual(jStat.zeros(2), [[0, 0], [0, 0]]);
    assert.deepEqual(jStat.zeros(2, 3), [[0, 0, 0], [0, 0, 0]]);
    assert.deepEqual(jStat.zeros(3, 2), [[0, 0], [0, 0], [0, 0]]);
  });

  test('prototype zeros shortcut returns a jStat instance for square and rectangular shapes', () => {
    const square = jStat().zeros(2);
    assert.ok(square instanceof jStat);
    assert.deepEqual(square.toArray(), [[0, 0], [0, 0]]);

    const rect = jStat().zeros(2, 3);
    assert.ok(rect instanceof jStat);
    assert.deepEqual(rect.toArray(), [[0, 0, 0], [0, 0, 0]]);
  });
});
