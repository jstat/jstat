import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { describe, test } from 'node:test';
import * as matrixBarrel from '../../src/core/matrix.ts';
import * as accessModule from '../../src/core/matrix/access.ts';
import {
  antidiag,
  col,
  cola,
  cols,
  diag,
  dimensions,
  row,
  rowa,
  rows,
  slice,
  sliceAssign,
} from '../../src/core/matrix/access.ts';
import * as createModule from '../../src/core/matrix/create.ts';
import * as transformModule from '../../src/core/matrix/transform.ts';
import { copy } from '../../src/core/matrix/transform.ts';

const require = createRequire(import.meta.url);
const jStat = require('../fixtures/jstat-1.9.6.js');
const { evaluateV2Spec } = require('../helpers-gate.js');
const matrixExpectations = require('../v2-fixes/expectations/matrix.js');

const EXPECTED_ACCESS_EXPORTS = [
  'antidiag',
  'col',
  'cola',
  'cols',
  'diag',
  'dimensions',
  'row',
  'rowa',
  'rows',
  'slice',
  'sliceAssign',
];

const EXPECTED_BARREL_EXPORTS = [
  'alter',
  'antidiag',
  'arange',
  'clear',
  'col',
  'cola',
  'cols',
  'copy',
  'create',
  'cumreduce',
  'diag',
  'diagonal',
  'dimensions',
  'identity',
  'map',
  'ones',
  'rand',
  'row',
  'rowa',
  'rows',
  'seq',
  'slice',
  'sliceAssign',
  'symmetric',
  'transpose',
  'zeros',
];

function make3x3() {
  return [
    [1, 2, 3],
    [4, 5, 6],
    [7, 8, 9],
  ];
}

function make2x4() {
  return [
    [1, 2, 3, 4],
    [5, 6, 7, 8],
  ];
}

function make4x2() {
  return [
    [1, 2],
    [3, 4],
    [5, 6],
    [7, 8],
  ];
}

describe('src/core/matrix/access.ts and src/core/matrix.ts module surfaces', () => {
  test('access.ts exports exactly the 11 access/slicing functions and hides private helpers', () => {
    const exportedKeys = Object.keys(accessModule).sort();
    assert.deepEqual(exportedKeys, EXPECTED_ACCESS_EXPORTS);

    for (const key of exportedKeys) {
      assert.equal(typeof accessModule[key], 'function');
    }

    for (const privateName of [
      'isReadonlyMatrix',
      'isIndexArray',
      'getSliceBounds',
      'isEmptyBounds',
      'sliceAxis',
      'resolveAssignIndices',
      'setCell',
      'computeSlice',
      'applySliceAssign',
    ]) {
      assert.equal(Object.hasOwn(accessModule, privateName), false);
    }
  });

  test('src/core/matrix.ts barrel re-exports all 26 functions with strict identity to shards', () => {
    const barrelKeys = Object.keys(matrixBarrel).sort();
    assert.deepEqual(barrelKeys, EXPECTED_BARREL_EXPORTS);
    assert.equal(barrelKeys.length, 26);

    for (const key of Object.keys(createModule)) {
      assert.strictEqual(matrixBarrel[key], createModule[key], `create shard mismatch: ${key}`);
    }
    for (const key of Object.keys(transformModule)) {
      assert.strictEqual(
        matrixBarrel[key],
        transformModule[key],
        `transform shard mismatch: ${key}`
      );
    }
    for (const key of Object.keys(accessModule)) {
      assert.strictEqual(matrixBarrel[key], accessModule[key], `access shard mismatch: ${key}`);
    }
  });
});

