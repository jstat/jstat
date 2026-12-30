import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { describe, test } from 'node:test';
import * as aggregateModule from '../../src/core/vector/aggregate.ts';
import {
  cumprod,
  cumsum,
  diff,
  geomean,
  max,
  mean,
  meansqerr,
  min,
  product,
  sum,
  sumrow,
  sumsqerr,
  sumsqrd,
} from '../../src/core/vector/aggregate.ts';

const require = createRequire(import.meta.url);
const jStat = require('../fixtures/jstat-1.9.6.js');
const { assertApproxEqual, assertRelativeEqual } = require('../helpers.js');

const TOL = 1e-12;

const EXPECTED_EXPORTS = [
  'cumprod',
  'cumsum',
  'diff',
  'geomean',
  'max',
  'mean',
  'meansqerr',
  'min',
  'product',
  'sum',
  'sumrow',
  'sumsqerr',
  'sumsqrd',
];

const PARITY_FIXTURES = [
  [],
  [0],
  [-0],
  [5],
  [-7.5],
  [1, 2, 3],
  [1, 2, 3, 4],
  [-2, 0, 2],
  [-5, -1, -10],
  [0.1, 0.2, 0.3],
  [1, 2, 4, 7, 11],
  [-0, 1],
  [2, 0, 5],
  [-2, 3, -4],
  [4, 1, 1 / 32],
  [1e200, 1e200, 1e200],
  [1e308, 1e308],
  [1e-200, 1e-200, 1e-200],
  [NaN, 1, 2],
  [1, NaN, 2],
  [Infinity, 1],
  [0, Infinity],
  [-Infinity, 0, Infinity],
  [Infinity, -Infinity],
];

describe('src/core/vector/aggregate.ts module surface', () => {
  test('exports exactly the 13 vector aggregation functions', () => {
    const exportedKeys = Object.keys(aggregateModule).sort();
    assert.deepEqual(exportedKeys, EXPECTED_EXPORTS);

    for (const key of exportedKeys) {
      assert.equal(typeof aggregateModule[key], 'function');
    }
  });
});

describe('sum, sumrow, sumsqrd, sumsqerr, and product', () => {
  test('sum and sumrow compute exact sums across empty, signed, and floating-point vectors', () => {
    assert.equal(sum([]), 0);
    assert.equal(sum([5]), 5);
    assert.equal(sum([1, 2, 3]), 6);
    assert.equal(sum([-1, 1]), 0);
    assert.equal(Object.is(sum([-0]), 0), true);
    assert.equal(sum([0.1, 0.2, 0.3]), 0.6);
    assert.equal(sum([1, Infinity]), Infinity);
    assert.equal(Number.isNaN(sum([Infinity, -Infinity])), true);
    assert.equal(Number.isNaN(sum([1, NaN])), true);

    assert.equal(sumrow([]), 0);
    assert.equal(sumrow([1, 2, 3]), 6);
    assert.equal(sumrow([-1.5, 2.5, 3]), 4);
  });

  test('sumsqrd computes sum of squares across empty, negative, zero, and non-finite inputs', () => {
    assert.equal(sumsqrd([]), 0);
    assert.equal(sumsqrd([1, 2, 3]), 14);
    assert.equal(sumsqrd([-2, 3, -4]), 29);
    assert.equal(sumsqrd([0, -0]), 0);
    assert.equal(sumsqrd([1, -Infinity]), Infinity);
    assert.equal(Number.isNaN(sumsqrd([1, NaN])), true);
  });

  test('sumsqerr computes sum of squared deviations and obeys shift/scale laws', () => {
    assert.equal(sumsqerr([]), 0);
    assert.equal(sumsqerr([5]), 0);
    assert.equal(sumsqerr([7, 7, 7]), 0);
    assert.equal(sumsqerr([1, 2, 3]), 2);
    assert.equal(sumsqerr([1, 2, 3, 4]), 5);
    assert.equal(Number.isNaN(sumsqerr([Infinity])), true);
    assert.equal(Number.isNaN(sumsqerr([1, NaN])), true);

    const data = [1, 2, 4, 7, 11];
    const base = sumsqerr(data);
    assertApproxEqual(sumsqerr(data.map((x) => x + 25)), base, TOL);
    assertApproxEqual(sumsqerr(data.map((x) => x * -3)), 9 * base, TOL);
  });

  test('product computes products across empty, zero, signed-zero, and special values', () => {
    assert.equal(product([]), 1);
    assert.equal(product([5]), 5);
    assert.equal(product([1, 2, 3, 4]), 24);
    assert.equal(product([2, 0, 5]), 0);
    assert.equal(product([-2, 3, -4]), 24);
    assert.equal(Object.is(product([-0, 1]), -0), true);
    assert.equal(Number.isNaN(product([0, Infinity])), true);
    assert.equal(Number.isNaN(product([1, NaN])), true);
  });
});

