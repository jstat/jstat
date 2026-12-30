import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { describe, test } from 'node:test';
import * as createModule from '../../src/core/matrix/create.ts';
import {
  arange,
  create,
  diagonal,
  identity,
  ones,
  rand,
  seq,
  zeros,
} from '../../src/core/matrix/create.ts';

const require = createRequire(import.meta.url);
const { jStat, withOracleSeededRandom } = require('../fixtures/oracle-1.9.6.js');
const { createSeededRandom } = require('../helpers.js');

const EXPECTED_EXPORTS = [
  'arange',
  'create',
  'diagonal',
  'identity',
  'ones',
  'rand',
  'seq',
  'zeros',
];

const INVALID_ARRAY_LENGTHS = [-1, 1.5, NaN, Infinity, -Infinity, 0x100000000];
const FINITE_INVALID_LENGTHS = [-1, 1.5, 0x100000000];
const NON_FINITE_COLS = [undefined, NaN, Infinity, -Infinity];

function createSequenceRng(values) {
  let index = 0;
  return () => {
    const value = values[index];
    index += 1;
    return value;
  };
}

describe('src/core/matrix/create.ts module surface', () => {
  test('exports exactly the 8 matrix creation functions and hides private helpers', () => {
    const exportedKeys = Object.keys(createModule).sort();
    assert.deepEqual(exportedKeys, EXPECTED_EXPORTS);

    for (const key of exportedKeys) {
      assert.equal(typeof createModule[key], 'function');
    }

    for (const privateName of ['assertValidArrayLength', 'retZero', 'retOne', 'retIdent']) {
      assert.equal(Object.hasOwn(createModule, privateName), false);
    }
  });
});

describe('create', () => {
  test('generates square, rectangular, and generic matrices in exact row-major order', () => {
    assert.deepEqual(
      create(1, (r, c) => r + c),
      [[0]]
    );
    assert.deepEqual(
      create(2, (r, c) => r + c),
      [
        [0, 1],
        [1, 2],
      ]
    );
    assert.deepEqual(
      create(2, 3, (r, c) => r * 10 + c),
      [
        [0, 1, 2],
        [10, 11, 12],
      ]
    );
    assert.deepEqual(
      create(3, 2, (r, c) => r + c),
      [
        [0, 1],
        [1, 2],
        [2, 3],
      ]
    );

    const calls = [];
    const labels = create(2, 3, (r, c) => {
      calls.push([r, c]);
      return `${r}:${c}`;
    });
    assert.deepEqual(labels, [
      ['0:0', '0:1', '0:2'],
      ['1:0', '1:1', '1:2'],
    ]);
    assert.deepEqual(calls, [
      [0, 0],
      [0, 1],
      [0, 2],
      [1, 0],
      [1, 1],
      [1, 2],
    ]);
    assert.notEqual(labels[0], labels[1]);
  });

  test('handles zero-dimension boundaries and preserves 1.x rows === 0 behavior', () => {
    let called = 0;
    const spy = (r, c) => {
      called += 1;
      return r + c;
    };

    assert.deepEqual(create(0, spy), []);
    assert.deepEqual(create(-0, spy), []);
    assert.deepEqual(create(0, -1, spy), []);
    assert.deepEqual(create(0, NaN, spy), []);

    const emptyCols = create(2, 0, spy);
    assert.deepEqual(emptyCols, [[], []]);
    assert.notEqual(emptyCols[0], emptyCols[1]);
    assert.equal(called, 0);
  });

  test('validates callback and array lengths with TypeError / RangeError parity', () => {
    const fn = (r, c) => r + c;

    assert.throws(() => create(2, 3), TypeError);
    assert.throws(() => create(2, 3, null), TypeError);
    assert.throws(() => create(2, 'not-a-fn'), TypeError);

    for (const badRows of INVALID_ARRAY_LENGTHS) {
      assert.throws(() => create(badRows, fn), RangeError, `rows=${String(badRows)}`);
      assert.throws(() => create(badRows, 2, fn), RangeError, `rows=${String(badRows)}, cols=2`);
    }

    for (const badCols of INVALID_ARRAY_LENGTHS) {
      assert.throws(() => create(2, badCols, fn), RangeError, `rows=2, cols=${String(badCols)}`);
    }
  });
});

