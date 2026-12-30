'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const {
  jStat,
  assertApproxEqual,
  withSeededRandom,
} = require('../helpers.js');

function assertMatrixShape(mat, rows, cols, label) {
  assert.ok(Array.isArray(mat), `${label}: outer value must be an array`);
  assert.equal(mat.length, rows, `${label}: row count`);
  for (let r = 0; r < rows; r += 1) {
    assert.ok(Array.isArray(mat[r]), `${label}: row ${r} must be an array`);
    assert.equal(mat[r].length, cols, `${label}: row ${r} col count`);
    for (let c = 0; c < cols; c += 1) {
      assert.equal(typeof mat[r][c], 'number', `${label}[${r}][${c}] type`);
      assert.ok(Number.isFinite(mat[r][c]), `${label}[${r}][${c}] finite`);
    }
  }
}

describe('jStat.randn and scalar jStat.randg', () => {
  test('produce identical repeatable output under the same seed and diverge under different seeds', () => {
    function drawBatch() {
      return {
        scalarNormalA: jStat.randn(),
        scalarNormalB: jStat.randn(),
        matrixNormal: jStat.randn(2, 3),
        gammaBelowOne: jStat.randg(0.5),
        gammaAtOne: jStat.randg(1),
        gammaAboveOneA: jStat.randg(2.5),
        gammaAboveOneB: jStat.randg(5),
      };
    }

    const first = withSeededRandom('special-samplers-repeat', drawBatch);
    const second = withSeededRandom('special-samplers-repeat', drawBatch);
    const other = withSeededRandom('special-samplers-other', drawBatch);

    assert.deepEqual(first, second);
    assert.notDeepEqual(first, other);
  });

  test('randn returns a finite scalar, n x n square matrix, or n x m rectangular matrix', () => {
    withSeededRandom('special-randn-shapes', () => {
      const scalar = jStat.randn();
      assert.equal(typeof scalar, 'number');
      assert.ok(Number.isFinite(scalar));

      assertMatrixShape(jStat.randn(3), 3, 3, 'randn(3)');
      assertMatrixShape(jStat.randn(2, 4), 2, 4, 'randn(2, 4)');
      assertMatrixShape(jStat.randn(1, 3), 1, 3, 'randn(1, 3)');
      assertMatrixShape(jStat.randn(3, 1), 3, 1, 'randn(3, 1)');
    });
  });

  test('scalar randg returns positive finite draws for shapes below, at, and above 1', () => {
    // Note: randg(shape, n, m) throws in 1.x and is fixed in v2 (ADR-004); T011 owns that gate.
    withSeededRandom('special-randg-positive', () => {
      for (const shape of [0.5, 1, 2.5, 5]) {
        for (let i = 0; i < 25; i += 1) {
          const val = jStat.randg(shape);
          assert.equal(typeof val, 'number');
          assert.ok(
            Number.isFinite(val) && val > 0,
            `randg(${shape}) draw ${i} must be finite and > 0`
          );
        }
      }
    });
  });

  test('randn seeded sample mean and variance match N(0, 1) within 5 standard errors', () => {
    const N = 10000;
    const samples = withSeededRandom('special-randn-moments', () =>
      Array.from({ length: N }, () => jStat.randn())
    );

    const meanTol = 5 / Math.sqrt(N);
    const varTol = 5 * Math.sqrt(2 / (N - 1));

    assertApproxEqual(jStat.mean(samples), 0, meanTol, 'randn sample mean');
    assertApproxEqual(
      jStat.variance(samples, true),
      1,
      varTol,
      'randn sample variance'
    );
  });

  test('scalar randg seeded sample moments match Gamma(shape, 1) within 5 standard errors', () => {
    const N = 10000;
    for (const shape of [0.5, 1, 2.5, 5]) {
      const samples = withSeededRandom(`special-randg-moments-${shape}`, () =>
        Array.from({ length: N }, () => jStat.randg(shape))
      );

      assert.ok(
        samples.every((val) => Number.isFinite(val) && val > 0),
        `randg(${shape}) all draws finite and positive`
      );

      // Gamma(k, 1): mean = k, var = k, excess kurtosis = 6 / k,
      // so SE(mean) = sqrt(k / N) and SE(s^2) ~= sqrt((2k^2 + 6k) / N).
      const meanTol = 5 * Math.sqrt(shape / N);
      const varTol = 5 * Math.sqrt((2 * shape * shape + 6 * shape) / N);

      assertApproxEqual(
        jStat.mean(samples),
        shape,
        meanTol,
        `randg(${shape}) sample mean`
      );
      assertApproxEqual(
        jStat.variance(samples, true),
        shape,
        varTol,
        `randg(${shape}) sample variance`
      );
    }
  });
});