describe('min and max', () => {
  test('compute extrema and preserve 1.x NaN and infinity semantics', () => {
    assert.equal(min([]), undefined);
    assert.equal(min([42]), 42);
    assert.equal(min([3, 1, 2]), 1);
    assert.equal(min([-5, -1, -10]), -10);
    assert.equal(min([-Infinity, 0, Infinity]), -Infinity);
    assert.equal(Number.isNaN(min([NaN, 1, 2])), true);
    assert.equal(min([1, NaN, 2]), 1);

    assert.equal(max([]), undefined);
    assert.equal(max([42]), 42);
    assert.equal(max([1, 3, 2]), 3);
    assert.equal(max([-5, -1, -10]), -1);
    assert.equal(max([-Infinity, 0, Infinity]), Infinity);
    assert.equal(Number.isNaN(max([NaN, 1, 2])), true);
    assert.equal(max([1, NaN, 2]), 2);
  });

  test('guard empty arrays without reading arr[0] and handle large arrays without stack overflow', () => {
    const guardedEmpty = new Proxy([], {
      get(target, prop, receiver) {
        if (prop === '0') {
          throw new Error('min/max must not read arr[0] on empty arrays');
        }
        return Reflect.get(target, prop, receiver);
      },
    });
    assert.equal(min(guardedEmpty), undefined);
    assert.equal(max(guardedEmpty), undefined);

    const large = new Array(150000);
    for (let i = 0; i < large.length; i += 1) {
      large[i] = i - 50000;
    }
    assert.equal(min(large), -50000);
    assert.equal(max(large), 99999);
  });
});

describe('mean and meansqerr', () => {
  test('compute arithmetic mean and mean squared error across normal and empty inputs', () => {
    assert.equal(Number.isNaN(mean([])), true);
    assert.equal(mean([5]), 5);
    assert.equal(mean([1, 2, 3]), 2);
    assert.equal(mean([-2, 0, 2]), 0);
    assert.equal(mean([1, 2, 3, 4]), 2.5);

    const data = [1, 2, 4, 7, 11];
    assertApproxEqual(mean(data.map((x) => x + 10)), mean(data) + 10, TOL);
    assertApproxEqual(mean(data.map((x) => x * -2.5)), -2.5 * mean(data), TOL);

    assert.equal(Number.isNaN(meansqerr([])), true);
    assert.equal(meansqerr([5]), 0);
    assert.equal(meansqerr([1, 2, 3, 4]), 1.25);
    assertApproxEqual(meansqerr(data), sumsqerr(data) / data.length, TOL);
  });
});