describe('rows, cols, and dimensions (REQ-027 / V2-MAT-COLS-EMPTY)', () => {
  test('computes dimensions for rectangular, square, single-row, vector, and empty inputs', () => {
    assert.equal(rows([[1], [4], [5]]), 3);
    assert.equal(
      rows([
        [1, 2, 3],
        [4, 5, 6],
      ]),
      2
    );
    assert.equal(rows([1, 2, 3]), 3);
    assert.equal(rows([[]]), 1);
    assert.equal(rows([]), 1);

    assert.equal(cols([[1], [4], [5]]), 1);
    assert.equal(
      cols([
        [1, 2, 3],
        [4, 5, 6],
      ]),
      3
    );
    assert.equal(cols([[42]]), 1);
    assert.equal(cols([[1, 2, 3]]), 3);
    assert.equal(cols([1, 2, 3]), 1);
    assert.equal(cols([[]]), 1);
    assert.equal(cols([]), 1);
    assert.equal(cols([null]), 1);

    const guardedEmpty = new Proxy([], {
      get(target, prop, receiver) {
        if (prop === '0') {
          throw new Error('cols([]) must not read arr[0]');
        }
        return Reflect.get(target, prop, receiver);
      },
    });
    assert.equal(cols(guardedEmpty), 1);

    assert.deepEqual(dimensions([[1], [4], [5]]), { rows: 3, cols: 1 });
    assert.deepEqual(
      dimensions([
        [1, 2, 3],
        [4, 5, 6],
      ]),
      { rows: 2, cols: 3 }
    );
    assert.deepEqual(dimensions([1, 2, 3]), { rows: 3, cols: 1 });
    assert.deepEqual(dimensions([[]]), { rows: 1, cols: 1 });
    assert.deepEqual(dimensions([]), { rows: 1, cols: 1 });
  });

  test('satisfies V2-MAT-COLS-EMPTY via evaluateV2Spec against shard, barrel, and 1.x oracle', async () => {
    const spec = matrixExpectations.find((item) => item.id === 'V2-MAT-COLS-EMPTY');
    assert.ok(spec, 'expected V2-MAT-COLS-EMPTY spec in test/v2-fixes/expectations/matrix.js');

    const shardRes = await evaluateV2Spec(spec, { isV2: true, api: accessModule });
    assert.equal(shardRes.outcome, 'pass');

    const barrelRes = await evaluateV2Spec(spec, { isV2: true, api: matrixBarrel });
    assert.equal(barrelRes.outcome, 'pass');

    const legacyRes = await evaluateV2Spec(spec, { isV2: false, api: jStat });
    assert.equal(legacyRes.outcome, 'pass');
  });
});

describe('row, rowa, col, and cola', () => {
  test('row and rowa extract single rows by reference and sub-matrices by index array', () => {
    const mat2x2 = [
      [1, 2],
      [3, 4],
    ];
    assert.strictEqual(row(mat2x2, 0), mat2x2[0]);
    assert.deepEqual(row(mat2x2, 1), [3, 4]);
    assert.strictEqual(rowa(mat2x2, 0), mat2x2[0]);
    assert.deepEqual(rowa(mat2x2, 1), [3, 4]);

    const mat3x3 = make3x3();
    assert.deepEqual(row(mat3x3, [1, 2]), [
      [4, 5, 6],
      [7, 8, 9],
    ]);
    assert.deepEqual(row(mat3x3, [2, 0]), [
      [7, 8, 9],
      [1, 2, 3],
    ]);
    assert.deepEqual(row(mat3x3, [1, 1]), [
      [4, 5, 6],
      [4, 5, 6],
    ]);
    assert.deepEqual(row(mat3x3, []), []);
    assert.deepEqual(row([], []), []);
    assert.equal(row(mat2x2, 5), undefined);

    const frozen = Object.freeze([Object.freeze([1, 2]), Object.freeze([3, 4])]);
    assert.deepEqual(row(frozen, [1, 0]), [
      [3, 4],
      [1, 2],
    ]);
    assert.deepEqual(rowa(frozen, 1), [3, 4]);
  });

  test('col and cola extract fresh column matrices, multi-column sub-matrices, and flat vectors', () => {
    const mat2x2 = [
      [1, 2],
      [3, 4],
    ];
    const singleCol = col(mat2x2, 1);
    assert.deepEqual(singleCol, [[2], [4]]);
    singleCol[0][0] = -99;
    assert.equal(mat2x2[0][1], 2);

    const mat3x3 = make3x3();
    assert.deepEqual(col(mat3x3, [1, 2]), [
      [2, 3],
      [5, 6],
      [8, 9],
    ]);
    assert.deepEqual(col(mat3x3, [2, 0]), [
      [3, 1],
      [6, 4],
      [9, 7],
    ]);
    assert.deepEqual(col(mat3x3, [0, 0]), [
      [1, 1],
      [4, 4],
      [7, 7],
    ]);
    assert.deepEqual(col(mat2x2, []), [[], []]);
    assert.deepEqual(col([], 0), []);
    assert.deepEqual(col([], [0, 1]), []);

    const flatCol0 = cola(mat2x2, 0);
    assert.deepEqual(flatCol0, [1, 3]);
    flatCol0[0] = 999;
    assert.equal(mat2x2[0][0], 1);

    assert.deepEqual(cola(mat2x2, 1), [2, 4]);
    assert.deepEqual(cola([], 0), []);

    const frozen = Object.freeze([Object.freeze([1, 2]), Object.freeze([3, 4])]);
    assert.deepEqual(col(frozen, [1, 0]), [
      [2, 1],
      [4, 3],
    ]);
    assert.deepEqual(cola(frozen, 1), [2, 4]);
  });
});

