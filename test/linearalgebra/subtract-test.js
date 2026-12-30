'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, deferred, v1Test } = require('../helpers.js');

describe('jStat.subtract', () => {
  test('subtracts a scalar from a vector and a vector from a vector', () => {
    assert.deepEqual(jStat.subtract([1, 2, 3], 10), [-9, -8, -7]);
    assert.deepEqual(jStat.subtract([1, 2, 3], [4, 5, -6]), [-3, -3, 9]);
  });

  test('subtracts a scalar from a matrix and a matrix from a matrix', () => {
    assert.deepEqual(
      jStat.subtract(
        [
          [1, 2],
          [3, 4],
        ],
        10
      ),
      [
        [-9, -8],
        [-7, -6],
      ]
    );
    assert.deepEqual(
      jStat.subtract(
        [
          [1, 2],
          [3, 4],
        ],
        [
          [4, 2],
          [1, 7],
        ]
      ),
      [
        [-3, 0],
        [2, -3],
      ]
    );
  });

  test('subtracts jStat instances', () => {
    const A = jStat([
      [5, 6],
      [7, 8],
    ]);
    const B = jStat([
      [1, 2],
      [3, 4],
    ]);
    assert.deepEqual(jStat.subtract(A, B), [
      [4, 4],
      [4, 4],
    ]);
  });

  test('propagates NaN for scalar subtraction', () => {
    const res = jStat.subtract([NaN, 2], 1);
    assert.ok(Number.isNaN(res[0]));
    assert.equal(res[1], 1);
  });

  v1Test('returns 0 for NaN results and shape mismatches in array/matrix subtraction on 1.x', () => {
    assert.deepEqual(jStat.subtract([NaN, 2], [1, 1]), [0, 1]);
    assert.deepEqual(jStat.subtract([Infinity, 2], [Infinity, 1]), [0, 1]);
    assert.deepEqual(jStat.subtract([1, 2, 3], [1, 2]), [0, 0, 0]);
    assert.deepEqual(
      jStat.subtract(
        [
          [1, 2, 3],
          [4, 5, 6],
        ],
        [
          [1, 2],
          [4, 5],
        ]
      ),
      [
        [0, 0, 0],
        [0, 0, 0],
      ]
    );
  });
});

describe('jStat.fn.subtract', () => {
  test('immediate form returns a jStat instance for row matrix, scalar, and multi-row matrix operands', () => {
    const row = jStat([[1, 2, 3]]);
    const subRow = row.subtract([[4, 5, -6]]);
    assert.ok(subRow instanceof jStat);
    assert.deepEqual(subRow.toArray(), [-3, -3, 9]);

    const subScalar = row.subtract(100);
    assert.ok(subScalar instanceof jStat);
    assert.deepEqual(subScalar.toArray(), [-99, -98, -97]);

    const mat = jStat([
      [1, 2],
      [3, 4],
    ]);
    const subMat = mat.subtract([
      [4, 5],
      [6, 7],
    ]);
    assert.ok(subMat instanceof jStat);
    assert.deepEqual(subMat.toArray(), [
      [-3, -3],
      [-3, -3],
    ]);
  });

  test('deferred callback form chains this and passes a jStat instance for scalar and matrix operands', async () => {
    const vecInst = jStat([1, 2, 3]);
    let returnedScalar;
    const scalarRes = await deferred((cb) => {
      returnedScalar = vecInst.subtract(10, cb);
    });
    assert.equal(returnedScalar, vecInst);
    assert.equal(scalarRes.context, vecInst);
    assert.ok(scalarRes.value instanceof jStat);
    assert.deepEqual(scalarRes.value.toArray(), [-9, -8, -7]);

    const matInst = jStat([
      [1, 2],
      [3, 4],
    ]);
    let returnedMat;
    const matRes = await deferred((cb) => {
      returnedMat = matInst.subtract(
        [
          [4, 5],
          [6, 7],
        ],
        cb
      );
    });
    assert.equal(returnedMat, matInst);
    assert.equal(matRes.context, matInst);
    assert.ok(matRes.value instanceof jStat);
    assert.deepEqual(matRes.value.toArray(), [
      [-3, -3],
      [-3, -3],
    ]);
  });
});
