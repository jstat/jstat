import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { describe, test } from 'node:test';
import { sum } from '../../src/core/vector/aggregate.ts';
import * as orderModule from '../../src/core/vector/order.ts';
import {
  histogram,
  meddev,
  median,
  mode,
  percentile,
  percentileOfScore,
  quantiles,
  quartiles,
  rank,
  unique,
} from '../../src/core/vector/order.ts';
import * as vectorModule from '../../src/core/vector.ts';

const require = createRequire(import.meta.url);
const jStat = require('../fixtures/jstat-1.9.6.js');
const { assertApproxEqual, assertApproxDeepEqual } = require('../helpers.js');
const { evaluateV2Spec } = require('../helpers-gate.js');
const vectorV2Specs = require('../v2-fixes/expectations/vector.js');

const TOL = 1e-12;

const EXPECTED_EXPORTS = [
  'histogram',
  'meddev',
  'median',
  'mode',
  'percentile',
  'percentileOfScore',
  'quantiles',
  'quartiles',
  'rank',
  'unique',
];

const EXPECTED_M02_V2_SPEC_IDS = [
  'V2-VEC-PERCENTILE-EXCL-LOW',
  'V2-VEC-PERCENTILE-EXCL-ONE',
  'V2-VEC-PERCENTILE-EXCL-ZERO',
  'V2-VEC-PERCENTILE-TOP-EXCL',
  'V2-VEC-PERCENTILE-TOP-INCL',
  'V2-VEC-QUANTILES-EMPTY',
  'V2-VEC-RANK-PROTO-KEY',
  'V2-VEC-UNIQUE-PROTO-KEY',
  'V2-VEC-UNIQUE-TYPE-COERCION',
];

const PARITY_FIXTURES = [
  [],
  [5],
  [-0],
  [1, 2],
  [1, 2, 3],
  [4, 1, 3, 2],
  [1, 2, 3, 4, 5, 6],
  [-5, -1, -10, 0, 7],
  [1, 2, 2, 3, 3, 4],
  [4, 5, 7, 22, 90, 1, 4, 5],
  [-0, 0],
  [NaN, 1, 2],
];

describe('src/core/vector/order.ts module surface', () => {
  test('exports exactly the 10 order-statistic functions and hides private helpers', () => {
    const exportedKeys = Object.keys(orderModule).sort();
    assert.deepEqual(exportedKeys, EXPECTED_EXPORTS);

    for (const key of exportedKeys) {
      assert.equal(typeof orderModule[key], 'function');
    }

    for (const privateName of ['ascNum', 'sortNumbers', 'clip', 'compareRankValues']) {
      assert.equal(Object.hasOwn(orderModule, privateName), false);
    }
  });
});

describe('median and meddev', () => {
  test('median computes exact odd, even, singleton, negative, signed-zero, and empty results', () => {
    assert.equal(Number.isNaN(median([])), true);
    assert.equal(median([42]), 42);
    assert.equal(Object.is(median([-0]), -0), true);
    assert.equal(median([1, 2, 3]), 2);
    assert.equal(median([4, 1, 3, 2]), 2.5);
    assert.equal(median([-10, -2, -6]), -6);
    assert.equal(median([-10, -2, -6, 2]), -4);

    const guardedEmpty = new Proxy([], {
      get(target, prop, receiver) {
        if (prop === '0' || prop === '-1') {
          throw new Error('median([]) must not index empty arrays');
        }
        return Reflect.get(target, prop, receiver);
      },
    });
    assert.equal(Number.isNaN(median(guardedEmpty)), true);

    const data = [1, 2, 4, 7, 11];
    assertApproxEqual(median(data.map((x) => x + 15)), median(data) + 15, TOL);
    assertApproxEqual(median(data.map((x) => x * -3)), -3 * median(data), TOL);
  });

  test('meddev computes median absolute deviation and obeys shift and scale invariants', () => {
    assert.equal(Number.isNaN(meddev([])), true);
    assert.equal(meddev([5]), 0);
    assert.equal(meddev([7, 7, 7]), 0);
    assert.equal(meddev([1, 2, 3, 4]), 1);
    assert.equal(meddev([4, 5, 7, 22, 90, 1, 4, 5]), 1.5);

    const data = [4, 5, 7, 22, 90, 1, 4, 5];
    const base = meddev(data);
    assert.equal(base >= 0, true);
    assertApproxEqual(meddev(data.map((x) => x + 100)), base, TOL);
    assertApproxEqual(meddev(data.map((x) => x * -2.5)), 2.5 * base, TOL);
  });
});