describe('geomean (REQ-020)', () => {
  test('matches exact geometric mean within 1e-12 tolerance on normal positive vectors', () => {
    assertApproxEqual(geomean([1, 2, 3]), Math.cbrt(6), TOL);
    assertApproxEqual(geomean([4, 1, 1 / 32]), 0.5, TOL);
    assertApproxEqual(geomean([5]), 5, TOL);
    assertApproxEqual(geomean([2, 8]), 4, TOL);

    const data = [1, 2, 4, 7, 11];
    const scaled = data.map((x) => x * 3.5);
    assertRelativeEqual(geomean(scaled), 3.5 * geomean(data), TOL);
  });

  test('avoids overflow on large magnitudes and underflow on tiny magnitudes in log space', () => {
    const hugeUniform = geomean([1e200, 1e200, 1e200]);
    assert.equal(Number.isFinite(hugeUniform), true);
    assertRelativeEqual(hugeUniform, 1e200, TOL);

    const nearMax = geomean([1e308, 1e308]);
    assert.equal(Number.isFinite(nearMax), true);
    assertRelativeEqual(nearMax, 1e308, TOL);

    const hugeMixed = geomean([1e150, 1e250]);
    assert.equal(Number.isFinite(hugeMixed), true);
    assertRelativeEqual(hugeMixed, 1e200, TOL);

    const tinyUniform = geomean([1e-200, 1e-200, 1e-200]);
    assert.equal(Number.isFinite(tinyUniform) && tinyUniform > 0, true);
    assertRelativeEqual(tinyUniform, 1e-200, TOL);

    const tinyMixed = geomean([1e-150, 1e-250]);
    assert.equal(Number.isFinite(tinyMixed) && tinyMixed > 0, true);
    assertRelativeEqual(tinyMixed, 1e-200, TOL);
  });

  test('preserves precision and finiteness on repeated and heterogeneous large vectors', () => {
    const repeatedHuge = new Array(1000).fill(1e200);
    const hugeRes = geomean(repeatedHuge);
    assert.equal(Number.isFinite(hugeRes), true);
    assertRelativeEqual(hugeRes, 1e200, TOL);

    const repeatedMax = new Array(100).fill(Number.MAX_VALUE);
    const maxRes = geomean(repeatedMax);
    assert.equal(Number.isFinite(maxRes), true);
    assertRelativeEqual(maxRes, Number.MAX_VALUE, TOL);

    const repeatedMin = new Array(1000).fill(Number.MIN_VALUE);
    const minRes = geomean(repeatedMin);
    assert.equal(Number.isFinite(minRes) && minRes > 0, true);
    assertRelativeEqual(minRes, Number.MIN_VALUE, TOL);

    const alternatingHuge = [];
    const alternatingNearMax = [];
    for (let i = 0; i < 500; i += 1) {
      alternatingHuge.push(1e200, 4e200);
      alternatingNearMax.push(Number.MAX_VALUE, Number.MAX_VALUE / 4);
    }
    const altHugeRes = geomean(alternatingHuge);
    assert.equal(Number.isFinite(altHugeRes), true);
    assertRelativeEqual(altHugeRes, 2e200, TOL);

    const altNearMaxRes = geomean(alternatingNearMax);
    assert.equal(Number.isFinite(altNearMaxRes), true);
    assertRelativeEqual(altNearMaxRes, Number.MAX_VALUE / 2, TOL);
  });

  test('handles zero, negative, empty, infinity, and NaN with log-mean-exp semantics', () => {
    assert.equal(Object.is(geomean([0, 1, 2]), 0), true);
    assert.equal(Object.is(geomean([0, 0]), 0), true);
    assert.equal(Object.is(geomean([-0, 1]), 0), true);
    assert.equal(Object.is(geomean([-0, -0]), 0), true);
    assert.equal(Number.isNaN(geomean([0, Infinity])), true);
    assert.equal(Number.isNaN(geomean([Infinity, 0])), true);
    assert.equal(Number.isNaN(geomean([-1, 2, 3])), true);
    assert.equal(Number.isNaN(geomean([0, -1])), true);
    assert.equal(Number.isNaN(geomean([-1, 0])), true);
    assert.equal(Number.isNaN(geomean([Infinity, -1])), true);
    assert.equal(Number.isNaN(geomean([-Infinity, Infinity])), true);
    assert.equal(Number.isNaN(geomean([])), true);
    assert.equal(geomean([Infinity, 1]), Infinity);
    assert.equal(geomean([Infinity, Infinity]), Infinity);
    assert.equal(Number.isNaN(geomean([NaN, 1])), true);
    assert.equal(Number.isNaN(geomean([0, NaN])), true);
    assert.equal(Number.isNaN(geomean([NaN, 0])), true);
    assert.equal(Number.isNaN(geomean([Infinity, NaN])), true);
  });
});

describe('cumsum, cumprod, and diff', () => {
  test('compute cumulative sums, cumulative products, and successive differences', () => {
    const empty = [];
    const emptySum = cumsum(empty);
    const emptyProd = cumprod(empty);
    const emptyDiff = diff(empty);
    assert.deepEqual(emptySum, []);
    assert.deepEqual(emptyProd, []);
    assert.deepEqual(emptyDiff, []);
    assert.notEqual(emptySum, empty);
    assert.notEqual(emptyProd, empty);
    assert.notEqual(emptyDiff, empty);

    const single = [42];
    const singleSum = cumsum(single);
    const singleProd = cumprod(single);
    const singleDiff = diff(single);
    assert.deepEqual(singleSum, [42]);
    assert.deepEqual(singleProd, [42]);
    assert.deepEqual(singleDiff, []);
    assert.notEqual(singleSum, single);
    assert.notEqual(singleProd, single);

    assert.deepEqual(cumsum([1, 2, 3]), [1, 3, 6]);
    assert.deepEqual(cumsum([-1, 2, -3, 4]), [-1, 1, -2, 2]);
    assert.deepEqual(cumprod([1, 2, 3, 4]), [1, 2, 6, 24]);
    assert.deepEqual(cumprod([2, 0, 5]), [2, 0, 0]);
    assert.deepEqual(cumprod([-2, 3, -4]), [-2, -6, 24]);
    assert.deepEqual(diff([1, 2, 3]), [1, 1]);
    assert.deepEqual(diff([1, 3, 6, 10]), [2, 3, 4]);
    assert.deepEqual(diff([10, 4, 4, -2]), [-6, 0, -6]);
  });

  test('satisfy endpoint and inverse identities between cumsum, cumprod, sum, product, and diff', () => {
    const vec = [3, -2, 5, 7, -4, 9];
    const csum = cumsum(vec);
    const cprod = cumprod(vec);

    assert.equal(csum[csum.length - 1], sum(vec));
    assert.equal(cprod[cprod.length - 1], product(vec));
    assert.deepEqual(diff(csum), vec.slice(1));
  });
});

