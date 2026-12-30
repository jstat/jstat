import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { describe, test } from 'node:test';
import { sum } from '../../src/core/vector/aggregate.ts';
import * as dispersionModule from '../../src/core/vector/dispersion.ts';
import {
  coeffvar,
  deviation,
  kurtosis,
  meandev,
  pooledstdev,
  pooledvariance,
  range,
  skewness,
  stanMoment,
  stdev,
  variance,
} from '../../src/core/vector/dispersion.ts';

const require = createRequire(import.meta.url);
const jStat = require('../fixtures/jstat-1.9.6.js');
const { assertApproxEqual, assertApproxDeepEqual } = require('../helpers.js');

const TOL = 1e-12;

const EXPECTED_EXPORTS = [
  'coeffvar',
  'deviation',
  'kurtosis',
  'meandev',
  'pooledstdev',
  'pooledvariance',
  'range',
  'skewness',
  'stanMoment',
  'stdev',
  'variance',
];

// From normal distribution in R: > rnorm(12); skewness => -0.03270, kurtosis => -0.51156
const R_SAMPLE = [
  -0.28157961, -0.7557735, 0.61554139, 0.26864022, -0.42703435, -0.99927791, -0.07113527,
  -1.39327183, 0.34871138, 1.17909042, -0.22951562, 0.22341714,
];

const VECTOR_PARITY_FIXTURES = [
  [],
  [0],
  [5],
  [0, 0],
  [2, 2, 2],
  [0, 1],
  [-1, 1],
  [1, 2, 3, 4],
  [-1, -2, -3, -4],
  [1, 5, 2],
  [1, 2, 2, 3, 5],
  [1, 2, 4, 7, 11],
  [4, 5, 7, 22, 90, 1, 4, 5],
  R_SAMPLE,
  [NaN, 1, 2],
  [1, NaN, 2],
  [Infinity, Infinity],
  [-Infinity, Infinity],
];

const POOLED_PARITY_FIXTURES = [
  [],
  [[], []],
  [[1], [2]],
  [[], [1, 2]],
  [
    [1, 2],
    [3, 4],
  ],
  [
    [1, 2, 3],
    [10, 12, 14, 16],
    [5, 7],
  ],
  [
    [2, 4, 6, 8],
    [1, 3, 9],
  ],
  [R_SAMPLE, [1, 2, 4, 7, 11]],
  [
    [1, NaN],
    [2, 3],
  ],
];

describe('src/core/vector/dispersion.ts module surface', () => {
  test('exports exactly the 11 vector dispersion functions', () => {
    const exportedKeys = Object.keys(dispersionModule).sort();
    assert.deepEqual(exportedKeys, EXPECTED_EXPORTS);

    for (const key of exportedKeys) {
      assert.equal(typeof dispersionModule[key], 'function');
    }
  });
});

describe('range', () => {
  test('computes max - min across normal, empty, singleton, NaN, and infinity inputs', () => {
    assert.equal(Number.isNaN(range([])), true);
    assert.equal(range([5]), 0);
    assert.equal(range([1, 2, 3]), 2);
    assert.equal(range([-10, 5, 2]), 15);
    assert.equal(Number.isNaN(range([NaN, 1, 2])), true);
    assert.equal(range([1, NaN, 2]), 1);
    assert.equal(Number.isNaN(range([Infinity, Infinity])), true);
    assert.equal(range([-Infinity, Infinity]), Infinity);
  });
});

