import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { describe, test } from 'node:test';
import { randg, randn } from '../../src/core/special.ts';

const require = createRequire(import.meta.url);
const { jStat, withOracleSeededRandom } = require('../fixtures/oracle-1.9.6.js');
const { assertApproxEqual, createSeededRandom } = require('../helpers.js');
const { evaluateV2Spec } = require('../helpers-gate.js');
const specialV2Specs = require('../v2-fixes/expectations/special.js');

const INVALID_DIMENSIONS = [-1, 1.5, NaN, Infinity, -Infinity, 0x100000000];

function assertPositiveFiniteMatrix(mat, rows, cols, label) {
  assert.equal(Array.isArray(mat), true, `${label}: expected array`);
  assert.equal(mat.length, rows, `${label}: row count`);
  for (let r = 0; r < rows; r += 1) {
    assert.equal(Array.isArray(mat[r]), true, `${label}[${r}]: expected row array`);
    assert.equal(mat[r].length, cols, `${label}[${r}]: col count`);
    for (let c = 0; c < cols; c += 1) {
      const value = mat[r][c];
      assert.equal(typeof value, 'number', `${label}[${r}][${c}]: type`);
      assert.equal(Number.isFinite(value) && value > 0, true, `${label}[${r}][${c}]: > 0`);
    }
  }
}

function sampleMean(values) {
  let sum = 0;
  for (let i = 0; i < values.length; i += 1) {
    sum += values[i];
  }
  return sum / values.length;
}

function sampleVariance(values, mean) {
  let sumSq = 0;
  for (let i = 0; i < values.length; i += 1) {
    const d = values[i] - mean;
    sumSq += d * d;
  }
  return sumSq / (values.length - 1);
}

describe('randn (REQ-036 / ADR-006 / AC-06)', () => {
  test('matches 1.x dist/jstat.js bit-for-bit across scalar, square, and rectangular seeded draws', () => {
    const seed = 'special-randn-parity';

    const coreScalars = (() => {
      const rng = createSeededRandom(seed);
      return Array.from({ length: 10 }, () => randn(rng));
    })();
    const legacyScalars = withOracleSeededRandom(seed, () =>
      Array.from({ length: 10 }, () => jStat.randn())
    );
    assert.deepEqual(coreScalars, legacyScalars);

    assert.deepEqual(
      randn(3, createSeededRandom(42)),
      withOracleSeededRandom(42, () => jStat.randn(3))
    );
    assert.deepEqual(
      randn(2, 3, createSeededRandom(42)),
      withOracleSeededRandom(42, () => jStat.randn(2, 3))
    );
    assert.deepEqual(
      randn(3, 2, createSeededRandom(12345)),
      withOracleSeededRandom(12345, () => jStat.randn(3, 2))
    );
    assert.deepEqual(
      randn(2, undefined, createSeededRandom(99)),
      withOracleSeededRandom(99, () => jStat.randn(2, undefined))
    );
  });

  test('is repeatable under the same seed and diverges under different seeds', () => {
    assert.deepEqual(
      randn(2, 4, createSeededRandom('repeat-a')),
      randn(2, 4, createSeededRandom('repeat-a'))
    );
    assert.notDeepEqual(
      randn(2, 4, createSeededRandom('repeat-a')),
      randn(2, 4, createSeededRandom('repeat-b'))
    );
  });

  test('handles zero dimensions with zero RNG draws and validates rng and shape arguments', () => {
    let draws = 0;
    const spyRng = () => {
      draws += 1;
      return 0.5;
    };

    assert.deepEqual(randn(0, spyRng), []);
    assert.deepEqual(randn(0, 3, spyRng), []);
    assert.deepEqual(randn(2, 0, spyRng), [[], []]);
    assert.equal(draws, 0);

    assert.throws(() => randn(), TypeError);
    assert.throws(() => randn(2), TypeError);
    assert.throws(() => randn(2, 3), TypeError);
    assert.throws(() => randn(2, 3, null), TypeError);

    const rng = createSeededRandom(7);
    for (const bad of INVALID_DIMENSIONS) {
      assert.throws(() => randn(bad, rng), RangeError, `randn(${String(bad)}, rng)`);
      assert.throws(() => randn(bad, 2, rng), RangeError, `randn(${String(bad)}, 2, rng)`);
      assert.throws(() => randn(2, bad, rng), RangeError, `randn(2, ${String(bad)}, rng)`);
    }
  });
});