describe('diag and antidiag (REQ-027)', () => {
  test('diag extracts main diagonal for empty, 1x1, 2x2, 3x3, and rectangular matrices', () => {
    const guardedEmpty = new Proxy([], {
      get(target, prop, receiver) {
        if (prop === '0') {
          throw new Error('diag([]) must not read arr[0]');
        }
        return Reflect.get(target, prop, receiver);
      },
    });
    assert.deepEqual(diag(guardedEmpty), []);
    assert.deepEqual(diag([]), []);
    assert.deepEqual(diag([[42]]), [[42]]);
    assert.deepEqual(
      diag([
        [1, 2],
        [3, 4],
      ]),
      [[1], [4]]
    );
    assert.deepEqual(diag(make3x3()), [[1], [5], [9]]);
    assert.deepEqual(
      diag([
        [1, 2, 3],
        [4, 5, 6],
      ]),
      [[1], [5]]
    );
    assert.deepEqual(
      diag([
        [1, 2],
        [3, 4],
        [5, 6],
      ]),
      [[1], [4], [undefined]]
    );
  });

  test('antidiag fixes 1.x off-by-one allocation and empty-array crash across shapes', () => {
    const guardedEmpty = new Proxy([], {
      get(target, prop, receiver) {
        if (prop === '0') {
          throw new Error('antidiag([]) must not read arr[0]');
        }
        return Reflect.get(target, prop, receiver);
      },
    });
    assert.deepEqual(antidiag(guardedEmpty), []);
    assert.deepEqual(antidiag([]), []);

    const anti1 = antidiag([[42]]);
    assert.equal(anti1.length, 1);
    assert.deepEqual(anti1, [[42]]);

    const anti2 = antidiag([
      [1, 2],
      [3, 4],
    ]);
    assert.equal(anti2.length, 2);
    assert.deepEqual(anti2, [[2], [3]]);

    const anti3 = antidiag(make3x3());
    assert.equal(anti3.length, 3);
    assert.deepEqual(Object.keys(anti3), ['0', '1', '2']);
    assert.deepEqual(anti3, [[3], [5], [7]]);

    const anti4 = antidiag([
      [1, 2, 3, 4],
      [5, 6, 7, 8],
      [9, 10, 11, 12],
      [13, 14, 15, 16],
    ]);
    assert.deepEqual(anti4, [[4], [7], [10], [13]]);

    assert.deepEqual(
      antidiag([
        [1, 2, 3],
        [4, 5, 6],
      ]),
      [[2], [4]]
    );
    assert.deepEqual(
      antidiag([
        [1, 2],
        [3, 4],
        [5, 6],
      ]),
      [[undefined], [4], [5]]
    );
  });
});