describe('zeros, ones, and identity', () => {
  test('construct square and rectangular matrices with independent row references', () => {
    const zSquare = zeros(2);
    assert.deepEqual(zSquare, [
      [0, 0],
      [0, 0],
    ]);
    zSquare[0][0] = 9;
    assert.equal(zSquare[1][0], 0);

    assert.deepEqual(zeros(2, 3), [
      [0, 0, 0],
      [0, 0, 0],
    ]);
    assert.deepEqual(zeros(3, 2), [
      [0, 0],
      [0, 0],
      [0, 0],
    ]);

    const oSquare = ones(2);
    assert.deepEqual(oSquare, [
      [1, 1],
      [1, 1],
    ]);
    oSquare[0][1] = 4;
    assert.equal(oSquare[1][1], 1);

    assert.deepEqual(ones(2, 3), [
      [1, 1, 1],
      [1, 1, 1],
    ]);

    const idSquare = identity(3);
    assert.deepEqual(idSquare, [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ]);
    idSquare[0][1] = 7;
    assert.equal(idSquare[1][1], 1);

    assert.deepEqual(identity(2, 3), [
      [1, 0, 0],
      [0, 1, 0],
    ]);
    assert.deepEqual(identity(3, 2), [
      [1, 0],
      [0, 1],
      [0, 0],
    ]);
  });

  test('handle zero dimensions, non-finite col defaulting, and invalid lengths', () => {
    for (const [name, fn, expectedSquare] of [
      [
        'zeros',
        zeros,
        [
          [0, 0],
          [0, 0],
        ],
      ],
      [
        'ones',
        ones,
        [
          [1, 1],
          [1, 1],
        ],
      ],
      [
        'identity',
        identity,
        [
          [1, 0],
          [0, 1],
        ],
      ],
    ]) {
      assert.deepEqual(fn(0), [], `${name}(0)`);
      assert.deepEqual(fn(0, -1), [], `${name}(0, -1)`);
      assert.deepEqual(fn(2, 0), [[], []], `${name}(2, 0)`);

      for (const nonFiniteCol of NON_FINITE_COLS) {
        assert.deepEqual(
          fn(2, nonFiniteCol),
          expectedSquare,
          `${name}(2, ${String(nonFiniteCol)})`
        );
      }

      for (const badRows of INVALID_ARRAY_LENGTHS) {
        assert.throws(() => fn(badRows), RangeError, `${name}(${String(badRows)})`);
      }

      for (const badCols of FINITE_INVALID_LENGTHS) {
        assert.throws(() => fn(2, badCols), RangeError, `${name}(2, ${String(badCols)})`);
      }
    }
  });
});

