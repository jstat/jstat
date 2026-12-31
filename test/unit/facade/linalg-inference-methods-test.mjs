import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { describe, test } from 'node:test';
import { createBaseJStat } from '../../../src/facade/jstat.ts';
import { attachLinalgMethods } from '../../../src/facade/linalg-methods.ts';
import { attachInferenceMethods } from '../../../src/facade/inference-methods.ts';

const require = createRequire(import.meta.url);
const { assertApproxEqual, assertApproxDeepEqual } = require('../../helpers.js');
const { evaluateV2Spec } = require('../../helpers-gate.js');
const apiSurfaceData = require('../../compat/api-surface-data.js');
const linalgExpectations = require('../../v2-fixes/expectations/linearalgebra.js');
const hypothesisExpectations = require('../../v2-fixes/expectations/hypothesis.js');
const regressionExpectations = require('../../v2-fixes/expectations/regression.js');

const EXPECTED_STATICS = [
  '_init',
  '_random_fn',
  'extend',
  'fn',
  'jStat',
  'setRandom',
  'utils',
  'PCA',
  'QR',
  'SOR',
  'abs',
  'add',
  'angle',
  'aug',
  'cholesky',
  'cubic_spline',
  'det',
  'divide',
  'dot',
  'exp',
  'gauss_elimination',
  'gauss_jacobi',
  'gauss_jordan',
  'gauss_quadrature',
  'gauss_seidel',
  'hermite',
  'householder',
  'inv',
  'jacobi',
  'lagrange',
  'log',
  'lstsq',
  'lu',
  'multiply',
  'norm',
  'optimize',
  'outer',
  'pow',
  'richardson',
  'romberg',
  'rungekutta',
  'simpson',
  'subtract',
  'triaLowSolve',
  'triaUpSolve',
  'anovafscore',
  'anovaftest',
  'ftest',
  'normalci',
  'qscore',
  'qtest',
  'significant',
  'tci',
  'tscore',
  'ttest',
  'ttest2',
  'tukeyhsd',
  'welchDof',
  'welchttest',
  'zscore',
  'ztest',
  'models',
  'builddxmatrix',
  'buildjxmatrix',
  'buildjymatrix',
  'buildxmatrix',
  'buildymatrix',
  'jMatYBar',
  'matrixmult',
  'matrixsubtract',
  'regress',
  'regresst',
  'residuals',
  'sse',
  'ssr',
  'sst',
  'xtranspx',
  'xtranspxinv',
].sort();

const EXPECTED_PROTO = [
  'alter',
  'cumreduce',
  'length',
  'map',
  'push',
  'slice',
  'sort',
  'splice',
  'toArray',
  'abs',
  'add',
  'angle',
  'divide',
  'dot',
  'exp',
  'log',
  'multiply',
  'norm',
  'pow',
  'subtract',
  'anovafscore',
  'anovaftes',
  'anovaftest',
  'normalci',
  'oneSidedDifferenceOfProportions',
  'tci',
  'tscore',
  'ttest',
  'twoSidedDifferenceOfProportions',
  'zscore',
  'ztest',
].sort();

function createFacade() {
  const jStat = createBaseJStat();
  attachLinalgMethods(jStat);
  attachInferenceMethods(jStat);
  return jStat;
}

function odeDeriv(t, u) {
  return -2 * t * u;
}

function sqIntegrand(x) {
  return x * x;
}

function expIntegrand(x) {
  return Math.exp(x);
}

function poly3Integrand(x) {
  return 3 * x * x * x - 2 * x * x + 5 * x - 1;
}

function assertTridiagonalSymmetricTrace(result, input, tol) {
  const n = input.length;
  assert.strictEqual(result.length, n);
  let traceIn = 0;
  let traceOut = 0;
  for (let i = 0; i < n; i += 1) {
    assert.strictEqual(result[i].length, n);
    traceIn += input[i][i];
    traceOut += result[i][i];
    for (let j = 0; j < n; j += 1) {
      if (Math.abs(i - j) > 1) {
        assertApproxEqual(result[i][j], 0, tol, `off-tridiagonal [${i}][${j}]`);
      }
      if (j > i) {
        assertApproxEqual(result[i][j], result[j][i], tol, `symmetry [${i}][${j}]`);
      }
    }
  }
  assertApproxEqual(traceOut, traceIn, tol, 'trace preservation');
}

