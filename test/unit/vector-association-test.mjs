import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { describe, test } from 'node:test';
import { variance } from '../../src/core/vector/dispersion.ts';
import * as associationModule from '../../src/core/vector/association.ts';
import { corrcoeff, covariance, spearmancoeff } from '../../src/core/vector/association.ts';

const require = createRequire(import.meta.url);
const jStat = require('../fixtures/jstat-1.9.6.js');
const { assertApproxEqual } = require('../helpers.js');

const TOL = 1e-12;

const EXPECTED_EXPORTS = ['corrcoeff', 'covariance', 'spearmancoeff'];

const PARITY_PAIRS = [
  [[], []],
  [[1], [2]],
  [
    [1, 2],
    [3, 4],
  ],
  [
    [1, 2, 3, 4],
    [4, 5, 6, 7],
  ],
  [
    [1, 2, 3, 4],
    [7, 6, 5, 4],
  ],
  [
    [1, 2, 4, 8],
    [3, 1, 5, 2],
  ],
  [
    [-2, -1, 0, 1, 2],
    [4, 1, 0, 1, 4],
  ],
  [
    [1, 2, 3, 4],
    [5, 5, 9, 7],
  ],
  [
    [1, 2, 2, 4],
    [5, 2, 5, 7],
  ],
  [
    [1, 2, 3, 4],
    [5, 5, 5, 5],
  ],
  [
    [1, 2, 3, 4],
    [5, 6, 7],
  ],
  [
    [1, NaN, 3],
    [2, 4, 6],
  ],
];

describe('src/core/vector/association.ts module surface', () => {
  test('exports exactly the 3 association functions', () => {
    const exportedKeys = Object.keys(associationModule).sort();
    assert.deepEqual(exportedKeys, EXPECTED_EXPORTS);

    for (const key of exportedKeys) {
      assert.equal(typeof associationModule[key], 'function');
    }
  });
});

describe('covariance', () => {
  test('computes sample covariance and obeys symmetry, self-covariance, and bilinearity', () => {
    assertApproxEqual(covariance([1, 2, 3, 4], [4, 5, 6, 7]), 5 / 3, TOL);
    const seq0to10 = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    assertApproxEqual(covariance(seq0to10, seq0to10), 11, TOL);

    const x = [1, 2, 4, 8];
    const y = [3, 1, 5, 2];
    const base = covariance(x, y);
    assertApproxEqual(base, covariance(y, x), TOL);
    assertApproxEqual(covariance(x, x), variance(x, true), TOL);
    const shiftedX = x.map((v) => v + 12);
    const shiftedY = y.map((v) => v - 7);
    assertApproxEqual(covariance(shiftedX, shiftedY), base, TOL);

    const scaledX = x.map((v) => v * 3);
    const scaledY = y.map((v) => v * -2);
    assertApproxEqual(covariance(scaledX, scaledY), -6 * base, TOL);
  });

  test('handles empty, singleton, constant, and unequal-length boundary cases', () => {
    assert.equal(Object.is(covariance([], []), -0), true);
    assert.equal(Number.isNaN(covariance([1], [2])), true);
    assert.equal(covariance([5, 5, 5], [1, 2, 3]), 0);
    assert.equal(Number.isNaN(covariance([1, 2, 3, 4], [5, 6, 7])), true);
    assert.equal(Number.isNaN(covariance([1, 2], [1, 2, 10])), true);
    assert.equal(Number.isNaN(covariance([], [1, 2])), true);
    assert.equal(Number.isNaN(covariance([1, 2], [])), true);
  });
});

describe('corrcoeff', () => {
  test('satisfies bounds, collinearity, orthogonality, symmetry, and affine invariance', () => {
    assertApproxEqual(corrcoeff([1, 2, 3, 4], [4, 5, 6, 7]), 1, TOL);
    assertApproxEqual(corrcoeff([1, 2, 3, 4], [7, 6, 5, 4]), -1, TOL);
    assertApproxEqual(corrcoeff([-2, -1, 0, 1, 2], [4, 1, 0, 1, 4]), 0, TOL);

    const x = [1, 2, 3, 4, 5];
    const y = [2, 1, 4, 3, 8];
    const r = corrcoeff(x, y);
    assert.equal(r >= -1 && r <= 1, true);
    assertApproxEqual(r, corrcoeff(y, x), TOL);

    // Affine invariance: corrcoeff(a*x + b, c*y + d) = sign(a*c) * corrcoeff(x, y).
    const posX = x.map((v) => 3 * v + 10);
    const posY = y.map((v) => 0.5 * v - 4);
    assertApproxEqual(corrcoeff(posX, posY), r, TOL);

    const negX = x.map((v) => -2 * v + 7);
    const posY2 = y.map((v) => 4 * v + 1);
    assertApproxEqual(corrcoeff(negX, posY2), -r, TOL);
  });

  test('returns NaN for constant, empty, singleton, and unequal-length vectors', () => {
    assert.equal(Number.isNaN(corrcoeff([1, 1, 1], [1, 2, 3])), true);
    assert.equal(Number.isNaN(corrcoeff([], [])), true);
    assert.equal(Number.isNaN(corrcoeff([1], [2])), true);
    assert.equal(Number.isNaN(corrcoeff([1, 2, 3, 4], [5, 6, 7])), true);
    assert.equal(Number.isNaN(corrcoeff([1, 2], [1, 2, 10])), true);
    assert.equal(Number.isNaN(corrcoeff([], [1, 2])), true);
  });
});

