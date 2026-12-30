'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, assertApproxEqual, deferred } = require('../helpers.js');

describe('jStat.angle', () => {
  test('computes the angle for 2D vectors and 1-row matrices', () => {
    assertApproxEqual(jStat.angle([0, 1], [2, 2]), Math.PI / 4, 1e-10);
    assertApproxEqual(jStat.angle([[0, 1]], [[2, 2]]), Math.PI / 4, 1e-10);
  });

  test('returns pi/2 for orthogonal vectors in 2D and 3D', () => {
    assertApproxEqual(jStat.angle([1, 2], [-2, 1]), Math.PI / 2, 1e-10);
    assertApproxEqual(jStat.angle([1, 0, 0], [0, 1, 0]), Math.PI / 2, 1e-10);
  });

  test('returns 0 for parallel vectors and pi for anti-parallel vectors', () => {
    assertApproxEqual(jStat.angle([3, 4], [6, 8]), 0, 1e-7);
    assertApproxEqual(jStat.angle([1, 1], [2, 2]), 0, 1e-7);
    assertApproxEqual(jStat.angle([3, 4], [-6, -8]), Math.PI, 1e-7);
  });

  test('computes non-trivial 3D angles', () => {
    assertApproxEqual(jStat.angle([1, 1, 0], [1, 0, 1]), Math.PI / 3, 1e-10);
  });
});

describe('jStat.fn.angle', () => {
  test('immediate form returns a scalar number', () => {
    const A = jStat([[0, 1]]);
    const result = A.angle([[2, 2]]);
    assert.equal(typeof result, 'number');
    assert.equal(result instanceof jStat, false);
    assertApproxEqual(result, Math.PI / 4, 1e-10);
  });

  test('deferred callback form chains this and passes a scalar number', async () => {
    const inst = jStat([0, 1]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = inst.angle([2, 2], cb);
    });
    assert.equal(returned, inst);
    assert.equal(context, inst);
    assert.equal(typeof value, 'number');
    assert.equal(value instanceof jStat, false);
    assertApproxEqual(value, Math.PI / 4, 1e-10);
  });
});
