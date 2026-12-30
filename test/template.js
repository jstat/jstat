'use strict';

// Starter template for node:test suites (outside the test/**/*-test.js glob).
// When copying into a subdirectory (e.g. test/vector/foo-test.js), update
// './helpers.js' to '../helpers.js'.

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const {
  jStat,
  assertApproxEqual,
  withSeededRandom,
  deferred,
  v1Test,
  v2Test,
} = require('./helpers.js');

describe('jStat.example', () => {
  test('synchronous behavior', () => {
    assert.equal(jStat.mean([1, 2, 3]), 2);
    assertApproxEqual(jStat.geomean([1, 2, 3]), Math.cbrt(6), 1e-7);
  });

  test('seeded randomness', () => {
    const sample = withSeededRandom(42, () => jStat.normal.sample(0, 1));
    assert.equal(typeof sample, 'number');
  });

  test('deferred callback', async () => {
    const instance = jStat([1, 2, 3]);
    const { value, context } = await deferred((cb) => instance.mean(cb));
    assert.equal(value, 2);
    assert.equal(context, instance);
  });

  v1Test('1.x-only behavior', () => {
    assert.equal(typeof jStat, 'function');
  });

  v2Test({
    id: 'EXAMPLE-001',
    title: 'empty quantilesArray returns an empty array in v2',
    on1x: 'expect-failure',
    failsWith: 'assertion',
    run(api) {
      assert.deepEqual(api.quantiles([1, 2, 3], []), []);
    },
  });
});
