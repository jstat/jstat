'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, deferred } = require('../helpers.js');

describe('jStat.diag', () => {
  test('extracts the main diagonal for 1x1, 2x2, and 3x3 matrices in static and immediate forms', () => {
    assert.deepEqual(jStat.diag([[42]]), [[42]]);
    assert.deepEqual(jStat.diag([[1, 2], [3, 4]]), [[1], [4]]);
    assert.deepEqual(jStat.diag([[1, 2, 3], [4, 5, 6], [7, 8, 9]]), [[1], [5], [9]]);

    const protoDiag = jStat([[1, 2], [3, 4]]).diag();
    assert.ok(protoDiag instanceof jStat);
    assert.deepEqual(protoDiag.toArray(), [[1], [4]]);
  });

  test('prototype diag supports deferred callback chaining', async () => {
    const inst = jStat([[1, 2], [3, 4]]);
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = inst.diag(cb);
    });
    assert.equal(returned, inst);
    assert.equal(context, inst);
    assert.ok(value instanceof jStat);
    assert.deepEqual(value.toArray(), [[1], [4]]);
  });
});
