'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const {
  jStat,
  assertApproxEqual,
  assertRelativeEqual,
} = require('../helpers.js');

describe('jStat.factorial and jStat.factorialln', () => {
  test('compute exact integer factorials, half-integer factorial, and log-factorials', () => {
    let expected = 1;
    for (let n = 0; n <= 15; n += 1) {
      if (n > 0) {
        expected *= n;
      }
      assert.equal(jStat.factorial(n), expected, `factorial(${n})`);
    }

    assertApproxEqual(jStat.factorial(0.5), Math.sqrt(Math.PI) / 2, 1e-7);

    assert.equal(jStat.factorialln(0), 0);
    assertApproxEqual(jStat.factorialln(1), 0, 1e-12);
    for (const n of [2, 5, 10, 20]) {
      assertRelativeEqual(
        jStat.factorialln(n),
        Math.log(jStat.factorial(n)),
        1e-11,
        `factorialln(${n})`
      );
    }
  });

  test('overflow factorial above 170 while factorialln remains finite', () => {
    assert.ok(Number.isFinite(jStat.factorial(170)));
    assert.equal(jStat.factorial(171), Infinity);
    assert.ok(Number.isFinite(jStat.factorialln(171)));
    assertApproxEqual(jStat.factorialln(171), jStat.gammaln(172), 1e-12);
  });

  test('return NaN for negative inputs', () => {
    for (const n of [-5, -1, -0.5]) {
      assert.ok(Number.isNaN(jStat.factorial(n)), `factorial(${n})`);
      assert.ok(Number.isNaN(jStat.factorialln(n)), `factorialln(${n})`);
    }
  });
});

describe('jStat.combination and jStat.combinationln', () => {
  test('compute direct branch values (n <= 170, m <= 170) and symmetry', () => {
    assert.equal(jStat.combination(5, 2), 10);
    assert.equal(jStat.combination(10, 0), 1);
    assert.equal(jStat.combination(10, 10), 1);
    assertApproxEqual(jStat.combination(170, 2), 14365, 1e-9);
    assertApproxEqual(jStat.combination(12, 4), jStat.combination(12, 8), 1e-10);
  });

  test('use the logarithmic branch when n > 170 or m > 170', () => {
    assertRelativeEqual(jStat.combination(171, 2), 14535, 1e-10);
    assertRelativeEqual(jStat.combination(200, 3), 1313400, 1e-10);
    assertRelativeEqual(jStat.combination(200, 198), 19900, 1e-10);
    assertApproxEqual(
      jStat.combinationln(200, 30),
      jStat.combinationln(200, 170),
      1e-10
    );
  });

  test('match ln(combination) on small inputs and keep combinationln finite when combination overflows', () => {
    for (const [n, m] of [
      [5, 2],
      [10, 4],
    ]) {
      assertApproxEqual(
        jStat.combinationln(n, m),
        Math.log(jStat.combination(n, m)),
        1e-11,
        `combinationln(${n}, ${m})`
      );
    }

    assert.equal(jStat.combination(1100, 550), Infinity);
    const largeLn = jStat.combinationln(1100, 550);
    assert.ok(Number.isFinite(largeLn));
    assertRelativeEqual(largeLn, 758.7343472610455, 1e-12);
  });

  test('return NaN for negative inputs or m > n', () => {
    for (const [n, m] of [
      [5, 6],
      [-1, 2],
      [5, -1],
      [100, 171],
    ]) {
      assert.ok(Number.isNaN(jStat.combination(n, m)), `combination(${n}, ${m})`);
      assert.ok(
        Number.isNaN(jStat.combinationln(n, m)),
        `combinationln(${n}, ${m})`
      );
    }
  });
});

describe('jStat.permutation', () => {
  test('computes exact integer permutations and matches C(n, m) * m!', () => {
    assert.equal(jStat.permutation(5, 0), 1);
    assert.equal(jStat.permutation(5, 2), 20);
    assert.equal(jStat.permutation(5, 5), 120);

    for (const [n, m] of [
      [8, 3],
      [10, 4],
    ]) {
      assertApproxEqual(
        jStat.permutation(n, m),
        jStat.combination(n, m) * jStat.factorial(m),
        1e-9,
        `permutation(${n}, ${m})`
      );
    }
  });

  test('returns NaN for m > n or negative n', () => {
    for (const [n, m] of [
      [5, 6],
      [-1, 2],
    ]) {
      assert.ok(Number.isNaN(jStat.permutation(n, m)), `permutation(${n}, ${m})`);
    }
  });
});