function runMockDeferred(t, inst, methodName, arg, mutateFirstCell) {
  let called = false;
  let receivedThis;
  let receivedValue;
  function onDone(result) {
    called = true;
    receivedThis = this;
    receivedValue = result;
  }

  let returned;
  switch (methodName) {
    case 'add':
      returned = inst.add(arg, onDone);
      break;
    case 'subtract':
      returned = inst.subtract(arg, onDone);
      break;
    case 'divide':
      returned = inst.divide(arg, onDone);
      break;
    case 'multiply':
      returned = inst.multiply(arg, onDone);
      break;
    case 'dot':
      returned = inst.dot(arg, onDone);
      break;
    case 'pow':
      returned = inst.pow(arg, onDone);
      break;
    case 'exp':
      returned = inst.exp(undefined, onDone);
      break;
    case 'log':
      returned = inst.log(undefined, onDone);
      break;
    case 'abs':
      returned = inst.abs(undefined, onDone);
      break;
    case 'norm':
      returned = inst.norm(arg, onDone);
      break;
    case 'angle':
      returned = inst.angle(arg, onDone);
      break;
    default:
      throw new Error(`Unexpected deferred method: ${methodName}`);
  }

  assert.strictEqual(returned, inst);
  assert.strictEqual(called, false);
  t.mock.timers.tick(14);
  assert.strictEqual(called, false);
  if (mutateFirstCell !== undefined) {
    inst[0][0] = mutateFirstCell;
  }
  t.mock.timers.tick(1);
  assert.strictEqual(called, true);
  assert.strictEqual(receivedThis, inst);
  return receivedValue;
}

describe('surface inventory and factory isolation', () => {
  test('attaches exact 78 static keys and 31 prototype keys including enumerable anovaftest === anovaftes', () => {
    const jStat = createFacade();
    const actualStatics = Object.keys(jStat).sort();
    const actualProto = Object.keys(jStat.prototype).sort();

    assert.strictEqual(actualStatics.length, 78);
    assert.strictEqual(actualProto.length, 31);
    assert.deepEqual(actualStatics, EXPECTED_STATICS);
    assert.deepEqual(actualProto, EXPECTED_PROTO);
    assert.deepEqual(Object.keys(jStat.models), ['ols']);

    const fullStaticSet = new Set(apiSurfaceData.EXPECTED_STATIC_KEYS);
    for (let i = 0; i < actualStatics.length; i += 1) {
      assert.strictEqual(
        fullStaticSet.has(actualStatics[i]),
        true,
        `extra static ${actualStatics[i]}`
      );
    }
    const fullProtoSet = new Set(apiSurfaceData.EXPECTED_PROTOTYPE_KEYS_V2);
    for (let i = 0; i < actualProto.length; i += 1) {
      assert.strictEqual(fullProtoSet.has(actualProto[i]), true, `extra proto ${actualProto[i]}`);
    }

    assert.strictEqual(jStat.prototype.anovaftest, jStat.prototype.anovaftes);
    assert.strictEqual(
      Object.prototype.propertyIsEnumerable.call(jStat.prototype, 'anovaftest'),
      true
    );
  });

  test('isolates instances and wrapped outputs across independent factories', () => {
    const jStatA = createFacade();
    const jStatB = createFacade();

    const sumA = jStatA([1, 2]).add(3);
    assert.strictEqual(sumA instanceof jStatA, true);
    assert.strictEqual(sumA instanceof jStatB, false);
    assert.deepEqual(sumA.toArray(), [4, 5]);

    const xA = jStatA.buildxmatrix(1, 2, 3);
    const yA = jStatA.buildymatrix([2, 4, 7]);
    const regA = jStatA.regresst(xA, yA, 2);
    assert.strictEqual(xA instanceof jStatA, true);
    assert.strictEqual(xA instanceof jStatB, false);
    assert.strictEqual(regA.regress instanceof jStatA, true);
    assert.strictEqual(regA.regress instanceof jStatB, false);
    assert.strictEqual(regA.yBar instanceof jStatA, true);
    assert.strictEqual(regA.anova.residuals instanceof jStatA, true);
  });
});

