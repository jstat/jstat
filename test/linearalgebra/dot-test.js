'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, deferred } = require('../helpers.js');

describe('jStat.dot', () => {
  test('computes the dot product of 1D vectors and 1-row matrices', () => {
    const A = jStat([1, 2, 3]);
    const B = [5, -2, 10];
    assert.equal(jStat.dot(A, B), 31);
    assert.equal(jStat.dot([1, 2, 3], B), 31);
    assert.equal(jStat.dot([[1, 2, 3]], [[5, -2, 10]]), 31);
  });

  test('returns 0 for orthogonal vectors', () => {
    assert.equal(jStat.dot([1, -2, 1], [2, 1, 0]), 0);
  });

  test('computes row-wise dot products for multi-row matrices', () => {
    const A = [
      [1, 2],
      [3, 4],
    ];
    const B = [
      [5, 6],
      [7, 8],
    ];
    assert.deepEqual(jStat.dot(A, B), [17, 53]);
    assert.deepEqual(jStat.dot(jStat(A), jStat(B)), [17, 53]);
  });
});

describe('jStat.fn.dot', () => {
  test('immediate form returns a scalar number for vectors and a jStat instance for multi-row matrices', () => {
    const vec = jStat([1, 2, 3]);
    const vecRes = vec.dot([5, -2, 10]);
    assert.equal(typeof vecRes, 'number');
    assert.equal(vecRes instanceof jStat, false);
    assert.equal(vecRes, 31);

    const mat = jStat([
      [1, 2],
      [3, 4],
    ]);
    const matRes = mat.dot([
      [5, 6],
      [7, 8],
    ]);
    assert.ok(matRes instanceof jStat);
    assert.deepEqual(matRes.toArray(), [17, 53]);
  });

  test('deferred callback form chains this and passes scalar or jStat instance depending on shape', async () => {
    const vecInst = jStat([1, 2, 3]);
    let retVec;
    const vecRes = await deferred((cb) => {
      retVec = vecInst.dot([5, -2, 10], cb);
    });
    assert.equal(retVec, vecInst);
    assert.equal(vecRes.context, vecInst);
    assert.equal(typeof vecRes.value, 'number');
    assert.equal(vecRes.value instanceof jStat, false);
    assert.equal(vecRes.value, 31);

    const matInst = jStat([
      [1, 2],
      [3, 4],
    ]);
    let retMat;
    const matRes = await deferred((cb) => {
      retMat = matInst.dot(
        [
          [5, 6],
          [7, 8],
        ],
        cb
      );
    });
    assert.equal(retMat, matInst);
    assert.equal(matRes.context, matInst);
    assert.ok(matRes.value instanceof jStat);
    assert.deepEqual(matRes.value.toArray(), [17, 53]);
  });
});
