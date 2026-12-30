'use strict';

const assert = require('node:assert/strict');
const {
  assertApproxEqual,
  assertApproxDeepEqual,
  deferred,
} = require('../../helpers.js');
const { cloneMatrix, flattenMatrix, requireFunction } = require('../utils.js');

// Rectangular positive witness matrix chosen so every non-associative
// full-matrix statistic diverges on 1.x (row-then-reapply) vs v2 (flatten).
const FULL_MATRIX_WITNESS = [
  [1, 2, 2, 18],
  [1, 3, 10, 10],
  [1, 6, 6, 7],
];

// All 18 non-cumulative, argument-free full-matrix stats that fail on 1.x.
// Associative/invariant stats (sum, sumrow, product, min, max, unique, mean,
// geomean) give the same result either way and are covered ungated in T003.
const NON_ASSOCIATIVE_FULL_STATS = [
  'sumsqrd',
  'sumsqerr',
  'meansqerr',
  'median',
  'diff',
  'rank',
  'mode',
  'range',
  'variance',
  'deviation',
  'stdev',
  'meandev',
  'meddev',
  'coeffvar',
  'quartiles',
  'histogram',
  'skewness',
  'kurtosis',
];

function createFullMatrixParitySpec(stat) {
  return {
    id: `V2-VEC-FULL-PARITY-${stat.toUpperCase()}`,
    title: `jStat(m).${stat}(true) equals jStat.${stat}(flattened m) (ADR-003)`,
    area: 'vector',
    milestone: 'M05',
    requiresFacade: true,
    on1x: 'expect-failure',
    failsWith: 'assertion',
    run(api) {
      requireFunction(api, 'api');
      requireFunction(api[stat], `api.${stat}`);
      const mat = cloneMatrix(FULL_MATRIX_WITNESS);
      const flat = flattenMatrix(mat);
      const inst = api(mat);
      requireFunction(inst[stat], `api(...).${stat}`);

      const actual = inst[stat](true);
      const expected = api[stat](flat);
      assertApproxDeepEqual(actual, expected, 1e-12, `jStat(m).${stat}(true) vs jStat.${stat}(flat)`);
    },
  };
}

