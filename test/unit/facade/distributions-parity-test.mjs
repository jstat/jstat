import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { after, describe, test } from 'node:test';
import * as coreDistributions from '../../../src/core/distributions/index.ts';
import { attachDistributions } from '../../../src/facade/distributions.ts';
import { createBaseJStat } from '../../../src/facade/jstat.ts';

const require = createRequire(import.meta.url);
const v1JStat = require('../../fixtures/jstat-1.9.6.js');
const { createSeededRandom } = require('../../helpers.js');

const ORIGINAL_MATH_RANDOM = Math.random;
const ORIGINAL_V1_RANDOM = v1JStat._random_fn;

after(() => {
  assert.strictEqual(Math.random, ORIGINAL_MATH_RANDOM, 'Math.random must remain restored');
  assert.strictEqual(v1JStat._random_fn, ORIGINAL_V1_RANDOM, 'v1 _random_fn must remain restored');
});

function createDistJStat() {
  const jStat = createBaseJStat();
  attachDistributions(jStat);
  return jStat;
}

function withPoisonedMathRandom(fn) {
  const saved = Math.random;
  Math.random = () => {
    throw new Error('Math.random must not be invoked during seeded sampler parity tests');
  };
  try {
    return fn();
  } finally {
    Math.random = saved;
  }
}

function assertBitIdenticalArray(actual, expected, label) {
  assert.strictEqual(actual.length, expected.length, `${label}: length mismatch`);
  for (let i = 0; i < expected.length; i += 1) {
    assert.strictEqual(
      Object.is(actual[i], expected[i]),
      true,
      `${label}[${i}]: expected ${String(expected[i])}, got ${String(actual[i])}`
    );
  }
}

function tuples(size, flat) {
  const out = [];
  for (let i = 0; i < flat.length; i += size) {
    out.push(flat.slice(i, i + size));
  }
  return out;
}

// All 17 1.x setRandom-compatible distribution samplers.
const V1_COMPATIBLE_SAMPLERS = [
  ['arcsine', 'sample', tuples(2, [0, 1, -2, 6])],
  ['beta', 'sample', tuples(2, [2, 3, 0.5, 4])],
  ['cauchy', 'sample', tuples(2, [0, 1, -3, 2.5])],
  ['centralF', 'sample', tuples(2, [5, 10, 2, 8])],
  ['chisquare', 'sample', tuples(1, [4, 9])],
  ['exponential', 'sample', tuples(1, [1, 2.5])],
  ['gamma', 'sample', tuples(2, [0.5, 2, 3, 1.5])],
  ['invgamma', 'sample', tuples(2, [2, 3, 5, 1.5])],
  ['laplace', 'sample', tuples(2, [0, 1, 3, 2.5])],
  ['lognormal', 'sample', tuples(2, [0, 1, 0.5, 0.75])],
  ['normal', 'sample', tuples(2, [0, 1, -2, 3.5])],
  ['poisson', 'sample', tuples(1, [0.5, 4, 9.5])],
  ['poisson', 'sampleSmall', tuples(1, [0.5, 4, 9.5])],
  ['studentt', 'sample', tuples(1, [3, 12])],
  ['triangular', 'sample', tuples(3, [0, 4, 1, -2, 6, 5])],
  ['uniform', 'sample', tuples(2, [0, 1, -5, 10])],
  ['weibull', 'sample', tuples(2, [2, 1.5, 1.5, 3])],
];

describe('facade distribution sampler parity', () => {
  test('matches frozen 1.9.6 oracle bit-for-bit across all 17 setRandom-compatible samplers', () => {
    assert.strictEqual(V1_COMPATIBLE_SAMPLERS.length, 17);
    const v2JStat = createDistJStat();

    withPoisonedMathRandom(() => {
      for (const [distName, methodName, paramSets] of V1_COMPATIBLE_SAMPLERS) {
        for (let idx = 0; idx < paramSets.length; idx += 1) {
          const params = paramSets[idx];
          const seed = `facade-parity-${distName}-${methodName}-${idx}`;
          const label = `${distName}.${methodName}(${params.join(', ')})`;

          v2JStat.setRandom(createSeededRandom(seed));
          const v2Draws = Array.from({ length: 10 }, () =>
            v2JStat[distName][methodName](...params)
          );

          const savedV1Rng = v1JStat._random_fn;
          let v1Draws;
          try {
            v1JStat.setRandom(createSeededRandom(seed));
            v1Draws = Array.from({ length: 10 }, () => v1JStat[distName][methodName](...params));
          } finally {
            v1JStat._random_fn = savedV1Rng;
          }

          assertBitIdenticalArray(v2Draws, v1Draws, label);
        }
      }
    });
  });

  test('poisson.sampleLarge and poisson.sample(l >= 10) match pure-core bit-for-bit', () => {
    const v2JStat = createDistJStat();

    withPoisonedMathRandom(() => {
      for (const lambda of [10, 25, 100]) {
        const seed = `facade-poisson-large-${lambda}`;

        v2JStat.setRandom(createSeededRandom(seed));
        const facadeLarge = Array.from({ length: 15 }, () => v2JStat.poisson.sampleLarge(lambda));

        v2JStat.setRandom(createSeededRandom(seed));
        const facadeDispatch = Array.from({ length: 15 }, () => v2JStat.poisson.sample(lambda));

        const coreRng = createSeededRandom(seed);
        const coreLarge = Array.from({ length: 15 }, () =>
          coreDistributions.poisson.sampleLarge(lambda, coreRng)
        );

        assertBitIdenticalArray(facadeLarge, coreLarge, `poisson.sampleLarge(${lambda})`);
        assertBitIdenticalArray(facadeDispatch, coreLarge, `poisson.sample(${lambda})`);
      }
    });
  });
});