describe('mode', () => {
  test('returns single mode, sorted tied modes, or undefined for empty input', () => {
    assert.equal(mode([]), undefined);
    assert.equal(mode([5]), 5);
    assert.equal(mode([1, 2, 3, 3]), 3);
    assert.deepEqual(mode([4, 2, 3, 2, 3, 1]), [2, 3]);
    assert.deepEqual(mode([3, 1, 2]), [1, 2, 3]);
    assert.deepEqual(mode([-2, -10, -2, -10, 0]), [-10, -2]);
    assert.equal(Object.is(mode([-0, 0]), 0), true);
    assert.deepEqual(mode([NaN, 1, 2]), [NaN, 1, 2]);
  });
});

describe('unique (REQ-026)', () => {
  test('preserves first-seen order, separates types, and handles Object.prototype keys', () => {
    assert.deepEqual(unique([]), []);
    assert.deepEqual(unique([1, 2, 1]), [1, 2]);
    assert.deepEqual(unique([3, 1, 2, 1, 3]), [3, 1, 2]);
    assert.deepEqual(unique([1, '1']), [1, '1']);
    assert.deepEqual(unique([true, 'true', 1, true]), [true, 'true', 1]);
    assert.deepEqual(unique(['constructor', 'a']), ['constructor', 'a']);
    assert.deepEqual(
      unique(['constructor', '__proto__', 'toString', 'valueOf', 'hasOwnProperty', '__proto__']),
      ['constructor', '__proto__', 'toString', 'valueOf', 'hasOwnProperty']
    );
    assert.deepEqual(unique([NaN, NaN, 1]), [NaN, 1]);

    const negZeroFirst = unique([-0, 0]);
    assert.equal(negZeroFirst.length, 1);
    assert.equal(Object.is(negZeroFirst[0], -0), true);

    const objA = { id: 1 };
    const objB = { id: 1 };
    assert.deepEqual(unique([objA, objB, objA]), [objA, objB]);
  });
});

describe('rank (REQ-026)', () => {
  test('computes 1-based numeric average tie ranks and satisfies rank-sum invariant', () => {
    assert.deepEqual(rank([]), []);
    assert.deepEqual(rank([42]), [1]);
    assert.deepEqual(rank([1, 5, 2]), [1, 3, 2]);
    assert.deepEqual(rank([10, 2, 1]), [3, 2, 1]);
    assert.deepEqual(rank([-5, -1, -10]), [2, 3, 1]);
    assert.deepEqual(rank([5, 5, 2]), [2.5, 2.5, 1]);
    assert.deepEqual(rank([4, 2, 4, 1, 2]), [4.5, 2.5, 4.5, 1, 2.5]);
    assert.deepEqual(rank([7, 7, 7, 7]), [2.5, 2.5, 2.5, 2.5]);
    assert.deepEqual(rank([-0, 0]), [1.5, 1.5]);

    for (const vec of [
      [1, 5, 2],
      [4, 2, 4, 1, 2],
      [7, 7, 7, 7],
      [10, -3, 0, 5, 5, 2],
    ]) {
      const r = rank(vec);
      assert.equal(sum(r), (vec.length * (vec.length + 1)) / 2);
    }
  });

  test('handles string keys, Object.prototype names, and mixed number/string arrays cleanly', () => {
    assert.deepEqual(rank(['constructor']), [1]);
    assert.deepEqual(rank(['toString', 'constructor', 'a']), [3, 2, 1]);
    assert.deepEqual(rank(['b', 'a', 'b']), [2.5, 1, 2.5]);
    assert.deepEqual(rank(['__proto__', 'valueOf', '__proto__']), [1.5, 3, 1.5]);
    assert.deepEqual(rank([1, '1']), [1, 2]);
    assert.deepEqual(rank(['1', 1]), [2, 1]);
    assert.deepEqual(rank(['b', 2, 'a', 1]), [4, 2, 3, 1]);
  });
});