describe('rand (REQ-036 / ADR-006 / AC-06)', () => {
  test('matches 1.x dist/jstat.js bit-for-bit across square and rectangular seeded draws', () => {
    assert.deepEqual(
      rand(3, createSeededRandom(42)),
      withOracleSeededRandom(42, () => jStat.rand(3))
    );
    assert.deepEqual(
      rand(2, 3, createSeededRandom(42)),
      withOracleSeededRandom(42, () => jStat.rand(2, 3))
    );
    assert.deepEqual(
      rand(3, 2, createSeededRandom(12345)),
      withOracleSeededRandom(12345, () => jStat.rand(3, 2))
    );

    const sequence = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6];
    assert.deepEqual(rand(2, 3, createSequenceRng(sequence)), [
      [0.1, 0.2, 0.3],
      [0.4, 0.5, 0.6],
    ]);
  });

  test('invokes rng with zero arguments and never calls Math.random', () => {
    const receivedArgs = [];
    const baseRng = createSeededRandom(7);
    const spyRng = (...args) => {
      receivedArgs.push(args);
      return baseRng();
    };

    const originalMathRandom = Math.random;
    try {
      Math.random = () => {
        throw new Error('Math.random must never be called inside src/core/**');
      };

      const rect = rand(2, 3, spyRng);
      assert.equal(rect.length, 2);
      assert.equal(rect[0].length, 3);
      assert.equal(receivedArgs.length, 6);
      for (const args of receivedArgs) {
        assert.deepEqual(args, []);
      }

      const square = rand(2, createSeededRandom(99));
      assert.equal(square.length, 2);
      assert.equal(square[0].length, 2);
    } finally {
      Math.random = originalMathRandom;
    }
  });

  test('handles zero shapes, non-finite cols square defaulting, and invalid arguments', () => {
    let draws = 0;
    const countingRng = () => {
      draws += 1;
      return 0.5;
    };

    assert.deepEqual(rand(0, countingRng), []);
    assert.deepEqual(rand(0, -1, countingRng), []);
    assert.deepEqual(rand(2, 0, countingRng), [[], []]);
    assert.equal(draws, 0);

    for (const nonFiniteCol of NON_FINITE_COLS) {
      assert.deepEqual(
        rand(2, nonFiniteCol, createSeededRandom(55)),
        withOracleSeededRandom(55, () => jStat.rand(2, nonFiniteCol)),
        `rand(2, ${String(nonFiniteCol)}, rng)`
      );
    }

    assert.throws(() => rand(2), TypeError);
    assert.throws(() => rand(2, 3), TypeError);
    assert.throws(() => rand(2, 3, null), TypeError);

    const rng = createSeededRandom(1);
    for (const badRows of INVALID_ARRAY_LENGTHS) {
      assert.throws(() => rand(badRows, rng), RangeError, `rand(${String(badRows)}, rng)`);
      assert.throws(() => rand(badRows, 2, rng), RangeError, `rand(${String(badRows)}, 2, rng)`);
    }
    for (const badCols of FINITE_INVALID_LENGTHS) {
      assert.throws(() => rand(2, badCols, rng), RangeError, `rand(2, ${String(badCols)}, rng)`);
    }
  });
});

describe('diagonal', () => {
  test('creates square diagonal matrices without mutating input arrays', () => {
    assert.deepEqual(diagonal([]), []);
    assert.deepEqual(diagonal([5]), [[5]]);
    assert.deepEqual(diagonal([0, 1, 2]), [
      [0, 0, 0],
      [0, 1, 0],
      [0, 0, 2],
    ]);

    const frozen = Object.freeze([1, -2.5, 3]);
    const mat = diagonal(frozen);
    assert.deepEqual(mat, [
      [1, 0, 0],
      [0, -2.5, 0],
      [0, 0, 3],
    ]);
    mat[0][1] = 99;
    assert.equal(mat[1][1], -2.5);
    assert.deepEqual(frozen, [1, -2.5, 3]);
  });
});

