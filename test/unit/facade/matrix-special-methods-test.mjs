import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { after, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import * as coreMatrix from '../../../src/core/matrix.ts';
import * as coreSpecial from '../../../src/core/special.ts';
import { createBaseJStat } from '../../../src/facade/jstat.ts';
import { attachMatrixMethods } from '../../../src/facade/matrix-methods.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..', '..', '..');
const require = createRequire(import.meta.url);
const { jStat: legacyJStat, withOracleSeededRandom } = require('../../fixtures/oracle-1.9.6.js');
const {
  assertApproxEqual,
  assertApproxDeepEqual,
  assertRelativeEqual,
  createSeededRandom,
  deferred,
} = require('../../helpers.js');
const { evaluateV2Spec } = require('../../helpers-gate.js');
const matrixExpectations = require('../../v2-fixes/expectations/matrix.js');
const specialExpectations = require('../../v2-fixes/expectations/special.js');

const ORIGINAL_MATH_RANDOM = Math.random;
const ORIGINAL_LEGACY_RANDOM = legacyJStat._random_fn;

after(() => {
  assert.strictEqual(Math.random, ORIGINAL_MATH_RANDOM);
  assert.strictEqual(legacyJStat._random_fn, ORIGINAL_LEGACY_RANDOM);
});

const make2x2 = () => [
  [1, 2],
  [3, 4],
];
const make2x3 = () => [
  [1, 2, 3],
  [4, 5, 6],
];
const make3x3 = () => [
  [1, 2, 3],
  [4, 5, 6],
  [7, 8, 9],
];

function createFacade() {
  const jStat = createBaseJStat();
  attachMatrixMethods(jStat);
  return jStat;
}

function makeZeroLength(jStat) {
  const inst = jStat([1]);
  inst.splice(0, 1);
  return inst;
}

function withPoisonedMathRandom(fn) {
  Math.random = () => {
    throw new Error('Math.random must not be invoked when custom _random_fn is configured');
  };
  try {
    return fn();
  } finally {
    Math.random = ORIGINAL_MATH_RANDOM;
  }
}

async function withPoisonedMathRandomAsync(fn) {
  Math.random = () => {
    throw new Error('Math.random must not be invoked when custom _random_fn is configured');
  };
  try {
    return await fn();
  } finally {
    Math.random = ORIGINAL_MATH_RANDOM;
  }
}

function formatDiagnostics(diagnostics) {
  return diagnostics
    .map((diag) => {
      const message = ts.flattenDiagnosticMessageText(diag.messageText, '\n');
      if (diag.file && diag.start !== undefined) {
        const { line, character } = diag.file.getLineAndCharacterOfPosition(diag.start);
        return `${path.relative(ROOT_DIR, diag.file.fileName)}:${line + 1}:${character + 1} TS${diag.code}: ${message}`;
      }
      return `TS${diag.code}: ${message}`;
    })
    .join('\n');
}

const EXPECTED_STATIC_KEYS = [
  '_init _random_fn alter antidiag arange betacf betafn betaln clear col cola cols',
  'combination combinationln copy create cumreduce diag diagonal dimensions erf erfc',
  'erfcinv extend factorial factorialln fn gammafn gammaln gammap gammapinv ibeta',
  'ibetainv identity jStat loggam lowRegGamma map ones permutation rand randg randn',
  'row rowa rows seq setRandom slice sliceAssign symmetric transpose uppRegGamma utils zeros',
]
  .join(' ')
  .split(' ');

const EXPECTED_PROTOTYPE_KEYS = [
  'alter antidiag clear col cols create cumreduce diag dimensions factorial factorialln',
  'gammafn gammaln identity length map ones push rand randn row rows slice sort splice',
  'symmetric toArray transpose zeros',
]
  .join(' ')
  .split(' ');

describe('attachMatrixMethods surface, base preservation, and isolation', () => {
  test('attaches exact 55 static keys and 29 prototype keys without overwriting base members', () => {
    const base = createBaseJStat();
    const { map, cumreduce, alter, toArray } = base.prototype;
    const { _init, extend, setRandom, utils } = base;

    attachMatrixMethods(base);

    assert.deepEqual(Object.keys(base).sort(), EXPECTED_STATIC_KEYS);
    assert.strictEqual(Object.keys(base).length, 55);
    assert.deepEqual(Object.keys(base.prototype).sort(), EXPECTED_PROTOTYPE_KEYS);
    assert.strictEqual(Object.keys(base.prototype).length, 29);

    assert.strictEqual(base.fn, base.prototype);
    assert.strictEqual(base._init, _init);
    assert.strictEqual(base.extend, extend);
    assert.strictEqual(base.setRandom, setRandom);
    assert.strictEqual(base.utils, utils);
    assert.strictEqual(base.prototype.slice, Array.prototype.slice);
    assert.strictEqual(base.prototype.push, Array.prototype.push);
    assert.strictEqual(base.prototype.sort, Array.prototype.sort);
    assert.strictEqual(base.prototype.splice, Array.prototype.splice);
    assert.strictEqual(base.prototype.length, 0);
    assert.strictEqual(base.prototype.map, map);
    assert.strictEqual(base.prototype.cumreduce, cumreduce);
    assert.strictEqual(base.prototype.alter, alter);
    assert.strictEqual(base.prototype.toArray, toArray);
    assert.notStrictEqual(base.slice, Array.prototype.slice);
  });

  test('keeps repeated factories isolated across prototypes and _random_fn state', () => {
    const jStatA = createFacade();
    const jStatB = createFacade();

    assert.notStrictEqual(jStatA.prototype, jStatB.prototype);
    jStatA.setRandom(() => 0.125);
    jStatB.setRandom(() => 0.875);

    assert.deepEqual(jStatA.rand(1, 2), [[0.125, 0.125]]);
    assert.deepEqual(jStatB.rand(1, 2), [[0.875, 0.875]]);
    assert.strictEqual(jStatA([1, 2]).transpose() instanceof jStatA, true);
    assert.strictEqual(jStatA([1, 2]).transpose() instanceof jStatB, false);
  });
});

