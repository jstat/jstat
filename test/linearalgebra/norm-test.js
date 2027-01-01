'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, assertApproxEqual, deferred } = require('../helpers.js');

describe('jStat.norm', () => {
  test('computes the default Euclidean (p = 2) norm for positive and negative entries', () => {
    assertApproxEqual(jStat.norm([3, 4]), 5, 1e-12);
    assertApproxEqual(jStat.norm([-3, 4]), 5, 1e-12);
  });

  test('computes p-norms for p = 1, 3, 4, 0.5, and zero vectors', () => {
    assertApproxEqual(jStat.norm([-3, 4], 1), 7, 1e-12);
    assertApproxEqual(jStat.norm([1, 2, 3], 1), 6, 1e-12);
    assertApproxEqual(jStat.norm([1, -2, 3], 3), Math.cbrt(36), 1e-12);
    assertApproxEqual(jStat.norm([1, 2], 4), Math.pow(17, 0.25), 1e-12);
    assertApproxEqual(jStat.norm([1, 4], 0.5), 9, 1e-12);
    assert.equal(jStat.norm([0, 0, 0], 2), 0);
  });

  test('uses the first row when passed a matrix', () => {
    assertApproxEqual(
      jStat.norm([
        [3, 4],
        [1, 2],
      ]),
      5,
      1e-12
    );
  });

  test('scales Euclidean norm safely across overflow, underflow, zero, and non-finite inputs', () => {
    assert.equal(jStat.norm([-3 * 2 ** 600, 4 * 2 ** 600]), 5 * 2 ** 600);
    assert.equal(jStat.norm([3 * 2 ** -600, 4 * 2 ** -600], 2), 5 * 2 ** -600);
    assert.equal(jStat.norm([0, 0]), 0);
    assert.equal(jStat.norm([1, -Infinity]), Infinity);
    assert.equal(Number.isNaN(jStat.norm([Infinity, NaN])), true);
  });
});

describe('jStat.fn.norm', () => {
  test('immediate form returns a scalar number for default p, explicit p, and matrices', () => {
    const pos = jStat([[3, 4]]).norm();
    assert.equal(typeof pos, 'number');
    assert.equal(pos instanceof jStat, false);
    assertApproxEqual(pos, 5, 1e-12);

    const neg = jStat([[-3, 4]]).norm();
    assert.equal(typeof neg, 'number');
    assertApproxEqual(neg, 5, 1e-12);

    const l1 = jStat([[1, 2, 3]]).norm(1);
    assert.equal(typeof l1, 'number');
    assertApproxEqual(l1, 6, 1e-12);

    const matNorm = jStat([
      [3, 4],
      [1, 2],
    ]).norm();
    assert.equal(typeof matNorm, 'number');
    assertApproxEqual(matNorm, 5, 1e-12);
  });

  test('deferred callback form chains this and passes a scalar number for default and explicit p', async () => {
    const instDefault = jStat([3, 4]);
    let retDefault;
    const defaultRes = await deferred((cb) => {
      retDefault = instDefault.norm(undefined, cb);
    });
    assert.equal(retDefault, instDefault);
    assert.equal(defaultRes.context, instDefault);
    assert.equal(typeof defaultRes.value, 'number');
    assert.equal(defaultRes.value instanceof jStat, false);
    assertApproxEqual(defaultRes.value, 5, 1e-12);

    const instL1 = jStat([-1, 2, -3]);
    let retL1;
    const l1Res = await deferred((cb) => {
      retL1 = instL1.norm(1, cb);
    });
    assert.equal(retL1, instL1);
    assert.equal(l1Res.context, instL1);
    assert.equal(typeof l1Res.value, 'number');
    assert.equal(l1Res.value instanceof jStat, false);
    assertApproxEqual(l1Res.value, 6, 1e-12);
  });
});
