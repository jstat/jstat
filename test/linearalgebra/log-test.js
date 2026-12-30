'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, assertApproxDeepEqual, deferred } = require('../helpers.js');

describe('jStat.log', () => {
  test('computes natural logarithms for a 1D vector within tolerance', () => {
    assertApproxDeepEqual(jStat.log([1, Math.E, Math.exp(2)]), [0, 1, 2], 1e-12);
  });

  test('computes natural logarithms for a 2D matrix within tolerance', () => {
    assertApproxDeepEqual(
      jStat.log([
        [1, Math.E],
        [Math.exp(5), Math.exp(10)],
      ]),
      [
        [0, 1],
        [5, 10],
      ],
      1e-12
    );
  });
});

describe('jStat.fn.log', () => {
  test('immediate form returns a jStat instance within tolerance', () => {
    const A = jStat([
      [1, Math.E],
      [Math.exp(5), Math.exp(10)],
    ]);
    const result = A.log();
    assert.ok(result instanceof jStat);
    assertApproxDeepEqual(
      result.toArray(),
      [
        [0, 1],
        [5, 10],
      ],
      1e-12
    );
  });

  test('deferred callback form chains this and passes a jStat instance', async () => {
    const inst = jStat([
      [1, Math.E],
      [Math.exp(5), Math.exp(10)],
    ]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = inst.log(undefined, cb);
    });
    assert.equal(returned, inst);
    assert.equal(context, inst);
    assert.ok(value instanceof jStat);
    assertApproxDeepEqual(
      value.toArray(),
      [
        [0, 1],
        [5, 10],
      ],
      1e-12
    );
  });
});
