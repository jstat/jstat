'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, assertApproxEqual } = require('../helpers.js');

function expectedPooledZ(p1, n1, p2, n2) {
  const pooled = (p1 * n1 + p2 * n2) / (n1 + n2);
  const se = Math.sqrt(pooled * (1 - pooled) * (1 / n1 + 1 / n2));
  return (p1 - p2) / se;
}

describe('jStat.fn difference of proportions', () => {
  test('oneSidedDifferenceOfProportions and twoSidedDifferenceOfProportions match closed-form pooled z-test', () => {
    const cases = [
      { p1: 0.12, n1: 500, p2: 0.14, n2: 1000, refOne: 0.14137272996638717 },
      { p1: 0.5, n1: 134, p2: 0.51, n2: 101, refOne: 0.4396787610462225 },
    ];
    const inst = jStat();

    for (const { p1, n1, p2, n2, refOne } of cases) {
      const z = expectedPooledZ(p1, n1, p2, n2);
      const expectedOne = jStat.ztest(z, 1);
      const expectedTwo = jStat.ztest(z, 2);

      const fnOne = jStat.fn.oneSidedDifferenceOfProportions(p1, n1, p2, n2);
      const instOne = inst.oneSidedDifferenceOfProportions(p1, n1, p2, n2);
      const fnTwo = jStat.fn.twoSidedDifferenceOfProportions(p1, n1, p2, n2);
      const instTwo = inst.twoSidedDifferenceOfProportions(p1, n1, p2, n2);

      assertApproxEqual(fnOne, expectedOne, 1e-12);
      assertApproxEqual(fnOne, refOne, 1e-12);
      assertApproxEqual(instOne, fnOne, 1e-12);

      assertApproxEqual(fnTwo, expectedTwo, 1e-12);
      assertApproxEqual(fnTwo, 2 * refOne, 1e-12);
      assertApproxEqual(instTwo, fnTwo, 1e-12);
      assertApproxEqual(fnTwo, 2 * fnOne, 1e-12);
    }
  });

  test('handles equal proportions and is symmetric when swapping samples', () => {
    const inst = jStat();

    assertApproxEqual(jStat.fn.oneSidedDifferenceOfProportions(0.4, 100, 0.4, 200), 0.5, 1e-12);
    assertApproxEqual(jStat.fn.twoSidedDifferenceOfProportions(0.4, 100, 0.4, 200), 1, 1e-12);
    assertApproxEqual(inst.oneSidedDifferenceOfProportions(0.4, 100, 0.4, 200), 0.5, 1e-12);
    assertApproxEqual(inst.twoSidedDifferenceOfProportions(0.4, 100, 0.4, 200), 1, 1e-12);

    assertApproxEqual(
      inst.oneSidedDifferenceOfProportions(0.14, 1000, 0.12, 500),
      inst.oneSidedDifferenceOfProportions(0.12, 500, 0.14, 1000),
      1e-12
    );
    assertApproxEqual(
      inst.twoSidedDifferenceOfProportions(0.14, 1000, 0.12, 500),
      inst.twoSidedDifferenceOfProportions(0.12, 500, 0.14, 1000),
      1e-12
    );
  });

  test('handles [0, 1] inclusive boundary proportions, swap symmetry, and identical-endpoint NaN', () => {
    const inst = jStat();
    const boundaryCases = [
      {
        p1: 0,
        n1: 20,
        p2: 0.2,
        n2: 20,
        refOne: 0.017507490509831254,
        refTwo: 0.03501498101966251,
      },
      {
        p1: 0,
        n1: 10,
        p2: 1,
        n2: 10,
        refOne: 3.872108215522042e-6,
        refTwo: 7.744216431044084e-6,
      },
      {
        p1: 0,
        n1: 30,
        p2: 0.1,
        n2: 70,
        refOne: 0.03624304254342324,
        refTwo: 0.07248608508684648,
      },
    ];

    for (const { p1, n1, p2, n2, refOne, refTwo } of boundaryCases) {
      assertApproxEqual(jStat.fn.oneSidedDifferenceOfProportions(p1, n1, p2, n2), refOne, 1e-12);
      assertApproxEqual(jStat.fn.twoSidedDifferenceOfProportions(p1, n1, p2, n2), refTwo, 1e-12);
      assertApproxEqual(inst.oneSidedDifferenceOfProportions(p1, n1, p2, n2), refOne, 1e-12);
      assertApproxEqual(inst.twoSidedDifferenceOfProportions(p1, n1, p2, n2), refTwo, 1e-12);

      assertApproxEqual(jStat.fn.oneSidedDifferenceOfProportions(p2, n2, p1, n1), refOne, 1e-12);
      assertApproxEqual(jStat.fn.twoSidedDifferenceOfProportions(p2, n2, p1, n1), refTwo, 1e-12);
      assertApproxEqual(inst.oneSidedDifferenceOfProportions(p2, n2, p1, n1), refOne, 1e-12);
      assertApproxEqual(inst.twoSidedDifferenceOfProportions(p2, n2, p1, n1), refTwo, 1e-12);
    }

    for (const args of [
      [0, 50, 0, 50],
      [0, 50, 0, 100],
      [1, 50, 1, 50],
      [1, 50, 1, 100],
    ]) {
      assert.equal(Number.isNaN(jStat.fn.oneSidedDifferenceOfProportions(...args)), true);
      assert.equal(Number.isNaN(jStat.fn.twoSidedDifferenceOfProportions(...args)), true);
      assert.equal(Number.isNaN(inst.oneSidedDifferenceOfProportions(...args)), true);
      assert.equal(Number.isNaN(inst.twoSidedDifferenceOfProportions(...args)), true);
    }
  });

  test('throws an error for invalid proportions (< 0 or > 1)', () => {
    const invalidInputs = [
      [-0.1, 100, 0.5, 100],
      [1.01, 100, 0.5, 100],
      [0.5, 100, -0.2, 100],
      [0.5, 100, 1.5, 100],
    ];
    const expectedError = /Proportions should be between 0 and 1, inclusive/;
    const inst = jStat();

    for (const args of invalidInputs) {
      assert.throws(() => jStat.fn.oneSidedDifferenceOfProportions(...args), expectedError);
      assert.throws(() => jStat.fn.twoSidedDifferenceOfProportions(...args), expectedError);
      assert.throws(() => inst.oneSidedDifferenceOfProportions(...args), expectedError);
      assert.throws(() => inst.twoSidedDifferenceOfProportions(...args), expectedError);
    }
  });
});