describe('spearmancoeff', () => {
  test('computes rank correlation with distinct values, ties, all-ties, and unequal lengths', () => {
    assertApproxEqual(spearmancoeff([1, 2, 3, 4], [5, 6, 9, 7]), 0.8, TOL);
    assertApproxEqual(spearmancoeff([1, 2, 3, 4], [5, 5, 9, 7]), 0.7378647873726218, TOL);
    assertApproxEqual(spearmancoeff([1, 2, 2, 4], [5, 2, 5, 7]), 0.5, TOL);
    assertApproxEqual(spearmancoeff([1, 2, 3, 4], [10, 20, 30, 40]), 1, TOL);
    assertApproxEqual(spearmancoeff([1, 2, 3, 4], [40, 30, 20, 10]), -1, TOL);
    assert.equal(Number.isNaN(spearmancoeff([1, 2, 3, 4], [5, 5, 5, 5])), true);
    assert.equal(Number.isNaN(spearmancoeff([1, 2, 3, 4], [5, 6, 7])), true);
    assert.equal(Number.isNaN(spearmancoeff([1, 2], [1, 2, 10])), true);
    assert.equal(Number.isNaN(spearmancoeff([], [1, 2])), true);
    assert.equal(Number.isNaN(spearmancoeff([], [])), true);
    assert.equal(Number.isNaN(spearmancoeff([1], [2])), true);
  });

  test('is symmetric and invariant under strictly increasing monotone transforms', () => {
    const x = [1, 2, 3, 4, 5, 6];
    const y = [2, 1, 5, 4, 6, 3];
    const base = spearmancoeff(x, y);

    assertApproxEqual(base, 0.5428571428571429, TOL);
    assertApproxEqual(spearmancoeff(y, x), base, TOL);

    // Strictly increasing monotone transforms leave Spearman correlation invariant.
    const expX = x.map((v) => Math.exp(v));
    const cubeY = y.map((v) => v ** 3);
    assertApproxEqual(spearmancoeff(expX, cubeY), base, TOL);

    const logX = x.map((v) => Math.log(v));
    const linY = y.map((v) => 2 * v + 10);
    assertApproxEqual(spearmancoeff(logX, linY), base, TOL);

    // Strictly decreasing transform on one variable negates Spearman correlation.
    const negX = x.map((v) => -v);
    assertApproxEqual(spearmancoeff(negX, y), -base, TOL);

    const invX = x.map((v) => 1 / v);
    assertApproxEqual(spearmancoeff(invX, y), -base, TOL);
  });
});

describe('input immutability across all 3 association functions', () => {
  test('never mutate frozen input arrays', () => {
    const frozenX = Object.freeze([3, 1, 4, 2]);
    const frozenY = Object.freeze([5, 2, 5, 7]);

    assert.equal(Number.isFinite(covariance(frozenX, frozenY)), true);
    assert.equal(Number.isFinite(corrcoeff(frozenX, frozenY)), true);
    assert.equal(Number.isFinite(spearmancoeff(frozenX, frozenY)), true);

    assert.deepEqual(frozenX, [3, 1, 4, 2]);
    assert.deepEqual(frozenY, [5, 2, 5, 7]);
  });
});

describe('differential oracle parity with 1.x dist/jstat.js', () => {
  test('all 3 association functions match 1.x dist/jstat.js bit-for-bit across fixtures', () => {
    for (const [x, y] of PARITY_PAIRS) {
      const label = `${JSON.stringify(x)}, ${JSON.stringify(y)}`;
      assert.equal(
        Object.is(covariance(x, y), jStat.covariance(x, y)),
        true,
        `covariance(${label})`
      );
      assert.equal(Object.is(corrcoeff(x, y), jStat.corrcoeff(x, y)), true, `corrcoeff(${label})`);
      assert.equal(
        Object.is(spearmancoeff(x, y), jStat.spearmancoeff(x, y)),
        true,
        `spearmancoeff(${label})`
      );
    }
  });
});
