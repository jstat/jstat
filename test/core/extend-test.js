'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat } = require('../helpers.js');

describe('jStat.extend', () => {
  test('copies own properties into target and lets later sources win', () => {
    const target = { happy: 'sad' };
    const returned = jStat.extend(target, { here: 'there' });
    assert.equal(returned, target);
    assert.deepEqual(target, { happy: 'sad', here: 'there' });

    assert.deepEqual(jStat.extend({ one: 'two' }, { one: 'more' }), { one: 'more' });

    const multiTarget = { a: 1, b: 2 };
    const multiReturned = jStat.extend(multiTarget, { b: 20, c: 3 }, { c: 30, d: 4 });
    assert.equal(multiReturned, multiTarget);
    assert.deepEqual(multiTarget, { a: 1, b: 20, c: 30, d: 4 });
  });

  test('one-argument form adds own properties to jStat and restores cleanly', () => {
    const tempKey = '__t002StaticExt';
    assert.equal(tempKey in jStat, false);
    try {
      const returned = jStat.extend({ [tempKey]: 42 });
      assert.equal(returned, jStat);
      assert.equal(jStat[tempKey], 42);
    } finally {
      delete jStat[tempKey];
    }
    assert.equal(tempKey in jStat, false);
  });

  test('jStat.extend(jStat.fn, ...) adds prototype methods and restores cleanly', () => {
    const tempMethod = '__t002ProtoExt';
    assert.equal(tempMethod in jStat.prototype, false);
    try {
      const returned = jStat.extend(jStat.fn, {
        [tempMethod]() {
          return this.length;
        },
      });
      assert.equal(returned, jStat.fn);
      assert.equal(jStat([[1, 2], [3, 4]])[tempMethod](), 2);
    } finally {
      delete jStat.fn[tempMethod];
    }
    assert.equal(tempMethod in jStat.prototype, false);
  });
});