describe('matrix & sequence statics (26 keys)', () => {
  test('creation & sequence statics delegate directly to core and preserve overloads and errors', () => {
    const jStat = createFacade();

    for (const key of ['create', 'zeros', 'ones', 'identity', 'diagonal', 'arange', 'seq']) {
      assert.strictEqual(jStat[key], coreMatrix[key], `jStat.${key} should match coreMatrix`);
    }

    assert.deepEqual(
      jStat.create(2, (r, c) => r + c),
      [
        [0, 1],
        [1, 2],
      ]
    );
    assert.deepEqual(
      jStat.create(2, 3, (r, c) => `${r}:${c}`),
      [
        ['0:0', '0:1', '0:2'],
        ['1:0', '1:1', '1:2'],
      ]
    );
    assert.deepEqual(jStat.zeros(2), [
      [0, 0],
      [0, 0],
    ]);
    assert.deepEqual(jStat.zeros(2, 3), [
      [0, 0, 0],
      [0, 0, 0],
    ]);
    assert.deepEqual(jStat.zeros(2, NaN), [
      [0, 0],
      [0, 0],
    ]);
    assert.deepEqual(jStat.ones(2, 3), [
      [1, 1, 1],
      [1, 1, 1],
    ]);
    assert.deepEqual(jStat.identity(2, 3), [
      [1, 0, 0],
      [0, 1, 0],
    ]);
    assert.deepEqual(jStat.diagonal([3, 5]), [
      [3, 0],
      [0, 5],
    ]);
    assert.deepEqual(jStat.seq(0, 1, 5), [0, 0.25, 0.5, 0.75, 1]);
    assert.deepEqual(
      jStat.seq(0, 2, 3, (v, i) => v + i * 10),
      [0, 11, 22]
    );
    assert.deepEqual(jStat.seq(0, 1, 3, null), [0, 0.5, 1]);
    assert.deepEqual(jStat.arange(4), [0, 1, 2, 3]);
    assert.deepEqual(jStat.arange(1, 5), [1, 2, 3, 4]);
    assert.deepEqual(jStat.arange(5, 1, -2), [5, 3]);
    assert.deepEqual(jStat.arange(1, 4, 0), [1, 2, 3]);

    assert.throws(() => jStat.create(2, 3), TypeError);
    assert.throws(() => jStat.zeros(-1), RangeError);
    assert.throws(() => jStat.arange(1e16, 1e16 + 4, 1), RangeError);
  });

  test('access, dimension, and diagonal statics normalize JStatInstance and preserve AC-01 guards', () => {
    const jStat = createFacade();
    const mat = make3x3();
    const matInst = jStat(make3x3());
    const vecInst = jStat([10, 20, 30]);
    const emptyInst = jStat([]);
    const zeroLenInst = makeZeroLength(jStat);

    assert.strictEqual(jStat.rows(mat), 3);
    assert.strictEqual(jStat.rows(matInst), 3);
    assert.strictEqual(jStat.rows(vecInst), 1);
    assert.strictEqual(jStat.rows(emptyInst), 1);
    assert.strictEqual(jStat.rows(zeroLenInst), 1);
    assert.strictEqual(jStat.rows([]), 1);

    assert.strictEqual(jStat.cols(mat), 3);
    assert.strictEqual(jStat.cols(matInst), 3);
    assert.strictEqual(jStat.cols(vecInst), 3);
    assert.strictEqual(jStat.cols(emptyInst), 1);
    assert.strictEqual(jStat.cols(zeroLenInst), 1);
    assert.strictEqual(jStat.cols([]), 1);
    assert.strictEqual(jStat.cols([1, 2, 3]), 1);

    assert.deepEqual(jStat.dimensions(matInst), { rows: 3, cols: 3 });
    assert.deepEqual(jStat.dimensions(vecInst), { rows: 1, cols: 3 });
    assert.deepEqual(jStat.dimensions(zeroLenInst), { rows: 1, cols: 1 });
    assert.deepEqual(jStat.dimensions([]), { rows: 1, cols: 1 });

    // row / rowa preserve exact row array references on both plain matrices and JStatInstance.
    assert.strictEqual(jStat.row(mat, 0), mat[0]);
    assert.strictEqual(jStat.rowa(mat, 1), mat[1]);
    assert.strictEqual(jStat.row(matInst, 0), matInst[0]);
    assert.strictEqual(jStat.rowa(matInst, 2), matInst[2]);
    assert.deepEqual(jStat.row(matInst, [2, 0]), [
      [7, 8, 9],
      [1, 2, 3],
    ]);

    const colRes = jStat.col(matInst, 1);
    assert.deepEqual(colRes, [[2], [5], [8]]);
    colRes[0][0] = -99;
    assert.strictEqual(matInst[0][1], 2);
    assert.deepEqual(jStat.col(matInst, [2, 0]), [
      [3, 1],
      [6, 4],
      [9, 7],
    ]);
    assert.deepEqual(jStat.cola(matInst, 2), [3, 6, 9]);
    assert.deepEqual(jStat.cola(mat, 0), [1, 4, 7]);

    assert.deepEqual(jStat.diag([]), []);
    assert.deepEqual(jStat.diag(zeroLenInst), []);
    assert.deepEqual(jStat.diag(matInst), [[1], [5], [9]]);

    assert.deepEqual(jStat.antidiag([]), []);
    assert.deepEqual(jStat.antidiag(zeroLenInst), []);
    assert.deepEqual(jStat.antidiag(matInst), [[3], [5], [7]]);
    assert.deepEqual(jStat.antidiag([[42]]), [[42]]);
  });

  test('transform statics handle plain arrays, 1-row unwrapping, and in-place JStatInstance mutation', () => {
    const jStat = createFacade();
    const zeroLen = makeZeroLength(jStat);

    assert.deepEqual(jStat.transpose([]), []);
    assert.deepEqual(jStat.transpose(zeroLen), []);
    assert.deepEqual(jStat.transpose(jStat([])), []);
    assert.deepEqual(jStat.transpose([1, 2, 3]), [[1], [2], [3]]);
    assert.deepEqual(jStat.transpose(jStat([1, 2, 3])), [[1], [2], [3]]);
    assert.deepEqual(jStat.transpose(jStat(make2x2())), [
      [1, 3],
      [2, 4],
    ]);

    const srcInst = jStat(make2x2());
    assert.deepEqual(
      jStat.map(srcInst, (v, r, c) => `${r},${c}=${v}`),
      [
        ['0,0=1', '0,1=2'],
        ['1,0=3', '1,1=4'],
      ]
    );
    assert.deepEqual(
      jStat.cumreduce(srcInst, (a, b) => a + b),
      [
        [1, 3],
        [3, 7],
      ]
    );
    assert.deepEqual(srcInst.toArray(), make2x2());

    // In-place mutation reference contracts across map(..., true), cumreduce(..., true), alter, clear:
    // 1D vectors, empty arrays, and multi-row matrices return `arr` (`res === arr`);
    // 1-row 2D matrices mutate `arr[0]` and unwrap to return `arr[0]` (`res === arr[0]`, `res !== arr`);
    // single-row JStatInstance returns `inst[0]`; multi-row JStatInstance returns rows matching `inst[r]`.
    const ops = [
      {
        name: 'map(toAlter=true)',
        run: (target) => jStat.map(target, (v) => v * 2, true),
        vecOut: [2, 4, 6],
        oneRowOut: [2, 4],
        matOut: [
          [2, 4],
          [6, 8],
        ],
      },
      {
        name: 'cumreduce(toAlter=true)',
        run: (target) => jStat.cumreduce(target, (a, b) => a + b, true),
        vecOut: [1, 3, 6],
        oneRowOut: [1, 3],
        matOut: [
          [1, 3],
          [3, 7],
        ],
      },
      {
        name: 'alter',
        run: (target) => jStat.alter(target, (v) => v + 10),
        vecOut: [11, 12, 13],
        oneRowOut: [11, 12],
        matOut: [
          [11, 12],
          [13, 14],
        ],
      },
      {
        name: 'clear',
        run: (target) => jStat.clear(target),
        vecOut: [0, 0, 0],
        oneRowOut: [0, 0],
        matOut: [
          [0, 0],
          [0, 0],
        ],
      },
    ];

    for (const op of ops) {
      const empty = [];
      assert.strictEqual(op.run(empty), empty, `${op.name} empty`);

      const vec = [1, 2, 3];
      assert.strictEqual(op.run(vec), vec, `${op.name} 1D vec identity`);
      assert.deepEqual(vec, op.vecOut, `${op.name} 1D vec mutated`);

      const multi = make2x2();
      assert.strictEqual(op.run(multi), multi, `${op.name} multi-row identity`);
      assert.deepEqual(multi, op.matOut, `${op.name} multi-row mutated`);

      const innerRow = [1, 2];
      const oneRow = [innerRow];
      const oneRowRes = op.run(oneRow);
      assert.strictEqual(oneRowRes, innerRow, `${op.name} 1-row unwraps to arr[0]`);
      assert.notStrictEqual(oneRowRes, oneRow, `${op.name} 1-row does not return outer wrapper`);
      assert.deepEqual(innerRow, op.oneRowOut, `${op.name} 1-row inner row mutated`);
      assert.deepEqual(oneRow, [op.oneRowOut], `${op.name} 1-row outer reflects mutation`);

      const vecInst = jStat([1, 2, 3]);
      const vecInstRes = op.run(vecInst);
      assert.strictEqual(vecInstRes, vecInst[0], `${op.name} vector JStatInstance returns inst[0]`);
      assert.deepEqual(vecInst.toArray(), op.vecOut, `${op.name} vector JStatInstance mutated`);

      const matInst = jStat(make2x2());
      const matInstRes = op.run(matInst);
      assert.strictEqual(matInstRes[0], matInst[0], `${op.name} matrix JStatInstance row 0 ref`);
      assert.strictEqual(matInstRes[1], matInst[1], `${op.name} matrix JStatInstance row 1 ref`);
      assert.deepEqual(matInst.toArray(), op.matOut, `${op.name} matrix JStatInstance mutated`);

      assert.deepEqual(op.run(makeZeroLength(jStat)), [], `${op.name} zero-length JStatInstance`);
    }

    assert.deepEqual(jStat.copy([]), []);
    const origVec = [1, 2, 3];
    const copiedVec = jStat.copy(origVec);
    copiedVec[0] = 99;
    assert.deepEqual(origVec, [1, 2, 3]);
    const copyInst = jStat(make2x2());
    const copiedMat = jStat.copy(copyInst);
    assert.deepEqual(copiedMat, make2x2());
    copiedMat[0][0] = -5;
    assert.strictEqual(copyInst[0][0], 1);

    assert.strictEqual(jStat.symmetric([]), true);
    assert.strictEqual(jStat.symmetric(zeroLen), true);
    assert.strictEqual(jStat.symmetric(jStat([7])), true);
    assert.strictEqual(jStat.symmetric(jStat([1, 2])), false);
    assert.strictEqual(
      jStat.symmetric(
        jStat([
          [1, 2],
          [2, 1],
        ])
      ),
      true
    );
    assert.strictEqual(jStat.symmetric(jStat(make2x2())), false);
    assert.strictEqual(jStat.symmetric(jStat(make2x3())), false);
  });

  test('slice and sliceAssign support plain matrices and JStatInstance with frozen spec immutability', () => {
    const jStat = createFacade();
    const inst = jStat(make3x3());

    const fullCopy = jStat.slice(inst);
    assert.deepEqual(fullCopy, make3x3());
    fullCopy[0][0] = -1;
    assert.strictEqual(inst[0][0], 1);

    const emptySpecCopy = jStat.slice(inst, {});
    assert.deepEqual(emptySpecCopy, make3x3());
    emptySpecCopy[1][1] = -2;
    assert.strictEqual(inst[1][1], 5);

    assert.strictEqual(jStat.slice(inst, { row: 2, col: 1 }), 8);
    assert.deepEqual(jStat.slice(inst, { row: 2 }), [7, 8, 9]);
    assert.deepEqual(jStat.slice(inst, { col: 1 }), [2, 5, 8]);
    assert.deepEqual(jStat.slice(inst, { row: 1, col: { start: 1 } }), [5, 6]);
    assert.deepEqual(jStat.slice(inst, { col: 1, row: { start: 1 } }), [5, 8]);
    assert.deepEqual(
      jStat.slice(inst, { col: 1, row: { start: 2, end: -4, step: -1 } }),
      [8, 5, 2]
    );
    assert.deepEqual(
      jStat.slice(inst, { row: { start: -2 }, col: { start: 0, end: 3, step: 2 } }),
      [
        [4, 6],
        [7, 9],
      ]
    );
    assert.deepEqual(
      jStat.slice(inst, {
        row: { start: 2, end: -4, step: -1 },
        col: { start: -1, end: -3, step: -1 },
      }),
      [
        [9, 8],
        [6, 5],
        [3, 2],
      ]
    );

    const frozenSpec = Object.freeze({
      row: Object.freeze({ start: 1 }),
      col: Object.freeze({ start: 1 }),
    });
    const assignTarget = jStat(make3x3());
    const expectedAssigned = [
      [1, 2, 3],
      [4, 10, 20],
      [7, 30, 40],
    ];
    const rangeRes = jStat.sliceAssign(assignTarget, frozenSpec, [
      [10, 20],
      [30, 40],
    ]);
    assert.deepEqual(frozenSpec, { row: { start: 1 }, col: { start: 1 } });
    assert.deepEqual(rangeRes, expectedAssigned);
    assert.deepEqual(assignTarget.toArray(), expectedAssigned);

    assert.strictEqual(jStat.sliceAssign(assignTarget, { row: 0, col: 2 }, 99), 99);
    assert.strictEqual(assignTarget[0][2], 99);

    const colAssignInst = jStat(make3x3());
    const colAssignRes = jStat.sliceAssign(colAssignInst, { col: 1 }, [9, 8, 7]);
    const expectedColAssigned = [
      [1, 9, 3],
      [4, 8, 6],
      [7, 7, 9],
    ];
    assert.deepEqual(colAssignRes, expectedColAssigned);
    assert.deepEqual(colAssignInst.toArray(), expectedColAssigned);
    assert.strictEqual(colAssignRes[0], colAssignInst[0]);
    assert.strictEqual(colAssignRes[1], colAssignInst[1]);
    assert.strictEqual(colAssignRes[2], colAssignInst[2]);

    const rowAssignRes = jStat.sliceAssign(colAssignInst, { row: 0 }, [-1, -2, -3]);
    assert.strictEqual(rowAssignRes[0], colAssignInst[0]);
    assert.deepEqual(colAssignInst.toArray(), [
      [-1, -2, -3],
      [4, 8, 6],
      [7, 7, 9],
    ]);

    const plainMat = make2x2();
    assert.strictEqual(jStat.sliceAssign(plainMat, { row: 0 }, [9, 8]), plainMat);
    assert.deepEqual(plainMat, [
      [9, 8],
      [3, 4],
    ]);

    assert.throws(() => jStat.sliceAssign([], { row: 0, col: 0 }, 1), TypeError);
    assert.throws(
      () => jStat.slice(inst, { row: { start: 1, end: 3, step: Number.MIN_VALUE } }),
      RangeError
    );
  });
});