describe('linear algebra arithmetic statics (12 methods)', () => {
  test('covers all 12 arithmetic statics with plain arrays, scalars, jStat instances, and immutability', () => {
    const jStat = createFacade();
    const matA = [
      [1, 2],
      [3, 4],
    ];
    const matB = [
      [5, 6],
      [7, 8],
    ];
    const snapA = structuredClone(matA);
    const snapB = structuredClone(matB);

    assert.deepEqual(jStat.add(jStat(matA), jStat(matB)), [
      [6, 8],
      [10, 12],
    ]);
    assert.deepEqual(jStat.add(jStat([1, 2, 3]), 10), [11, 12, 13]);
    assert.deepEqual(jStat.subtract(jStat(matB), jStat(matA)), [
      [4, 4],
      [4, 4],
    ]);
    assertApproxDeepEqual(jStat.subtract([NaN], [1]), [NaN], 0);

    assertApproxDeepEqual(
      jStat.divide(
        jStat([
          [7, 10],
          [15, 22],
        ]),
        jStat(matA)
      ),
      [
        [1, 2],
        [3, 4],
      ],
      1e-10
    );
    const divScalar = jStat.divide(jStat([[6]]), jStat([[2]]));
    assert.strictEqual(typeof divScalar, 'number');
    assertApproxEqual(divScalar, 3, 1e-12);

    assert.strictEqual(jStat.multiply(2, 3), 6);
    assert.deepEqual(jStat.multiply(2, jStat([1, 2, 3])), [2, 4, 6]);
    assert.strictEqual(jStat.multiply(jStat([[1, 2, 3]]), jStat([[4], [5], [6]])), 32);
    assert.deepEqual(jStat.multiply(jStat(matA), jStat(matA)), [
      [7, 10],
      [15, 22],
    ]);

    assert.deepEqual(jStat.outer([2, -3], [4, 0, 5]), [
      [8, 0, 10],
      [-12, 0, -15],
    ]);
    assert.deepEqual(jStat.outer(jStat([1, 2]), jStat([3, 4])), [
      [3, 4],
      [6, 8],
    ]);

    assert.strictEqual(jStat.dot(jStat([1, 2, 3]), [5, -2, 10]), 31);
    assert.deepEqual(jStat.dot(jStat(matA), jStat(matB)), [17, 53]);
    assert.deepEqual(jStat.pow(jStat([2, 3]), 3), [8, 27]);
    assertApproxDeepEqual(jStat.exp(jStat([0, 1])), [1, Math.E], 1e-12);
    assertApproxDeepEqual(jStat.log(jStat([1, Math.E])), [0, 1], 1e-12);
    assert.deepEqual(jStat.abs(jStat([-1, 0, -5])), [1, 0, 5]);
    assertApproxEqual(jStat.norm(jStat([3, 4])), 5, 1e-12);
    assertApproxEqual(jStat.norm(jStat([-3, 4]), 1), 7, 1e-12);
    assertApproxEqual(jStat.angle(jStat([0, 1]), jStat([2, 2])), Math.PI / 4, 1e-10);
    assertApproxEqual(jStat.angle([1, 0], [0, 1]), Math.PI / 2, 1e-10);

    assert.deepEqual(matA, snapA);
    assert.deepEqual(matB, snapB);
  });
});