describe('quartiles', () => {
  test('matches 1.x [Q1, Q2, Q3] across general, small, singleton, and empty inputs', () => {
    assert.deepEqual(quartiles([1, 2, 3, 4, 5, 6]), [2, 3, 5]);
    assert.deepEqual(quartiles([6, 2, 5, 1, 4, 3]), [2, 3, 5]);
    assert.deepEqual(quartiles([1, 3, 5]), [1, 3, 3]);
    assert.deepEqual(quartiles([10, 20]), [10, 10, 20]);
    assert.deepEqual(quartiles([10]), [undefined, 10, 10]);
    assert.deepEqual(quartiles([]), [undefined, undefined, undefined]);

    const seq100 = Array.from({ length: 100 }, (_, i) => i + 1);
    assert.deepEqual(quartiles(seq100), [25, 50, 75]);

    const guardedEmpty = new Proxy([], {
      get(target, prop, receiver) {
        if (prop === '0' || prop === '-1') {
          throw new Error('quartiles([]) must not index empty arrays');
        }
        return Reflect.get(target, prop, receiver);
      },
    });
    assert.deepEqual(quartiles(guardedEmpty), [undefined, undefined, undefined]);
  });
});

describe('quantiles (REQ-024)', () => {
  test('computes SciPy-compatible quantiles with default and explicit alphap/betap', () => {
    const data = [1, 2, 3, 4, 5, 6];
    const probs = [0.25, 0.5, 0.75];

    assert.deepEqual(quantiles(data, probs), [1.9375, 3.5, 5.0625]);
    assertApproxDeepEqual(quantiles(data, probs, 0, 0), [1.75, 3.5, 5.25], TOL);
    assertApproxDeepEqual(quantiles(data, probs, 1, 1), [2.25, 3.5, 4.75], TOL);
    assertApproxDeepEqual(quantiles(data, probs, 0.5, 0.5), [2, 3.5, 5], TOL);

    const normalSample = [
      -2.57313203, 9.84802638, 6.13625057, 8.41780777, 1.06749265, 2.1530631, 4.46082094,
      8.26291053, -9.28064583, 0.13434825,
    ];
    assertApproxDeepEqual(
      quantiles(normalSample, [0.1, 0.3, 0.5, 0.8]),
      [-6.59764031, 0.55426323, 3.30694202, 8.35197644],
      1e-7
    );

    const gammaSample = [
      6.20504472, 7.18983495, 6.29331634, 7.72493799, 6.44628893, 7.73877221, 8.26542627,
      7.00870595, 6.72238426, 7.09363385, 6.60325838, 5.90180641, 5.79957376, 13.07687722,
      6.65942804, 6.75392592, 6.41813748, 7.97086739, 9.36773336,
    ];
    assertApproxDeepEqual(
      quantiles(gammaSample, [0.83, 0.1, 0.3, 0.5, 0.8], 0.4, 0.4),
      [8.06983917, 5.99884267, 6.47140404, 6.75392592, 7.91516455],
      1e-7
    );
  });

  test('returns empty array for empty quantilesArray, singleton value for length 1, and NaN for empty data', () => {
    assert.deepEqual(quantiles([1, 2, 3], []), []);
    assert.deepEqual(quantiles([], []), []);

    const emptyData = quantiles([], [0.5]);
    assert.equal(emptyData.length, 1);
    assert.equal(Number.isNaN(emptyData[0]), true);

    assert.deepEqual(quantiles([5], [0.5]), [5]);
    assert.deepEqual(quantiles([7], [0, 0.5, 1]), [7, 7, 7]);
    assert.equal(Object.is(quantiles([-0], [0.5])[0], -0), true);

    const nanProb = quantiles([7], [NaN]);
    assert.equal(nanProb.length, 1);
    assert.equal(Number.isNaN(nanProb[0]), true);
  });
});

