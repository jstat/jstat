'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const {
  jStat,
  assertApproxDeepEqual,
  withSeededRandom,
} = require('../helpers.js');

describe('jStat.fn special-function prototype bindings', () => {
  const mappingMethods = ['gammaln', 'gammafn', 'factorial', 'factorialln'];

  test('gammaln, gammafn, factorial, and factorialln map over vectors without mutating receiver', () => {
    for (const method of mappingMethods) {
      const input = [1, 2, 3, 4];
      const receiver = jStat(input.slice());
      const result = receiver[method]();

      assert.ok(result instanceof jStat, `vector.${method}() returns jStat instance`);
      assertApproxDeepEqual(
        result.toArray(),
        input.map((x) => jStat[method](x)),
        1e-12,
        `vector.${method}() values`
      );
      assert.deepEqual(
        receiver.toArray(),
        input,
        `vector.${method}() does not mutate receiver`
      );
    }
  });

  test('gammaln, gammafn, factorial, and factorialln map over matrices without mutating receiver', () => {
    for (const method of mappingMethods) {
      const input = [
        [1, 2],
        [3, 4],
      ];
      const receiver = jStat(input.map((row) => row.slice()));
      const result = receiver[method]();

      assert.ok(result instanceof jStat, `matrix.${method}() returns jStat instance`);
      assertApproxDeepEqual(
        result.toArray(),
        input.map((row) => row.map((x) => jStat[method](x))),
        1e-12,
        `matrix.${method}() values`
      );
      assert.deepEqual(
        receiver.toArray(),
        input,
        `matrix.${method}() does not mutate receiver`
      );
    }
  });

  test('jStat().randn(n, m) and jStat().randn(n) return repeatable jStat instances matching static randn', () => {
    const rectInstance = withSeededRandom('special-proto-randn-rect', () =>
      jStat().randn(2, 3)
    );
    const rectRepeat = withSeededRandom('special-proto-randn-rect', () =>
      jStat().randn(2, 3)
    );
    const rectStatic = withSeededRandom('special-proto-randn-rect', () =>
      jStat.randn(2, 3)
    );

    assert.ok(rectInstance instanceof jStat);
    assert.equal(rectInstance.rows(), 2);
    assert.equal(rectInstance.cols(), 3);
    assert.deepEqual(rectInstance.toArray(), rectStatic);
    assert.deepEqual(rectInstance.toArray(), rectRepeat.toArray());

    const squareInstance = withSeededRandom('special-proto-randn-sq', () =>
      jStat().randn(3)
    );
    const squareStatic = withSeededRandom('special-proto-randn-sq', () =>
      jStat.randn(3)
    );

    assert.ok(squareInstance instanceof jStat);
    assert.equal(squareInstance.rows(), 3);
    assert.equal(squareInstance.cols(), 3);
    assert.deepEqual(squareInstance.toArray(), squareStatic);
  });
});