describe('slice', () => {
  test('slices row-only, col-only, 2D ranges, mixed scalar+range, and scalar cells', () => {
    const A = make3x3();

    assert.deepEqual(slice(A, { row: 2 }), [7, 8, 9]);
    assert.deepEqual(slice(A, { row: { end: 2 } }), [
      [1, 2, 3],
      [4, 5, 6],
    ]);

    assert.deepEqual(slice(A, { col: 1 }), [2, 5, 8]);
    assert.deepEqual(slice(A, { col: { start: 1 } }), [
      [2, 3],
      [5, 6],
      [8, 9],
    ]);

    assert.deepEqual(slice(A, { row: { start: 1 }, col: { start: 1 } }), [
      [5, 6],
      [8, 9],
    ]);
    assert.deepEqual(slice(A, { row: { end: 1 }, col: { start: 1 } }), [[2, 3]]);
    assert.deepEqual(slice(A, { row: 1, col: { start: 1 } }), [5, 6]);
    assert.deepEqual(slice(A, { col: 1, row: { start: 1 } }), [5, 8]);

    assert.equal(slice(A, { row: 2, col: 2 }), 9);
  });

  test('returns independent copies and never mutates frozen inputs or specs', () => {
    const A = make3x3();

    const fullDefault = slice(A);
    assert.deepEqual(fullDefault, A);
    fullDefault[0][0] = -1;
    assert.equal(A[0][0], 1);

    const fullEmpty = slice(A, {});
    assert.deepEqual(fullEmpty, A);
    fullEmpty[1][1] = -2;
    assert.equal(A[1][1], 5);

    const rowCopy = slice(A, { row: 2 });
    rowCopy[0] = -7;
    assert.equal(A[2][0], 7);

    const rowRangeCopy = slice(A, { row: { end: 2 } });
    rowRangeCopy[0][1] = -22;
    assert.equal(A[0][1], 2);

    const frozenA = Object.freeze([
      Object.freeze([1, 2, 3]),
      Object.freeze([4, 5, 6]),
      Object.freeze([7, 8, 9]),
    ]);
    const frozenSpec = Object.freeze({
      row: Object.freeze({ start: 1 }),
      col: Object.freeze({ start: 1 }),
    });
    assert.deepEqual(slice(frozenA, frozenSpec), [
      [5, 6],
      [8, 9],
    ]);
    assert.deepEqual(frozenSpec, { row: { start: 1 }, col: { start: 1 } });
  });

  test('handles negative indices, positive/negative steps, empty bounds, NaN entries, and non-advancing step', () => {
    const A = make3x3();

    assert.deepEqual(slice(A, { row: { start: -2 }, col: { start: -2, end: -1 } }), [[5], [8]]);
    assert.deepEqual(slice(A, { row: { end: -1 } }), [
      [1, 2, 3],
      [4, 5, 6],
    ]);
    assert.deepEqual(
      slice(A, {
        row: { start: 0, end: 3, step: 2 },
        col: { start: 0, end: 3, step: 2 },
      }),
      [
        [1, 3],
        [7, 9],
      ]
    );
    assert.deepEqual(
      slice(A, {
        row: { start: 2, end: -4, step: -1 },
        col: { start: -1, end: -3, step: -1 },
      }),
      [
        [9, 8],
        [6, 5],
        [3, 2],
      ]
    );

    assert.deepEqual(slice(A, { col: 1, row: {} }), [2, 5, 8]);
    assert.deepEqual(slice(A, { col: 1, row: { end: 2 } }), [2, 5]);
    assert.deepEqual(slice(A, { col: 1, row: { start: 0, end: 3, step: 2 } }), [2, 8]);
    assert.deepEqual(slice(A, { col: 1, row: { start: 2, end: -4, step: -1 } }), [8, 5, 2]);
    assert.deepEqual(slice(A, { col: 2, row: { start: -1, end: -3, step: -1 } }), [9, 6]);
    assert.deepEqual(slice(A, { col: 1, row: { start: 1, end: 1 } }), []);

    assert.deepEqual(slice(A, { row: { start: 0, end: 3, step: -1 } }), []);
    assert.deepEqual(slice(A, { row: { start: 1, end: 1 } }), []);
    assert.deepEqual(slice(A, { row: { start: 0, end: 3 }, col: { start: 1, end: 1 } }), [
      [],
      [],
      [],
    ]);
    assert.deepEqual(slice(A, { row: { end: 0 } }), A);
    assert.deepEqual(slice(A, { row: { start: 0, end: 3, step: 0 } }), A);
    assert.deepEqual(slice([]), []);
    assert.deepEqual(slice([], {}), []);

    const nanMat = [
      [NaN, 2],
      [3, Infinity],
    ];
    const nanCopy = slice(nanMat);
    assert.equal(Number.isNaN(nanCopy[0][0]), true);
    assert.equal(nanCopy[0][1], 2);
    assert.equal(nanCopy[1][1], Infinity);

    assert.throws(
      () => slice(A, { row: { start: 1, end: 3, step: Number.MIN_VALUE } }),
      RangeError
    );
  });
});

