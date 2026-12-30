'use strict';

const { createSeededRandom } = require('../helpers.js');

const LENGTH_OF_UNDEFINED_RE = /TypeError:.*(?:undefined.*'length'|'length'.*undefined)/;
const POISSON_MATH_RANDOM_ERR = 'Math.random must not be called by poisson.sampleLarge';

function requireFunction(fn, label) {
  if (typeof fn !== 'function') {
    throw new TypeError(`Target function ${label} does not exist on api`);
  }
  return fn;
}

function withApiSeededRandom(api, seed, fn) {
  requireFunction(api && api.setRandom, 'api.setRandom');
  requireFunction(fn, 'fn');

  const hasRandomFnProp = Object.prototype.hasOwnProperty.call(api, '_random_fn');
  const prevRandomFn = hasRandomFnProp ? api._random_fn : undefined;
  const rng = createSeededRandom(seed);
  const returnedPrev = api.setRandom(rng);
  const restoreFn =
    typeof returnedPrev === 'function'
      ? returnedPrev
      : typeof prevRandomFn === 'function'
        ? prevRandomFn
        : Math.random;

  try {
    return fn(rng);
  } finally {
    api.setRandom(restoreFn);
  }
}

function cloneMatrix(matrix) {
  return matrix.map((row) => row.slice());
}

function flattenMatrix(matrix) {
  const flat = [];
  for (let i = 0; i < matrix.length; i += 1) {
    const row = matrix[i];
    for (let j = 0; j < row.length; j += 1) {
      flat.push(row[j]);
    }
  }
  return flat;
}

function buildTridiagonalMatrix(size, diag, offDiag) {
  const matrix = [];
  for (let i = 0; i < size; i += 1) {
    const row = [];
    for (let j = 0; j < size; j += 1) {
      if (i === j) {
        row.push(diag);
      } else if (Math.abs(i - j) === 1) {
        row.push(offDiag);
      } else {
        row.push(0);
      }
    }
    matrix.push(row);
  }
  return matrix;
}

module.exports = {
  LENGTH_OF_UNDEFINED_RE,
  POISSON_MATH_RANDOM_ERR,
  requireFunction,
  withApiSeededRandom,
  cloneMatrix,
  flattenMatrix,
  buildTridiagonalMatrix,
};
