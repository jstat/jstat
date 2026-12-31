'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const {
  jStat,
  createSeededRandom,
  withSeededRandom,
} = require('../helpers.js');

describe('jStat._random_fn direct behavioral coverage', () => {
  test('default jStat._random_fn returns finite numbers in [0, 1) without mutating itself', () => {
    const origFn = jStat._random_fn;
    assert.equal(typeof origFn, 'function');

    for (let i = 0; i < 5; i += 1) {
      const value = jStat._random_fn();
      assert.equal(typeof value, 'number');
      assert.ok(Number.isFinite(value), `expected finite draw, got ${value}`);
      assert.ok(value >= 0 && value < 1, `expected draw in [0, 1), got ${value}`);
    }

    assert.equal(jStat._random_fn, origFn);
  });

  test('direct jStat._random_fn calls follow withSeededRandom and restore the original RNG', () => {
    const origFn = jStat._random_fn;
    const reference = createSeededRandom(4242);
    const expected = Array.from({ length: 5 }, () => reference());

    const actual = withSeededRandom(4242, () =>
      Array.from({ length: 5 }, () => jStat._random_fn())
    );

    assert.deepEqual(actual, expected);
    assert.equal(jStat._random_fn, origFn);
  });

  test('direct jStat._random_fn calls follow jStat.setRandom and restore cleanly in finally', () => {
    const origFn = jStat._random_fn;
    const reference = createSeededRandom(9001);
    const expected = Array.from({ length: 5 }, () => reference());

    try {
      jStat.setRandom(createSeededRandom(9001));
      const actual = Array.from({ length: 5 }, () => jStat._random_fn());
      assert.deepEqual(actual, expected);
    } finally {
      jStat.setRandom(origFn);
    }

    assert.equal(jStat._random_fn, origFn);
  });
});

