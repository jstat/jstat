'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, assertApproxDeepEqual, deferred } = require('../helpers.js');

describe('jStat.pow', () => {
  test('raises vector and matrix elements to integer exponents', () => {
    assertApproxDeepEqual(jStat.pow([2, 3, 4], 3), [8, 27, 64], 1e-12);
    assertApproxDeepEqual(
      jStat.pow(
        [
          [1, 2],
          [3, 4],
        ],
        0
      ),
      [
        [1, 1],
        [1, 1],
      ],
      1e-12
    );
  });

  test('raises vector and matrix elements to negative and fractional exponents', () => {
    assertApproxDeepEqual(jStat.pow([2, 4, 8], -1), [0.5, 0.25, 0.125], 1e-12);
    assertApproxDeepEqual(
      jStat.pow(
        [
          [1, 4],
          [9, 16],
        ],
        0.5
      ),
      [
        [1, 2],
        [3, 4],
      ],
      1e-12
    );
  });
});

describe('jStat.fn.pow', () => {
  test('immediate form returns a jStat instance', () => {
    const A = jStat([
      [1, 2],
      [3, 4],
    ]);
    const result = A.pow(2);
    assert.ok(result instanceof jStat);
    assertApproxDeepEqual(
      result.toArray(),
      [
        [1, 4],
        [9, 16],
      ],
      1e-12
    );
  });

  test('deferred callback form chains this and passes a jStat instance', async () => {
    const inst = jStat([
      [1, 4],
      [9, 16],
    ]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = inst.pow(0.5, cb);
    });
    assert.equal(returned, inst);
    assert.equal(context, inst);
    assert.ok(value instanceof jStat);
    assertApproxDeepEqual(
      value.toArray(),
      [
        [1, 2],
        [3, 4],
      ],
      1e-12
    );
  });
});