describe('randg (REQ-036 / ADR-006 / ADR-004 / V2-SPEC-RANDG-MATRIX)', () => {
  test('matches 1.x scalar dist/jstat.js bit-for-bit across shapes below, at, and above 1', () => {
    for (const shape of [0.25, 0.5, 1, 2.5, 5]) {
      const seed = `randg-scalar-parity-${shape}`;
      const coreDraws = (() => {
        const rng = createSeededRandom(seed);
        return Array.from({ length: 15 }, () => randg(shape, rng));
      })();
      const legacyDraws = withOracleSeededRandom(seed, () =>
        Array.from({ length: 15 }, () => jStat.randg(shape))
      );
      assert.deepEqual(coreDraws, legacyDraws, `scalar randg(${shape}) parity`);
      for (const value of coreDraws) {
        assert.equal(Number.isFinite(value) && value > 0, true);
      }
    }
  });

  test('defaults omitted and falsy shape values to 1 cleanly for scalar and matrix overloads', () => {
    const expectedScalar = randg(1, createSeededRandom(42));
    assert.equal(randg(createSeededRandom(42)), expectedScalar);
    assert.equal(randg(undefined, createSeededRandom(42)), expectedScalar);
    assert.equal(randg(0, createSeededRandom(42)), expectedScalar);
    assert.equal(randg(NaN, createSeededRandom(42)), expectedScalar);

    const expectedSquare = randg(1, 2, createSeededRandom(77));
    assert.deepEqual(randg(undefined, 2, createSeededRandom(77)), expectedSquare);
    assert.deepEqual(randg(0, 2, createSeededRandom(77)), expectedSquare);

    const expectedRect = randg(1, 2, 3, createSeededRandom(88));
    assert.deepEqual(randg(undefined, 2, 3, createSeededRandom(88)), expectedRect);
    assert.deepEqual(randg(0, 2, 3, createSeededRandom(88)), expectedRect);
  });

  test('builds square and rectangular matrices in exact row-major draw order', () => {
    for (const shape of [0.5, 2.5]) {
      const seed = `randg-row-major-${shape}`;
      const matrix = randg(shape, 2, 3, createSeededRandom(seed));
      assertPositiveFiniteMatrix(matrix, 2, 3, `randg(${shape}, 2, 3)`);

      const seqRng = createSeededRandom(seed);
      const expected = [
        [randg(shape, seqRng), randg(shape, seqRng), randg(shape, seqRng)],
        [randg(shape, seqRng), randg(shape, seqRng), randg(shape, seqRng)],
      ];
      assert.deepEqual(matrix, expected, `row-major order for shape=${shape}`);
    }

    const square = randg(3, 3, createSeededRandom(101));
    assertPositiveFiniteMatrix(square, 3, 3, 'randg(3, 3)');
    assert.deepEqual(randg(3, 3, undefined, createSeededRandom(101)), square);
  });

  test('retries u === 0 draws in the shape < 1 scaling step', () => {
    // Feed deterministic draws: first Marsaglia-Tsang acceptance, then u = 0, then u = 0.25.
    const seq = [0.5, 0.5, 0.2, 0, 0.25];
    let index = 0;
    const seqRng = () => {
      const val = seq[index];
      index += 1;
      return val;
    };

    const sample = randg(0.5, seqRng);
    assert.equal(Number.isFinite(sample) && sample > 0, true);
    assert.equal(index, 5);
  });

  test('handles zero dimensions with zero RNG draws and validates rng and shape arguments', () => {
    let draws = 0;
    const spyRng = () => {
      draws += 1;
      return 0.5;
    };

    assert.deepEqual(randg(2, 0, spyRng), []);
    assert.deepEqual(randg(2, 0, 4, spyRng), []);
    assert.deepEqual(randg(2, 3, 0, spyRng), [[], [], []]);
    assert.equal(draws, 0);

    assert.throws(() => randg(), TypeError);
    assert.throws(() => randg(2), TypeError);
    assert.throws(() => randg(2, 3), TypeError);
    assert.throws(() => randg(2, 3, 4), TypeError);
    assert.throws(() => randg(2, 3, 4, null), TypeError);

    const rng = createSeededRandom(11);
    assert.throws(() => randg(2, undefined, rng), RangeError);
    assert.throws(() => randg(2, undefined, 3, rng), RangeError);
    for (const bad of INVALID_DIMENSIONS) {
      assert.throws(() => randg(2, bad, rng), RangeError, `randg(2, ${String(bad)}, rng)`);
      assert.throws(() => randg(2, bad, 2, rng), RangeError, `randg(2, ${String(bad)}, 2, rng)`);
      assert.throws(() => randg(2, 2, bad, rng), RangeError, `randg(2, 2, ${String(bad)}, rng)`);
    }
  });

  test('passes V2-SPEC-RANDG-MATRIX via evaluateV2Spec(..., { isV2: true }) while 1.x fails it', async () => {
    const randgSpec = specialV2Specs.find((spec) => spec.id === 'V2-SPEC-RANDG-MATRIX');
    assert.ok(randgSpec, 'expected V2-SPEC-RANDG-MATRIX spec');

    const initialRng = () => 0.42;
    let currentRng = initialRng;
    const adapter = {
      setRandom(nextRng) {
        const prev = currentRng;
        currentRng = nextRng;
        return prev;
      },
      randg(shape, n, m) {
        if (n === undefined) {
          return randg(shape, currentRng);
        }
        if (m === undefined) {
          return randg(shape, n, currentRng);
        }
        return randg(shape, n, m, currentRng);
      },
    };

    const originalMathRandom = Math.random;
    try {
      Math.random = () => {
        throw new Error('Math.random must never be called by pure core randg');
      };

      const v2Result = await evaluateV2Spec(randgSpec, { isV2: true, api: adapter });
      assert.equal(v2Result.outcome, 'pass');
      assert.equal(currentRng, initialRng);
    } finally {
      Math.random = originalMathRandom;
    }

    // Regression contrast: 1.x oracle still fails with the expected mat.alter TypeError.
    const v1Result = await evaluateV2Spec(randgSpec, { isV2: false, api: jStat });
    assert.equal(v1Result.outcome, 'pass');
  });
});