describe('linear algebra decomposition, solver, and PCA statics (17 methods)', () => {
  test('covers all 17 decomposition, solver, and PCA statics including HOUSEHOLDER-TRIDIAG-001', () => {
    const jStat = createFacade();
    const a2 = [
      [2, 1],
      [1, 3],
    ];
    const snapA2 = structuredClone(a2);

    assert.deepEqual(jStat.aug(jStat(a2), jStat([[5], [10]])), [
      [2, 1, 5],
      [1, 3, 10],
    ]);
    assertApproxDeepEqual(
      jStat.multiply(a2, jStat.inv(jStat(a2))),
      [
        [1, 0],
        [0, 1],
      ],
      1e-12
    );
    assert.strictEqual(jStat.det(jStat([[5]])), 5);
    assertApproxEqual(jStat.det(jStat(a2)), 5, 1e-12);
    assertApproxDeepEqual(
      jStat.gauss_elimination(
        jStat([
          [-1, 1],
          [0, 1],
        ]),
        jStat([[1], [1]])
      ),
      [0, 1],
      1e-12
    );
    assertApproxDeepEqual(
      jStat.gauss_jordan(jStat(a2), jStat([[5], [10]])),
      [
        [1, 0, 1],
        [0, 1, 3],
      ],
      1e-12
    );

    const upper = [
      [2, 5],
      [0, 3],
    ];
    const lower = [
      [3, 0],
      [-2, 4],
    ];
    assertApproxDeepEqual(jStat.triaUpSolve(jStat(upper), [19, 9]), [2, 3], 1e-12);
    assertApproxDeepEqual(jStat.triaUpSolve(jStat(upper), jStat([[19], [9]])), [[2], [3]], 1e-12);
    assertApproxDeepEqual(jStat.triaLowSolve(jStat(lower), [6, 8]), [2, 3], 1e-12);
    assertApproxDeepEqual(jStat.triaLowSolve(jStat(lower), jStat([[6], [8]])), [[2], [3]], 1e-12);

    const [L, U] = jStat.lu(jStat(a2));
    assertApproxDeepEqual(jStat.multiply(L, U), a2, 1e-12);

    const chol = jStat.cholesky(
      jStat([
        [4, 2],
        [2, 5],
      ])
    );
    assertApproxDeepEqual(
      chol,
      [
        [2, 0],
        [1, 2],
      ],
      1e-12
    );

    const [Q, R] = jStat.QR(jStat(a2));
    assertApproxDeepEqual(jStat.multiply(Q, R), a2, 1e-12);

    const dense3 = [
      [4, 2, 2],
      [2, 5, 1],
      [2, 1, 6],
    ];
    const dense4 = [
      [4, 1, -2, 2],
      [1, 2, 0, 1],
      [-2, 0, 3, -2],
      [2, 1, -2, -1],
    ];
    assertTridiagonalSymmetricTrace(jStat.householder(jStat(dense3)), dense3, 1e-10);
    assertTridiagonalSymmetricTrace(jStat.householder(dense4), dense4, 1e-10);

    const overA = [
      [1, 0],
      [1, 1],
      [1, 2],
      [1, 3],
    ];
    assertApproxDeepEqual(jStat.lstsq(jStat(overA), [2, 2, 4, 8]), [1, 2], 1e-10);
    assertApproxDeepEqual(
      jStat.lstsq(jStat(overA), jStat([[2], [2], [4], [8]])),
      [[1], [2]],
      1e-10
    );
    assertApproxDeepEqual(jStat.lstsq([[1], [2], [3], [4]], [2, 5, 6, 11]), [74 / 30], 1e-10);

    const diagDom = jStat([
      [4, 1],
      [1, 3],
    ]);
    const rhs = jStat([[1], [2]]);
    const x0 = jStat([[0], [0]]);
    const expectedSol = [[1 / 11], [7 / 11]];
    assertApproxDeepEqual(jStat.gauss_jacobi(diagDom, rhs, x0, 1e-10), expectedSol, 1e-8);
    assertApproxDeepEqual(jStat.gauss_seidel(diagDom, rhs, x0, 1e-10), expectedSol, 1e-8);
    assertApproxDeepEqual(jStat.SOR(diagDom, rhs, x0, 1e-10, 1.1), expectedSol, 1e-8);

    const [eigVecs, eigVals] = jStat.jacobi(
      jStat([
        [5, 2],
        [2, 2],
      ])
    );
    const sortedVals = eigVals.slice().sort();
    assertApproxDeepEqual(sortedVals, [1, 6], 1e-10);
    assert.strictEqual(eigVecs.length, 2);

    const pcaInput = [
      [1, 3, 5, 7, 9],
      [2, 1, 4, 7, 6],
    ];
    const [outX, D, Vt, Y] = jStat.PCA(jStat(pcaInput));
    assert.deepEqual(outX, pcaInput);
    assert.strictEqual(D.length, 2);
    assert.ok(D[0] >= D[1]);
    assert.strictEqual(Vt.length, 2);
    assert.strictEqual(Y.length, 2);
    assert.strictEqual(Y[0].length, 5);
    assert.deepEqual(a2, snapA2);
  });
});

