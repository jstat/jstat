'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat } = require('../helpers.js');

function makeMatrix() {
  return [[1, 2, 3], [4, 5, 6], [7, 8, 9]];
}

describe('jStat.sliceAssign', () => {
  test('assigns to a row only, with positive step and negative bound/step', () => {
    const a1 = makeMatrix();
    const res1 = jStat.sliceAssign(a1, { row: 1 }, [-1, -1, -1]);
    assert.equal(res1, a1);
    assert.deepEqual(a1, [[1, 2, 3], [-1, -1, -1], [7, 8, 9]]);

    const a2 = makeMatrix();
    jStat.sliceAssign(a2, { row: 1, col: { start: 0, end: 3, step: 2 } }, [10, 20]);
    assert.deepEqual(a2, [[1, 2, 3], [10, 5, 20], [7, 8, 9]]);

    const a3 = makeMatrix();
    jStat.sliceAssign(a3, { row: 1, col: { start: 2, end: -1, step: -1 } }, [10, 20, 30]);
    assert.deepEqual(a3, [[1, 2, 3], [30, 20, 10], [7, 8, 9]]);
    assert.deepEqual(Object.keys(a3[1]), ['0', '1', '2']);
  });

  test('assigns to a column only, with positive step and negative bound/step', () => {
    const a1 = makeMatrix();
    const res1 = jStat.sliceAssign(a1, { col: 1 }, [-1, -1, -1]);
    assert.equal(res1, a1);
    assert.deepEqual(a1, [[1, -1, 3], [4, -1, 6], [7, -1, 9]]);

    const a2 = makeMatrix();
    jStat.sliceAssign(a2, { col: 1, row: { start: 0, end: 3, step: 2 } }, [10, 20]);
    assert.deepEqual(a2, [[1, 10, 3], [4, 5, 6], [7, 20, 9]]);

    const a3 = makeMatrix();
    jStat.sliceAssign(a3, { col: 1, row: { start: 2, end: -1, step: -1 } }, [10, 20, 30]);
    assert.deepEqual(a3, [[1, 30, 3], [4, 20, 6], [7, 10, 9]]);
  });

  test('assigns to 2D row and column ranges including 1D row wrap, positive steps, and negative bounds', () => {
    const a1 = makeMatrix();
    const res1 = jStat.sliceAssign(
      a1,
      { row: { start: 1 }, col: { start: 1 } },
      [[1, 0], [0, 1]]
    );
    assert.equal(res1, a1);
    assert.deepEqual(a1, [[1, 2, 3], [4, 1, 0], [7, 0, 1]]);

    const a2 = makeMatrix();
    jStat.sliceAssign(
      a2,
      { row: { start: 1, end: 2 }, col: { start: 0, end: 3 } },
      [9, 8, 7]
    );
    assert.deepEqual(a2, [[1, 2, 3], [9, 8, 7], [7, 8, 9]]);

    const a3 = makeMatrix();
    jStat.sliceAssign(
      a3,
      {
        row: { start: 0, end: 3, step: 2 },
        col: { start: 0, end: 3, step: 2 },
      },
      [[10, 20], [30, 40]]
    );
    assert.deepEqual(a3, [[10, 2, 20], [4, 5, 6], [30, 8, 40]]);

    const a4 = makeMatrix();
    jStat.sliceAssign(
      a4,
      {
        row: { start: 2, end: -1, step: -1 },
        col: { start: 2, end: -1, step: -1 },
      },
      [[10, 20, 30], [40, 50, 60], [70, 80, 90]]
    );
    assert.deepEqual(a4, [[90, 80, 70], [60, 50, 40], [30, 20, 10]]);
  });

  test('assigns a scalar cell and returns the assigned value', () => {
    const a = makeMatrix();
    const returned = jStat.sliceAssign(a, { row: 2, col: 1 }, 99);
    assert.equal(returned, 99);
    assert.deepEqual(a, [[1, 2, 3], [4, 5, 6], [7, 99, 9]]);
  });
});