describe('variance and stdev', () => {
  test('support population and sample flags (boolean and numeric) and edge cases', () => {
    assert.equal(variance([1, 2, 3, 4]), 1.25);
    assert.equal(variance([1, 2, 3, 4], false), 1.25);
    assert.equal(variance([1, 2, 3, 4], 0), 1.25);
    assertApproxEqual(variance([1, 2, 3, 4], true), 5 / 3, TOL);
    assertApproxEqual(variance([1, 2, 3, 4], 1), 5 / 3, TOL);
    assertApproxEqual(variance([1, 2, 3, 4], 2), 5 / 3, TOL);
    assert.equal(variance([1, 2, 3, 4, 5], true), 2.5);
    assert.equal(variance([7, 7, 7]), 0);
    assert.equal(variance([7, 7, 7], true), 0);

    assert.equal(Number.isNaN(variance([])), true);
    assert.equal(Number.isNaN(variance([], false)), true);
    assert.equal(Object.is(variance([], true), -0), true);
    assert.equal(Object.is(variance([], 1), -0), true);
    assert.equal(variance([5]), 0);
    assert.equal(variance([5], 0), 0);
    assert.equal(Number.isNaN(variance([5], true)), true);
    assert.equal(Number.isNaN(variance([5], 1)), true);

    assertApproxEqual(stdev([1, 2, 3, 4]), Math.sqrt(1.25), TOL);
    assertApproxEqual(stdev([1, 2, 3, 4], false), Math.sqrt(1.25), TOL);
    assertApproxEqual(stdev([1, 2, 3, 4], 0), Math.sqrt(1.25), TOL);
    assertApproxEqual(stdev([1, 2, 3, 4], true), Math.sqrt(5 / 3), TOL);
    assertApproxEqual(stdev([1, 2, 3, 4], 1), Math.sqrt(5 / 3), TOL);
    assertApproxEqual(stdev([1, 2, 3, 4], 2), Math.sqrt(5 / 3), TOL);
    assertApproxEqual(stdev([1, 2, 3, 4, 5], true), Math.sqrt(2.5), TOL);

    assert.equal(Number.isNaN(stdev([])), true);
    assert.equal(Object.is(stdev([], true), -0), true);
    assert.equal(stdev([5]), 0);
    assert.equal(Number.isNaN(stdev([5], true)), true);

    const data = [1, 2, 4, 7, 11];
    assertApproxEqual(stdev(data) ** 2, variance(data), TOL);
    assertApproxEqual(stdev(data, true) ** 2, variance(data, true), TOL);
  });
});

describe('pooledvariance and pooledstdev', () => {
  test('compute pooled sample variance and stdev across equal, jagged, and boundary groups', () => {
    assert.equal(
      pooledvariance([
        [1, 2],
        [3, 4],
      ]),
      0.5
    );
    assert.equal(
      pooledvariance([
        [1, 2, 3],
        [10, 12, 14, 16],
        [5, 7],
      ]),
      4
    );
    assertApproxEqual(
      pooledstdev([
        [1, 2],
        [3, 4],
      ]),
      Math.sqrt(0.5),
      TOL
    );
    assert.equal(
      pooledstdev([
        [1, 2, 3],
        [10, 12, 14, 16],
        [5, 7],
      ]),
      2
    );

    // Weighted sample-variance identity across 2 and 3 groups
    const g1 = [2, 4, 6, 8];
    const g2 = [1, 3, 9];
    const g3 = [10, 15, 20, 25, 30];
    const expectedTwo =
      ((g1.length - 1) * variance(g1, true) + (g2.length - 1) * variance(g2, true)) /
      (g1.length + g2.length - 2);
    assertApproxEqual(pooledvariance([g1, g2]), expectedTwo, TOL);

    const expectedThree =
      ((g1.length - 1) * variance(g1, true) +
        (g2.length - 1) * variance(g2, true) +
        (g3.length - 1) * variance(g3, true)) /
      (g1.length + g2.length + g3.length - 3);
    assertApproxEqual(pooledvariance([g1, g2, g3]), expectedThree, TOL);
    assertApproxEqual(pooledstdev([g1, g2, g3]) ** 2, pooledvariance([g1, g2, g3]), TOL);

    assert.equal(Number.isNaN(pooledvariance([])), true);
    assert.equal(Number.isNaN(pooledstdev([])), true);
    assert.equal(Number.isNaN(pooledvariance([[1], [2]])), true);
    assert.equal(Number.isNaN(pooledstdev([[1], [2]])), true);
    assert.equal(pooledvariance([[], [1, 2]]), Infinity);
    assert.equal(pooledstdev([[], [1, 2]]), Infinity);
    assert.equal(Object.is(pooledvariance([[], []]), -0), true);
  });
});

