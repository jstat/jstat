'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat } = require('../helpers.js');

describe('jStat.copy', () => {
  test('copies 2D matrices independently of the original', () => {
    const original = [[1, 2], [3, 4]];
    const copied = jStat.copy(original);

    assert.notEqual(copied, original);
    assert.deepEqual(copied, [[1, 2], [3, 4]]);

    copied[0][0] = -1;
    assert.equal(original[0][0], 1);

    original[1][1] = 99;
    assert.equal(copied[1][1], 4);
  });

  test('copies 1D vectors and empty arrays independently', () => {
    const vec = [1, 2, 3];
    const vecCopy = jStat.copy(vec);
    assert.notEqual(vecCopy, vec);
    assert.deepEqual(vecCopy, [1, 2, 3]);
    vecCopy[0] = 99;
    assert.deepEqual(vec, [1, 2, 3]);

    assert.deepEqual(jStat.copy([]), []);
  });
});
