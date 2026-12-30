'use strict';

const jStat = require('./jstat-1.9.6.js');
const { createSeededRandom } = require('../helpers.js');

function isThenable(value) {
  return (
    value !== null &&
    (typeof value === 'object' || typeof value === 'function') &&
    typeof value.then === 'function'
  );
}

function withOracleSeededRandom(seed, fn) {
  if (typeof fn !== 'function') {
    throw new TypeError('fn must be a function');
  }
  if (Object.prototype.toString.call(fn) === '[object AsyncFunction]') {
    throw new TypeError('withOracleSeededRandom requires a synchronous function');
  }

  const rng = createSeededRandom(seed);
  const prevMathRandom = Math.random;
  const prevJStatRandom = jStat._random_fn;

  try {
    Math.random = rng;
    jStat.setRandom(rng);
    const result = fn(rng);
    if (isThenable(result)) {
      throw new TypeError('withOracleSeededRandom requires a synchronous function');
    }
    return result;
  } finally {
    Math.random = prevMathRandom;
    jStat._random_fn = prevJStatRandom;
  }
}

module.exports = {
  jStat,
  withOracleSeededRandom,
};