describe('matrix prototype methods (15 keys)', () => {
  test('immediate sync mode wraps array results, returns raw scalars/objects, and supports plain-array .call', () => {
    const jStat = createFacade();
    const mat = jStat(make2x2());

    const trans = mat.transpose();
    assert.ok(trans instanceof jStat);
    assert.deepEqual(trans.toArray(), [
      [1, 3],
      [2, 4],
    ]);
    assert.deepEqual(jStat([1, 2, 3]).transpose().toArray(), [[1], [2], [3]]);

    for (const [res, expected] of [
      [mat.diag(), [[1], [4]]],
      [mat.antidiag(), [[2], [3]]],
      [mat.row(1), [3, 4]],
      [
        mat.row([1, 0]),
        [
          [3, 4],
          [1, 2],
        ],
      ],
      [mat.col(0), [[1], [3]]],
      [
        mat.col([1, 0]),
        [
          [2, 1],
          [4, 3],
        ],
      ],
    ]) {
      assert.ok(res instanceof jStat);
      assert.deepEqual(res.toArray(), expected);
    }

    assert.strictEqual(mat.rows(), 2);
    assert.strictEqual(mat.cols(), 2);
    assert.deepEqual(mat.dimensions(), { rows: 2, cols: 2 });
    assert.strictEqual(mat.symmetric(), false);
    assert.strictEqual(
      jStat([
        [1, 2],
        [2, 1],
      ]).symmetric(),
      true
    );
    assert.strictEqual(jStat([1, 2, 3]).rows(), 1);
    assert.strictEqual(jStat([1, 2, 3]).cols(), 3);
    assert.deepEqual(jStat([1, 2, 3]).dimensions(), { rows: 1, cols: 3 });

    const clearTarget = jStat(make2x2());
    const cleared = clearTarget.clear();
    assert.ok(cleared instanceof jStat);
    assert.deepEqual(cleared.toArray(), [
      [0, 0],
      [0, 0],
    ]);
    assert.deepEqual(clearTarget.toArray(), [
      [0, 0],
      [0, 0],
    ]);

    const plainTrans = jStat.fn.transpose.call([1, 2, 3]);
    assert.ok(plainTrans instanceof jStat);
    assert.deepEqual(plainTrans.toArray(), [[1], [2], [3]]);
    assert.strictEqual(jStat.fn.cols.call(make2x3()), 3);
  });

  test('deferred callback mode evaluates lazily under mock timers and observes chained mutations', (t) => {
    const jStat = createFacade();

    t.mock.timers.enable({ apis: ['setTimeout'] });
    try {
      const clearInst = jStat(make2x2());
      let clearCalled = false;
      let clearCtx;
      let clearVal;
      assert.strictEqual(
        clearInst.clear(function onClear(res) {
          clearCalled = true;
          clearCtx = this;
          clearVal = res;
        }),
        clearInst
      );
      assert.strictEqual(clearCalled, false);
      assert.deepEqual(clearInst.toArray(), make2x2());

      const chainInst = jStat(make2x2());
      let transCtx;
      let transVal;
      assert.strictEqual(
        chainInst
          .transpose(function onTranspose(res) {
            transCtx = this;
            transVal = res;
          })
          .alter((x) => x * 10),
        chainInst
      );
      assert.strictEqual(transVal, undefined);

      t.mock.timers.tick(1);
      assert.strictEqual(clearCalled, true);
      assert.strictEqual(clearCtx, clearInst);
      assert.ok(clearVal instanceof jStat);
      assert.deepEqual(clearVal.toArray(), [
        [0, 0],
        [0, 0],
      ]);
      assert.deepEqual(clearInst.toArray(), [
        [0, 0],
        [0, 0],
      ]);

      assert.strictEqual(transCtx, chainInst);
      assert.ok(transVal instanceof jStat);
      assert.deepEqual(transVal.toArray(), [
        [10, 30],
        [20, 40],
      ]);
    } finally {
      t.mock.timers.reset();
    }
  });

  test('deferred callback mode works asynchronously across all 10 deferred matrix prototype methods', async () => {
    const jStat = createFacade();

    const wrappedCases = [
      [
        'transpose',
        (i, cb) => i.transpose(cb),
        [
          [1, 3],
          [2, 4],
        ],
      ],
      [
        'clear',
        (i, cb) => i.clear(cb),
        [
          [0, 0],
          [0, 0],
        ],
      ],
      ['diag', (i, cb) => i.diag(cb), [[1], [4]]],
      ['antidiag', (i, cb) => i.antidiag(cb), [[2], [3]]],
      ['row(1)', (i, cb) => i.row(1, cb), [3, 4]],
      [
        'row([1, 0])',
        (i, cb) => i.row([1, 0], cb),
        [
          [3, 4],
          [1, 2],
        ],
      ],
      ['col(0)', (i, cb) => i.col(0, cb), [[1], [3]]],
      [
        'col([1, 0])',
        (i, cb) => i.col([1, 0], cb),
        [
          [2, 1],
          [4, 3],
        ],
      ],
    ];

    for (const [name, invoke, expected] of wrappedCases) {
      const inst = jStat(make2x2());
      let returned;
      const { value, context } = await deferred((cb) => {
        returned = invoke(inst, cb);
      });
      assert.strictEqual(returned, inst, `${name} sync return`);
      assert.strictEqual(context, inst, `${name} callback this`);
      assert.ok(value instanceof jStat, `${name} wrapped jStat`);
      assert.deepEqual(value.toArray(), expected, `${name} value`);
    }

    const scalarCases = [
      [
        'symmetric(true)',
        [
          [1, 2],
          [2, 1],
        ],
        (i, cb) => i.symmetric(cb),
        true,
      ],
      ['symmetric(false)', make2x2(), (i, cb) => i.symmetric(cb), false],
      ['rows', make2x3(), (i, cb) => i.rows(cb), 2],
      ['cols', make2x3(), (i, cb) => i.cols(cb), 3],
      ['dimensions', make2x3(), (i, cb) => i.dimensions(cb), { rows: 2, cols: 3 }],
    ];

    for (const [name, data, invoke, expected] of scalarCases) {
      const inst = jStat(data);
      let returned;
      const { value, context } = await deferred((cb) => {
        returned = invoke(inst, cb);
      });
      assert.strictEqual(returned, inst, `${name} sync return`);
      assert.strictEqual(context, inst, `${name} callback this`);
      assert.deepEqual(value, expected, `${name} value`);
    }
  });

  test('all 5 shortcut constructors return fresh JStatInstance ignoring receiver contents', () => {
    const jStat = createFacade();
    const receiver = jStat([99, 100]);

    for (const [inst, expected] of [
      [
        receiver.create(2, (r, c) => r + c),
        [
          [0, 1],
          [1, 2],
        ],
      ],
      [
        receiver.create(2, 3, (r, c) => r * 10 + c),
        [
          [0, 1, 2],
          [10, 11, 12],
        ],
      ],
      [
        receiver.zeros(2, 3),
        [
          [0, 0, 0],
          [0, 0, 0],
        ],
      ],
      [
        receiver.ones(2),
        [
          [1, 1],
          [1, 1],
        ],
      ],
      [
        receiver.identity(2, 3),
        [
          [1, 0, 0],
          [0, 1, 0],
        ],
      ],
    ]) {
      assert.ok(inst instanceof jStat);
      assert.notStrictEqual(inst, receiver);
      assert.deepEqual(inst.toArray(), expected);
    }

    jStat.setRandom(createSeededRandom('proto-rand-shortcut'));
    const r = receiver.rand(2, 3);
    jStat.setRandom(createSeededRandom('proto-rand-shortcut'));
    assert.ok(r instanceof jStat);
    assert.deepEqual(r.toArray(), jStat.rand(2, 3));
    assert.deepEqual(receiver.toArray(), [99, 100]);
  });
});

