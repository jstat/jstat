'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, deferred } = require('../helpers.js');

describe('jStat.abs', () => {
  test('computes absolute values for a 1D vector with negative, zero, positive, and fractional entries', () => {
    assert.deepEqual(jStat.abs([-3, 0, 2.5, -0.5]), [3, 0, 2.5, 0.5]);
  });

  test('computes absolute values for a 2D matrix', () => {
    assert.deepEqual(
      jStat.abs([
        [-1, 2],
        [0, -10],
      ]),
      [
        [1, 2],
        [0, 10],
      ]
    );
  });

  test('accepts a jStat instance', () => {
    const A = jStat([
      [-1, 2],
      [0, -10],
    ]);
    assert.deepEqual(jStat.abs(A), [
      [1, 2],
      [0, 10],
    ]);
  });
});

describe('jStat.fn.abs', () => {
  test('immediate form returns a jStat instance for row vector and multi-row matrix', () => {
    const rowVec = jStat([[1, -1, 0, -10]]);
    const rowResult = rowVec.abs();
    assert.ok(rowResult instanceof jStat);
    assert.deepEqual(rowResult.toArray(), [1, 1, 0, 10]);

    const mat = jStat([
      [-1, 2],
      [0, -10],
    ]);
    const matResult = mat.abs();
    assert.ok(matResult instanceof jStat);
    assert.deepEqual(matResult.toArray(), [
      [1, 2],
      [0, 10],
    ]);
  });

  test('deferred callback form chains this and passes a jStat instance', async () => {
    const inst = jStat([
      [-1, 2],
      [0, -10],
    ]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = inst.abs(undefined, cb);
    });
    assert.equal(returned, inst);
    assert.equal(context, inst);
    assert.ok(value instanceof jStat);
    assert.deepEqual(value.toArray(), [
      [1, 2],
      [0, 10],
    ]);
  });
});