describe('input immutability across all 13 aggregation functions', () => {
  test('never mutate frozen non-empty or empty input arrays and return fresh output vectors', () => {
    const frozen = Object.freeze([2, 4, 8, 16]);
    const frozenEmpty = Object.freeze([]);

    assert.equal(sum(frozen), 30);
    assert.equal(sumsqrd(frozen), 340);
    assert.equal(sumsqerr(frozen), 115);
    assert.equal(sumrow(frozen), 30);
    assert.equal(product(frozen), 1024);
    assert.equal(min(frozen), 2);
    assert.equal(max(frozen), 16);
    assert.equal(mean(frozen), 7.5);
    assert.equal(meansqerr(frozen), 28.75);
    assertApproxEqual(geomean(frozen), Math.pow(1024, 0.25), TOL);

    const csum = cumsum(frozen);
    const cprod = cumprod(frozen);
    const diffs = diff(frozen);
    assert.deepEqual(csum, [2, 6, 14, 30]);
    assert.deepEqual(cprod, [2, 8, 64, 1024]);
    assert.deepEqual(diffs, [2, 4, 8]);
    assert.notEqual(csum, frozen);
    assert.notEqual(cprod, frozen);
    assert.notEqual(diffs, frozen);

    csum[0] = -999;
    cprod[0] = -999;
    diffs[0] = -999;
    assert.deepEqual(frozen, [2, 4, 8, 16]);

    assert.equal(sum(frozenEmpty), 0);
    assert.equal(sumsqrd(frozenEmpty), 0);
    assert.equal(sumsqerr(frozenEmpty), 0);
    assert.equal(sumrow(frozenEmpty), 0);
    assert.equal(product(frozenEmpty), 1);
    assert.equal(min(frozenEmpty), undefined);
    assert.equal(max(frozenEmpty), undefined);
    assert.equal(Number.isNaN(mean(frozenEmpty)), true);
    assert.equal(Number.isNaN(meansqerr(frozenEmpty)), true);
    assert.equal(Number.isNaN(geomean(frozenEmpty)), true);
    assert.deepEqual(cumsum(frozenEmpty), []);
    assert.deepEqual(cumprod(frozenEmpty), []);
    assert.deepEqual(diff(frozenEmpty), []);
  });
});

describe('differential oracle parity with 1.x dist/jstat.js', () => {
  test('all 13 aggregation functions match 1.x dist/jstat.js across fixtures', () => {
    const exactScalarFunctions = [
      ['sum', sum, jStat.sum],
      ['sumsqrd', sumsqrd, jStat.sumsqrd],
      ['sumsqerr', sumsqerr, jStat.sumsqerr],
      ['sumrow', sumrow, jStat.sumrow],
      ['product', product, jStat.product],
      ['min', min, jStat.min],
      ['max', max, jStat.max],
      ['mean', mean, jStat.mean],
      ['meansqerr', meansqerr, jStat.meansqerr],
    ];

    const vectorFunctions = [
      ['cumsum', cumsum, jStat.cumsum],
      ['cumprod', cumprod, jStat.cumprod],
      ['diff', diff, jStat.diff],
    ];

    const geomeanCompensatedFixtures = new Set([
      JSON.stringify([1e200, 1e200, 1e200]),
      JSON.stringify([1e-200, 1e-200, 1e-200]),
    ]);

    for (const fixture of PARITY_FIXTURES) {
      const label = JSON.stringify(fixture);
      for (const [name, coreFn, legacyFn] of exactScalarFunctions) {
        assert.equal(Object.is(coreFn(fixture), legacyFn(fixture)), true, `${name}(${label})`);
      }
      if (geomeanCompensatedFixtures.has(label)) {
        assertRelativeEqual(geomean(fixture), jStat.geomean(fixture), TOL, `geomean(${label})`);
      } else {
        assert.equal(
          Object.is(geomean(fixture), jStat.geomean(fixture)),
          true,
          `geomean(${label})`
        );
      }
      for (const [name, coreFn, legacyFn] of vectorFunctions) {
        assert.deepEqual(coreFn(fixture), legacyFn(fixture), `${name}(${label})`);
      }
    }
  });
});
