'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, deferred } = require('../helpers.js');

describe('jStat.symmetric', () => {
  test('checks symmetry for square and non-square matrices in static and immediate forms', () => {
    assert.equal(jStat.symmetric([[7]]), true);
    assert.equal(jStat.symmetric([[1, 2], [2, 1]]), true);
    assert.equal(jStat.symmetric([[1, 2, 3], [2, 5, 6], [3, 6, 9]]), true);
    assert.equal(jStat.symmetric([[1, 2], [1, 2]]), false);
    assert.equal(jStat.symmetric([[1, 2, 3], [4, 5, 6]]), false);
    assert.equal(jStat.symmetric([[1, 2], [3, 4], [5, 6]]), false);

    assert.equal(jStat([[1, 2], [2, 1]]).symmetric(), true);
    assert.equal(jStat([[1, 2], [1, 2]]).symmetric(), false);
    assert.equal(jStat([[1, 2, 3], [4, 5, 6]]).symmetric(), false);
  });

  test('prototype symmetric supports deferred callback chaining', async () => {
    const symInst = jStat([[1, 2], [2, 1]]);
    let retSym;
    const symResult = await deferred((cb) => {
      retSym = symInst.symmetric(cb);
    });
    assert.equal(retSym, symInst);
    assert.equal(symResult.context, symInst);
    assert.equal(symResult.value, true);

    const asymInst = jStat([[1, 2], [1, 2]]);
    let retAsym;
    const asymResult = await deferred((cb) => {
      retAsym = asymInst.symmetric(cb);
    });
    assert.equal(retAsym, asymInst);
    assert.equal(asymResult.context, asymInst);
    assert.equal(asymResult.value, false);
  });
});