describe('zero Math.random enforcement and statistical moments', () => {
  test('invokes caller rng with zero arguments and never calls Math.random across all overloads', () => {
    const receivedArgs = [];
    const baseRng = createSeededRandom('poison-check');
    const spyRng = (...args) => {
      receivedArgs.push(args);
      return baseRng();
    };

    const originalMathRandom = Math.random;
    try {
      Math.random = () => {
        throw new Error('Math.random must never be called inside src/core/special*');
      };

      assert.equal(Number.isFinite(randn(spyRng)), true);
      assert.equal(randn(2, spyRng).length, 2);
      assert.equal(randn(2, 3, spyRng).length, 2);

      assert.equal(randg(spyRng) > 0, true);
      assert.equal(randg(0.5, spyRng) > 0, true);
      assert.equal(randg(2.5, spyRng) > 0, true);
      assertPositiveFiniteMatrix(randg(2, 2, spyRng), 2, 2, 'randg(2, 2, spyRng)');
      assertPositiveFiniteMatrix(randg(0.5, 2, 3, spyRng), 2, 3, 'randg(0.5, 2, 3, spyRng)');
    } finally {
      Math.random = originalMathRandom;
    }

    assert.equal(receivedArgs.length > 0, true);
    for (const args of receivedArgs) {
      assert.deepEqual(args, []);
    }
  });

  test('large-sample seeded moments match N(0, 1) and Gamma(shape, 1) within 5 standard errors', () => {
    const N = 10000;

    const normalRng = createSeededRandom('core-randn-moments');
    const normalSamples = Array.from({ length: N }, () => randn(normalRng));
    const normMean = sampleMean(normalSamples);
    const normVar = sampleVariance(normalSamples, normMean);
    assertApproxEqual(normMean, 0, 5 / Math.sqrt(N), 'randn sample mean');
    assertApproxEqual(normVar, 1, 5 * Math.sqrt(2 / (N - 1)), 'randn sample variance');

    for (const shape of [0.5, 1, 2.5, 5]) {
      const gammaRng = createSeededRandom(`core-randg-moments-${shape}`);
      const gammaSamples = Array.from({ length: N }, () => randg(shape, gammaRng));
      assert.equal(
        gammaSamples.every((v) => Number.isFinite(v) && v > 0),
        true,
        `randg(${shape}) all positive finite`
      );
      const mean = sampleMean(gammaSamples);
      const variance = sampleVariance(gammaSamples, mean);
      assertApproxEqual(mean, shape, 5 * Math.sqrt(shape / N), `randg(${shape}) mean`);
      assertApproxEqual(
        variance,
        shape,
        5 * Math.sqrt((2 * shape * shape + 6 * shape) / N),
        `randg(${shape}) variance`
      );
    }

    // Matrix overload large-sample moment check (100x100 = 10,000 Gamma(2, 1) draws).
    const matShape = 2;
    const gammaMat = randg(matShape, 100, 100, createSeededRandom('core-randg-matrix-moments'));
    const flat = gammaMat.flat();
    assert.equal(flat.length, N);
    assert.equal(
      flat.every((v) => Number.isFinite(v) && v > 0),
      true
    );
    const matMean = sampleMean(flat);
    const matVar = sampleVariance(flat, matMean);
    assertApproxEqual(matMean, matShape, 5 * Math.sqrt(matShape / N), 'randg matrix mean');
    assertApproxEqual(
      matVar,
      matShape,
      5 * Math.sqrt((2 * matShape * matShape + 6 * matShape) / N),
      'randg matrix variance'
    );
  });

  test('withOracleSeededRandom seeds both RNG hooks and restores on return and throw', () => {
    const origMathRandom = Math.random;
    const origOracleRandom = jStat._random_fn;

    const seen = withOracleSeededRandom('oracle-dual-seed', (rng) => {
      assert.strictEqual(Math.random, rng);
      assert.strictEqual(jStat._random_fn, rng);
      return jStat.randn();
    });
    assert.strictEqual(Number.isFinite(seen), true);
    assert.strictEqual(Math.random, origMathRandom);
    assert.strictEqual(jStat._random_fn, origOracleRandom);

    assert.throws(
      () =>
        withOracleSeededRandom('oracle-restore-throw', () => {
          throw new Error('intentional oracle failure');
        }),
      /intentional oracle failure/
    );
    assert.strictEqual(Math.random, origMathRandom);
    assert.strictEqual(jStat._random_fn, origOracleRandom);

    assert.throws(() => withOracleSeededRandom('bad-fn', null), TypeError);
    let asyncRan = false;
    assert.throws(
      () =>
        withOracleSeededRandom('bad-async', async () => {
          asyncRan = true;
          await Promise.resolve();
          return 1;
        }),
      TypeError
    );
    assert.strictEqual(asyncRan, false);
    assert.strictEqual(Math.random, origMathRandom);
    assert.strictEqual(jStat._random_fn, origOracleRandom);

    assert.throws(() => withOracleSeededRandom('bad-then', () => Promise.resolve(1)), TypeError);
    assert.strictEqual(Math.random, origMathRandom);
    assert.strictEqual(jStat._random_fn, origOracleRandom);
  });
});
