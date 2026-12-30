import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import * as coreVector from '../../../src/core/vector.ts';
import { createBaseJStat } from '../../../src/facade/jstat.ts';
import { attachVectorMethods } from '../../../src/facade/vector-methods.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..', '..', '..');
const require = createRequire(import.meta.url);
const { assertApproxDeepEqual, assertApproxEqual, deferred } = require('../../helpers.js');
const { evaluateV2Spec } = require('../../helpers-gate.js');
const apiSurfaceData = require('../../compat/api-surface-data.js');
const vectorExpectations = require('../../v2-fixes/expectations/vector.js');
const { cloneMatrix, flattenMatrix } = require('../../v2-fixes/utils.js');

const TOL = 1e-12;

const EXPECTED_VECTOR_STATICS = [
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

const STATIC_ONLY_VECTOR_KEYS = [
  'corrcoeff',
  'covariance',
  'percentile',
  'pooledstdev',
  'pooledvariance',
  'spearmancoeff',
  'stanMoment',
];

const CUMULATIVE_PROTO_KEYS = ['cumprod', 'cumsum'];

const ARG_FREE_PROTO_KEYS = [
  'coeffvar',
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
  'product',
  'quartiles',
  'range',
  'rank',
  'skewness',
  'stdev',
  'sum',
  'sumrow',
  'sumsqerr',
  'sumsqrd',
  'unique',
  'variance',
];

const ARG_TAKING_PROTO_KEYS = ['percentileOfScore', 'quantiles'];

const EXPECTED_VECTOR_PROTOTYPE_KEYS = [
  ...CUMULATIVE_PROTO_KEYS,
  ...ARG_FREE_PROTO_KEYS,
  ...ARG_TAKING_PROTO_KEYS,
].sort();

const RECT_WITNESS = [
  [1, 2, 2, 18],
  [1, 3, 10, 10],
  [1, 6, 6, 7],
];

const SINGLE_COL_MATRIX = [[1], [2], [3]];

function createVectorJStat() {
  return attachVectorMethods(createBaseJStat());
}

function transposePlain(matrix) {
  const cols = matrix[0].length;
  const out = [];
  for (let c = 0; c < cols; c += 1) {
    const col = [];
    for (let r = 0; r < matrix.length; r += 1) {
      col.push(matrix[r][c]);
    }
    out.push(col);
  }
  return out;
}

describe('attachVectorMethods surface, wiring, and Wave 2 isolation', () => {
  test('attaches exact 37 vector statics and exact 30 vector prototype wrappers with core identity', () => {
    const base = createBaseJStat();
    const baseStaticKeys = new Set(Object.keys(base));
    const baseProtoKeys = new Set(Object.keys(base.prototype));

    const returned = attachVectorMethods(base);
    assert.strictEqual(returned, base);

    const addedStatics = Object.keys(base)
      .filter((key) => !baseStaticKeys.has(key))
      .sort();
    const addedProto = Object.keys(base.prototype)
      .filter((key) => !baseProtoKeys.has(key))
      .sort();

    assert.strictEqual(addedStatics.length, 37);
    assert.deepEqual(addedStatics, EXPECTED_VECTOR_STATICS);
    assert.strictEqual(addedProto.length, 30);
    assert.deepEqual(addedProto, EXPECTED_VECTOR_PROTOTYPE_KEYS);

    // Every static delegates directly to src/core/vector.ts.
    for (const key of EXPECTED_VECTOR_STATICS) {
      assert.strictEqual(base[key], coreVector[key], `jStat.${key} must match src/core/vector.ts`);
      assert.strictEqual(apiSurfaceData.EXPECTED_STATIC_KEYS.includes(key), true);
    }

    // Every prototype method is visible on both prototype and fn, and in the locked surface.
    for (const key of EXPECTED_VECTOR_PROTOTYPE_KEYS) {
      assert.strictEqual(typeof base.prototype[key], 'function');
      assert.strictEqual(base.fn[key], base.prototype[key]);
      assert.strictEqual(apiSurfaceData.EXPECTED_PROTOTYPE_KEYS_V1.includes(key), true);
      assert.strictEqual(apiSurfaceData.EXPECTED_PROTOTYPE_KEYS_V2.includes(key), true);
    }

    // Static-only vector methods must not leak onto jStat.prototype.
    for (const key of STATIC_ONLY_VECTOR_KEYS) {
      assert.strictEqual(key in base.prototype, false, `${key} must remain static-only`);
    }
  });

  test('operates independently without T003 this.transpose and isolates separate factories', () => {
    const first = createVectorJStat();
    const second = createVectorJStat();

    assert.notStrictEqual(first.prototype, second.prototype);
    assert.notStrictEqual(first.prototype.sum, second.prototype.sum);

    const inst = first([
      [1, 2],
      [3, 4],
    ]);
    assert.strictEqual(inst.transpose, undefined);
    assert.deepEqual(inst.sum(), [4, 6]);
    assert.deepEqual(inst.cumsum(), [
      [1, 4],
      [2, 6],
    ]);
    assert.deepEqual(inst.quantiles([0.5]), [[2], [3]]);
    assert.deepEqual(inst.percentileOfScore(2), [0.5, 0.5]);
  });
});

describe('37 static vector methods delegation', () => {
  test('delegates aggregate, dispersion, order, and association statics accurately', () => {
    const jStat = createVectorJStat();

    assert.strictEqual(jStat.sum([1, 2, 3, 4]), 10);
    assert.strictEqual(jStat.sumsqrd([1, 2, 3]), 14);
    assert.strictEqual(jStat.sumsqerr([1, 2, 3, 4]), 5);
    assert.strictEqual(jStat.sumrow([1, 2, 3]), 6);
    assert.strictEqual(jStat.product([2, 3, 4]), 24);
    assert.strictEqual(jStat.min([3, 1, 2]), 1);
    assert.strictEqual(jStat.max([3, 1, 2]), 3);
    assert.deepEqual(jStat.unique([1, '1', 1, 'constructor']), [1, '1', 'constructor']);
    assert.strictEqual(jStat.mean([1, 2, 3, 4]), 2.5);
    assert.strictEqual(jStat.meansqerr([1, 2, 3, 4]), 1.25);
    assertApproxEqual(jStat.geomean([1, 2, 4]), 2, TOL);
    assert.strictEqual(jStat.median([4, 1, 3, 2]), 2.5);
    assert.deepEqual(jStat.cumsum([1, 2, 3]), [1, 3, 6]);
    assert.deepEqual(jStat.cumprod([1, 2, 3]), [1, 2, 6]);
    assert.deepEqual(jStat.diff([1, 4, 9]), [3, 5]);
    assert.deepEqual(jStat.rank([5, 5, 2]), [2.5, 2.5, 1]);
    assert.deepEqual(jStat.mode([4, 2, 3, 2, 3, 1]), [2, 3]);
    assert.strictEqual(jStat.range([1, 5, 9]), 8);
    assert.strictEqual(jStat.variance([1, 2, 3, 4]), 1.25);
    assert.strictEqual(jStat.variance([1, 2, 3, 4, 5], true), 2.5);
    assert.strictEqual(
      jStat.pooledvariance([
        [1, 2],
        [3, 4],
      ]),
      0.5
    );
    assert.deepEqual(jStat.deviation([1, 2, 3]), [-1, 0, 1]);
    assertApproxEqual(jStat.stdev([1, 2, 3, 4]), Math.sqrt(1.25), TOL);
    assertApproxEqual(jStat.stdev([1, 2, 3, 4, 5], true), Math.sqrt(2.5), TOL);
    assertApproxEqual(
      jStat.pooledstdev([
        [1, 2],
        [3, 4],
      ]),
      Math.sqrt(0.5),
      TOL
    );
    assert.strictEqual(jStat.meandev([1, 2, 3, 4]), 1);
    assert.strictEqual(jStat.meddev([1, 2, 3, 4]), 1);
    assertApproxEqual(jStat.coeffvar([1, 2, 3, 4]), Math.sqrt(1.25) / 2.5, TOL);
    assert.deepEqual(jStat.quartiles([1, 2, 3, 4, 5, 6]), [2, 3, 5]);
    assert.deepEqual(jStat.quantiles([1, 2, 3, 4, 5, 6], [0.25, 0.5, 0.75]), [1.9375, 3.5, 5.0625]);
    assert.deepEqual(jStat.quantiles([1, 2, 3], []), []);
    assertApproxEqual(jStat.percentile([1, 2, 3, 4], 0.9), 3.7, TOL);
    assert.strictEqual(jStat.percentile([15, 20, 35, 40, 50], 0, true), 15);
    assert.strictEqual(jStat.percentileOfScore([1, 2, 3, 4, 5, 6], 3), 0.5);
    assert.deepEqual(jStat.histogram([1, 1, 2, 2, 3, 4, 5, 5, 6, 7, 8]), [4, 2, 3, 2]);
    assertApproxEqual(jStat.covariance([1, 2, 3, 4], [4, 5, 6, 7]), 5 / 3, TOL);
    assertApproxEqual(jStat.corrcoeff([1, 2, 3, 4], [4, 5, 6, 7]), 1, TOL);
    assertApproxEqual(jStat.spearmancoeff([1, 2, 3, 4], [5, 6, 9, 7]), 0.8, TOL);
    assertApproxEqual(jStat.stanMoment([1, 2, 3, 4], 2), 1, TOL);
    assertApproxEqual(jStat.skewness([1, 2, 3, 4]), 0, TOL);
    assertApproxEqual(jStat.kurtosis([1, 2, 3, 4]), -1.36, TOL);
  });
});

describe('cumulative prototype wrappers (cumsum, cumprod)', () => {
  test('supports 1D vectors, column-wise matrices, row-wise fullbool=true, 3x1 matrices, jagged rows, and deferred callbacks', async () => {
    const jStat = createVectorJStat();

    // 1D vector sync & fullbool ignored on vectors
    assert.deepEqual(jStat([1, 2, 3]).cumsum(), [1, 3, 6]);
    assert.deepEqual(jStat([1, 2, 3]).cumsum(true), [1, 3, 6]);
    assert.deepEqual(jStat([1, 2, 3]).cumprod(), [1, 2, 6]);
    assert.deepEqual(jStat([1, 2, 3]).cumprod(true), [1, 2, 6]);

    // Multi-column matrix column-wise (default & false) vs row-wise (true)
    const mat = [
      [1, 2],
      [3, 4],
    ];
    assert.deepEqual(jStat(mat).cumsum(), [
      [1, 4],
      [2, 6],
    ]);
    assert.deepEqual(jStat(mat).cumsum(false), [
      [1, 4],
      [2, 6],
    ]);
    assert.deepEqual(jStat(mat).cumsum(true), [
      [1, 3],
      [3, 7],
    ]);
    assert.deepEqual(jStat(mat).cumprod(), [
      [1, 3],
      [2, 8],
    ]);
    assert.deepEqual(jStat(mat).cumprod(false), [
      [1, 3],
      [2, 8],
    ]);
    assert.deepEqual(jStat(mat).cumprod(true), [
      [1, 2],
      [3, 12],
    ]);

    // Single-column 3x1 matrix preserves 1-column matrix shape on transpose
    assert.deepEqual(jStat(SINGLE_COL_MATRIX).cumsum(), [[1, 3, 6]]);
    assert.deepEqual(jStat(SINGLE_COL_MATRIX).cumsum(true), [[1], [2], [3]]);
    assert.deepEqual(jStat(SINGLE_COL_MATRIX).cumprod(), [[1, 2, 6]]);
    assert.deepEqual(jStat(SINGLE_COL_MATRIX).cumprod(true), [[1], [2], [3]]);

    // Jagged matrix row-wise fullbool=true
    assert.deepEqual(
      jStat([
        [1, 2],
        [3, 4, 5],
      ]).cumsum(true),
      [
        [1, 3],
        [3, 7, 12],
      ]
    );
    assert.deepEqual(
      jStat([
        [1, 2],
        [3, 4, 5],
      ]).cumprod(true),
      [
        [1, 2],
        [3, 12, 60],
      ]
    );

    // Deferred callbacks (vector, matrix cols, matrix rows)
    for (const [stat, vecExp, colExp, rowExp] of [
      [
        'cumsum',
        [1, 3, 6],
        [
          [1, 4],
          [2, 6],
        ],
        [
          [1, 3],
          [3, 7],
        ],
      ],
      [
        'cumprod',
        [1, 2, 6],
        [
          [1, 3],
          [2, 8],
        ],
        [
          [1, 2],
          [3, 12],
        ],
      ],
    ]) {
      const vecInst = jStat([1, 2, 3]);
      let retVec;
      const vecRes = await deferred((cb) => {
        retVec = vecInst[stat](cb);
      });
      assert.strictEqual(retVec, vecInst);
      assert.strictEqual(vecRes.context, vecInst);
      assert.deepEqual(vecRes.value, vecExp);

      const matInst = jStat(cloneMatrix(mat));
      let retCols;
      const colRes = await deferred((cb) => {
        retCols = matInst[stat](cb);
      });
      assert.strictEqual(retCols, matInst);
      assert.strictEqual(colRes.context, matInst);
      assert.deepEqual(colRes.value, colExp);

      let retRows;
      const rowRes = await deferred((cb) => {
        retRows = matInst[stat](true, cb);
      });
      assert.strictEqual(retRows, matInst);
      assert.strictEqual(rowRes.context, matInst);
      assert.deepEqual(rowRes.value, rowExp);
    }
  });
});

describe('26 argument-free prototype wrappers (vector, column/row matrix, 3x1 matrix, full flattening, callbacks)', () => {
  test('all 26 wrappers match core stats across 1D vectors, matrices, 3x1 columns, full-matrix flattening, and callbacks', async () => {
    const jStat = createVectorJStat();
    const vecData = [1, 2, 2, 4, 7, 10];
    const flatWitness = flattenMatrix(RECT_WITNESS);
    const witnessCols = transposePlain(RECT_WITNESS);
    const jaggedMat = [
      [1, 2],
      [3, 4, 5],
    ];
    const flatJagged = flattenMatrix(jaggedMat);

    for (const stat of ARG_FREE_PROTO_KEYS) {
      // 1D vector sync & deferred
      const vecInst = jStat(vecData.slice());
      const expectedVec = jStat[stat](vecData);
      assertApproxDeepEqual(vecInst[stat](), expectedVec, TOL, `vector ${stat}()`);

      let retVec;
      const cbVec = await deferred((cb) => {
        retVec = vecInst[stat](cb);
      });
      assert.strictEqual(retVec, vecInst, `vector ${stat}(cb) return`);
      assert.strictEqual(cbVec.context, vecInst, `vector ${stat}(cb) this`);
      assertApproxDeepEqual(cbVec.value, expectedVec, TOL, `vector ${stat}(cb)`);

      // Rectangular matrix axis dispatch (row-wise for sumrow, column-wise for all others)
      const matCopy = cloneMatrix(RECT_WITNESS);
      const matInst = jStat(matCopy);
      const expectedAxis =
        stat === 'sumrow'
          ? RECT_WITNESS.map((row) => jStat.sumrow(row))
          : witnessCols.map((col) => jStat[stat](col));

      assertApproxDeepEqual(matInst[stat](), expectedAxis, TOL, `matrix ${stat}()`);
      assertApproxDeepEqual(matInst[stat](false), expectedAxis, TOL, `matrix ${stat}(false)`);
      assert.deepEqual(matCopy, RECT_WITNESS, `matrix ${stat}() must not mutate rows`);

      let retAxis;
      const cbAxis = await deferred((cb) => {
        retAxis = matInst[stat](cb);
      });
      assert.strictEqual(retAxis, matInst);
      assert.strictEqual(cbAxis.context, matInst);
      assertApproxDeepEqual(cbAxis.value, expectedAxis, TOL, `matrix ${stat}(cb)`);

      // Single-column 3x1 matrix column dispatch (row-wise for sumrow, single transposed column for others)
      const colInst = jStat(cloneMatrix(SINGLE_COL_MATRIX));
      const expectedSingleCol = stat === 'sumrow' ? [1, 2, 3] : [jStat[stat]([1, 2, 3])];
      assertApproxDeepEqual(colInst[stat](), expectedSingleCol, TOL, `3x1 ${stat}()`);

      // Full-matrix flattening (ADR-003): sync & deferred
      const expectedFull = jStat[stat](flatWitness);
      assertApproxDeepEqual(matInst[stat](true), expectedFull, TOL, `matrix ${stat}(true)`);

      let retFull;
      const cbFull = await deferred((cb) => {
        retFull = matInst[stat](true, cb);
      });
      assert.strictEqual(retFull, matInst);
      assert.strictEqual(cbFull.context, matInst);
      assertApproxDeepEqual(cbFull.value, expectedFull, TOL, `matrix ${stat}(true, cb)`);

      // Jagged matrix full flattening
      const jaggedInst = jStat(cloneMatrix(jaggedMat));
      assertApproxDeepEqual(
        jaggedInst[stat](true),
        jStat[stat](flatJagged),
        TOL,
        `jagged ${stat}(true)`
      );
    }
  });

  test('variance and stdev forward sample flags on 1D vectors while computing population stats on matrices', async () => {
    const jStat = createVectorJStat();

    // 1D vector sample & population flags
    assert.strictEqual(jStat([1, 2, 3, 4]).variance(), 1.25);
    assert.strictEqual(jStat([1, 2, 3, 4]).variance(false), 1.25);
    assert.strictEqual(jStat([1, 2, 3, 4, 5]).variance(true), 2.5);
    assert.strictEqual(jStat([1, 2, 3, 4, 5]).variance(1), 2.5);
    assert.strictEqual(jStat([1, 2, 3, 4, 5]).variance(0), 2);

    assertApproxEqual(jStat([1, 2, 3, 4]).stdev(), Math.sqrt(1.25), TOL);
    assertApproxEqual(jStat([1, 2, 3, 4]).stdev(false), Math.sqrt(1.25), TOL);
    assertApproxEqual(jStat([1, 2, 3, 4, 5]).stdev(true), Math.sqrt(2.5), TOL);
    assertApproxEqual(jStat([1, 2, 3, 4, 5]).stdev(1), Math.sqrt(2.5), TOL);
    assertApproxEqual(jStat([1, 2, 3, 4, 5]).stdev(0), Math.sqrt(2), TOL);

    // 1D vector deferred with sample flags
    const vecInst = jStat([1, 2, 3, 4, 5]);
    const varTrueCb = await deferred((cb) => vecInst.variance(true, cb));
    assert.strictEqual(varTrueCb.context, vecInst);
    assert.strictEqual(varTrueCb.value, 2.5);

    const varNumCb = await deferred((cb) => vecInst.variance(1, cb));
    assert.strictEqual(varNumCb.context, vecInst);
    assert.strictEqual(varNumCb.value, 2.5);

    const stdevTrueCb = await deferred((cb) => vecInst.stdev(true, cb));
    assert.strictEqual(stdevTrueCb.context, vecInst);
    assertApproxEqual(stdevTrueCb.value, Math.sqrt(2.5), TOL);

    // Matrix population behavior for default, false, numeric 1, and fullbool=true
    const mat = [
      [1, 2],
      [3, 4],
    ];
    assert.deepEqual(jStat(mat).variance(), [1, 1]);
    assert.deepEqual(jStat(mat).variance(false), [1, 1]);
    assert.deepEqual(jStat(mat).variance(1), [1, 1]);
    assert.strictEqual(jStat(mat).variance(true), 1.25);

    assert.deepEqual(jStat(mat).stdev(), [1, 1]);
    assert.deepEqual(jStat(mat).stdev(false), [1, 1]);
    assert.deepEqual(jStat(mat).stdev(1), [1, 1]);
    assertApproxEqual(jStat(mat).stdev(true), Math.sqrt(1.25), TOL);
  });

  test('histogram preserves 1.x vector binCnt and histogram(true)=[n] while using default 4 bins on flattened matrices', async () => {
    const jStat = createVectorJStat();

    // 1D vector default, false, explicit binCnt, 0, and 1.x true -> 1 bin
    assert.deepEqual(jStat([1, 2, 3, 4]).histogram(), [1, 1, 1, 1]);
    assert.deepEqual(jStat([1, 2, 3, 4]).histogram(false), [1, 1, 1, 1]);
    assert.deepEqual(jStat([1, 2, 3, 4]).histogram(0), [1, 1, 1, 1]);
    assert.deepEqual(jStat([1, 2, 3, 4]).histogram(true), [4]);
    assert.deepEqual(
      jStat([1, 1, 2, 2, 3, 4, 5, 5, 6, 7, 8, 10]).histogram(10),
      [2, 2, 1, 1, 2, 1, 1, 1, 0, 1]
    );
    assert.deepEqual(jStat([0.1, 0.1, 0.3, 0.5]).histogram(3), [2, 1, 1]);

    // 1D vector deferred callbacks for cb, binCnt, and true
    const vecInst = jStat([1, 2, 3, 4]);
    const defaultCb = await deferred((cb) => vecInst.histogram(cb));
    assert.strictEqual(defaultCb.context, vecInst);
    assert.deepEqual(defaultCb.value, [1, 1, 1, 1]);

    const trueCb = await deferred((cb) => vecInst.histogram(true, cb));
    assert.strictEqual(trueCb.context, vecInst);
    assert.deepEqual(trueCb.value, [4]);

    const explicitBinsInst = jStat([0.1, 0.1, 0.3, 0.5]);
    const explicitCb = await deferred((cb) => explicitBinsInst.histogram(3, cb));
    assert.strictEqual(explicitCb.context, explicitBinsInst);
    assert.deepEqual(explicitCb.value, [2, 1, 1]);

    // Matrix column-wise (default & numeric arg keep 4 bins matching 1.x) and flattened fullbool=true (4 bins)
    const mat5x2 = [
      [1, 10],
      [2, 20],
      [3, 30],
      [4, 40],
      [5, 50],
    ];
    assert.deepEqual(jStat(mat5x2).histogram(), [
      [1, 1, 1, 2],
      [1, 1, 1, 2],
    ]);
    assert.deepEqual(jStat(mat5x2).histogram(3), [
      [1, 1, 1, 2],
      [1, 1, 1, 2],
    ]);

    const mat2x2 = [
      [1, 2],
      [3, 4],
    ];
    assert.deepEqual(jStat(mat2x2).histogram(true), [1, 1, 1, 1]);

    const matInst = jStat(mat2x2);
    const matFullCb = await deferred((cb) => matInst.histogram(true, cb));
    assert.strictEqual(matFullCb.context, matInst);
    assert.deepEqual(matFullCb.value, [1, 1, 1, 1]);
  });

  test('handles empty vectors, zero-column matrices, tied modes, and zero-length spliced instances safely', () => {
    const jStat = createVectorJStat();

    assert.strictEqual(jStat([]).min(), undefined);
    assert.strictEqual(jStat([]).max(), undefined);
    assert.strictEqual(jStat([]).mode(), undefined);
    assert.deepEqual(jStat([]).quartiles(), [undefined, undefined, undefined]);

    assert.deepEqual(jStat([[], []]).min(), []);
    assert.strictEqual(jStat([[], []]).min(true), undefined);
    assert.deepEqual(jStat([[], []]).max(), []);
    assert.strictEqual(jStat([[], []]).max(true), undefined);
    assert.deepEqual(jStat([[], []]).sumrow(), [0, 0]);
    assert.strictEqual(jStat([[], []]).sumrow(true), 0);

    assert.deepEqual(
      jStat([
        [1, 2],
        [1, 4],
      ]).mode(),
      [1, [2, 4]]
    );

    // Zero-length instance after splice(0, 1) must not throw TypeError
    const zeroLen = jStat([1, 2, 3]);
    zeroLen.splice(0, 1);
    assert.strictEqual(zeroLen.length, 0);
    assert.strictEqual(zeroLen.sum(), 0);
    assert.strictEqual(zeroLen.min(), undefined);
    assert.strictEqual(zeroLen.max(), undefined);
    assert.deepEqual(zeroLen.cumsum(), []);
    assert.deepEqual(zeroLen.diff(), []);
    assert.strictEqual(zeroLen.mode(), undefined);
    assert.deepEqual(zeroLen.quartiles(), [undefined, undefined, undefined]);
    assert.deepEqual(zeroLen.histogram(), [0, 0, 0, 0]);
    assert.deepEqual(zeroLen.quantiles([]), []);
    assert.strictEqual(Number.isNaN(zeroLen.percentileOfScore(1)), true);
  });
});

describe('argument-taking prototype wrappers (quantiles, percentileOfScore)', () => {
  async function assertDeferredCall(inst, invoke) {
    let returned;
    const { value, context } = await deferred((cb) => {
      returned = invoke(cb);
    });
    assert.strictEqual(returned, inst);
    assert.strictEqual(context, inst);
    return value;
  }

  test('quantiles supports all sync and trailing-callback overloads on vectors, matrices, 3x1 columns, and empty probabilities', async () => {
    const jStat = createVectorJStat();
    const vecData = [1, 2, 3, 4, 5, 6];
    const probs = [0.25, 0.5, 0.75];
    const matData = [
      [1, 2],
      [3, 4],
      [5, 6],
    ];

    // 1D vector sync
    assert.deepEqual(jStat(vecData).quantiles(probs), [1.9375, 3.5, 5.0625]);
    assertApproxDeepEqual(
      jStat(vecData).quantiles(probs, 1),
      jStat.quantiles(vecData, probs, 1),
      TOL
    );
    assertApproxDeepEqual(jStat(vecData).quantiles(probs, 0, 0), [1.75, 3.5, 5.25], TOL);
    assert.deepEqual(jStat(vecData).quantiles([]), []);

    // 1D vector trailing callbacks across all arities, placeholders, and empty probs
    const vecInst = jStat(vecData);
    assert.deepEqual(
      await assertDeferredCall(vecInst, (cb) => vecInst.quantiles(probs, cb)),
      [1.9375, 3.5, 5.0625]
    );
    assertApproxDeepEqual(
      await assertDeferredCall(vecInst, (cb) => vecInst.quantiles(probs, 1, cb)),
      jStat.quantiles(vecData, probs, 1),
      TOL
    );
    assertApproxDeepEqual(
      await assertDeferredCall(vecInst, (cb) => vecInst.quantiles(probs, 0, 0, cb)),
      [1.75, 3.5, 5.25],
      TOL
    );
    assert.deepEqual(
      await assertDeferredCall(vecInst, (cb) => vecInst.quantiles(probs, undefined, cb)),
      [1.9375, 3.5, 5.0625]
    );
    assert.deepEqual(
      await assertDeferredCall(vecInst, (cb) => vecInst.quantiles(probs, undefined, undefined, cb)),
      [1.9375, 3.5, 5.0625]
    );
    assert.deepEqual(await assertDeferredCall(vecInst, (cb) => vecInst.quantiles([], cb)), []);

    // Multi-column matrix sync (default, alphap-only, alphap+betap distinct from defaults, empty)
    assert.deepEqual(jStat(matData).quantiles(probs), [
      [1.375, 3, 4.625],
      [2.375, 4, 5.625],
    ]);
    assertApproxDeepEqual(jStat(matData).quantiles([0.25], 1), [[2.3125], [3.3125]], TOL);
    assertApproxDeepEqual(jStat(matData).quantiles([0.25], 0, 0), [[1], [2]], TOL);
    assertApproxDeepEqual(jStat(matData).quantiles([0.25], 1, 1), [[2], [3]], TOL);
    assert.deepEqual(jStat(matData).quantiles([]), [[], []]);

    // Multi-column matrix trailing callbacks verifying alphap/betap forwarding and placeholders
    const matInst = jStat(matData);
    assert.deepEqual(await assertDeferredCall(matInst, (cb) => matInst.quantiles(probs, cb)), [
      [1.375, 3, 4.625],
      [2.375, 4, 5.625],
    ]);
    assertApproxDeepEqual(
      await assertDeferredCall(matInst, (cb) => matInst.quantiles([0.25], 1, cb)),
      [[2.3125], [3.3125]],
      TOL
    );
    assertApproxDeepEqual(
      await assertDeferredCall(matInst, (cb) => matInst.quantiles([0.25], 0, 0, cb)),
      [[1], [2]],
      TOL
    );
    assertApproxDeepEqual(
      await assertDeferredCall(matInst, (cb) => matInst.quantiles([0.25], 1, 1, cb)),
      [[2], [3]],
      TOL
    );
    assert.deepEqual(
      await assertDeferredCall(matInst, (cb) => matInst.quantiles(probs, undefined, cb)),
      [
        [1.375, 3, 4.625],
        [2.375, 4, 5.625],
      ]
    );
    assert.deepEqual(
      await assertDeferredCall(matInst, (cb) => matInst.quantiles(probs, undefined, undefined, cb)),
      [
        [1.375, 3, 4.625],
        [2.375, 4, 5.625],
      ]
    );
    assert.deepEqual(await assertDeferredCall(matInst, (cb) => matInst.quantiles([], cb)), [
      [],
      [],
    ]);

    // Single-column 3x1 matrix sync & deferred across all arities, placeholders, and empty probs
    const colInst = jStat(SINGLE_COL_MATRIX);
    assertApproxDeepEqual(colInst.quantiles([0.25]), [[1.1875]], TOL);
    assertApproxDeepEqual(colInst.quantiles([0.25], 1), [[1.65625]], TOL);
    assertApproxDeepEqual(colInst.quantiles([0.25], 0, 0), [[1]], TOL);
    assertApproxDeepEqual(colInst.quantiles([0.25], 1, 1), [[1.5]], TOL);
    assert.deepEqual(colInst.quantiles([]), [[]]);

    assertApproxDeepEqual(
      await assertDeferredCall(colInst, (cb) => colInst.quantiles([0.25], cb)),
      [[1.1875]],
      TOL
    );
    assertApproxDeepEqual(
      await assertDeferredCall(colInst, (cb) => colInst.quantiles([0.25], 1, cb)),
      [[1.65625]],
      TOL
    );
    assertApproxDeepEqual(
      await assertDeferredCall(colInst, (cb) => colInst.quantiles([0.25], 0, 0, cb)),
      [[1]],
      TOL
    );
    assertApproxDeepEqual(
      await assertDeferredCall(colInst, (cb) => colInst.quantiles([0.25], 1, 1, cb)),
      [[1.5]],
      TOL
    );
    assertApproxDeepEqual(
      await assertDeferredCall(colInst, (cb) => colInst.quantiles([0.25], undefined, cb)),
      [[1.1875]],
      TOL
    );
    assertApproxDeepEqual(
      await assertDeferredCall(colInst, (cb) =>
        colInst.quantiles([0.25], undefined, undefined, cb)
      ),
      [[1.1875]],
      TOL
    );
    assert.deepEqual(await assertDeferredCall(colInst, (cb) => colInst.quantiles([], cb)), [[]]);
  });

  test('percentileOfScore supports all sync and trailing-callback overloads on vectors, matrices with ties, and 3x1 columns', async () => {
    const jStat = createVectorJStat();
    const vecData = [1, 2, 2, 3, 4];
    const matTieData = [
      [1, 2],
      [2, 2],
      [2, 3],
      [3, 4],
      [4, 4],
    ];

    // 1D vector sync & deferred across all overloads and undefined placeholder
    const vecInst = jStat(vecData);
    assert.strictEqual(vecInst.percentileOfScore(2), 0.6);
    assert.strictEqual(vecInst.percentileOfScore(2, 'weak'), 0.6);
    assert.strictEqual(vecInst.percentileOfScore(2, 'strict'), 0.2);

    assert.strictEqual(
      await assertDeferredCall(vecInst, (cb) => vecInst.percentileOfScore(2, cb)),
      0.6
    );
    assert.strictEqual(
      await assertDeferredCall(vecInst, (cb) => vecInst.percentileOfScore(2, 'weak', cb)),
      0.6
    );
    assert.strictEqual(
      await assertDeferredCall(vecInst, (cb) => vecInst.percentileOfScore(2, 'strict', cb)),
      0.2
    );
    assert.strictEqual(
      await assertDeferredCall(vecInst, (cb) => vecInst.percentileOfScore(2, undefined, cb)),
      0.6
    );

    // Multi-column matrix with ties verifying weak vs strict forwarding on sync & deferred calls
    const matInst = jStat(matTieData);
    assertApproxDeepEqual(matInst.percentileOfScore(2), [0.6, 0.4], TOL);
    assertApproxDeepEqual(matInst.percentileOfScore(2, 'weak'), [0.6, 0.4], TOL);
    assertApproxDeepEqual(matInst.percentileOfScore(2, 'strict'), [0.2, 0], TOL);

    assertApproxDeepEqual(
      await assertDeferredCall(matInst, (cb) => matInst.percentileOfScore(2, cb)),
      [0.6, 0.4],
      TOL
    );
    assertApproxDeepEqual(
      await assertDeferredCall(matInst, (cb) => matInst.percentileOfScore(2, 'weak', cb)),
      [0.6, 0.4],
      TOL
    );
    assertApproxDeepEqual(
      await assertDeferredCall(matInst, (cb) => matInst.percentileOfScore(2, 'strict', cb)),
      [0.2, 0],
      TOL
    );
    assertApproxDeepEqual(
      await assertDeferredCall(matInst, (cb) => matInst.percentileOfScore(2, undefined, cb)),
      [0.6, 0.4],
      TOL
    );

    // Single-column 3x1 matrix sync & deferred across all overloads and undefined placeholder
    const colInst = jStat(SINGLE_COL_MATRIX);
    assertApproxDeepEqual(colInst.percentileOfScore(2), [2 / 3], TOL);
    assertApproxDeepEqual(colInst.percentileOfScore(2, 'weak'), [2 / 3], TOL);
    assertApproxDeepEqual(colInst.percentileOfScore(2, 'strict'), [1 / 3], TOL);

    assertApproxDeepEqual(
      await assertDeferredCall(colInst, (cb) => colInst.percentileOfScore(2, cb)),
      [2 / 3],
      TOL
    );
    assertApproxDeepEqual(
      await assertDeferredCall(colInst, (cb) => colInst.percentileOfScore(2, 'weak', cb)),
      [2 / 3],
      TOL
    );
    assertApproxDeepEqual(
      await assertDeferredCall(colInst, (cb) => colInst.percentileOfScore(2, 'strict', cb)),
      [1 / 3],
      TOL
    );
    assertApproxDeepEqual(
      await assertDeferredCall(colInst, (cb) => colInst.percentileOfScore(2, undefined, cb)),
      [2 / 3],
      TOL
    );
  });
});

describe('deferred callback chaining and lazy timer semantics', () => {
  test('chained callbacks return this synchronously and evaluate lazily on setTimeout tick', (t) => {
    const jStat = createVectorJStat();
    const inst = jStat([
      [1, 2],
      [3, 4],
    ]);

    t.mock.timers.enable({ apis: ['setTimeout'] });
    try {
      const events = [];
      const chained = inst
        .sum(true, function onSum(val) {
          events.push({ fn: 'sum', ctx: this, val });
        })
        .mean(function onMean(val) {
          events.push({ fn: 'mean', ctx: this, val });
        });

      assert.strictEqual(chained, inst);
      assert.strictEqual(events.length, 0);

      // Mutate an input cell after scheduling and before tick to prove lazy evaluation.
      inst[0][0] = 11;

      t.mock.timers.tick(1);
      assert.strictEqual(events.length, 2);
      assert.strictEqual(events[0].fn, 'sum');
      assert.strictEqual(events[0].ctx, inst);
      assert.strictEqual(events[0].val, 20);
      assert.strictEqual(events[1].fn, 'mean');
      assert.strictEqual(events[1].ctx, inst);
      assert.deepEqual(events[1].val, [7, 3]);
    } finally {
      t.mock.timers.reset();
    }
  });
});

describe('all 34 v2-fixes vector expectations (evaluateV2Spec with isV2: true)', () => {
  test('discovers exactly 34 specs in test/v2-fixes/expectations/vector.js', () => {
    assert.strictEqual(vectorExpectations.length, 34);
  });

  const jStat = createVectorJStat();
  for (const spec of vectorExpectations) {
    test(`[${spec.id}] ${spec.title}`, async () => {
      const result = await evaluateV2Spec(spec, { isV2: true, api: jStat });
      assert.strictEqual(
        result.outcome,
        'pass',
        result.error ? String(result.error) : `expected ${spec.id} to pass`
      );
    });
  }
});

describe('static-safety and ES2020 hygiene across facade vector sources', () => {
  test('contains zero Object.hasOwn, eval, new Function, .split loops, this.transpose, or explicit any', () => {
    const files = [
      path.join(ROOT_DIR, 'src', 'facade', 'vector-methods.ts'),
      path.join(ROOT_DIR, 'src', 'facade', 'vector', 'axis.ts'),
      path.join(ROOT_DIR, 'src', 'facade', 'vector', 'factories.ts'),
      path.join(ROOT_DIR, 'src', 'facade', 'vector', 'special-wrappers.ts'),
      path.join(ROOT_DIR, 'src', 'facade', 'vector', 'statics.ts'),
      path.join(ROOT_DIR, 'src', 'facade', 'vector', 'prototype.ts'),
    ];

    for (const filePath of files) {
      const source = fs
        .readFileSync(filePath, 'utf8')
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/\/\/[^\n]*/g, '');
      assert.doesNotMatch(source, /\bObject\.hasOwn\b/, `${filePath} must be ES2020-compatible`);
      assert.doesNotMatch(source, /\beval\s*\(/, `${filePath} must not use eval()`);
      assert.doesNotMatch(source, /\bnew\s+Function\b/, `${filePath} must not use new Function()`);
      assert.doesNotMatch(source, /\.split\s*\(/, `${filePath} must not use string-split loops`);
      assert.doesNotMatch(
        source,
        /\bthis\.transpose\b/,
        `${filePath} must import transpose from src/core/matrix.ts`
      );
      assert.doesNotMatch(source, /:\s*any\b|\bas\s+any\b/, `${filePath} must not use any`);
    }
  });
});
