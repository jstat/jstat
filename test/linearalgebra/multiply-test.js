'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, deferred } = require('../helpers.js');

describe('jStat.multiply', () => {
  test('multiplies scalar by scalar, vector by scalar, and matrix by scalar', () => {
    assert.equal(jStat.multiply(2, 3), 6);
    assert.deepEqual(jStat.multiply([1, 2, 3], 5), [5, 10, 15]);
    assert.deepEqual(
      jStat.multiply(
        [
          [1, 2],
          [3, 4],
        ],
        -2
      ),
      [
        [-2, -4],
        [-6, -8],
      ]
    );
  });

  test('multiplies square matrices by identity and non-identity matrices', () => {
    const A = [
      [1, 2],
      [3, 4],
    ];
    const I = [
      [1, 0],
      [0, 1],
    ];
    assert.deepEqual(jStat.multiply(A, I), A);
    assert.deepEqual(jStat.multiply(A, A), [
      [7, 10],
      [15, 22],
    ]);
  });

  test('multiplies rectangular matrices across (2x3)*(3x2), (3x2)*(2x4), (1x3)*(3x2), and (1x3)*(3x1)', () => {
    assert.deepEqual(
      jStat.multiply(
        [
          [1, 2, 3],
          [4, 5, 6],
        ],
        [
          [7, 8],
          [9, 10],
          [11, 12],
        ]
      ),
      [
        [58, 64],
        [139, 154],
      ]
    );

    assert.deepEqual(
      jStat.multiply(
        [
          [1, 2],
          [3, 4],
          [5, 6],
        ],
        [
          [1, 0, 2, -1],
          [0, 1, -1, 3],
        ]
      ),
      [
        [1, 2, 0, 5],
        [3, 4, 2, 9],
        [5, 6, 4, 13],
      ]
    );

    assert.deepEqual(
      jStat.multiply(
        [[1, 2, 3]],
        [
          [1, 0],
          [0, 1],
          [1, 1],
        ]
      ),
      [[4, 5]]
    );

    assert.equal(jStat.multiply([[1, 2, 3]], [[4], [5], [6]]), 32);
  });
});

describe('jStat.fn.multiply', () => {
  test('immediate form returns a jStat instance for scalar, square, and rectangular products', () => {
    const row = jStat([[1, 2, 3]]);
    const scaled = row.multiply(5);
    assert.ok(scaled instanceof jStat);
    assert.deepEqual(scaled.toArray(), [5, 10, 15]);

    const A = jStat([
      [1, 2],
      [3, 4],
    ]);
    const identProd = A.multiply([
      [1, 0],
      [0, 1],
    ]);
    assert.ok(identProd instanceof jStat);
    assert.deepEqual(identProd.toArray(), [
      [1, 2],
      [3, 4],
    ]);

    const squareProd = A.multiply([
      [1, 2],
      [3, 4],
    ]);
    assert.ok(squareProd instanceof jStat);
    assert.deepEqual(squareProd.toArray(), [
      [7, 10],
      [15, 22],
    ]);

    const rect = jStat([
      [1, 2, 3],
      [4, 5, 6],
    ]);
    const rectProd = rect.multiply([
      [7, 8],
      [9, 10],
      [11, 12],
    ]);
    assert.ok(rectProd instanceof jStat);
    assert.deepEqual(rectProd.toArray(), [
      [58, 64],
      [139, 154],
    ]);
  });

  test('immediate form returns a scalar number for 1xN * Nx1 multiplication', () => {
    const row = jStat([[1, 2, 3]]);
    const result = row.multiply([[4], [5], [6]]);
    assert.equal(typeof result, 'number');
    assert.equal(result instanceof jStat, false);
    assert.equal(result, 32);
  });

  test('deferred callback form chains this and passes instance or scalar result depending on shape', async () => {
    const rectInst = jStat([
      [1, 2, 3],
      [4, 5, 6],
    ]);
    let returnedMat;
    const matRes = await deferred((cb) => {
      returnedMat = rectInst.multiply(
        [
          [7, 8],
          [9, 10],
          [11, 12],
        ],
        cb
      );
    });
    assert.equal(returnedMat, rectInst);
    assert.equal(matRes.context, rectInst);
    assert.ok(matRes.value instanceof jStat);
    assert.deepEqual(matRes.value.toArray(), [
      [58, 64],
      [139, 154],
    ]);

    const rowInst = jStat([[1, 2, 3]]);
    let returnedScalar;
    const scalarRes = await deferred((cb) => {
      returnedScalar = rowInst.multiply([[4], [5], [6]], cb);
    });
    assert.equal(returnedScalar, rowInst);
    assert.equal(scalarRes.context, rowInst);
    assert.equal(typeof scalarRes.value, 'number');
    assert.equal(scalarRes.value instanceof jStat, false);
    assert.equal(scalarRes.value, 32);
  });
});