describe('deviation, meandev, and coeffvar', () => {
  test('deviation returns mean-centered values summing to zero', () => {
    const empty = [];
    const emptyDev = deviation(empty);
    assert.deepEqual(emptyDev, []);
    assert.notEqual(emptyDev, empty);

    assert.deepEqual(deviation([5]), [0]);
    assert.deepEqual(deviation([1, 1, 1]), [0, 0, 0]);
    assertApproxDeepEqual(deviation([1, 5, 2]), [-5 / 3, 7 / 3, -2 / 3], TOL);

    const data = [1, 2, 4, 7, 11];
    assertApproxEqual(sum(deviation(data)), 0, TOL);
  });

  test('meandev computes mean absolute deviation and satisfies 0 <= meandev <= stdev', () => {
    assert.equal(Number.isNaN(meandev([])), true);
    assert.equal(meandev([5]), 0);
    assert.equal(meandev([7, 7, 7]), 0);
    assert.equal(meandev([1, 2, 3, 4]), 1);
    assert.equal(meandev([4, 5, 7, 22, 90, 1, 4, 5]), 19.375);

    for (const vec of [[1, 2, 3, 4], [1, 2, 4, 7, 11], R_SAMPLE]) {
      const md = meandev(vec);
      const sd = stdev(vec);
      assert.equal(md >= 0 && md <= sd + TOL, true);
    }
  });

  test('coeffvar computes population stdev / mean across positive, zero-mean, and negative vectors', () => {
    assert.equal(Number.isNaN(coeffvar([])), true);
    assertApproxEqual(coeffvar([1, 2, 3, 4]), 1 / Math.sqrt(5), TOL);
    assertApproxEqual(coeffvar([-1, -2, -3, -4]), -1 / Math.sqrt(5), TOL);
    assert.equal(coeffvar([-1, 1]), Infinity);
    assert.equal(Number.isNaN(coeffvar([0, 0])), true);
    assert.equal(coeffvar([5, 5, 5]), 0);
  });
});

describe('stanMoment, skewness, and kurtosis', () => {
  test('compute standardized central moments, skewness, and excess kurtosis accurately', () => {
    assert.equal(Number.isNaN(stanMoment([], 0)), true);
    assert.equal(Number.isNaN(stanMoment([], 3)), true);
    assert.equal(Number.isNaN(skewness([])), true);
    assert.equal(Number.isNaN(kurtosis([])), true);

    // Constant vector: sigma === 0 -> Math.pow(NaN, 0) === 1, n !== 0 -> NaN
    assert.equal(stanMoment([2, 2, 2], 0), 1);
    assert.equal(Number.isNaN(stanMoment([2, 2, 2], 1)), true);
    assert.equal(Number.isNaN(stanMoment([2, 2, 2], 2)), true);
    assert.equal(Number.isNaN(skewness([2, 2, 2])), true);
    assert.equal(Number.isNaN(kurtosis([2, 2, 2])), true);
    assert.equal(Number.isNaN(skewness([5])), true);
    assert.equal(Number.isNaN(kurtosis([5])), true);

    // Symmetric vector [1, 2, 3, 4]
    const sym = [1, 2, 3, 4];
    assertApproxEqual(stanMoment(sym, 0), 1, TOL);
    assertApproxEqual(stanMoment(sym, 1), 0, TOL);
    assertApproxEqual(stanMoment(sym, 2), 1, TOL);
    assertApproxEqual(stanMoment(sym, 3), 0, TOL);
    assertApproxEqual(stanMoment(sym, 4), 1.64, TOL);
    assertApproxEqual(skewness(sym), 0, TOL);
    assertApproxEqual(kurtosis(sym), -1.36, TOL);

    // Exact theoretical lower bound for excess kurtosis on two-point distribution
    assertApproxEqual(kurtosis([0, 1]), -2, TOL);

    // Skewed fixture and sign reversal under negation
    const skewed = [1, 2, 2, 3, 5];
    assertApproxEqual(stanMoment(skewed, 1), 0, TOL);
    assertApproxEqual(stanMoment(skewed, 2), 1, TOL);
    assertApproxEqual(stanMoment(skewed, 3), skewness(skewed), TOL);
    assertApproxEqual(stanMoment(skewed, 4), kurtosis(skewed) + 3, TOL);
    assertApproxEqual(skewness(skewed), 0.7500308204401284, TOL);
    assertApproxEqual(skewness(skewed.map((x) => -x)), -0.7500308204401284, TOL);
    assertApproxEqual(kurtosis(skewed), -0.6361058601134237, TOL);

    // R normal sample reference values
    assertApproxEqual(skewness(R_SAMPLE), -0.0327, 1e-5);
    assertApproxEqual(kurtosis(R_SAMPLE), -0.51156, 1e-5);
  });
});