describe('percentile (REQ-025 / ADR-004 / ADR-005)', () => {
  test('computes inclusive and exclusive percentiles including top-interval interpolation and clamps', () => {
    assertApproxEqual(percentile([1, 2, 3, 4], 0.3), 1.9, TOL);
    assertApproxEqual(percentile([1, 2, 3, 4], 0.3, true), 1.5, TOL);
    assertApproxEqual(percentile([1, 2, 3, 4], 0.75), 3.25, TOL);
    assertApproxEqual(percentile([1, 2, 3, 4], 0.9), 3.7, TOL);
    assertApproxEqual(percentile([10, 20], 0.9), 19, TOL);

    const five = [15, 20, 35, 40, 50];
    assertApproxEqual(percentile(five, 0, false), 15, TOL);
    assertApproxEqual(percentile(five, 0.1, false), 17, TOL);
    assertApproxEqual(percentile(five, 0.4, false), 29, TOL);
    assertApproxEqual(percentile(five, 1, false), 50, TOL);

    assert.equal(percentile(five, 0, true), 15);
    assert.equal(percentile(five, 0.1, true), 15);
    assertApproxEqual(percentile(five, 0.4, true), 26, TOL);
    assertApproxEqual(percentile(five, 0.8, true), 48, TOL);
    assert.equal(percentile(five, 1, true), 50);

    // Out-of-range k clamps cleanly to min/max.
    assert.equal(percentile(five, -0.5, false), 15);
    assert.equal(percentile(five, 1.5, false), 50);
    assert.equal(percentile(five, -0.5, true), 15);
    assert.equal(percentile(five, 1.5, true), 50);
  });

  test('handles empty, singleton, NaN k, exact-rank Infinity, and monotonicity', () => {
    assert.equal(percentile([], 0.5), undefined);
    assert.equal(percentile([], 0, true), undefined);
    assert.equal(percentile([], 1, true), undefined);
    assert.equal(percentile([5], 0), 5);
    assert.equal(percentile([5], 0.5), 5);
    assert.equal(percentile([5], 0, true), 5);
    assert.equal(percentile([5], 1, true), 5);
    assert.equal(Number.isNaN(percentile([1, 2, 3], NaN)), true);

    // Exact interior integer rank avoids 0 * Infinity -> NaN and preserves -0.
    assert.equal(percentile([1, 2, Infinity], 0.5), 2);
    assert.equal(Object.is(percentile([-1, -0, 1], 0.5), -0), true);

    const sample = [30, 10, 50, 20, 40];
    const ks = [0, 0.1, 0.25, 0.5, 0.75, 0.9, 1];
    for (const exclusive of [false, true]) {
      let prev = -Infinity;
      for (const k of ks) {
        const val = percentile(sample, k, exclusive);
        assert.equal(val >= prev, true, `monotonic at k=${k}, exclusive=${exclusive}`);
        prev = val;
      }
    }
  });
});

describe('percentileOfScore', () => {
  test('supports weak (default) and strict modes, extremes, ties, unsorted, and empty arrays', () => {
    const vec = [1, 2, 3, 4, 5, 6];
    assert.equal(percentileOfScore(vec, 3), 0.5);
    assertApproxEqual(percentileOfScore(vec, 5), 5 / 6, TOL);
    assertApproxEqual(percentileOfScore(vec, 5, 'strict'), 4 / 6, TOL);
    assert.equal(percentileOfScore(vec, -1), 0);
    assert.equal(percentileOfScore(vec, 6), 1);
    assertApproxEqual(percentileOfScore(vec, 6, 'strict'), 5 / 6, TOL);
    assert.equal(percentileOfScore(vec, 10, 'strict'), 1);

    const tied = [3, 2, 4, 1, 2];
    assert.equal(percentileOfScore(tied, 2), 0.6);
    assert.equal(percentileOfScore(tied, 2, 'weak'), 0.6);
    assert.equal(percentileOfScore(tied, 2, 'strict'), 0.2);

    assert.equal(Number.isNaN(percentileOfScore([], 3)), true);
    assert.equal(percentileOfScore(vec, NaN), 0);
  });
});