describe('unbacked distribution prototype wrappers throw TypeError', () => {
  test('binomial unbacked prototype wrappers throw TypeError', () => {
    assert.ok(jStat.binomial(5, 0.5) instanceof jStat.binomial);
    assert.throws(() => jStat.binomial(5, 0.5).mean(), TypeError);
    assert.throws(() => jStat.binomial(5, 0.5).median(), TypeError);
    assert.throws(() => jStat.binomial(5, 0.5).mode(), TypeError);
    assert.throws(() => jStat.binomial(5, 0.5).sample(), TypeError);
    assert.throws(() => jStat.binomial(5, 0.5).variance(), TypeError);
  });

  test('cauchy unbacked prototype wrappers throw TypeError', () => {
    assert.ok(jStat.cauchy(0, 1) instanceof jStat.cauchy);
    assert.throws(() => jStat.cauchy(0, 1).mean(), TypeError);
    assert.throws(() => jStat.cauchy(0, 1).variance(), TypeError);
  });

  test('centralF unbacked prototype wrapper throws TypeError', () => {
    assert.ok(jStat.centralF(5, 10) instanceof jStat.centralF);
    assert.throws(() => jStat.centralF(5, 10).median(), TypeError);
  });

  test('gamma unbacked prototype wrapper throws TypeError', () => {
    assert.ok(jStat.gamma(2, 2) instanceof jStat.gamma);
    assert.throws(() => jStat.gamma(2, 2).median(), TypeError);
  });

  test('hypgeom unbacked prototype wrappers throw TypeError', () => {
    assert.ok(jStat.hypgeom(20, 8, 5) instanceof jStat.hypgeom);
    assert.throws(() => jStat.hypgeom(20, 8, 5).inv(0.5), TypeError);
    assert.throws(() => jStat.hypgeom(20, 8, 5).mean(), TypeError);
    assert.throws(() => jStat.hypgeom(20, 8, 5).median(), TypeError);
    assert.throws(() => jStat.hypgeom(20, 8, 5).mode(), TypeError);
    assert.throws(() => jStat.hypgeom(20, 8, 5).sample(), TypeError);
    assert.throws(() => jStat.hypgeom(20, 8, 5).variance(), TypeError);
  });

  test('invgamma unbacked prototype wrapper throws TypeError', () => {
    assert.ok(jStat.invgamma(3, 2) instanceof jStat.invgamma);
    assert.throws(() => jStat.invgamma(3, 2).median(), TypeError);
  });

  test('kumaraswamy unbacked prototype wrapper throws TypeError', () => {
    assert.ok(jStat.kumaraswamy(2, 3) instanceof jStat.kumaraswamy);
    assert.throws(() => jStat.kumaraswamy(2, 3).sample(), TypeError);
  });

  test('laplace unbacked prototype wrapper throws TypeError', () => {
    assert.ok(jStat.laplace(0, 1) instanceof jStat.laplace);
    assert.throws(() => jStat.laplace(0, 1).inv(0.5), TypeError);
  });

  test('negbin unbacked prototype wrappers throw TypeError', () => {
    assert.ok(jStat.negbin(5, 0.25) instanceof jStat.negbin);
    assert.throws(() => jStat.negbin(5, 0.25).inv(0.5), TypeError);
    assert.throws(() => jStat.negbin(5, 0.25).mean(), TypeError);
    assert.throws(() => jStat.negbin(5, 0.25).median(), TypeError);
    assert.throws(() => jStat.negbin(5, 0.25).mode(), TypeError);
    assert.throws(() => jStat.negbin(5, 0.25).sample(), TypeError);
    assert.throws(() => jStat.negbin(5, 0.25).variance(), TypeError);
  });

  test('noncentralF unbacked prototype wrappers throw TypeError', () => {
    assert.ok(jStat.noncentralF(5, 10, 4) instanceof jStat.noncentralF);
    assert.throws(() => jStat.noncentralF(5, 10, 4).median(), TypeError);
    assert.throws(() => jStat.noncentralF(5, 10, 4).mode(), TypeError);
  });

  test('noncentralt unbacked prototype wrappers throw TypeError', () => {
    assert.ok(jStat.noncentralt(5, 1) instanceof jStat.noncentralt);
    assert.throws(() => jStat.noncentralt(5, 1).mean(), TypeError);
    assert.throws(() => jStat.noncentralt(5, 1).median(), TypeError);
    assert.throws(() => jStat.noncentralt(5, 1).mode(), TypeError);
    assert.throws(() => jStat.noncentralt(5, 1).sample(), TypeError);
    assert.throws(() => jStat.noncentralt(5, 1).variance(), TypeError);
  });

  test('pareto unbacked prototype wrapper throws TypeError', () => {
    assert.ok(jStat.pareto(1, 3) instanceof jStat.pareto);
    assert.throws(() => jStat.pareto(1, 3).sample(), TypeError);
  });

  test('poisson unbacked prototype wrappers throw TypeError', () => {
    assert.ok(jStat.poisson(4) instanceof jStat.poisson);
    assert.throws(() => jStat.poisson(4).inv(0.5), TypeError);
    assert.throws(() => jStat.poisson(4).median(), TypeError);
    assert.throws(() => jStat.poisson(4).mode(), TypeError);
  });

  test('tukey unbacked prototype wrappers throw TypeError', () => {
    assert.ok(jStat.tukey(3, 10) instanceof jStat.tukey);
    assert.throws(() => jStat.tukey(3, 10).logpdf(2), TypeError);
    assert.throws(() => jStat.tukey(3, 10).mean(), TypeError);
    assert.throws(() => jStat.tukey(3, 10).median(), TypeError);
    assert.throws(() => jStat.tukey(3, 10).mode(), TypeError);
    assert.throws(() => jStat.tukey(3, 10).pdf(2), TypeError);
    assert.throws(() => jStat.tukey(3, 10).sample(), TypeError);
    assert.throws(() => jStat.tukey(3, 10).variance(), TypeError);
  });
});
