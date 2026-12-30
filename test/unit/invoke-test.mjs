import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import * as invokeModule from '../../src/core/internal/invoke.ts';
import {
  invokeBinary,
  invokeRng,
  invokeTernary,
  invokeUnary,
} from '../../src/core/internal/invoke.ts';

function createSequenceRng(values) {
  let index = 0;
  return () => {
    const value = values[index];
    index += 1;
    return value;
  };
}

function createLcgRng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

describe('src/core/internal/invoke.ts module surface', () => {
  test('exports exactly the four callback invocation helpers with expected arities', () => {
    const exportedKeys = Object.keys(invokeModule).sort();
    assert.deepEqual(exportedKeys, ['invokeBinary', 'invokeRng', 'invokeTernary', 'invokeUnary']);

    for (const key of exportedKeys) {
      assert.equal(typeof invokeModule[key], 'function');
    }

    assert.equal(invokeRng.length, 1);
    assert.equal(invokeUnary.length, 2);
    assert.equal(invokeBinary.length, 3);
    assert.equal(invokeTernary.length, 4);
  });
});

describe('invokeRng', () => {
  test('invokes rng with zero arguments and undefined receiver', () => {
    let seenArgs = null;
    let seenThis = Symbol('unset');
    function rng(...args) {
      seenArgs = args;
      seenThis = this;
      return 0.42;
    }

    const result = invokeRng(rng);
    assert.equal(result, 0.42);
    assert.deepEqual(seenArgs, []);
    assert.equal(seenThis, undefined);
  });

  test('preserves exact draw order across repeated deterministic calls', () => {
    const expected = [0, 0.125, 0.5, 0.75, 1 - Number.EPSILON];
    const seqRng = createSequenceRng(expected);
    const drawn = [];
    for (let i = 0; i < expected.length; i += 1) {
      drawn.push(invokeRng(seqRng));
    }
    assert.deepEqual(drawn, expected);

    const rngA = createLcgRng(123456789);
    const rngB = createLcgRng(123456789);
    const drawsA = [];
    const drawsB = [];
    for (let i = 0; i < 10; i += 1) {
      drawsA.push(invokeRng(rngA));
      drawsB.push(invokeRng(rngB));
    }
    assert.deepEqual(drawsA, drawsB);
  });

  test('preserves boundary IEEE-754 numeric return values verbatim', () => {
    const boundaryValues = [
      0,
      -0,
      Number.MIN_VALUE,
      Number.EPSILON,
      1 - Number.EPSILON,
      Number.MAX_VALUE,
      Infinity,
      -Infinity,
      NaN,
    ];
    for (const value of boundaryValues) {
      assert.equal(
        Object.is(
          invokeRng(() => value),
          value
        ),
        true,
        `boundary ${String(value)}`
      );
    }
  });

  test('propagates callback exceptions and throws TypeError for non-function rng', () => {
    const boom = new RangeError('rng exhausted');
    assert.throws(
      () =>
        invokeRng(() => {
          throw boom;
        }),
      (err) => err === boom
    );

    assert.throws(() => invokeRng(null), TypeError);
    assert.throws(() => invokeRng(undefined), TypeError);
  });
});

describe('invokeUnary', () => {
  test('forwards single argument verbatim and preserves return value and identity', () => {
    let seenArgs = null;
    let seenThis = Symbol('unset');
    function callback(...args) {
      seenArgs = args;
      seenThis = this;
      return args[0] * 3 + 1;
    }

    assert.equal(invokeUnary(callback, 7), 22);
    assert.deepEqual(seenArgs, [7]);
    assert.equal(seenThis, undefined);

    const payload = { id: 'unary', values: [1, 2, 3] };
    const returned = invokeUnary((x) => x, payload);
    assert.strictEqual(returned, payload);
  });

  test('handles boundary argument and return values including undefined, null, -0, and NaN', () => {
    const boundaries = [undefined, null, 0, -0, NaN, Infinity, -Infinity, '', false];
    for (const value of boundaries) {
      const result = invokeUnary((x) => x, value);
      assert.equal(Object.is(result, value), true, `unary boundary ${String(value)}`);
    }
    assert.equal(
      invokeUnary(() => undefined, 42),
      undefined
    );
  });

  test('propagates callback exceptions and throws TypeError for non-function callback', () => {
    const boom = new Error('unary failure');
    assert.throws(
      () =>
        invokeUnary(() => {
          throw boom;
        }, 1),
      (err) => err === boom
    );

    assert.throws(() => invokeUnary(null, 1), TypeError);
    assert.throws(() => invokeUnary(123, 1), TypeError);
  });
});