describe('histogram', () => {
  test('computes bin counts for default, explicit, fractional, empty, and constant arrays', () => {
    assert.deepEqual(histogram([1, 1, 2, 2, 3, 4, 5, 5, 6, 7, 8]), [4, 2, 3, 2]);
    assert.deepEqual(histogram([1, 1, 2, 2, 3, 4, 5, 5, 6, 7, 8], 0), [4, 2, 3, 2]);
    assert.deepEqual(histogram([100, 101, 102, 230, 304, 305, 400], 3), [3, 1, 3]);
    assert.deepEqual(
      histogram([1, 1, 2, 2, 3, 4, 5, 5, 6, 7, 8, 10], 10),
      [2, 2, 1, 1, 2, 1, 1, 1, 0, 1]
    );
    assert.deepEqual(histogram([0.1, 0.1, 0.3, 0.5], 3), [2, 1, 1]);
    assert.deepEqual(histogram([1, 2, 3], 1), [3]);
    assert.deepEqual(histogram([], 4), [0, 0, 0, 0]);
    assert.deepEqual(histogram([1, 2, 3], -2), []);

    // Constant array yields clean zero bins without 1.x's stray 'NaN' property.
    const constantBins = histogram([5, 5, 5], 3);
    assert.deepEqual(constantBins, [0, 0, 0]);
    assert.deepEqual(Object.keys(constantBins), ['0', '1', '2']);

    // Bin counts sum to input length on non-degenerate finite vectors.
    const sample = [100, 101, 102, 230, 304, 305, 400];
    for (const binCnt of [1, 2, 3, 4, 7]) {
      assert.equal(sum(histogram(sample, binCnt)), sample.length);
    }
  });
});

describe('input immutability across all 10 order-statistic functions', () => {
  test('never mutate frozen input arrays and return fresh output arrays', () => {
    const frozenData = Object.freeze([6, 2, 5, 1, 4, 3, 2]);
    const frozenProbs = Object.freeze([0.25, 0.5, 0.75]);

    assert.equal(median(frozenData), 3);
    assert.equal(meddev(frozenData), 1);
    assert.equal(mode(frozenData), 2);

    const uniq = unique(frozenData);
    assert.deepEqual(uniq, [6, 2, 5, 1, 4, 3]);
    assert.notEqual(uniq, frozenData);

    const ranks = rank(frozenData);
    assert.deepEqual(ranks, [7, 2.5, 6, 1, 5, 4, 2.5]);
    assert.notEqual(ranks, frozenData);

    const q = quartiles(frozenData);
    assert.deepEqual(q, [2, 3, 4]);

    const quants = quantiles(frozenData, frozenProbs);
    assert.equal(quants.length, 3);
    assert.notEqual(quants, frozenProbs);

    assertApproxEqual(percentile(frozenData, 0.5), 3, TOL);
    assertApproxEqual(percentileOfScore(frozenData, 3), 4 / 7, TOL);

    const hist = histogram(frozenData, 3);
    assert.equal(sum(hist), frozenData.length);

    assert.deepEqual(frozenData, [6, 2, 5, 1, 4, 3, 2]);
    assert.deepEqual(frozenProbs, [0.25, 0.5, 0.75]);
  });
});

describe('M02 v2-fixes vector specifications (evaluateV2Spec)', () => {
  test('all 9 M02 vector specs pass on order.ts and vector.ts while 1.x fails them', async () => {
    const m02Specs = vectorV2Specs.filter((spec) => spec.milestone === 'M02');
    assert.deepEqual(m02Specs.map((spec) => spec.id).sort(), EXPECTED_M02_V2_SPEC_IDS);

    for (const spec of m02Specs) {
      const orderResult = await evaluateV2Spec(spec, { isV2: true, api: orderModule });
      assert.equal(orderResult.outcome, 'pass', `order.ts failed ${spec.id}`);

      const barrelResult = await evaluateV2Spec(spec, { isV2: true, api: vectorModule });
      assert.equal(barrelResult.outcome, 'pass', `vector.ts failed ${spec.id}`);

      const legacyResult = await evaluateV2Spec(spec, { isV2: false, api: jStat });
      assert.equal(legacyResult.outcome, 'pass', `1.x contrast failed ${spec.id}`);
    }
  });
});