describe('special function statics (22 keys) and prototype wrappers (5 keys)', () => {
  test('20 deterministic special statics match core exports, legacy oracle, and boundary contracts', () => {
    const jStat = createFacade();
    const oracleChecks = [
      ['gammaln', [5]],
      ['loggam', [5.5]],
      ['gammafn', [5]],
      ['gammap', [2.5, 1.5]],
      ['lowRegGamma', [2.5, 1.5]],
      ['gammapinv', [0.5, 2.5]],
      ['factorial', [6]],
      ['factorialln', [6]],
      ['combination', [10, 3]],
      ['combinationln', [10, 3]],
      ['permutation', [10, 3]],
      ['betafn', [2, 3]],
      ['betaln', [2, 3]],
      ['betacf', [0.4, 2, 3]],
      ['ibeta', [0.4, 2, 3]],
      ['ibetainv', [0.5, 2, 3]],
      ['erf', [0.5]],
      ['erfc', [0.5]],
      ['erfcinv', [0.5]],
    ];

    for (const [name, args] of oracleChecks) {
      assert.strictEqual(jStat[name], coreSpecial[name], `jStat.${name} should match coreSpecial`);
      assertApproxEqual(jStat[name](...args), legacyJStat[name](...args), 1e-6, name);
    }

    assert.strictEqual(
      jStat.uppRegGamma,
      coreSpecial.uppRegGamma,
      'jStat.uppRegGamma should match coreSpecial'
    );
    assert.strictEqual(legacyJStat.uppRegGamma, undefined);
    assertRelativeEqual(jStat.uppRegGamma(2, 161.1336015828745 / 2), 8.352114133839945e-34, 1e-13);

    assert.strictEqual(jStat.betafn(0, 1), undefined);
    assert.strictEqual(jStat.betafn(1, -1), undefined);
    assert.strictEqual(jStat.ibeta(-0.1, 2, 2), false);
    assert.strictEqual(jStat.ibeta(1.1, 2, 2), false);
    assert.strictEqual(Number.isNaN(jStat.factorial(-1)), true);
    assert.strictEqual(Number.isNaN(jStat.factorialln(-1)), true);
    assert.strictEqual(jStat.erfcinv(0), 100);
    assert.strictEqual(jStat.erfcinv(2), -100);
    assert.strictEqual(jStat.gammapinv(0, 2), 0);
  });

  test('4 special prototype mappers map vectors, matrices, empty, and plain .call without mutation', () => {
    const jStat = createFacade();

    for (const method of ['gammaln', 'gammafn', 'factorial', 'factorialln']) {
      const vecInput = [1, 2, 3, 4];
      const vecInst = jStat(vecInput.slice());
      const vecRes = vecInst[method]();
      assert.ok(vecRes instanceof jStat);
      assert.notStrictEqual(vecRes, vecInst);
      assertApproxDeepEqual(
        vecRes.toArray(),
        vecInput.map((x) => jStat[method](x)),
        1e-12
      );
      assert.deepEqual(vecInst.toArray(), vecInput);

      const matInput = make2x2();
      const matInst = jStat(make2x2());
      const matRes = matInst[method]();
      assert.ok(matRes instanceof jStat);
      assertApproxDeepEqual(
        matRes.toArray(),
        matInput.map((row) => row.map((x) => jStat[method](x))),
        1e-12
      );
      assert.deepEqual(matInst.toArray(), matInput);

      assert.deepEqual(jStat([])[method]().toArray(), []);
      assert.deepEqual(makeZeroLength(jStat)[method]().toArray(), []);

      const plainCall = jStat.fn[method].call([1, 2, 3]);
      assert.ok(plainCall instanceof jStat);
      assertApproxDeepEqual(
        plainCall.toArray(),
        [1, 2, 3].map((x) => jStat[method](x)),
        1e-12
      );
    }
  });

  test('prototype randn matches static randn for (n) and (n, m) and preserves 0-arg and 0-dim behavior', () => {
    const jStat = createFacade();

    withPoisonedMathRandom(() => {
      jStat.setRandom(createSeededRandom('proto-randn-rect'));
      const protoRect = jStat().randn(2, 3);
      jStat.setRandom(createSeededRandom('proto-randn-rect'));
      assert.ok(protoRect instanceof jStat);
      assert.strictEqual(protoRect.rows(), 2);
      assert.strictEqual(protoRect.cols(), 3);
      assert.deepEqual(protoRect.toArray(), jStat.randn(2, 3));

      jStat.setRandom(createSeededRandom('proto-randn-sq'));
      const protoSq = jStat().randn(3);
      jStat.setRandom(createSeededRandom('proto-randn-sq'));
      assert.ok(protoSq instanceof jStat);
      assert.deepEqual(protoSq.toArray(), jStat.randn(3));

      let zeroDraws = 0;
      jStat.setRandom(() => {
        zeroDraws += 1;
        return 0.5;
      });
      const zeroInst = jStat().randn(0);
      assert.ok(zeroInst instanceof jStat);
      assert.deepEqual(zeroInst.toArray(), []);
      assert.strictEqual(zeroDraws, 0);

      // 0-arg jStat().randn() consumes RNG draws and wraps scalar in empty JStatInstance (1.x parity).
      const scalarSeed = createSeededRandom('proto-randn-0arg');
      let scalarDraws = 0;
      jStat.setRandom(() => {
        scalarDraws += 1;
        return scalarSeed();
      });
      const emptyScalar = jStat().randn();
      assert.ok(emptyScalar instanceof jStat);
      assert.deepEqual(emptyScalar.toArray(), []);
      assert.ok(scalarDraws > 0);
    });
  });
});

