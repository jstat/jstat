'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, assertApproxEqual } = require('../helpers.js');

describe('jStat.erf and jStat.erfc', () => {
  test('erf is odd and matches known reference values', () => {
    const tol = 1e-12;
    for (const x of [0, 0.25, 0.5, 1, 2, 3]) {
      assertApproxEqual(
        jStat.erf(-x),
        -jStat.erf(x),
        tol,
        `erf oddness at x=${x}`
      );
    }

    assertApproxEqual(jStat.erf(0), 0, tol);
    assertApproxEqual(jStat.erf(0.5), 0.5204998778130465, tol);
    assertApproxEqual(jStat.erf(1), 0.8427007929497149, tol);
    assertApproxEqual(jStat.erf(2), 0.9953222650189527, tol);
  });

  test('erf(x) + erfc(x) equals 1 and erfc matches reference values', () => {
    const tol = 1e-12;
    for (const x of [-3, -2, -1, -0.5, 0, 0.5, 1, 2, 3]) {
      assertApproxEqual(
        jStat.erf(x) + jStat.erfc(x),
        1,
        tol,
        `erf(${x}) + erfc(${x})`
      );
    }

    assertApproxEqual(jStat.erfc(0), 1, tol);
    assertApproxEqual(jStat.erfc(1), 0.15729920705028513, tol);
    assertApproxEqual(jStat.erfc(-1), 1.842700792949715, tol);
  });
});

describe('jStat.erfcinv', () => {
  test('returns 100 at p <= 0 and -100 at p >= 2', () => {
    assert.equal(jStat.erfcinv(0), 100);
    assert.equal(jStat.erfcinv(-0.5), 100);
    assert.equal(jStat.erfcinv(2), -100);
    assert.equal(jStat.erfcinv(2.5), -100);
  });

  test('inverts erfc across (0, 2) and is antisymmetric around p = 1', () => {
    for (const p of [
      1e-6, 0.001, 0.01, 0.1, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.9, 1.999,
    ]) {
      assertApproxEqual(
        jStat.erfc(jStat.erfcinv(p)),
        p,
        1e-8,
        `erfc(erfcinv(${p}))`
      );
    }

    for (const x of [-2, -1, -0.5, 0, 0.5, 1, 2]) {
      assertApproxEqual(
        jStat.erfcinv(jStat.erfc(x)),
        x,
        1e-7,
        `erfcinv(erfc(${x}))`
      );
    }

    assertApproxEqual(jStat.erfcinv(1), 0, 1e-12);
    for (const p of [0.01, 0.25, 0.5, 0.75]) {
      assertApproxEqual(
        jStat.erfcinv(2 - p),
        -jStat.erfcinv(p),
        1e-12,
        `erfcinv symmetry at p=${p}`
      );
    }
  });
});
