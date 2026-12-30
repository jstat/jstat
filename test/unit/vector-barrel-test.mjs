import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { describe, test } from 'node:test';
import * as aggregateModule from '../../src/core/vector/aggregate.ts';
import * as associationModule from '../../src/core/vector/association.ts';
import * as dispersionModule from '../../src/core/vector/dispersion.ts';
import * as orderModule from '../../src/core/vector/order.ts';
import * as vectorModule from '../../src/core/vector.ts';

const require = createRequire(import.meta.url);
const { assertApproxEqual } = require('../helpers.js');

const EXPECTED_VECTOR_EXPORTS = [
  'coeffvar',
  'corrcoeff',
  'covariance',
  'cumprod',
  'cumsum',
  'deviation',
  'diff',
  'geomean',
  'histogram',
  'kurtosis',
  'max',
  'mean',
  'meandev',
  'meansqerr',
  'meddev',
  'median',
  'min',
  'mode',
  'percentile',
  'percentileOfScore',
  'pooledstdev',
  'pooledvariance',
  'product',
  'quantiles',
  'quartiles',
  'range',
  'rank',
  'skewness',
  'spearmancoeff',
  'stanMoment',
  'stdev',
  'sum',
  'sumrow',
  'sumsqerr',
  'sumsqrd',
  'unique',
  'variance',
];

describe('src/core/vector.ts spec-named barrel (ADR-002)', () => {
  test('exports exactly all 37 vector statistics and leaks no private helpers', () => {
    const exportedKeys = Object.keys(vectorModule).sort();
    assert.equal(exportedKeys.length, 37);
    assert.deepEqual(exportedKeys, EXPECTED_VECTOR_EXPORTS);

    for (const key of exportedKeys) {
      assert.equal(typeof vectorModule[key], 'function', `${key} must be a function`);
    }

    for (const hiddenName of ['ascNum', 'sortNumbers', 'clip', 'compareRankValues']) {
      assert.equal(Object.hasOwn(vectorModule, hiddenName), false);
    }
  });

  test('re-exports every symbol with exact referential identity to its source shard', () => {
    const shardModules = [aggregateModule, dispersionModule, orderModule, associationModule];
    let totalShardExports = 0;

    for (const shard of shardModules) {
      for (const [name, fn] of Object.entries(shard)) {
        totalShardExports += 1;
        assert.strictEqual(
          vectorModule[name],
          fn,
          `vector.ts.${name} must strictly equal its shard implementation`
        );
      }
    }

    assert.equal(totalShardExports, 37);
  });

  test('supports direct named imports across all four vector shards', () => {
    assert.equal(vectorModule.sum([1, 2, 3]), 6);
    assert.equal(vectorModule.variance([1, 2, 3, 4]), 1.25);
    assertApproxEqual(vectorModule.percentile([1, 2, 3, 4], 0.9), 3.7, 1e-12);
    assertApproxEqual(vectorModule.spearmancoeff([1, 2, 3, 4], [5, 6, 9, 7]), 0.8, 1e-12);
  });
});