describe('mathematical shift and scale invariants', () => {
  test('all dispersion statistics obey shift invariance', () => {
    const data = [1, 2, 4, 7, 11];
    const baseRange = range(data);
    const basePopVar = variance(data);
    const baseSampVar = variance(data, true);
    const basePopStd = stdev(data);
    const baseSampStd = stdev(data, true);
    const baseDev = deviation(data);
    const baseMd = meandev(data);
    const baseSkew = skewness(data);
    const baseKurt = kurtosis(data);
    const baseMoments = [1, 2, 3, 4].map((n) => stanMoment(data, n));

    for (const shift of [10, -5, 1000]) {
      const shifted = data.map((x) => x + shift);
      assertApproxEqual(range(shifted), baseRange, TOL);
      assertApproxEqual(variance(shifted), basePopVar, TOL);
      assertApproxEqual(variance(shifted, true), baseSampVar, TOL);
      assertApproxEqual(stdev(shifted), basePopStd, TOL);
      assertApproxEqual(stdev(shifted, true), baseSampStd, TOL);
      assertApproxDeepEqual(deviation(shifted), baseDev, TOL);
      assertApproxEqual(meandev(shifted), baseMd, TOL);
      assertApproxEqual(skewness(shifted), baseSkew, TOL);
      assertApproxEqual(kurtosis(shifted), baseKurt, TOL);
      for (let i = 0; i < baseMoments.length; i += 1) {
        assertApproxEqual(stanMoment(shifted, i + 1), baseMoments[i], TOL);
      }
    }

    // Per-group shift invariance for pooled statistics
    const g1 = [2, 4, 6, 8];
    const g2 = [1, 3, 9];
    const shiftedGroups = [g1.map((x) => x + 10), g2.map((x) => x - 7)];
    assertApproxEqual(pooledvariance(shiftedGroups), pooledvariance([g1, g2]), TOL);
    assertApproxEqual(pooledstdev(shiftedGroups), pooledstdev([g1, g2]), TOL);
  });

  test('all dispersion statistics obey scale homogeneity and sign rules', () => {
    const data = [1, 2, 4, 7, 11];
    const baseRange = range(data);
    const basePopVar = variance(data);
    const baseSampVar = variance(data, true);
    const basePopStd = stdev(data);
    const baseSampStd = stdev(data, true);
    const baseDev = deviation(data);
    const baseMd = meandev(data);
    const baseCv = coeffvar(data);
    const baseSkew = skewness(data);
    const baseKurt = kurtosis(data);
    const baseMoments = [1, 2, 3, 4].map((n) => stanMoment(data, n));

    const g1 = [2, 4, 6, 8];
    const g2 = [1, 3, 9];
    const basePoolVar = pooledvariance([g1, g2]);
    const basePoolStd = pooledstdev([g1, g2]);

    for (const k of [3, 0.5, -2]) {
      const scaled = data.map((x) => x * k);
      const absK = Math.abs(k);
      const signK = k > 0 ? 1 : -1;

      assertApproxEqual(range(scaled), absK * baseRange, TOL);
      assertApproxEqual(variance(scaled), k * k * basePopVar, TOL);
      assertApproxEqual(variance(scaled, true), k * k * baseSampVar, TOL);
      assertApproxEqual(stdev(scaled), absK * basePopStd, TOL);
      assertApproxEqual(stdev(scaled, true), absK * baseSampStd, TOL);
      assertApproxDeepEqual(
        deviation(scaled),
        baseDev.map((d) => d * k),
        TOL
      );
      assertApproxEqual(meandev(scaled), absK * baseMd, TOL);
      assertApproxEqual(coeffvar(scaled), signK * baseCv, TOL);
      assertApproxEqual(skewness(scaled), signK * baseSkew, TOL);
      assertApproxEqual(kurtosis(scaled), baseKurt, TOL);

      for (let i = 0; i < baseMoments.length; i += 1) {
        const order = i + 1;
        const paritySign = k < 0 && order % 2 === 1 ? -1 : 1;
        assertApproxEqual(stanMoment(scaled, order), paritySign * baseMoments[i], TOL);
      }

      const scaledGroups = [g1.map((x) => x * k), g2.map((x) => x * k)];
      assertApproxEqual(pooledvariance(scaledGroups), k * k * basePoolVar, TOL);
      assertApproxEqual(pooledstdev(scaledGroups), absK * basePoolStd, TOL);
    }
  });
});