const staticVectorSpecs = [
  {
    id: 'V2-VEC-QUANTILES-EMPTY',
    title: 'quantiles([1, 2, 3], []) returns an empty array',
    area: 'vector',
    milestone: 'M02',
    requiresFacade: false,
    on1x: 'expect-failure',
    failsWith: 'assertion',
    run(api) {
      requireFunction(api && api.quantiles, 'api.quantiles');
      assert.deepEqual(api.quantiles([1, 2, 3], []), []);
    },
  },
  {
    id: 'V2-VEC-PERCENTILE-EXCL-ZERO',
    title: 'percentile([15, 20, 35, 40, 50], 0, true) clamps to minimum 15 (ADR-005)',
    area: 'vector',
    milestone: 'M02',
    requiresFacade: false,
    on1x: 'expect-failure',
    failsWith: 'assertion',
    run(api) {
      requireFunction(api && api.percentile, 'api.percentile');
      assert.equal(api.percentile([15, 20, 35, 40, 50], 0, true), 15);
    },
  },
  {
    id: 'V2-VEC-PERCENTILE-EXCL-LOW',
    title: 'percentile([15, 20, 35, 40, 50], 0.1, true) clamps to minimum 15 (ADR-005)',
    area: 'vector',
    milestone: 'M02',
    requiresFacade: false,
    on1x: 'expect-failure',
    failsWith: 'assertion',
    run(api) {
      requireFunction(api && api.percentile, 'api.percentile');
      assert.equal(api.percentile([15, 20, 35, 40, 50], 0.1, true), 15);
    },
  },
  {
    id: 'V2-VEC-PERCENTILE-EXCL-ONE',
    title: 'percentile([15, 20, 35, 40, 50], 1, true) clamps to maximum 50 (ADR-005)',
    area: 'vector',
    milestone: 'M02',
    requiresFacade: false,
    on1x: 'expect-failure',
    failsWith: 'assertion',
    run(api) {
      requireFunction(api && api.percentile, 'api.percentile');
      assert.equal(api.percentile([15, 20, 35, 40, 50], 1, true), 50);
    },
  },
  {
    id: 'V2-VEC-PERCENTILE-TOP-INCL',
    title: 'percentile([1, 2, 3, 4], 0.9) interpolates top interval to 3.7 (ADR-004)',
    area: 'vector',
    milestone: 'M02',
    requiresFacade: false,
    on1x: 'expect-failure',
    failsWith: 'assertion',
    run(api) {
      requireFunction(api && api.percentile, 'api.percentile');
      assertApproxEqual(api.percentile([1, 2, 3, 4], 0.9), 3.7, 1e-12);
    },
  },
  {
    id: 'V2-VEC-PERCENTILE-TOP-EXCL',
    title: 'percentile([15, 20, 35, 40, 50], 0.8, true) interpolates top interval to 48 (ADR-004)',
    area: 'vector',
    milestone: 'M02',
    requiresFacade: false,
    on1x: 'expect-failure',
    failsWith: 'assertion',
    run(api) {
      requireFunction(api && api.percentile, 'api.percentile');
      assertApproxEqual(api.percentile([15, 20, 35, 40, 50], 0.8, true), 48, 1e-12);
    },
  },
  {
    id: 'V2-VEC-UNIQUE-TYPE-COERCION',
    title: "unique([1, '1']) distinguishes number 1 from string '1'",
    area: 'vector',
    milestone: 'M02',
    requiresFacade: false,
    on1x: 'expect-failure',
    failsWith: 'assertion',
    run(api) {
      requireFunction(api && api.unique, 'api.unique');
      assert.deepEqual(api.unique([1, '1']), [1, '1']);
    },
  },
  {
    id: 'V2-VEC-UNIQUE-PROTO-KEY',
    title: "unique(['constructor', 'a']) preserves Object.prototype property names",
    area: 'vector',
    milestone: 'M02',
    requiresFacade: false,
    on1x: 'expect-failure',
    failsWith: 'assertion',
    run(api) {
      requireFunction(api && api.unique, 'api.unique');
      assert.deepEqual(api.unique(['constructor', 'a']), ['constructor', 'a']);
    },
  },
  {
    id: 'V2-VEC-RANK-PROTO-KEY',
    title: "rank(['constructor']) handles Object.prototype property names",
    area: 'vector',
    milestone: 'M02',
    requiresFacade: false,
    on1x: 'expect-failure',
    failsWith: 'assertion',
    run(api) {
      requireFunction(api && api.rank, 'api.rank');
      assert.deepEqual(api.rank(['constructor']), [1]);
    },
  },
];

