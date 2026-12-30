'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, createSeededRandom, withSeededRandom } = require('../helpers.js');

function assertUnitIntervalMatrix(matrix, expectedRows, expectedCols) {
  assert.ok(Array.isArray(matrix));
  assert.equal(matrix.length, expectedRows);
  for (const row of matrix) {
    assert.ok(Array.isArray(row));
    assert.equal(row.length, expectedCols);
    for (const val of row) {
      assert.equal(typeof val, 'number');
      assert.ok(Number.isFinite(val));
      assert.ok(val >= 0 && val < 1);
    }
  }
}

describe('jStat.rand and jStat.setRandom', () => {
  test('setRandom throws TypeError for non-functions without replacing _random_fn', () => {
    const orig = jStat._random_fn;
    const invalidInputs = [null, undefined, 42, 'fn', {}, []];
    for (const bad of invalidInputs) {
      assert.throws(() => jStat.setRandom(bad), TypeError);
      assert.equal(jStat._random_fn, orig);
    }
  });

  test('rand generates square and rectangular matrices deterministically under seeded RNG', () => {
    const square = withSeededRandom(42, () => jStat.rand(2));
    assertUnitIntervalMatrix(square, 2, 2);

    const rect2x3 = withSeededRandom(42, () => jStat.rand(2, 3));
    assertUnitIntervalMatrix(rect2x3, 2, 3);

    const rect3x2 = withSeededRandom(42, () => jStat.rand(3, 2));
    assertUnitIntervalMatrix(rect3x2, 3, 2);

    const protoSquare = withSeededRandom(42, () => jStat().rand(2));
    assert.ok(protoSquare instanceof jStat);
    assert.deepEqual(protoSquare.toArray(), square);

    const protoRect = withSeededRandom(42, () => jStat().rand(2, 3));
    assert.ok(protoRect instanceof jStat);
    assert.deepEqual(protoRect.toArray(), rect2x3);
  });

  test('seeded rand is repeatable through setRandom and restores original _random_fn', () => {
    const orig = jStat._random_fn;
    try {
      jStat.setRandom(createSeededRandom(12345));
      const first = jStat.rand(2, 3);

      jStat.setRandom(createSeededRandom(12345));
      const second = jStat.rand(2, 3);

      assertUnitIntervalMatrix(first, 2, 3);
      assert.deepEqual(first, second);
    } finally {
      jStat.setRandom(orig);
    }
    assert.equal(jStat._random_fn, orig);
  });

  test('seeded rand is repeatable through direct assignment to _random_fn and matches setRandom', () => {
    const orig = jStat._random_fn;
    const expected = withSeededRandom(12345, () => jStat.rand(2, 3));
    try {
      jStat._random_fn = createSeededRandom(12345);
      const first = jStat.rand(2, 3);

      jStat._random_fn = createSeededRandom(12345);
      const second = jStat.rand(2, 3);

      assertUnitIntervalMatrix(first, 2, 3);
      assert.deepEqual(first, second);
      assert.deepEqual(first, expected);
    } finally {
      jStat._random_fn = orig;
    }
    assert.equal(jStat._random_fn, orig);
  });
});