describe('invokeBinary', () => {
  test('forwards both arguments in exact order with undefined receiver', () => {
    let seenArgs = null;
    let seenThis = Symbol('unset');
    function subtract(...args) {
      seenArgs = args;
      seenThis = this;
      return args[0] - args[1];
    }

    assert.equal(invokeBinary(subtract, 10, 3), 7);
    assert.deepEqual(seenArgs, [10, 3]);
    assert.equal(seenThis, undefined);
    assert.equal(
      invokeBinary((row, col) => row * 100 + col, 2, 5),
      205
    );

    const acc = { total: 4 };
    const item = { delta: 6 };
    const pair = invokeBinary((a, b) => [a, b], acc, item);
    assert.strictEqual(pair[0], acc);
    assert.strictEqual(pair[1], item);
  });

  test('handles boundary argument pairs and special numeric values', () => {
    const seen = invokeBinary((a, b) => [a, b], undefined, null);
    assert.deepEqual(seen, [undefined, null]);

    const special = invokeBinary((a, b) => [a, b], -0, NaN);
    assert.equal(Object.is(special[0], -0), true);
    assert.equal(Number.isNaN(special[1]), true);

    assert.equal(
      invokeBinary(() => null, Infinity, -Infinity),
      null
    );
  });

  test('propagates callback exceptions and throws TypeError for non-function callback', () => {
    const boom = new TypeError('binary failure');
    assert.throws(
      () =>
        invokeBinary(
          () => {
            throw boom;
          },
          1,
          2
        ),
      (err) => err === boom
    );

    assert.throws(() => invokeBinary(undefined, 1, 2), TypeError);
    assert.throws(() => invokeBinary({}, 1, 2), TypeError);
  });
});

describe('invokeTernary', () => {
  test('forwards all three arguments in exact order with undefined receiver', () => {
    let seenArgs = null;
    let seenThis = Symbol('unset');
    function mapCell(...args) {
      seenArgs = args;
      seenThis = this;
      return `${args[0]}@${args[1]},${args[2]}`;
    }

    assert.equal(invokeTernary(mapCell, 9, 2, 4), '9@2,4');
    assert.deepEqual(seenArgs, [9, 2, 4]);
    assert.equal(seenThis, undefined);

    const a = { k: 'a' };
    const b = [1, 2];
    const c = { k: 'c' };
    const triple = invokeTernary((x, y, z) => ({ x, y, z }), a, b, c);
    assert.strictEqual(triple.x, a);
    assert.strictEqual(triple.y, b);
    assert.strictEqual(triple.z, c);
  });

  test('handles boundary argument triples and special return values', () => {
    const seen = invokeTernary((a, b, c) => [a, b, c], undefined, null, -0);
    assert.equal(seen[0], undefined);
    assert.equal(seen[1], null);
    assert.equal(Object.is(seen[2], -0), true);

    const specials = invokeTernary((a, b, c) => [a, b, c], NaN, Infinity, -Infinity);
    assert.equal(Number.isNaN(specials[0]), true);
    assert.equal(specials[1], Infinity);
    assert.equal(specials[2], -Infinity);

    assert.equal(
      invokeTernary(() => undefined, 0, 0, 0),
      undefined
    );
  });

  test('propagates callback exceptions and throws TypeError for non-function callback', () => {
    const boom = new RangeError('ternary failure');
    assert.throws(
      () =>
        invokeTernary(
          () => {
            throw boom;
          },
          1,
          2,
          3
        ),
      (err) => err === boom
    );

    assert.throws(() => invokeTernary(null, 1, 2, 3), TypeError);
    assert.throws(() => invokeTernary('not-a-fn', 1, 2, 3), TypeError);
  });
});