describe('sliceAssign', () => {
  test('assigns rows, columns, 2D ranges, 1D row wraps, and scalar cells on square matrices', () => {
    const a1 = make3x3();
    assert.strictEqual(sliceAssign(a1, { row: 1 }, [-1, -1, -1]), a1);
    assert.deepEqual(a1, [
      [1, 2, 3],
      [-1, -1, -1],
      [7, 8, 9],
    ]);

    const a2 = make3x3();
    sliceAssign(a2, { row: 1, col: { start: 0, end: 3, step: 2 } }, [10, 20]);
    assert.deepEqual(a2, [
      [1, 2, 3],
      [10, 5, 20],
      [7, 8, 9],
    ]);

    const a3 = make3x3();
    sliceAssign(a3, { row: 1, col: { start: 2, end: -1, step: -1 } }, [10, 20, 30]);
    assert.deepEqual(a3, [
      [1, 2, 3],
      [30, 20, 10],
      [7, 8, 9],
    ]);
    assert.deepEqual(Object.keys(a3[1]), ['0', '1', '2']);

    const c1 = make3x3();
    assert.strictEqual(sliceAssign(c1, { col: 1 }, [-1, -1, -1]), c1);
    assert.deepEqual(c1, [
      [1, -1, 3],
      [4, -1, 6],
      [7, -1, 9],
    ]);

    const c2 = make3x3();
    sliceAssign(c2, { col: 1, row: { start: 0, end: 3, step: 2 } }, [10, 20]);
    assert.deepEqual(c2, [
      [1, 10, 3],
      [4, 5, 6],
      [7, 20, 9],
    ]);

    const c3 = make3x3();
    sliceAssign(c3, { col: 1, row: { start: 2, end: -1, step: -1 } }, [10, 20, 30]);
    assert.deepEqual(c3, [
      [1, 30, 3],
      [4, 20, 6],
      [7, 10, 9],
    ]);

    const d1 = make3x3();
    assert.strictEqual(
      sliceAssign(d1, { row: { start: 1 }, col: { start: 1 } }, [
        [1, 0],
        [0, 1],
      ]),
      d1
    );
    assert.deepEqual(d1, [
      [1, 2, 3],
      [4, 1, 0],
      [7, 0, 1],
    ]);

    const d2 = make3x3();
    sliceAssign(d2, { row: { start: 1, end: 2 }, col: { start: 0, end: 3 } }, [9, 8, 7]);
    assert.deepEqual(d2, [
      [1, 2, 3],
      [9, 8, 7],
      [7, 8, 9],
    ]);

    const d3 = make3x3();
    sliceAssign(
      d3,
      {
        row: { start: 0, end: 3, step: 2 },
        col: { start: 0, end: 3, step: 2 },
      },
      [
        [10, 20],
        [30, 40],
      ]
    );
    assert.deepEqual(d3, [
      [10, 2, 20],
      [4, 5, 6],
      [30, 8, 40],
    ]);

    const d4 = make3x3();
    sliceAssign(
      d4,
      {
        row: { start: 2, end: -1, step: -1 },
        col: { start: 2, end: -1, step: -1 },
      },
      [
        [10, 20, 30],
        [40, 50, 60],
        [70, 80, 90],
      ]
    );
    assert.deepEqual(d4, [
      [90, 80, 70],
      [60, 50, 40],
      [30, 20, 10],
    ]);

    const scalarMat = make3x3();
    const returned = sliceAssign(scalarMat, { row: 2, col: 1 }, 99);
    assert.equal(returned, 99);
    assert.deepEqual(scalarMat, [
      [1, 2, 3],
      [4, 5, 6],
      [7, 99, 9],
    ]);
  });

  test('never mutates caller rcSlice or nested bounds across all branches', () => {
    const frozenRowSpec = Object.freeze({ row: 1 });
    sliceAssign(make3x3(), frozenRowSpec, [-1, -2, -3]);
    assert.deepEqual(frozenRowSpec, { row: 1 });

    const frozenRowRange = Object.freeze({ row: 1, col: Object.freeze({ start: 1 }) });
    sliceAssign(make3x3(), frozenRowRange, [10, 20]);
    assert.deepEqual(frozenRowRange, { row: 1, col: { start: 1 } });

    const frozenColSpec = Object.freeze({ col: 2 });
    sliceAssign(make3x3(), frozenColSpec, [7, 8, 9]);
    assert.deepEqual(frozenColSpec, { col: 2 });

    const frozenColRange = Object.freeze({ col: 0, row: Object.freeze({ start: 1 }) });
    sliceAssign(make3x3(), frozenColRange, [40, 70]);
    assert.deepEqual(frozenColRange, { col: 0, row: { start: 1 } });

    const frozen2D = Object.freeze({
      row: Object.freeze({ start: 1 }),
      col: Object.freeze({ start: 1 }),
    });
    sliceAssign(make3x3(), frozen2D, [
      [1, 0],
      [0, 1],
    ]);
    assert.deepEqual(frozen2D, { row: { start: 1 }, col: { start: 1 } });

    const frozenScalar = Object.freeze({ row: 0, col: 2 });
    assert.equal(sliceAssign(make3x3(), frozenScalar, 42), 42);
    assert.deepEqual(frozenScalar, { row: 0, col: 2 });
  });

  test('preserves 1.x TypeError parity on empty A, empty 2D B without partial writes, and guards negative column writes', () => {
    assert.throws(() => sliceAssign([], { row: 0, col: 0 }, 1), TypeError);
    assert.throws(() => sliceAssign([], { row: 0 }, [1]), TypeError);
    assert.throws(() => sliceAssign([], { col: 0 }, [1]), TypeError);
    assert.throws(() => sliceAssign([], { row: {}, col: {} }, [[1]]), TypeError);

    const untouchedFull = [
      [1, 2],
      [3, 4],
    ];
    assert.throws(() => sliceAssign(untouchedFull, { row: {}, col: {} }, []), TypeError);
    assert.deepEqual(untouchedFull, [
      [1, 2],
      [3, 4],
    ]);

    const untouchedEmptyRange = [
      [1, 2],
      [3, 4],
    ];
    assert.throws(
      () => sliceAssign(untouchedEmptyRange, { row: { start: 1, end: 1 }, col: {} }, []),
      TypeError
    );
    assert.deepEqual(untouchedEmptyRange, [
      [1, 2],
      [3, 4],
    ]);

    const untouchedNegRow = [
      [1, 2],
      [3, 4],
    ];
    assert.throws(
      () => sliceAssign(untouchedNegRow, { col: 0, row: { start: -1, end: 1 } }, [8, 9]),
      TypeError
    );
    assert.deepEqual(untouchedNegRow, [
      [1, 2],
      [3, 4],
    ]);

    // Regression guard: negative column indices must not wrap via Array.prototype.splice(-1, 1, v)
    // and overwrite real cells (e.g. A[0][1] === 2 stays untouched).
    const negColRange = [
      [1, 2],
      [3, 4],
    ];
    sliceAssign(negColRange, { row: 0, col: { start: -1, end: 1 } }, [8, 9]);
    assert.deepEqual(negColRange, [
      [9, 2],
      [3, 4],
    ]);
    assert.deepEqual(Object.keys(negColRange[0]), ['0', '1']);

    const negColScalar = [
      [1, 2],
      [3, 4],
    ];
    assert.equal(sliceAssign(negColScalar, { row: 0, col: -1 }, 8), 8);
    assert.deepEqual(negColScalar, [
      [1, 2],
      [3, 4],
    ]);
    assert.deepEqual(Object.keys(negColScalar[0]), ['0', '1']);

    // Regression guards for setCell integer and upper-bound checks: fractional and one-past-end
    // column indices must neither truncate onto cell 0 nor append a new column.
    const fractionalColScalar = [
      [1, 2],
      [3, 4],
    ];
    assert.equal(sliceAssign(fractionalColScalar, { row: 0, col: 0.5 }, 88), 88);
    assert.deepEqual(fractionalColScalar, [
      [1, 2],
      [3, 4],
    ]);
    assert.equal(fractionalColScalar[0].length, 2);

    const fractionalColRange = [
      [1, 2],
      [3, 4],
    ];
    sliceAssign(
      fractionalColRange,
      { row: 0, col: { start: 0, end: 2, step: 0.5 } },
      [10, 20, 30, 40]
    );
    assert.deepEqual(fractionalColRange, [
      [10, 30],
      [3, 4],
    ]);
    assert.equal(fractionalColRange[0].length, 2);

    const pastEndColScalar = [
      [1, 2],
      [3, 4],
    ];
    assert.equal(sliceAssign(pastEndColScalar, { row: 0, col: 2 }, 77), 77);
    assert.deepEqual(pastEndColScalar, [
      [1, 2],
      [3, 4],
    ]);
    assert.equal(pastEndColScalar[0].length, 2);

    const pastEndColRange = [
      [1, 2],
      [3, 4],
    ];
    sliceAssign(pastEndColRange, { row: 0, col: { start: 2, end: -1, step: -1 } }, [99, 20, 10]);
    assert.deepEqual(pastEndColRange, [
      [10, 20],
      [3, 4],
    ]);
    assert.equal(pastEndColRange[0].length, 2);
  });

  test('fixes 1.x rectangular-matrix clamp swap and omitted 2D row/col defaults (clarification inb-f7b4aed4-f80)', () => {
    // 2x4 row-only: v2 updates all 4 columns (1.x wrongly clamped against A.length === 2).
    const rect2x4Core = make2x4();
    const rect2x4Legacy = make2x4();
    sliceAssign(rect2x4Core, { row: 0 }, [10, 20, 30, 40]);
    jStat.sliceAssign(rect2x4Legacy, { row: 0 }, [10, 20, 30, 40]);
    assert.deepEqual(rect2x4Core, [
      [10, 20, 30, 40],
      [5, 6, 7, 8],
    ]);
    assert.deepEqual(rect2x4Legacy, [
      [10, 20, 3, 4],
      [5, 6, 7, 8],
    ]);

    // 4x2 col-only: v2 updates all 4 rows (1.x wrongly clamped against A[0].length === 2).
    const rect4x2Core = make4x2();
    const rect4x2Legacy = make4x2();
    sliceAssign(rect4x2Core, { col: 0 }, [10, 20, 30, 40]);
    jStat.sliceAssign(rect4x2Legacy, { col: 0 }, [10, 20, 30, 40]);
    assert.deepEqual(rect4x2Core, [
      [10, 2],
      [20, 4],
      [30, 6],
      [40, 8],
    ]);
    assert.deepEqual(rect4x2Legacy, [
      [10, 2],
      [20, 4],
      [5, 6],
      [7, 8],
    ]);

    // Over-bound 2x4 col-only: v2 clamps to A.length === 2 cleanly (1.x throws TypeError).
    const overColCore = make2x4();
    sliceAssign(overColCore, { col: 0, row: { end: 4 } }, [10, 20, 30, 40]);
    assert.deepEqual(overColCore, [
      [10, 2, 3, 4],
      [20, 6, 7, 8],
    ]);
    assert.throws(
      () => jStat.sliceAssign(make2x4(), { col: 0, row: { end: 4 } }, [10, 20, 30, 40]),
      TypeError
    );

    // Over-bound 4x2 row-only: v2 clamps to A[0].length === 2 (1.x mutates row 0 to length 4).
    const overRowCore = make4x2();
    const overRowLegacy = make4x2();
    sliceAssign(overRowCore, { row: 0, col: { end: 4 } }, [10, 20, 30, 40]);
    jStat.sliceAssign(overRowLegacy, { row: 0, col: { end: 4 } }, [10, 20, 30, 40]);
    assert.deepEqual(overRowCore, [
      [10, 20],
      [3, 4],
      [5, 6],
      [7, 8],
    ]);
    assert.equal(overRowCore[0].length, 2);
    assert.equal(overRowLegacy[0].length, 4);

    // 2D ranges with omitted col, omitted row, or empty spec default cleanly to {} (1.x throws).
    const omitCol = make3x3();
    sliceAssign(omitCol, { row: { start: 1 } }, [
      [10, 11, 12],
      [13, 14, 15],
    ]);
    assert.deepEqual(omitCol, [
      [1, 2, 3],
      [10, 11, 12],
      [13, 14, 15],
    ]);
    assert.throws(
      () =>
        jStat.sliceAssign(make3x3(), { row: { start: 1 } }, [
          [10, 11, 12],
          [13, 14, 15],
        ]),
      TypeError
    );

    const omitRow = make3x3();
    sliceAssign(omitRow, { col: { start: 1 } }, [
      [10, 11],
      [12, 13],
      [14, 15],
    ]);
    assert.deepEqual(omitRow, [
      [1, 10, 11],
      [4, 12, 13],
      [7, 14, 15],
    ]);
    assert.throws(
      () =>
        jStat.sliceAssign(make3x3(), { col: { start: 1 } }, [
          [10, 11],
          [12, 13],
          [14, 15],
        ]),
      TypeError
    );

    const emptySpec = make3x3();
    sliceAssign(emptySpec, {}, [
      [9, 8, 7],
      [6, 5, 4],
      [3, 2, 1],
    ]);
    assert.deepEqual(emptySpec, [
      [9, 8, 7],
      [6, 5, 4],
      [3, 2, 1],
    ]);
  });
});

