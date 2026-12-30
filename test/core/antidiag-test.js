'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, deferred } = require('../helpers.js');

describe('jStat.antidiag', () => {
  test('extracts the anti-diagonal for 1x1, 2x2, and 3x3 matrices in static and immediate forms', () => {
    assert.deepEqual(jStat.antidiag([[42]]), [[42]]);
    assert.deepEqual(jStat.antidiag([[1, 2], [3, 4]]), [[2], [3]]);
    assert.deepEqual(jStat.antidiag([[1, 2, 3], [4, 5, 6], [7, 8, 9]]), [[3], [5], [7]]);

    const protoAnti = jStat([[1, 2], [3, 4]]).antidiag();
    assert.ok(protoAnti instanceof jStat);
    assert.deepEqual(protoAnti.toArray(), [[2], [3]]);
  });

  test('prototype antidiag supports deferred callback chaining', async () => {
    const inst = jStat([[1, 2], [3, 4]]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = inst.antidiag(cb);
    });
    assert.equal(returned, inst);
    assert.equal(context, inst);
    assert.ok(value instanceof jStat);
    assert.deepEqual(value.toArray(), [[2], [3]]);
  });
});
