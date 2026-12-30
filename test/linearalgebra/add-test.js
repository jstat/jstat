'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, deferred } = require('../helpers.js');

describe('jStat.add', () => {
  test('adds a scalar to a vector and a vector to a vector', () => {
    assert.deepEqual(jStat.add([1, 2, 3], 10), [11, 12, 13]);
    assert.deepEqual(jStat.add([1, 2, 3], [4, 5, -6]), [5, 7, -3]);
  });

  test('adds a scalar to a matrix and a matrix to a matrix', () => {
    assert.deepEqual(
      jStat.add(
        [
          [1, 2],
          [3, 4],
        ],
        10
      ),
      [
        [11, 12],
        [13, 14],
      ]
    );
    assert.deepEqual(
      jStat.add(
        [
          [1, 2],
          [3, 4],
        ],
        [
          [5, -2],
          [0, 6],
        ]
      ),
      [
        [6, 0],
        [3, 10],
      ]
    );
  });

  test('adds jStat instances', () => {
    const A = jStat([
      [1, 2],
      [3, 4],
    ]);
    const B = jStat([
      [5, 6],
      [7, 8],
    ]);
    assert.deepEqual(jStat.add(A, B), [
      [6, 8],
      [10, 12],
    ]);
  });
});

describe('jStat.fn.add', () => {
  test('immediate form returns a jStat instance for row matrix, scalar, and multi-row matrix operands', () => {
    const row = jStat([[1, 2, 3]]);
    const addedRow = row.add([[4, 5, -6]]);
    assert.ok(addedRow instanceof jStat);
    assert.deepEqual(addedRow.toArray(), [5, 7, -3]);

    const addedScalar = row.add(100);
    assert.ok(addedScalar instanceof jStat);
    assert.deepEqual(addedScalar.toArray(), [101, 102, 103]);

    const mat = jStat([
      [1, 2],
      [3, 4],
    ]);
    const addedMat = mat.add([
      [5, 6],
      [7, 8],
    ]);
    assert.ok(addedMat instanceof jStat);
    assert.deepEqual(addedMat.toArray(), [
      [6, 8],
      [10, 12],
    ]);
  });

  test('deferred callback form chains this and passes a jStat instance for scalar and matrix operands', async () => {
    const vecInst = jStat([1, 2, 3]);
    let returnedScalar;
    const scalarRes = await deferred((cb) => {
      returnedScalar = vecInst.add(10, cb);
    });
    assert.equal(returnedScalar, vecInst);
    assert.equal(scalarRes.context, vecInst);
    assert.ok(scalarRes.value instanceof jStat);
    assert.deepEqual(scalarRes.value.toArray(), [11, 12, 13]);

    const matInst = jStat([
      [1, 2],
      [3, 4],
    ]);
    let returnedMat;
    const matRes = await deferred((cb) => {
      returnedMat = matInst.add(
        [
          [5, 6],
          [7, 8],
        ],
        cb
      );
    });
    assert.equal(returnedMat, matInst);
    assert.equal(matRes.context, matInst);
    assert.ok(matRes.value instanceof jStat);
    assert.deepEqual(matRes.value.toArray(), [
      [6, 8],
      [10, 12],
    ]);
  });
});
