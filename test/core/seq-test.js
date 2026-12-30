'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat } = require('../helpers.js');

describe('jStat.seq', () => {
  test('generates evenly spaced sequences across endpoints and equal endpoints', () => {
    assert.deepEqual(jStat.seq(0, 1, 5), [0, 0.25, 0.5, 0.75, 1]);
    assert.deepEqual(jStat.seq(-1, 1, 5), [-1, -0.5, 0, 0.5, 1]);
    assert.deepEqual(jStat.seq(1, 1, 5), [1, 1, 1, 1, 1]);
    assert.deepEqual(jStat.seq(0, 0, 3), [0, 0, 0]);
  });

  test('applies optional mapping callback with value and index', () => {
    assert.deepEqual(
      jStat.seq(0, 1, 5, (x) => x * 2),
      [0, 0.5, 1, 1.5, 2]
    );
    assert.deepEqual(
      jStat.seq(2, 2, 6, (x) => x * 2),
      [4, 4, 4, 4, 4, 4]
    );
    assert.deepEqual(
      jStat.seq(0, 2, 3, (val, idx) => val + idx * 10),
      [0, 11, 22]
    );
  });

  test('handles length boundaries and returns empty array for inconsistent direction', () => {
    assert.deepEqual(jStat.seq(5, 1, 5), []);
    assert.deepEqual(jStat.seq(1, 5, 0), []);
    assert.deepEqual(jStat.seq(1, 5, 1), [1]);
  });

  test('constructor sequence form delegates to jStat.seq', () => {
    const inst = jStat(0, 1, 5);
    assert.ok(inst instanceof jStat);
    assert.deepEqual(inst.toArray(), [0, 0.25, 0.5, 0.75, 1]);
  });
});