describe('numerical analysis statics (9 methods)', () => {
  test('covers all 9 numerical statics including 6-arg rungekutta, optimize, and error boundaries', () => {
    const jStat = createFacade();

    const exactOde = Math.exp(-1);
    const rk2 = jStat.rungekutta(odeDeriv, 0.0625, 0.9375, 0, 1, 2);
    const rk4 = jStat.rungekutta(odeDeriv, 0.0625, 0.9375, 0, 1, 4);
    assertApproxEqual(rk2, exactOde, 1e-3);
    assertApproxEqual(rk4, exactOde, 1e-5);
    assert.ok(Math.abs(rk4 - exactOde) < Math.abs(rk2 - exactOde));
    assert.throws(() => jStat.rungekutta(odeDeriv, 0, 1, 0, 1, 4), RangeError);

    assertApproxEqual(jStat.simpson(poly3Integrand, 0, 2, 2), 44 / 3, 1e-12);
    assertApproxDeepEqual(jStat.romberg(poly3Integrand, 0, 2, 4), [44 / 3], 1e-12);

    const grid = [];
    const values = [];
    for (let k = 0; k <= 32; k += 1) {
      const x = k * 0.0625;
      grid.push(x);
      values.push(x * x * x * x - 3 * x * x + 2 * x + 5);
    }
    assertApproxDeepEqual(jStat.richardson(jStat(grid), jStat(values), 1, 0.25), [6], 1e-11);

    assertApproxEqual(jStat.gauss_quadrature(sqIntegrand, 0, 1, 3), 1 / 3, 1e-12);
    assertApproxEqual(jStat.gauss_quadrature(expIntegrand, 0, 1, 5), Math.E - 1, 1e-10);
    assert.throws(() => jStat.gauss_quadrature(sqIntegrand, 0, 1, 0), RangeError);

    assertApproxEqual(jStat.hermite(jStat([0, 1]), jStat([0, 1]), jStat([0, 2]), 0.5), 0.25, 1e-12);
    assertApproxEqual(jStat.lagrange(jStat([0, 1, 2]), jStat([0, 1, 4]), 1.5), 2.25, 1e-12);
    assertApproxEqual(jStat.cubic_spline(jStat([0, 1, 2]), jStat([0, 1, 0]), 0.5), 0.6875, 1e-12);

    const optMin = jStat.optimize(sqIntegrand, 2, 5);
    assert.strictEqual(optMin.converged, true);
    assertApproxEqual(optMin.minimum, 2, 1e-7);
    const optMax = jStat.optimize(Math.cos, 0, Math.PI, { maximum: true });
    assert.strictEqual(optMax.converged, true);
    assertApproxEqual(optMax.maximum, 0, 1e-7);
    assert.throws(() => jStat.optimize(sqIntegrand, 5, 2), RangeError);
  });
});