describe('input immutability across all 11 dispersion functions', () => {
  test('never mutate deeply frozen vectors or group matrices and return fresh deviation array', () => {
    const frozenVec = Object.freeze([1, 2, 4, 7, 11]);
    const frozenGroups = Object.freeze([
      Object.freeze([1, 2, 3]),
      Object.freeze([10, 12, 14, 16]),
      Object.freeze([5, 7]),
    ]);

    assert.equal(range(frozenVec), 10);
    assert.equal(variance(frozenVec), 13.2);
    assert.equal(variance(frozenVec, true), 16.5);
    assertApproxEqual(stdev(frozenVec), Math.sqrt(13.2), TOL);
    assertApproxEqual(stdev(frozenVec, true), Math.sqrt(16.5), TOL);
    assert.equal(pooledvariance(frozenGroups), 4);
    assert.equal(pooledstdev(frozenGroups), 2);
    assert.equal(meandev(frozenVec), 3.2);
    assertApproxEqual(coeffvar(frozenVec), Math.sqrt(13.2) / 5, TOL);
    assertApproxEqual(stanMoment(frozenVec, 2), 1, TOL);
    assert.equal(Number.isFinite(skewness(frozenVec)), true);
    assert.equal(Number.isFinite(kurtosis(frozenVec)), true);

    const dev = deviation(frozenVec);
    assert.deepEqual(dev, [-4, -3, -1, 2, 6]);
    assert.notEqual(dev, frozenVec);
    dev[0] = 999;

    assert.deepEqual(frozenVec, [1, 2, 4, 7, 11]);
    assert.deepEqual(frozenGroups, [
      [1, 2, 3],
      [10, 12, 14, 16],
      [5, 7],
    ]);
  });
});

describe('differential oracle parity with 1.x dist/jstat.js', () => {
  test('all 11 dispersion functions match 1.x dist/jstat.js bit-for-bit across fixtures', () => {
    const unaryScalars = [
      ['range', range, jStat.range],
      ['meandev', meandev, jStat.meandev],
      ['coeffvar', coeffvar, jStat.coeffvar],
      ['skewness', skewness, jStat.skewness],
      ['kurtosis', kurtosis, jStat.kurtosis],
    ];

    for (const fixture of VECTOR_PARITY_FIXTURES) {
      const label = JSON.stringify(fixture);

      for (const [name, coreFn, legacyFn] of unaryScalars) {
        assert.equal(Object.is(coreFn(fixture), legacyFn(fixture)), true, `${name}(${label})`);
      }

      assert.deepEqual(deviation(fixture), jStat.deviation(fixture), `deviation(${label})`);

      for (const flag of [undefined, false, true, 0, 1, 2]) {
        assert.equal(
          Object.is(variance(fixture, flag), jStat.variance(fixture, flag)),
          true,
          `variance(${label}, ${String(flag)})`
        );
        assert.equal(
          Object.is(stdev(fixture, flag), jStat.stdev(fixture, flag)),
          true,
          `stdev(${label}, ${String(flag)})`
        );
      }

      for (const order of [0, 1, 2, 3, 4]) {
        assert.equal(
          Object.is(stanMoment(fixture, order), jStat.stanMoment(fixture, order)),
          true,
          `stanMoment(${label}, ${order})`
        );
      }
    }

    for (const groups of POOLED_PARITY_FIXTURES) {
      const label = JSON.stringify(groups);
      assert.equal(
        Object.is(pooledvariance(groups), jStat.pooledvariance(groups)),
        true,
        `pooledvariance(${label})`
      );
      assert.equal(
        Object.is(pooledstdev(groups), jStat.pooledstdev(groups)),
        true,
        `pooledstdev(${label})`
      );
    }
  });
});