describe('dynamic RNG (AC-06 / ADR-006), randg overloads (ADR-004), and evaluateV2Spec gates', () => {
  test('all 5 sampler surfaces honor setRandom and direct _random_fn override without Math.random', () => {
    const jStat = createFacade();

    withPoisonedMathRandom(() => {
      jStat.setRandom(createSeededRandom(42));
      assert.deepEqual(
        jStat.rand(3),
        withOracleSeededRandom(42, () => legacyJStat.rand(3))
      );

      jStat.setRandom(createSeededRandom(42));
      assert.deepEqual(
        jStat().rand(2, 3).toArray(),
        withOracleSeededRandom(42, () => legacyJStat.rand(2, 3))
      );

      jStat.setRandom(createSeededRandom('randn-parity'));
      assert.deepEqual(
        [jStat.randn(), jStat.randn(3), jStat.randn(2, 3), jStat().randn(2, 3).toArray()],
        withOracleSeededRandom('randn-parity', () => [
          legacyJStat.randn(),
          legacyJStat.randn(3),
          legacyJStat.randn(2, 3),
          legacyJStat().randn(2, 3).toArray(),
        ])
      );

      for (const shape of [0.25, 0.5, 1, 2.5, 5]) {
        const seed = `randg-scalar-${shape}`;
        jStat.setRandom(createSeededRandom(seed));
        const actual = Array.from({ length: 8 }, () => jStat.randg(shape));
        const expected = withOracleSeededRandom(seed, () =>
          Array.from({ length: 8 }, () => legacyJStat.randg(shape))
        );
        assert.deepEqual(actual, expected, `randg(${shape}) parity`);
      }

      const runAllFive = (seed) => {
        jStat._random_fn = createSeededRandom(seed);
        return {
          staticRand: jStat.rand(2, 2),
          protoRand: jStat().rand(2, 2).toArray(),
          staticRandn: jStat.randn(2, 2),
          protoRandn: jStat().randn(2, 2).toArray(),
          staticRandg: jStat.randg(2, 2, 3),
        };
      };
      const directA = runAllFive('direct-override-a');
      assert.deepEqual(directA, runAllFive('direct-override-a'));
      assert.notDeepEqual(directA, runAllFive('direct-override-b'));

      jStat.setRandom(createSeededRandom('randg-defaults'));
      const g1 = jStat.randg(1);
      for (const args of [[], [undefined], [0]]) {
        jStat.setRandom(createSeededRandom('randg-defaults'));
        assert.strictEqual(jStat.randg(...args), g1);
      }

      jStat.setRandom(createSeededRandom('randg-sq'));
      const gSq = jStat.randg(2, 3);
      assert.strictEqual(gSq.length, 3);
      assert.strictEqual(gSq[0].length, 3);
      jStat.setRandom(createSeededRandom('randg-rect'));
      const gRect = jStat.randg(2, 3, 4);
      assert.strictEqual(gRect.length, 3);
      assert.strictEqual(gRect[0].length, 4);
      jStat.setRandom(createSeededRandom('randg-undef-shape'));
      const gUndefRect = jStat.randg(undefined, 2, 3);
      jStat.setRandom(createSeededRandom('randg-undef-shape'));
      assert.deepEqual(gUndefRect, jStat.randg(1, 2, 3));

      jStat.setRandom(createSeededRandom('rand-nan-col'));
      const randNan = jStat.rand(2, NaN);
      jStat.setRandom(createSeededRandom('rand-nan-col'));
      assert.deepEqual(randNan, jStat.rand(2));

      let draws = 0;
      jStat.setRandom(() => {
        draws += 1;
        return 0.5;
      });
      assert.deepEqual(jStat.rand(0), []);
      assert.deepEqual(jStat.rand(2, 0), [[], []]);
      assert.deepEqual(jStat.randn(0), []);
      assert.deepEqual(jStat.randn(0, 3), []);
      assert.deepEqual(jStat.randn(2, 0), [[], []]);
      assert.deepEqual(jStat.randg(2, 0), []);
      assert.deepEqual(jStat.randg(2, 0, 4), []);
      assert.deepEqual(jStat.randg(2, 3, 0), [[], [], []]);
      assert.strictEqual(draws, 0);

      jStat._random_fn = null;
      assert.throws(() => jStat.rand(2), TypeError);
      assert.throws(() => jStat.randn(), TypeError);
      assert.throws(() => jStat.randg(2), TypeError);
    });
  });

  test('passes V2-MAT-COLS-EMPTY and V2-SPEC-RANDG-MATRIX via evaluateV2Spec while 1.x fails them', async () => {
    const jStat = createFacade();

    const colsSpec = matrixExpectations.find((s) => s.id === 'V2-MAT-COLS-EMPTY');
    assert.ok(colsSpec, 'expected V2-MAT-COLS-EMPTY spec');
    assert.strictEqual(
      (await evaluateV2Spec(colsSpec, { isV2: true, api: jStat })).outcome,
      'pass'
    );
    assert.strictEqual(
      (await evaluateV2Spec(colsSpec, { isV2: false, api: legacyJStat })).outcome,
      'pass'
    );

    const randgSpec = specialExpectations.find((s) => s.id === 'V2-SPEC-RANDG-MATRIX');
    assert.ok(randgSpec, 'expected V2-SPEC-RANDG-MATRIX spec');
    const prevRng = jStat._random_fn;
    const randgV2 = await withPoisonedMathRandomAsync(() =>
      evaluateV2Spec(randgSpec, { isV2: true, api: jStat })
    );
    assert.strictEqual(randgV2.outcome, 'pass');
    assert.strictEqual(jStat._random_fn, prevRng);
    assert.strictEqual(
      (await evaluateV2Spec(randgSpec, { isV2: false, api: legacyJStat })).outcome,
      'pass'
    );
  });
});