describe('linear algebra prototype wrappers — synchronous (11 methods)', () => {
  test('returns scalar numbers directly and wraps array/matrix outputs in jStat synchronously', () => {
    const jStat = createFacade();

    const added = jStat([1, 2, 3]).add(jStat([4, 5, 6]));
    assert.strictEqual(added instanceof jStat, true);
    assert.deepEqual(added.toArray(), [5, 7, 9]);

    const sub = jStat([10, 20]).subtract(3);
    assert.strictEqual(sub instanceof jStat, true);
    assert.deepEqual(sub.toArray(), [7, 17]);

    const divMat = jStat([
      [7, 10],
      [15, 22],
    ]).divide([
      [1, 2],
      [3, 4],
    ]);
    assert.strictEqual(divMat instanceof jStat, true);
    assertApproxDeepEqual(
      divMat.toArray(),
      [
        [1, 2],
        [3, 4],
      ],
      1e-10
    );
    const divScalar = jStat([[6]]).divide([[2]]);
    assert.strictEqual(typeof divScalar, 'number');
    assert.strictEqual(divScalar instanceof jStat, false);
    assertApproxEqual(divScalar, 3, 1e-12);

    const mulMat = jStat([[1, 2, 3]]).multiply(5);
    assert.strictEqual(mulMat instanceof jStat, true);
    assert.deepEqual(mulMat.toArray(), [5, 10, 15]);
    const mulScalar = jStat([[1, 2, 3]]).multiply([[4], [5], [6]]);
    assert.strictEqual(typeof mulScalar, 'number');
    assert.strictEqual(mulScalar instanceof jStat, false);
    assert.strictEqual(mulScalar, 32);

    const dotScalar = jStat([1, 2, 3]).dot([5, -2, 10]);
    assert.strictEqual(typeof dotScalar, 'number');
    assert.strictEqual(dotScalar instanceof jStat, false);
    assert.strictEqual(dotScalar, 31);
    const dotMat = jStat([
      [1, 2],
      [3, 4],
    ]).dot([
      [5, 6],
      [7, 8],
    ]);
    assert.strictEqual(dotMat instanceof jStat, true);
    assert.deepEqual(dotMat.toArray(), [17, 53]);

    const powered = jStat([2, 3]).pow(2);
    assert.strictEqual(powered instanceof jStat, true);
    assert.deepEqual(powered.toArray(), [4, 9]);

    const expRes = jStat([0, 1]).exp();
    assert.strictEqual(expRes instanceof jStat, true);
    assertApproxDeepEqual(expRes.toArray(), [1, Math.E], 1e-12);

    const logRes = jStat([1, Math.E]).log();
    assert.strictEqual(logRes instanceof jStat, true);
    assertApproxDeepEqual(logRes.toArray(), [0, 1], 1e-12);

    const absRes = jStat([-3, 4]).abs();
    assert.strictEqual(absRes instanceof jStat, true);
    assert.deepEqual(absRes.toArray(), [3, 4]);

    const normDefault = jStat([3, 4]).norm();
    const normL1 = jStat([-3, 4]).norm(1);
    assert.strictEqual(typeof normDefault, 'number');
    assert.strictEqual(normDefault instanceof jStat, false);
    assertApproxEqual(normDefault, 5, 1e-12);
    assertApproxEqual(normL1, 7, 1e-12);

    const ang = jStat([0, 1]).angle(jStat([2, 2]));
    assert.strictEqual(typeof ang, 'number');
    assert.strictEqual(ang instanceof jStat, false);
    assertApproxEqual(ang, Math.PI / 4, 1e-10);
  });
});