describe('differential oracle parity with 1.x dist/jstat.js', () => {
  test('rows, cols, dimensions, row, rowa, col, cola, diag, antidiag, slice, and sliceAssign match dist/jstat.js', () => {
    const dimFixtures = [
      [[42]],
      [[1], [4], [5]],
      [
        [1, 2, 3],
        [4, 5, 6],
      ],
      [1, 2, 3],
      [[]],
    ];
    for (const fixture of dimFixtures) {
      assert.equal(rows(fixture), jStat.rows(fixture));
      assert.equal(cols(fixture), jStat.cols(fixture));
      assert.deepEqual(dimensions(fixture), jStat.dimensions(fixture));
    }
    assert.equal(rows([]), jStat.rows([]));

    const mat3 = make3x3();
    for (const idx of [0, 1, 2, [0, 2], [2, 1, 0], [1, 1], []]) {
      assert.deepEqual(row(mat3, idx), jStat.row(mat3, idx));
      assert.deepEqual(col(mat3, idx), jStat.col(mat3, idx));
    }
    for (const idx of [0, 1, 2]) {
      assert.deepEqual(rowa(mat3, idx), jStat.rowa(mat3, idx));
      assert.deepEqual(cola(mat3, idx), jStat.cola(mat3, idx));
    }
    assert.deepEqual(col([], 0), jStat.col([], 0));
    assert.deepEqual(col([], [0, 1]), jStat.col([], [0, 1]));
    assert.deepEqual(cola([], 0), jStat.cola([], 0));

    for (const mat of [
      [[42]],
      [
        [1, 2],
        [3, 4],
      ],
      mat3,
      make2x4(),
      make4x2(),
    ]) {
      assert.deepEqual(diag(mat), jStat.diag(mat));
      assert.deepEqual(antidiag(mat), jStat.antidiag(mat));
    }

    const sliceSpecs = [
      undefined,
      {},
      { row: 2 },
      { row: { end: 2 } },
      { col: 1 },
      { col: { start: 1 } },
      { row: { start: 1 }, col: { start: 1 } },
      { row: { end: 1 }, col: { start: 1 } },
      { row: 1, col: { start: 1 } },
      { col: 1, row: { start: 1 } },
      { col: 1, row: {} },
      { col: 1, row: { end: 2 } },
      { col: 1, row: { start: 0, end: 3, step: 2 } },
      { col: 1, row: { start: 2, end: -4, step: -1 } },
      { col: 2, row: { start: -1, end: -3, step: -1 } },
      { col: 1, row: { start: 1, end: 1 } },
      { row: 2, col: 2 },
      { row: { start: -2 }, col: { start: -2, end: -1 } },
      { row: { end: -1 } },
      { row: { start: 0, end: 3, step: 2 }, col: { start: 0, end: 3, step: 2 } },
      { row: { start: 2, end: -4, step: -1 }, col: { start: -1, end: -3, step: -1 } },
      { row: { start: 0, end: 3, step: -1 } },
      { row: { start: 1, end: 1 } },
      { row: { end: 0 } },
      { row: { start: 0, end: 3, step: 0 } },
    ];
    for (const spec of sliceSpecs) {
      assert.deepEqual(slice(mat3, spec), jStat.slice(mat3, spec));
    }
    assert.deepEqual(slice([]), jStat.slice([]));

    const squareAssignCases = [
      [{ row: 1 }, [-1, -1, -1]],
      [{ row: 1, col: { start: 0, end: 3, step: 2 } }, [10, 20]],
      [{ row: 1, col: { start: 2, end: -1, step: -1 } }, [10, 20, 30]],
      [{ col: 1 }, [-1, -1, -1]],
      [{ col: 1, row: { start: 0, end: 3, step: 2 } }, [10, 20]],
      [{ col: 1, row: { start: 2, end: -1, step: -1 } }, [10, 20, 30]],
      [
        { row: { start: 1 }, col: { start: 1 } },
        [
          [1, 0],
          [0, 1],
        ],
      ],
      [{ row: { start: 1, end: 2 }, col: { start: 0, end: 3 } }, [9, 8, 7]],
      [
        { row: { start: 0, end: 3, step: 2 }, col: { start: 0, end: 3, step: 2 } },
        [
          [10, 20],
          [30, 40],
        ],
      ],
      [
        { row: { start: 2, end: -1, step: -1 }, col: { start: 2, end: -1, step: -1 } },
        [
          [10, 20, 30],
          [40, 50, 60],
          [70, 80, 90],
        ],
      ],
      [{ row: 2, col: 1 }, 99],
    ];
    for (const [spec, values] of squareAssignCases) {
      const coreMat = copy(mat3);
      const legacyMat = copy(mat3);
      const legacySpec = structuredClone(spec);
      const coreRet = sliceAssign(coreMat, spec, values);
      const legacyRet = jStat.sliceAssign(legacyMat, legacySpec, values);
      assert.deepEqual(coreRet, legacyRet);
      assert.deepEqual(coreMat, legacyMat);
    }

    // Documented v2 empty-array safety guards where 1.x throws TypeError.
    assert.throws(() => jStat.cols([]), TypeError);
    assert.equal(cols([]), 1);

    assert.throws(() => jStat.dimensions([]), TypeError);
    assert.deepEqual(dimensions([]), { rows: 1, cols: 1 });

    assert.throws(() => jStat.diag([]), TypeError);
    assert.deepEqual(diag([]), []);

    assert.throws(() => jStat.antidiag([]), TypeError);
    assert.deepEqual(antidiag([]), []);
  });
});