describe('seq', () => {
  test('generates IEEE-compensated evenly spaced sequences and maps optional callbacks', () => {
    assert.deepEqual(seq(0, 1, 5), [0, 0.25, 0.5, 0.75, 1]);
    assert.deepEqual(seq(-1, 1, 5), [-1, -0.5, 0, 0.5, 1]);
    assert.deepEqual(seq(0, 0.5, 6), [0, 0.1, 0.2, 0.3, 0.4, 0.5]);
    assert.deepEqual(seq(0, 0.3, 4), [0, 0.1, 0.2, 0.3]);
    assert.deepEqual(seq(1e10, 1e10 + 4, 5), [1e10, 1e10 + 1, 1e10 + 2, 1e10 + 3, 1e10 + 4]);
    assert.deepEqual(seq(1, 1, 5), [1, 1, 1, 1, 1]);
    assert.deepEqual(seq(0, 0, 3), [0, 0, 0]);
    assert.deepEqual(seq(0, 1, 5, undefined), [0, 0.25, 0.5, 0.75, 1]);

    assert.deepEqual(
      seq(0, 2, 3, (val, cnt) => val + cnt * 10),
      [0, 11, 22]
    );
    assert.deepEqual(
      seq(2, 2, 4, (val, cnt) => [val, cnt]),
      [
        [2, 0],
        [2, 1],
        [2, 2],
        [2, 3],
      ]
    );
  });

  test('handles length and direction boundaries cleanly without invoking callback on empty results', () => {
    let calls = 0;
    const spy = (val, cnt) => {
      calls += 1;
      return val + cnt;
    };

    assert.deepEqual(seq(1, 5, 0), []);
    assert.deepEqual(seq(1, 5, 0, spy), []);
    assert.deepEqual(seq(1, 5, -2), []);
    assert.deepEqual(seq(5, 1, 5), []);
    assert.deepEqual(seq(5, 1, 5, spy), []);
    assert.deepEqual(seq(5, 1, 1), []);
    assert.equal(calls, 0);

    assert.deepEqual(seq(1, 5, 1), [1]);
    assert.deepEqual(seq(5, 5, 1), [5]);
    assert.deepEqual(seq(5, 5, 1, spy), [5]);
    assert.equal(calls, 1);
  });
});

describe('arange', () => {
  test('supports 1-arg, 2-arg, positive/negative 3-arg, and 1.x falsy-step parity', () => {
    assert.deepEqual(arange(5), [0, 1, 2, 3, 4]);
    assert.deepEqual(arange(0), []);
    assert.deepEqual(arange(-3), []);

    assert.deepEqual(arange(1, 5), [1, 2, 3, 4]);
    assert.deepEqual(arange(5, 5), []);
    assert.deepEqual(arange(5, 1), []);

    assert.deepEqual(arange(0, 10, 2), [0, 2, 4, 6, 8]);
    assert.deepEqual(arange(0, 10, 3), [0, 3, 6, 9]);
    assert.deepEqual(arange(0, 1, 0.25), [0, 0.25, 0.5, 0.75]);
    assert.deepEqual(arange(5, 1, -1), [5, 4, 3, 2]);
    assert.deepEqual(arange(5, 1, -2), [5, 3]);

    assert.deepEqual(arange(1, 5, -1), []);
    assert.deepEqual(arange(5, 1, 1), []);

    // Explicit 1.x parity (`step = step || 1`): falsy step defaults to 1.
    assert.deepEqual(arange(1, 5, 0), [1, 2, 3, 4]);
    assert.deepEqual(arange(5, 5, 0), []);
    assert.deepEqual(arange(5, 1, 0), []);
    assert.deepEqual(arange(1, 5, NaN), [1, 2, 3, 4]);
    assert.deepEqual(arange(1, 5, undefined), [1, 2, 3, 4]);
  });

  test('throws RangeError when step does not advance at IEEE-754 precision boundaries while preserving advancing steps', () => {
    // Ascending non-advancing steps (e.g. 1e16 + 1 === 1e16, 2^53 + 1 === 2^53)
    assert.throws(() => arange(1e16, 1e16 + 4, 1), RangeError);
    assert.throws(
      () => arange(Number.MAX_SAFE_INTEGER - 1, Number.MAX_SAFE_INTEGER + 4, 1),
      RangeError
    );
    assert.throws(() => arange(-Infinity, 5, 1), RangeError);

    // Descending non-advancing steps (e.g. (1e16 + 4) - 1 === 1e16 + 4, -1e16 - 1 === -1e16)
    assert.throws(() => arange(1e16 + 4, 1e16, -1), RangeError);
    assert.throws(() => arange(-1e16, -1e16 - 4, -1), RangeError);
    assert.throws(() => arange(Infinity, 1, -1), RangeError);

    // Advancing steps at the same precision boundary preserve exact 1.x oracle results
    assert.deepEqual(arange(1e16, 1e16 + 4, 2), [1e16, 1e16 + 2]);
    assert.deepEqual(arange(1e16, 1e16 + 4, 2), jStat.arange(1e16, 1e16 + 4, 2));

    assert.deepEqual(arange(1e16 + 4, 1e16, -2), [1e16 + 4, 1e16 + 2]);
    assert.deepEqual(arange(1e16 + 4, 1e16, -2), jStat.arange(1e16 + 4, 1e16, -2));

    assert.deepEqual(arange(-1e16, -1e16 - 4, -2), [-1e16, -1e16 - 2]);
    assert.deepEqual(arange(-1e16, -1e16 - 4, -2), jStat.arange(-1e16, -1e16 - 4, -2));
  });
});