describe('linear algebra prototype wrappers — deferred (11 methods)', () => {
  test('defers all 11 prototype methods by 15 ms with lazy evaluation and chains this', (t) => {
    const jStat = createFacade();
    t.mock.timers.enable({ apis: ['setTimeout'] });
    try {
      const lazyInst = jStat([1, 2, 3]);
      const addVal = runMockDeferred(t, lazyInst, 'add', 10, 100);
      assert.strictEqual(addVal instanceof jStat, true);
      assert.deepEqual(addVal.toArray(), [110, 12, 13]);

      const subVal = runMockDeferred(t, jStat([5, 6]), 'subtract', 2);
      assert.strictEqual(subVal instanceof jStat, true);
      assert.deepEqual(subVal.toArray(), [3, 4]);

      const divScalar = runMockDeferred(t, jStat([[6]]), 'divide', [[2]]);
      assert.strictEqual(typeof divScalar, 'number');
      assertApproxEqual(divScalar, 3, 1e-12);

      const divMat = runMockDeferred(t, jStat([10, 20]), 'divide', 5);
      assert.strictEqual(divMat instanceof jStat, true);
      assert.deepEqual(divMat.toArray(), [2, 4]);

      const mulScalar = runMockDeferred(t, jStat([[1, 2, 3]]), 'multiply', [[4], [5], [6]]);
      assert.strictEqual(typeof mulScalar, 'number');
      assert.strictEqual(mulScalar, 32);

      const mulMat = runMockDeferred(t, jStat([1, 2]), 'multiply', 3);
      assert.strictEqual(mulMat instanceof jStat, true);
      assert.deepEqual(mulMat.toArray(), [3, 6]);

      const dotScalar = runMockDeferred(t, jStat([1, 2, 3]), 'dot', [5, -2, 10]);
      assert.strictEqual(typeof dotScalar, 'number');
      assert.strictEqual(dotScalar, 31);

      const dotMat = runMockDeferred(
        t,
        jStat([
          [1, 2],
          [3, 4],
        ]),
        'dot',
        [
          [5, 6],
          [7, 8],
        ]
      );
      assert.strictEqual(dotMat instanceof jStat, true);
      assert.deepEqual(dotMat.toArray(), [17, 53]);

      const powVal = runMockDeferred(t, jStat([2, 3]), 'pow', 3);
      assert.strictEqual(powVal instanceof jStat, true);
      assert.deepEqual(powVal.toArray(), [8, 27]);

      const expVal = runMockDeferred(t, jStat([0, 1]), 'exp', undefined);
      assert.strictEqual(expVal instanceof jStat, true);
      assertApproxDeepEqual(expVal.toArray(), [1, Math.E], 1e-12);

      const logVal = runMockDeferred(t, jStat([1, Math.E]), 'log', undefined);
      assert.strictEqual(logVal instanceof jStat, true);
      assertApproxDeepEqual(logVal.toArray(), [0, 1], 1e-12);

      const absVal = runMockDeferred(t, jStat([-2, 5]), 'abs', undefined);
      assert.strictEqual(absVal instanceof jStat, true);
      assert.deepEqual(absVal.toArray(), [2, 5]);

      const normDefault = runMockDeferred(t, jStat([3, 4]), 'norm', undefined);
      assert.strictEqual(typeof normDefault, 'number');
      assertApproxEqual(normDefault, 5, 1e-12);

      const normL1 = runMockDeferred(t, jStat([-1, 2, -3]), 'norm', 1);
      assert.strictEqual(typeof normL1, 'number');
      assertApproxEqual(normL1, 6, 1e-12);

      const angVal = runMockDeferred(t, jStat([0, 1]), 'angle', [2, 2]);
      assert.strictEqual(typeof angVal, 'number');
      assertApproxEqual(angVal, Math.PI / 4, 1e-10);
    } finally {
      t.mock.timers.reset();
    }
  });

  test('delivers deferred callback asynchronously over real setTimeout', async () => {
    const jStat = createFacade();
    const inst = jStat([3, 4]);
    let returned;
    const outcome = await new Promise((resolve) => {
      function onRealDone(value) {
        resolve({ value, context: this });
      }
      returned = inst.norm(undefined, onRealDone);
    });
    assert.strictEqual(returned, inst);
    assert.strictEqual(outcome.context, inst);
    assert.strictEqual(typeof outcome.value, 'number');
    assertApproxEqual(outcome.value, 5, 1e-12);
  });
});

describe('v2-fixes expectations for linearalgebra, hypothesis, and regression', () => {
  test('passes all 14 v2-fixes expectation specs via evaluateV2Spec(..., { isV2: true })', async () => {
    const jStat = createFacade();
    const specs = [...linalgExpectations, ...hypothesisExpectations, ...regressionExpectations];
    assert.strictEqual(specs.length, 14);

    for (let i = 0; i < specs.length; i += 1) {
      const spec = specs[i];
      const result = await evaluateV2Spec(spec, { isV2: true, api: jStat });
      assert.strictEqual(
        result.outcome,
        'pass',
        `${spec.id} failed: ${result.error ? result.error.message : result.outcome}`
      );
    }
  });
});
