'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, assertApproxDeepEqual, deferred } = require('../helpers.js');

describe('jStat.exp', () => {
  test('exponentiates elements of a 1D vector within tolerance', () => {
    assertApproxDeepEqual(jStat.exp([0, 1, -1]), [1, Math.E, Math.exp(-1)], 1e-12);
  });

  test('exponentiates elements of a 2D matrix within tolerance', () => {
    assertApproxDeepEqual(
      jStat.exp([
        [-1, 0],
        [1, 2],
      ]),
      [
        [Math.exp(-1), 1],
        [Math.E, Math.exp(2)],
      ],
      1e-12
    );
  });
});

describe('jStat.fn.exp', () => {
  test('immediate form returns a jStat instance within tolerance', () => {
    const A = jStat([
      [-1, 0],
      [1, 2],
    ]);
    const result = A.exp();
    assert.ok(result instanceof jStat);
    assertApproxDeepEqual(
      result.toArray(),
      [
        [Math.exp(-1), 1],
        [Math.E, Math.exp(2)],
      ],
      1e-12
    );
  });

  test('deferred callback form chains this and passes a jStat instance', async () => {
    const inst = jStat([
      [-1, 0],
      [1, 2],
    ]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = inst.exp(undefined, cb);
    });
    assert.equal(returned, inst);
    assert.equal(context, inst);
    assert.ok(value instanceof jStat);
    assertApproxDeepEqual(
      value.toArray(),
      [
        [Math.exp(-1), 1],
        [Math.E, Math.exp(2)],
      ],
      1e-12
    );
  });
});