describe('dual-tsconfig compilation and static-safety invariants', () => {
  const SOURCE_FILES = [
    path.join(ROOT_DIR, 'src', 'facade', 'matrix-methods.ts'),
    path.join(ROOT_DIR, 'src', 'facade', 'matrix', 'create-transform-statics.ts'),
    path.join(ROOT_DIR, 'src', 'facade', 'matrix', 'access-statics.ts'),
    path.join(ROOT_DIR, 'src', 'facade', 'matrix', 'matrix-prototype.ts'),
    path.join(ROOT_DIR, 'src', 'facade', 'matrix', 'special-methods.ts'),
  ];

  test('compiles all matrix/special facade modules with 0 diagnostics under tsconfig.json and tsconfig.build.json', () => {
    for (const tsconfigName of ['tsconfig.json', 'tsconfig.build.json']) {
      const tsconfigPath = path.join(ROOT_DIR, tsconfigName);
      const configRead = ts.readConfigFile(tsconfigPath, ts.sys.readFile);
      assert.strictEqual(configRead.error, undefined, `expected valid ${tsconfigName}`);

      const parsed = ts.parseJsonConfigFileContent(configRead.config, ts.sys, ROOT_DIR);
      const program = ts.createProgram(SOURCE_FILES, { ...parsed.options, noEmit: true });
      const diagnostics = ts.getPreEmitDiagnostics(program);
      assert.strictEqual(
        diagnostics.length,
        0,
        `${tsconfigName}:\n${formatDiagnostics(diagnostics)}`
      );
    }
  });

  test('contains zero any, Object.hasOwn, eval, new Function, or string-split registration loops', () => {
    for (const filePath of SOURCE_FILES) {
      const source = fs.readFileSync(filePath, 'utf8');
      assert.doesNotMatch(source, /(?::|\bas)\s+any\b/, `${filePath} must not use any`);
      assert.doesNotMatch(
        source,
        /\bObject\.hasOwn\b/,
        `${filePath} must remain ES2020-compatible`
      );
      assert.doesNotMatch(source, /\beval\s*\(/, `${filePath} must not use eval()`);
      assert.doesNotMatch(source, /\bnew\s+Function\b/, `${filePath} must not use new Function()`);
      assert.doesNotMatch(source, /\.split\s*\(/, `${filePath} must not use string-split loops`);
    }
  });
});
