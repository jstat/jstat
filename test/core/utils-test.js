'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat } = require('../helpers.js');

describe('jStat.utils', () => {
  const { utils } = jStat;

  test('calcRdx computes IEEE scaling radix across scales and signs', () => {
    assert.equal(utils.calcRdx(1e5, 1e10), 1e7);
    assert.equal(utils.calcRdx(1e10, 1e5), 1e7);
    assert.equal(utils.calcRdx(-1e5, -1e10), 1e12);
    assert.equal(utils.calcRdx(0, 1), 1e17);
  });

  test('isArray identifies arrays and rejects non-arrays', () => {
    assert.equal(utils.isArray([]), true);
    assert.equal(utils.isArray([1, 2]), true);

    assert.equal(utils.isArray(true), false);
    assert.equal(utils.isArray({}), false);
    assert.equal(utils.isArray('123'), false);
    assert.equal(utils.isArray(/reg/), false);
    assert.equal(utils.isArray(1234), false);
    assert.equal(utils.isArray(() => {}), false);
    assert.equal(utils.isArray(null), false);
    assert.equal(utils.isArray(undefined), false);
  });

  test('isFunction identifies functions and rejects non-functions', () => {
    assert.equal(utils.isFunction(function () {}), true);
    assert.equal(utils.isFunction(() => {}), true);

    assert.equal(utils.isFunction(true), false);
    assert.equal(utils.isFunction([]), false);
    assert.equal(utils.isFunction({}), false);
    assert.equal(utils.isFunction('123'), false);
    assert.equal(utils.isFunction(/reg/), false);
    assert.equal(utils.isFunction(1234), false);
    assert.equal(utils.isFunction(null), false);
    assert.equal(utils.isFunction(undefined), false);
  });

  test('isNumber identifies finite numbers and rejects strings, specials, and non-numbers', () => {
    const validNumbers = [
      5e3,
      0xff,
      -1.1,
      0,
      -0,
      1,
      1.1,
      10,
      10.1,
      100,
      parseInt('012', 10),
      parseFloat('012'),
    ];
    for (const num of validNumbers) {
      assert.equal(utils.isNumber(num), true);
    }

    const nonNumbers = [
      '-1.1',
      '0',
      '012',
      '0xff',
      '1',
      '1.1',
      '10',
      '10.10',
      '100',
      '5e3',
      Infinity,
      -Infinity,
      NaN,
      null,
      undefined,
      '',
      '   ',
      'foo',
      [1],
      [],
      function () {},
      {},
      true,
      false,
    ];
    for (const value of nonNumbers) {
      assert.equal(utils.isNumber(value), false);
    }
  });

  test('toVector flattens 2D matrices and preserves flat or empty arrays', () => {
    assert.deepEqual(utils.toVector([[1, 2], [3, 4]]), [1, 2, 3, 4]);
    assert.deepEqual(utils.toVector([[1], [2, 3], []]), [1, 2, 3]);
    assert.deepEqual(utils.toVector([1, 2, 3]), [1, 2, 3]);
    assert.deepEqual(utils.toVector([]), []);
  });
});
