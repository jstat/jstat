'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, assertApproxEqual, assertApproxDeepEqual, deferred } = require('../helpers.js');

describe('jStat.divide', () => {
  test('divides vectors and matrices by a scalar', () => {
    assertApproxDeepEqual(jStat.divide([10, 20, 30], 10), [1, 2, 3], 1e-12);
    assertApproxDeepEqual(jStat.divide([1, 2, 3], 4), [0.25, 0.5, 0.75], 1e-12);
    assertApproxDeepEqual(
      jStat.divide(
        [
          [2, 4],
          [6, 8],
        ],
        2
      ),
      [
        [1, 2],
        [3, 4],
      ],
      1e-12
    );
  });

  test('divides a square matrix by an invertible matrix (A * inv(B))', () => {
    const A = [
      [7, 10],
      [15, 22],
    ];
    const B = [
      [1, 2],
      [3, 4],
    ];
    const Q = jStat.divide(A, B);
    assertApproxDeepEqual(
      Q,
      [
        [1, 2],
        [3, 4],
      ],
      1e-10
    );
    assertApproxDeepEqual(jStat.multiply(Q, B), A, 1e-10);
  });

  test('divides rectangular matrices by invertible square matrices including row-swap divisors', () => {
    const B3 = [
      [0, 2, 1],
      [1, -2, -3],
      [-1, 1, 2],
    ];
    const Arect = [
      [1, 0, 2],
      [3, -1, 4],
    ];
    const Qrect = jStat.divide(Arect, B3);
    assertApproxDeepEqual(jStat.multiply(Qrect, B3), Arect, 1e-10);

    const rowQ = jStat.divide(
      [[5, 11]],
      [
        [1, 2],
        [3, 4],
      ]
    );
    assertApproxDeepEqual(rowQ, [[6.5, -0.5]], 1e-10);
  });

  test('divides 1x1 matrices and returns a scalar number', () => {
    const result = jStat.divide([[6]], [[2]]);
    assert.equal(typeof result, 'number');
    assertApproxEqual(result, 3, 1e-12);
  });
});

describe('jStat.fn.divide', () => {
  test('immediate form returns a jStat instance for scalar and 2x2 matrix divisors', () => {
    const row = jStat([[10, 20, 30]]);
    const scalarDiv = row.divide(10);
    assert.ok(scalarDiv instanceof jStat);
    assertApproxDeepEqual(scalarDiv.toArray(), [1, 2, 3], 1e-12);

    const mat = jStat([
      [7, 10],
      [15, 22],
    ]);
    const matDiv = mat.divide([
      [1, 2],
      [3, 4],
    ]);
    assert.ok(matDiv instanceof jStat);
    assertApproxDeepEqual(
      matDiv.toArray(),
      [
        [1, 2],
        [3, 4],
      ],
      1e-10
    );
  });

  test('immediate form returns a scalar number for 1x1 matrix division', () => {
    const inst = jStat([[6]]);
    const result = inst.divide([[2]]);
    assert.equal(typeof result, 'number');
    assert.equal(result instanceof jStat, false);
    assertApproxEqual(result, 3, 1e-12);
  });

  test('deferred callback form chains this and passes instance or scalar result depending on shape', async () => {
    const rowInst = jStat([[10, 20, 30]]);
    let retScalarDiv;
    const scalarDivRes = await deferred((cb) => {
      retScalarDiv = rowInst.divide(10, cb);
    });
    assert.equal(retScalarDiv, rowInst);
    assert.equal(scalarDivRes.context, rowInst);
    assert.ok(scalarDivRes.value instanceof jStat);
    assertApproxDeepEqual(scalarDivRes.value.toArray(), [1, 2, 3], 1e-12);

    const matInst = jStat([
      [7, 10],
      [15, 22],
    ]);
    let retMatDiv;
    const matDivRes = await deferred((cb) => {
      retMatDiv = matInst.divide(
        [
          [1, 2],
          [3, 4],
        ],
        cb
      );
    });
    assert.equal(retMatDiv, matInst);
    assert.equal(matDivRes.context, matInst);
    assert.ok(matDivRes.value instanceof jStat);
    assertApproxDeepEqual(
      matDivRes.value.toArray(),
      [
        [1, 2],
        [3, 4],
      ],
      1e-10
    );

    const oneByOne = jStat([[6]]);
    let retOneByOne;
    const oneByOneRes = await deferred((cb) => {
      retOneByOne = oneByOne.divide([[2]], cb);
    });
    assert.equal(retOneByOne, oneByOne);
    assert.equal(oneByOneRes.context, oneByOne);
    assert.equal(typeof oneByOneRes.value, 'number');
    assert.equal(oneByOneRes.value instanceof jStat, false);
    assertApproxEqual(oneByOneRes.value, 3, 1e-12);
  });
});