describe('differential oracle parity with 1.x dist/jstat.js', () => {
  test('all 10 order functions match 1.x dist/jstat.js on non-defect fixtures', () => {
    for (const fixture of PARITY_FIXTURES) {
      const label = JSON.stringify(fixture);
      assert.equal(Object.is(median(fixture), jStat.median(fixture)), true, `median(${label})`);
      assert.equal(Object.is(meddev(fixture), jStat.meddev(fixture)), true, `meddev(${label})`);
      assert.deepEqual(mode(fixture), jStat.mode(fixture), `mode(${label})`);
      assert.deepEqual(unique(fixture), jStat.unique(fixture), `unique(${label})`);
      assert.deepEqual(rank(fixture), jStat.rank(fixture), `rank(${label})`);
      assert.deepEqual(quartiles(fixture), jStat.quartiles(fixture), `quartiles(${label})`);
      if (fixture.length === 1) {
        const v2Quantiles = quantiles(fixture, [0.25, 0.5, 0.75]);
        const v1Quantiles = jStat.quantiles(fixture, [0.25, 0.5, 0.75]);
        assert.equal(v2Quantiles.length, 3, `quantiles(${label}) v2 length`);
        assert.equal(v1Quantiles.length, 3, `quantiles(${label}) v1 length`);
        for (let i = 0; i < 3; i += 1) {
          assert.equal(Object.is(v2Quantiles[i], fixture[0]), true, `quantiles(${label}) v2[${i}]`);
          assert.equal(Number.isNaN(v1Quantiles[i]), true, `quantiles(${label}) v1[${i}]`);
        }
      } else {
        assert.deepEqual(
          quantiles(fixture, [0.25, 0.5, 0.75]),
          jStat.quantiles(fixture, [0.25, 0.5, 0.75]),
          `quantiles(${label})`
        );
      }

      for (const score of [-5, 0, 2, 5, 100]) {
        for (const kind of ['weak', 'strict']) {
          assert.equal(
            Object.is(
              percentileOfScore(fixture, score, kind),
              jStat.percentileOfScore(fixture, score, kind)
            ),
            true,
            `percentileOfScore(${label}, ${score}, ${kind})`
          );
        }
      }
    }

    // Percentile parity on non-defect inputs (excluding 1.x exclusive-clamps & top-interval bug).
    const percentileCases = [
      [[], 0.5, false],
      [[5], 0.5, false],
      [[1, 2, 3, 4], 0, false],
      [[1, 2, 3, 4], 0.3, false],
      [[1, 2, 3, 4], 0.5, false],
      [[1, 2, 3, 4], 1, false],
      [[1, 2, 3, 4], 0.3, true],
      [[1, 2, 3, 4], 0.5, true],
      [[15, 20, 35, 40, 50], 0.1, false],
      [[15, 20, 35, 40, 50], 0.4, false],
      [[15, 20, 35, 40, 50], 0.4, true],
      [[15, 20, 35, 40, 50], 1, false],
    ];
    for (const [arr, k, exclusive] of percentileCases) {
      assert.equal(
        Object.is(percentile(arr, k, exclusive), jStat.percentile(arr, k, exclusive)),
        true,
        `percentile(${JSON.stringify(arr)}, ${k}, ${exclusive})`
      );
    }

    // Histogram parity on non-constant finite fixtures (1.x pollutes constant arrays with 'NaN' key).
    const histogramCases = [
      [[], 4],
      [[1, 2, 3], 4],
      [[1, 1, 2, 2, 3, 4, 5, 5, 6, 7, 8], undefined],
      [[100, 101, 102, 230, 304, 305, 400], 3],
      [[0.1, 0.1, 0.3, 0.5], 3],
      [[-5, -1, -10, 0, 7], 5],
    ];
    for (const [arr, binCnt] of histogramCases) {
      assert.deepEqual(
        histogram(arr, binCnt),
        jStat.histogram(arr, binCnt),
        `histogram(${JSON.stringify(arr)}, ${String(binCnt)})`
      );
    }
  });
});
