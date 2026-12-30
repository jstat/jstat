'use strict';

const assert = require('node:assert/strict');
const { assertApproxEqual, createSeededRandom } = require('../../helpers.js');
const { POISSON_MATH_RANDOM_ERR, requireFunction } = require('../utils.js');

module.exports = [
  {
    id: 'V2-DIST-UNIFORM-MODE',
    title: 'uniform.mode(2, 6) returns 4',
    area: 'distributions',
    milestone: 'M03',
    requiresFacade: false,
    on1x: 'expect-failure',
    failsWith: /mode is not yet implemented/,
    run(api) {
      requireFunction(api && api.uniform && api.uniform.mode, 'api.uniform.mode');
      assertApproxEqual(api.uniform.mode(2, 6), 4, 1e-12);
    },
  },
  {
    id: 'V2-DIST-UNIFORM-MEDIAN',
    title: 'uniform.median(2, 6) returns 4',
    area: 'distributions',
    milestone: 'M03',
    requiresFacade: false,
    on1x: 'expect-failure',
    failsWith: 'assertion',
    run(api) {
      requireFunction(api && api.uniform && api.uniform.median, 'api.uniform.median');
      assertApproxEqual(api.uniform.median(2, 6), 4, 1e-12);
    },
  },
  {
    id: 'V2-DIST-ARCSINE-MODE',
    title: 'arcsine.mode(0, 1) returns undefined without throwing (ADR-011)',
    area: 'distributions',
    milestone: 'M03',
    requiresFacade: false,
    on1x: 'expect-failure',
    failsWith: /mode is not yet implemented/,
    run(api) {
      requireFunction(api && api.arcsine && api.arcsine.mode, 'api.arcsine.mode');
      assert.equal(api.arcsine.mode(0, 1), undefined);
    },
  },
  {
    id: 'V2-DIST-KUMARASWAMY-VAR-1-1',
    title: 'kumaraswamy.variance(1, 1) returns 1/12 (ADR-001)',
    area: 'distributions',
    milestone: 'M03',
    requiresFacade: false,
    on1x: 'expect-failure',
    failsWith: /variance not yet implemented/,
    run(api) {
      requireFunction(api && api.kumaraswamy && api.kumaraswamy.variance, 'api.kumaraswamy.variance');
      assertApproxEqual(api.kumaraswamy.variance(1, 1), 1 / 12, 1e-12);
    },
  },
  {
    id: 'V2-DIST-KUMARASWAMY-VAR-2-1',
    title: 'kumaraswamy.variance(2, 1) returns 1/18 (ADR-001)',
    area: 'distributions',
    milestone: 'M03',
    requiresFacade: false,
    on1x: 'expect-failure',
    failsWith: /variance not yet implemented/,
    run(api) {
      requireFunction(api && api.kumaraswamy && api.kumaraswamy.variance, 'api.kumaraswamy.variance');
      assertApproxEqual(api.kumaraswamy.variance(2, 1), 1 / 18, 1e-12);
    },
  },
  {
    id: 'V2-DIST-PARETO-MEAN',
    title: 'pareto.mean(2, 3) returns 3',
    area: 'distributions',
    milestone: 'M03',
    requiresFacade: false,
    on1x: 'expect-failure',
    failsWith: 'assertion',
    run(api) {
      requireFunction(api && api.pareto && api.pareto.mean, 'api.pareto.mean');
      assertApproxEqual(api.pareto.mean(2, 3), 3, 1e-12);
    },
  },
  {
    id: 'V2-DIST-PARETO-MEDIAN',
    title: 'pareto.median(2, 1) returns 4',
    area: 'distributions',
    milestone: 'M03',
    requiresFacade: false,
    on1x: 'expect-failure',
    failsWith: 'assertion',
    run(api) {
      requireFunction(api && api.pareto && api.pareto.median, 'api.pareto.median');
      assertApproxEqual(api.pareto.median(2, 1), 4, 1e-12);
    },
  },
  {
    id: 'V2-DIST-POISSON-SAMPLE-LARGE-RNG',
    title: 'poisson.sampleLarge uses setRandom RNG instead of Math.random and is repeatable',
    area: 'distributions',
    milestone: 'M03',
    requiresFacade: false,
    on1x: 'expect-failure',
    failsWith: /Math\.random must not be called by poisson\.sampleLarge/,
    run(api) {
      requireFunction(api && api.poisson && api.poisson.sampleLarge, 'api.poisson.sampleLarge');
      requireFunction(api.setRandom, 'api.setRandom');

      const prevMathRandom = Math.random;
      const hasRandomFnProp = Object.prototype.hasOwnProperty.call(api, '_random_fn');
      const prevApiRandom = hasRandomFnProp ? api._random_fn : undefined;
      let restoreApiRandom = typeof prevApiRandom === 'function' ? prevApiRandom : prevMathRandom;
      let apiSeeded = false;

      try {
        Math.random = function forbiddenMathRandom() {
          throw new Error(POISSON_MATH_RANDOM_ERR);
        };

        let firstCalls = 0;
        const firstRng = createSeededRandom('poisson-large-seed');
        const returnedPrev = api.setRandom(() => {
          firstCalls += 1;
          return firstRng();
        });
        apiSeeded = true;
        if (typeof returnedPrev === 'function') {
          restoreApiRandom = returnedPrev;
        }

        const first = [
          api.poisson.sampleLarge(25),
          api.poisson.sampleLarge(25),
          api.poisson.sampleLarge(25),
        ];

        let secondCalls = 0;
        const secondRng = createSeededRandom('poisson-large-seed');
        api.setRandom(() => {
          secondCalls += 1;
          return secondRng();
        });
        const second = [
          api.poisson.sampleLarge(25),
          api.poisson.sampleLarge(25),
          api.poisson.sampleLarge(25),
        ];

        assert.ok(firstCalls > 0, 'first batch must consume the injected setRandom RNG');
        assert.ok(secondCalls > 0, 'second batch must consume the injected setRandom RNG');
        assert.equal(secondCalls, firstCalls, 're-seeded batches must consume the RNG identically');
        for (const value of first) {
          assert.equal(typeof value, 'number');
          assert.ok(
            Number.isInteger(value) && value >= 0,
            `expected non-negative integer sample, got ${value}`
          );
        }
        assert.deepEqual(first, second);
      } finally {
        Math.random = prevMathRandom;
        if (apiSeeded) {
          api.setRandom(restoreApiRandom);
        }
      }
    },
  },
];