describe('differential oracle parity with 1.x dist/jstat.js', () => {
  test('create, zeros, ones, identity, diagonal, seq, and arange match dist/jstat.js', () => {
    const fn = (r, c) => r * 3 - c;

    for (const args of [
      [0, fn],
      [0, -1, fn],
      [1, fn],
      [2, fn],
      [2, 0, fn],
      [2, 3, fn],
      [3, 2, fn],
    ]) {
      assert.deepEqual(create(...args), jStat.create(...args), `create(${args.length} args)`);
    }

    for (const args of [
      [-1, fn],
      [1.5, fn],
      [NaN, fn],
      [Infinity, fn],
      [2, -1, fn],
      [2, 1.5, fn],
      [2, NaN, fn],
      [2, Infinity, fn],
    ]) {
      assert.throws(() => create(...args), RangeError);
      assert.throws(() => jStat.create(...args), RangeError);
    }

    for (const [name, coreFn, legacyFn] of [
      ['zeros', zeros, jStat.zeros],
      ['ones', ones, jStat.ones],
      ['identity', identity, jStat.identity],
    ]) {
      for (const args of [
        [0],
        [0, -1],
        [1],
        [3],
        [2, 0],
        [2, 3],
        [3, 2],
        [2, undefined],
        [2, NaN],
        [2, Infinity],
        [2, -Infinity],
      ]) {
        assert.deepEqual(coreFn(...args), legacyFn(...args), `${name}(${args.join(', ')})`);
      }

      for (const args of [[-1], [1.5], [NaN], [Infinity], [2, -1], [2, 1.5]]) {
        assert.throws(() => coreFn(...args), RangeError, `${name} core error`);
        assert.throws(() => legacyFn(...args), RangeError, `${name} legacy error`);
      }
    }

    for (const diag of [[], [5], [0, 1, 2], [-3, 0, 4.5]]) {
      assert.deepEqual(diagonal(diag), jStat.diagonal(diag));
    }

    const seqMapper = (val, cnt) => val * 2 + cnt;
    for (const args of [
      [0, 1, 5],
      [-1, 1, 5],
      [0, 0.5, 6],
      [0, 0.3, 4],
      [1, 1, 5],
      [0, 0, 3],
      [1, 5, 0],
      [1, 5, 1],
      [5, 5, 1],
      [5, 1, 5],
      [5, 1, 1],
      [1, 5, -2],
      [0, 1, 5, undefined],
      [0, 2, 3, seqMapper],
      [2, 2, 4, seqMapper],
    ]) {
      assert.deepEqual(seq(...args), jStat.seq(...args), `seq(${args.slice(0, 3).join(', ')})`);
    }

    for (const args of [
      [5],
      [0],
      [-3],
      [1, 5],
      [5, 5],
      [5, 1],
      [0, 10, 3],
      [0, 1, 0.25],
      [5, 1, -1],
      [5, 1, -2],
      [1, 5, -1],
      [5, 1, 1],
      [1, 5, 0],
      [5, 5, 0],
      [5, 1, 0],
      [1, 5, NaN],
      [NaN, 5],
    ]) {
      assert.deepEqual(arange(...args), jStat.arange(...args), `arange(${args.join(', ')})`);
    }
  });
});