const explicitFullMatrixSpecs = [
  {
    id: 'V2-VEC-FULL-SUMSQRD',
    title: 'jStat([[1, 2], [3, 4]]).sumsqrd(true) flattens to 30 (ADR-003)',
    area: 'vector',
    milestone: 'M05',
    requiresFacade: true,
    on1x: 'expect-failure',
    failsWith: 'assertion',
    run(api) {
      requireFunction(api, 'api');
      const inst = api([
        [1, 2],
        [3, 4],
      ]);
      requireFunction(inst.sumsqrd, 'api(...).sumsqrd');
      assertApproxEqual(inst.sumsqrd(true), 30, 1e-12);
    },
  },
  {
    id: 'V2-VEC-FULL-SUMSQRD-DEFERRED',
    title: 'deferred jStat([[1, 2], [3, 4]]).sumsqrd(true, cb) flattens to 30 (ADR-003)',
    area: 'vector',
    milestone: 'M05',
    requiresFacade: true,
    on1x: 'expect-failure',
    failsWith: 'assertion',
    async run(api) {
      requireFunction(api, 'api');
      const inst = api([
        [1, 2],
        [3, 4],
      ]);
      requireFunction(inst.sumsqrd, 'api(...).sumsqrd');
      let returned;
      const { value, context } = await deferred((cb) => {
        returned = inst.sumsqrd(true, cb);
      });
      assert.equal(returned, inst);
      assert.equal(context, inst);
      assertApproxEqual(value, 30, 1e-12);
    },
  },
  {
    id: 'V2-VEC-FULL-SUMSQERR',
    title: 'jStat([[1, 2], [3, 4]]).sumsqerr(true) flattens to 5 (ADR-003)',
    area: 'vector',
    milestone: 'M05',
    requiresFacade: true,
    on1x: 'expect-failure',
    failsWith: 'assertion',
    run(api) {
      requireFunction(api, 'api');
      const inst = api([
        [1, 2],
        [3, 4],
      ]);
      requireFunction(inst.sumsqerr, 'api(...).sumsqerr');
      assertApproxEqual(inst.sumsqerr(true), 5, 1e-12);
    },
  },
  {
    id: 'V2-VEC-FULL-VARIANCE',
    title: 'jStat([[1, 2], [3, 4]]).variance(true) flattens to 1.25 (ADR-003)',
    area: 'vector',
    milestone: 'M05',
    requiresFacade: true,
    on1x: 'expect-failure',
    failsWith: 'assertion',
    run(api) {
      requireFunction(api, 'api');
      const inst = api([
        [1, 2],
        [3, 4],
      ]);
      requireFunction(inst.variance, 'api(...).variance');
      assertApproxEqual(inst.variance(true), 1.25, 1e-12);
    },
  },
  {
    id: 'V2-VEC-FULL-RANGE',
    title: 'jStat([[1, 2], [3, 4]]).range(true) flattens to 3 (ADR-003)',
    area: 'vector',
    milestone: 'M05',
    requiresFacade: true,
    on1x: 'expect-failure',
    failsWith: 'assertion',
    run(api) {
      requireFunction(api, 'api');
      const inst = api([
        [1, 2],
        [3, 4],
      ]);
      requireFunction(inst.range, 'api(...).range');
      assertApproxEqual(inst.range(true), 3, 1e-12);
    },
  },
  {
    id: 'V2-VEC-FULL-MEANDEV',
    title: 'jStat([[1, 2], [3, 4]]).meandev(true) flattens to 1 (ADR-003)',
    area: 'vector',
    milestone: 'M05',
    requiresFacade: true,
    on1x: 'expect-failure',
    failsWith: 'assertion',
    run(api) {
      requireFunction(api, 'api');
      const inst = api([
        [1, 2],
        [3, 4],
      ]);
      requireFunction(inst.meandev, 'api(...).meandev');
      assertApproxEqual(inst.meandev(true), 1, 1e-12);
    },
  },
  {
    id: 'V2-VEC-FULL-MEDIAN',
    title: 'jStat([[1, 2, 9], [3, 4, 5]]).median(true) flattens to 3.5 (ADR-003)',
    area: 'vector',
    milestone: 'M05',
    requiresFacade: true,
    on1x: 'expect-failure',
    failsWith: 'assertion',
    run(api) {
      requireFunction(api, 'api');
      const inst = api([
        [1, 2, 9],
        [3, 4, 5],
      ]);
      requireFunction(inst.median, 'api(...).median');
      assertApproxEqual(inst.median(true), 3.5, 1e-12);
    },
  },
];

const tableFullMatrixSpecs = NON_ASSOCIATIVE_FULL_STATS.map(createFullMatrixParitySpec);

module.exports = [
  ...staticVectorSpecs,
  ...explicitFullMatrixSpecs,
  ...tableFullMatrixSpecs,
];
