'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { resolveTargetBundlePath } = require('../compat/surface-assert.js');

const bundlePath = resolveTargetBundlePath();

describe('jStat CommonJS loading', () => {
  test('require returns callable jStat with representative functions and self-reference', () => {
    const jStat = require(bundlePath);

    assert.equal(typeof jStat, 'function');
    assert.equal(typeof jStat.rows, 'function');
    assert.equal(typeof jStat.min, 'function');
    assert.equal(typeof jStat.betafn, 'function');
    assert.equal(typeof jStat.beta.pdf, 'function');
    assert.equal(typeof jStat.add, 'function');
    assert.equal(typeof jStat.zscore, 'function');
    assert.equal(jStat.jStat, jStat);
    assert.equal(jStat.fn, jStat.prototype);
    assert.equal(global.jStat, undefined);
  });

  test('required jStat is callable with and without new', () => {
    const jStat = require(bundlePath);

    const called = jStat([1, 2, 3]);
    assert.equal(called instanceof jStat, true);
    assert.equal(called.mean(), 2);
    assert.deepEqual(called.toArray(), [1, 2, 3]);

    const constructed = new jStat([1, 2, 3]);
    assert.equal(constructed instanceof jStat, true);
    assert.equal(constructed.mean(), 2);
    assert.deepEqual(constructed.toArray(), [1, 2, 3]);
  });

  test('destructuring { jStat } returns the exact same callable function', () => {
    const required = require(bundlePath);
    const { jStat } = require(bundlePath);

    assert.equal(jStat, required);
    assert.equal(typeof jStat, 'function');
    assert.equal(jStat.mean([2, 4, 6]), 4);
    assert.equal(jStat([1, 2, 3]).sum(), 6);
  });

  test('resolveTargetBundlePath honors JSTAT_TEST_TARGET relative to cwd and falls back to dist/jstat.js', () => {
    const defaultPath = path.resolve(__dirname, '..', '..', 'dist', 'jstat.js');
    const customCwd = path.resolve(__dirname, '..', '..', 'tmp-workspace');

    assert.equal(resolveTargetBundlePath({}, customCwd), defaultPath);
    assert.equal(resolveTargetBundlePath({ JSTAT_TEST_TARGET: '' }, customCwd), defaultPath);
    assert.equal(
      resolveTargetBundlePath({ JSTAT_TEST_TARGET: '../candidate/jstat-v2.js' }, customCwd),
      path.resolve(customCwd, '../candidate/jstat-v2.js')
    );
  });
});
