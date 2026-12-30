import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { describe, test } from 'node:test';
import * as transformModule from '../../src/core/matrix/transform.ts';
import {
  alter,
  clear,
  copy,
  cumreduce,
  map,
  symmetric,
  transpose,
} from '../../src/core/matrix/transform.ts';

const require = createRequire(import.meta.url);
const jStat = require('../fixtures/jstat-1.9.6.js');

const EXPECTED_EXPORTS = ['alter', 'clear', 'copy', 'cumreduce', 'map', 'symmetric', 'transpose'];

describe('src/core/matrix/transform.ts module surface', () => {
  test('exports exactly the 7 matrix transformation functions and hides private helpers', () => {
    const exportedKeys = Object.keys(transformModule).sort();
    assert.deepEqual(exportedKeys, EXPECTED_EXPORTS);

    for (const key of exportedKeys) {
      assert.equal(typeof transformModule[key], 'function');
    }

    for (const privateName of ['retZero', 'isReadonlyMatrix', 'isMutableMatrix']) {
      assert.equal(Object.hasOwn(transformModule, privateName), false);
    }
  });
});

describe('transpose (REQ-027)', () => {
  test('transposes vectors, column vectors, square, rectangular, and single-element shapes', () => {
    assert.deepEqual(transpose([1, 2, 3]), [[1], [2], [3]]);
    assert.deepEqual(transpose([[1], [2], [3]]), [1, 2, 3]);
    assert.deepEqual(
      transpose([
        [1, 2],
        [3, 4],
      ]),
      [
        [1, 3],
        [2, 4],
      ]
    );
    assert.deepEqual(
      transpose([
        [1, 2, 3],
        [4, 5, 6],
      ]),
      [
        [1, 4],
        [2, 5],
        [3, 6],
      ]
    );
    assert.deepEqual(
      transpose([
        [1, 4],
        [2, 5],
        [3, 6],
      ]),
      [
        [1, 2, 3],
        [4, 5, 6],
      ]
    );

    const singleVec = [42];
    const singleVecOut = transpose(singleVec);
    assert.deepEqual(singleVecOut, [42]);
    assert.notEqual(singleVecOut, singleVec);

    const singleMat = [[42]];
    const singleMatOut = transpose(singleMat);
    assert.deepEqual(singleMatOut, [42]);
    assert.notEqual(singleMatOut, singleMat[0]);

    assert.deepEqual(transpose([[1, 2, 3]]), [[1], [2], [3]]);
    assert.deepEqual(transpose([[]]), []);
    assert.deepEqual(transpose([[], []]), []);
  });

  test('guards empty array without reading arr[0] and does not mutate frozen inputs', () => {
    const empty = Object.freeze([]);
    const emptyOut = transpose(empty);
    assert.deepEqual(emptyOut, []);
    assert.notEqual(emptyOut, empty);

    const guardedEmpty = new Proxy([], {
      get(target, prop, receiver) {
        if (prop === '0') {
          throw new Error('transpose([]) must not read arr[0]');
        }
        return Reflect.get(target, prop, receiver);
      },
    });
    assert.deepEqual(transpose(guardedEmpty), []);

    const frozenMat = Object.freeze([Object.freeze([1, 2]), Object.freeze([3, 4])]);
    assert.deepEqual(transpose(frozenMat), [
      [1, 3],
      [2, 4],
    ]);
    assert.deepEqual(frozenMat, [
      [1, 2],
      [3, 4],
    ]);
  });
});

describe('map', () => {
  test('maps vectors and matrices without mutating by default and supports generic return types', () => {
    const vec = Object.freeze([1, 2, 3]);
    const mappedVec = map(vec, (val, r, c) => val * 10 + r + c);
    assert.deepEqual(mappedVec, [10, 21, 32]);
    assert.notEqual(mappedVec, vec);
    assert.deepEqual(vec, [1, 2, 3]);

    const mat = Object.freeze([Object.freeze([1, 2]), Object.freeze([3, 4])]);
    const mappedMat = map(mat, (val, r, c) => val * 2 + r * 10 + c, false);
    assert.deepEqual(mappedMat, [
      [2, 5],
      [16, 19],
    ]);
    assert.deepEqual(mat, [
      [1, 2],
      [3, 4],
    ]);

    const labels = map(
      [
        [1, 2],
        [3, 4],
      ],
      (val, r, c) => `${val}@${r},${c}`
    );
    assert.deepEqual(labels, [
      ['1@0,0', '2@0,1'],
      ['3@1,0', '4@1,1'],
    ]);
  });

  test('mutates in place when toAlter is true and preserves 1.x single-row unwrapping', () => {
    const vec = [1, 2, 3];
    const vecRes = map(vec, (v, r, c) => v * 10 + r + c, true);
    assert.strictEqual(vecRes, vec);
    assert.deepEqual(vec, [10, 21, 32]);

    const row0 = [1, 2];
    const row1 = [3, 4];
    const mat = [row0, row1];
    const matRes = map(mat, (v, r, c) => v * 2 + r * 10 + c, true);
    assert.strictEqual(matRes, mat);
    assert.strictEqual(mat[0], row0);
    assert.strictEqual(mat[1], row1);
    assert.deepEqual(mat, [
      [2, 5],
      [16, 19],
    ]);

    // Explicit 1-row matrix boundary: non-mutating unwraps to fresh vector.
    const oneRowImmutable = [[1, 2]];
    const oneRowFresh = map(oneRowImmutable, (v, r, c) => v * 10 + r + c, false);
    assert.deepEqual(oneRowFresh, [10, 21]);
    assert.notEqual(oneRowFresh, oneRowImmutable);
    assert.notEqual(oneRowFresh, oneRowImmutable[0]);
    assert.deepEqual(oneRowImmutable, [[1, 2]]);

    // Explicit 1-row matrix boundary: toAlter = true mutates arr[0] in place and returns arr[0].
    const innerRow = [1, 2];
    const oneRowMut = [innerRow];
    const oneRowMutRes = map(oneRowMut, (v, r, c) => v * 10 + r + c, true);
    assert.strictEqual(oneRowMutRes, innerRow);
    assert.notEqual(oneRowMutRes, oneRowMut);
    assert.deepEqual(innerRow, [10, 21]);
    assert.deepEqual(oneRowMut, [[10, 21]]);
  });

  test('guards empty arrays and empty rows across both mutation modes', () => {
    let calls = 0;
    const spy = (v) => {
      calls += 1;
      return v + 1;
    };

    const empty = [];
    const emptyFresh = map(empty, spy, false);
    assert.deepEqual(emptyFresh, []);
    assert.notEqual(emptyFresh, empty);
    assert.strictEqual(map(empty, spy, true), empty);

    const oneEmptyRow = [[]];
    const oneEmptyFresh = map(oneEmptyRow, spy, false);
    assert.deepEqual(oneEmptyFresh, []);
    assert.notEqual(oneEmptyFresh, oneEmptyRow[0]);
    assert.strictEqual(map(oneEmptyRow, spy, true), oneEmptyRow[0]);

    const twoEmptyRows = [[], []];
    const twoEmptyFresh = map(twoEmptyRows, spy, false);
    assert.deepEqual(twoEmptyFresh, [[], []]);
    assert.notEqual(twoEmptyFresh, twoEmptyRows);
    assert.notEqual(twoEmptyFresh[0], twoEmptyRows[0]);
    assert.strictEqual(map(twoEmptyRows, spy, true), twoEmptyRows);

    assert.equal(calls, 0);
  });
});

describe('cumreduce', () => {
  test('cumulatively reduces vectors and matrices in left-to-right order without mutating by default', () => {
    const add = (acc, val) => acc + val;
    const sub = (acc, val) => acc - val;
    const mul = (acc, val) => acc * val;

    const vec = Object.freeze([1, 2, 3, 4]);
    assert.deepEqual(cumreduce(vec, add), [1, 3, 6, 10]);
    assert.deepEqual(cumreduce(vec, sub), [1, -1, -4, -8]);
    assert.deepEqual(cumreduce(vec, mul, false), [1, 2, 6, 24]);
    assert.deepEqual(vec, [1, 2, 3, 4]);

    const mat = Object.freeze([Object.freeze([1, 2, 3]), Object.freeze([4, 5, 6])]);
    assert.deepEqual(cumreduce(mat, add), [
      [1, 3, 6],
      [4, 9, 15],
    ]);
    assert.deepEqual(mat, [
      [1, 2, 3],
      [4, 5, 6],
    ]);
  });

  test('mutates in place when toAlter is true and preserves 1.x single-row unwrapping', () => {
    const add = (acc, val) => acc + val;

    const vec = [1, 2, 3];
    const vecRes = cumreduce(vec, add, true);
    assert.strictEqual(vecRes, vec);
    assert.deepEqual(vec, [1, 3, 6]);

    const mat = [
      [1, 2, 3],
      [4, 5, 6],
    ];
    const matRes = cumreduce(mat, add, true);
    assert.strictEqual(matRes, mat);
    assert.deepEqual(mat, [
      [1, 3, 6],
      [4, 9, 15],
    ]);

    // Explicit 1-row matrix boundary: non-mutating unwraps to fresh vector.
    const oneRowImmutable = [[1, 2]];
    const oneRowFresh = cumreduce(oneRowImmutable, add, false);
    assert.deepEqual(oneRowFresh, [1, 3]);
    assert.notEqual(oneRowFresh, oneRowImmutable);
    assert.notEqual(oneRowFresh, oneRowImmutable[0]);
    assert.deepEqual(oneRowImmutable, [[1, 2]]);

    // Explicit 1-row matrix boundary: toAlter = true mutates arr[0] in place and returns arr[0].
    const innerRow = [1, 2];
    const oneRowMut = [innerRow];
    const oneRowMutRes = cumreduce(oneRowMut, add, true);
    assert.strictEqual(oneRowMutRes, innerRow);
    assert.notEqual(oneRowMutRes, oneRowMut);
    assert.deepEqual(innerRow, [1, 3]);
    assert.deepEqual(oneRowMut, [[1, 3]]);
  });

  test('never invokes callback for empty, empty-row, or single-column inputs', () => {
    let calls = 0;
    const spy = (acc, cur) => {
      calls += 1;
      return acc + cur;
    };

    const empty = [];
    const emptyFresh = cumreduce(empty, spy, false);
    assert.deepEqual(emptyFresh, []);
    assert.notEqual(emptyFresh, empty);
    assert.strictEqual(cumreduce(empty, spy, true), empty);

    const singleVec = [42];
    const singleVecFresh = cumreduce(singleVec, spy, false);
    assert.deepEqual(singleVecFresh, [42]);
    assert.notEqual(singleVecFresh, singleVec);
    assert.strictEqual(cumreduce(singleVec, spy, true), singleVec);

    const singleMat = [[42]];
    const singleMatFresh = cumreduce(singleMat, spy, false);
    assert.deepEqual(singleMatFresh, [42]);
    assert.notEqual(singleMatFresh, singleMat[0]);
    assert.strictEqual(cumreduce(singleMat, spy, true), singleMat[0]);

    const colMat = [[1], [2]];
    const colMatFresh = cumreduce(colMat, spy, false);
    assert.deepEqual(colMatFresh, [[1], [2]]);
    assert.notEqual(colMatFresh, colMat);
    assert.strictEqual(cumreduce(colMat, spy, true), colMat);

    const oneEmptyRow = [[]];
    assert.deepEqual(cumreduce(oneEmptyRow, spy, false), []);
    assert.strictEqual(cumreduce(oneEmptyRow, spy, true), oneEmptyRow[0]);

    const twoEmptyRows = [[], []];
    assert.deepEqual(cumreduce(twoEmptyRows, spy, false), [[], []]);
    assert.strictEqual(cumreduce(twoEmptyRows, spy, true), twoEmptyRows);

    assert.equal(calls, 0);
  });
});

describe('alter and clear', () => {
  test('alter mutates vectors, multi-row matrices, 1-row matrices, and empty arrays with 1.x semantics', () => {
    const vec = [1, 2, 3];
    const vecRes = alter(vec, (v, r, c) => v * 10 + r + c);
    assert.strictEqual(vecRes, vec);
    assert.deepEqual(vec, [10, 21, 32]);

    const mat = [
      [1, 2],
      [3, 4],
    ];
    const matRes = alter(mat, (v, r, c) => v * 2 + r + c);
    assert.strictEqual(matRes, mat);
    assert.deepEqual(mat, [
      [2, 5],
      [7, 10],
    ]);

    const innerRow = [1, 2];
    const oneRow = [innerRow];
    const oneRowRes = alter(oneRow, (v, r, c) => v * 5 + r + c);
    assert.strictEqual(oneRowRes, innerRow);
    assert.notEqual(oneRowRes, oneRow);
    assert.deepEqual(innerRow, [5, 11]);
    assert.deepEqual(oneRow, [[5, 11]]);

    let calls = 0;
    const empty = [];
    assert.strictEqual(
      alter(empty, (v) => {
        calls += 1;
        return v;
      }),
      empty
    );
    assert.equal(calls, 0);
  });

  test('clear zeroes vectors, multi-row matrices, 1-row matrices, and empty arrays in place', () => {
    const vec = [1, 2, 3];
    assert.strictEqual(clear(vec), vec);
    assert.deepEqual(vec, [0, 0, 0]);

    const mat = [
      [1, 2],
      [3, 4],
    ];
    assert.strictEqual(clear(mat), mat);
    assert.deepEqual(mat, [
      [0, 0],
      [0, 0],
    ]);

    const innerRow = [1, 2];
    const oneRow = [innerRow];
    const oneRowRes = clear(oneRow);
    assert.strictEqual(oneRowRes, innerRow);
    assert.notEqual(oneRowRes, oneRow);
    assert.deepEqual(innerRow, [0, 0]);
    assert.deepEqual(oneRow, [[0, 0]]);

    const empty = [];
    assert.strictEqual(clear(empty), empty);
  });
});

describe('copy', () => {
  test('deep-copies 2D matrices and shallow-copies 1D vectors independently', () => {
    const originalMat = [
      [1, 2],
      [3, 4],
    ];
    const copiedMat = copy(originalMat);
    assert.notEqual(copiedMat, originalMat);
    assert.notEqual(copiedMat[0], originalMat[0]);
    assert.notEqual(copiedMat[1], originalMat[1]);
    assert.deepEqual(copiedMat, originalMat);

    copiedMat[0][0] = -1;
    assert.equal(originalMat[0][0], 1);
    originalMat[1][1] = 99;
    assert.equal(copiedMat[1][1], 4);

    const originalVec = [1, 2, 3];
    const copiedVec = copy(originalVec);
    assert.notEqual(copiedVec, originalVec);
    assert.deepEqual(copiedVec, [1, 2, 3]);
    copiedVec[0] = 99;
    assert.equal(originalVec[0], 1);
  });

  test('handles empty, empty-row, frozen, jagged, and special non-finite numeric entries safely', () => {
    const empty = [];
    const emptyCopy = copy(empty);
    assert.deepEqual(emptyCopy, []);
    assert.notEqual(emptyCopy, empty);

    const emptyRow = [[]];
    const emptyRowCopy = copy(emptyRow);
    assert.deepEqual(emptyRowCopy, [[]]);
    assert.notEqual(emptyRowCopy, emptyRow);
    assert.notEqual(emptyRowCopy[0], emptyRow[0]);

    const specials = Object.freeze([1, NaN, Infinity, -Infinity, -0]);
    const specialsCopy = copy(specials);
    assert.equal(specialsCopy[0], 1);
    assert.equal(Number.isNaN(specialsCopy[1]), true);
    assert.equal(specialsCopy[2], Infinity);
    assert.equal(specialsCopy[3], -Infinity);
    assert.equal(Object.is(specialsCopy[4], -0), true);

    const jagged = Object.freeze([Object.freeze([1, 2]), Object.freeze([3])]);
    assert.deepEqual(copy(jagged), [[1, 2], [3]]);
  });
});

describe('symmetric', () => {
  test('checks symmetry for square, non-square, jagged, NaN-diagonal, and empty inputs', () => {
    assert.equal(symmetric([[7]]), true);
    assert.equal(
      symmetric([
        [1, 2],
        [2, 1],
      ]),
      true
    );
    assert.equal(
      symmetric([
        [1, 2, 3],
        [2, 5, 6],
        [3, 6, 9],
      ]),
      true
    );

    assert.equal(
      symmetric([
        [1, 2],
        [1, 2],
      ]),
      false
    );
    assert.equal(
      symmetric([
        [1, 2, 3],
        [2, 5, 7],
        [3, 6, 9],
      ]),
      false
    );

    assert.equal(
      symmetric([
        [1, 2, 3],
        [4, 5, 6],
      ]),
      false
    );
    assert.equal(
      symmetric([
        [1, 2],
        [3, 4],
        [5, 6],
      ]),
      false
    );
    assert.equal(symmetric([[]]), false);
    assert.equal(symmetric([[1, 2], [2]]), false);
    assert.equal(
      symmetric([
        [1, 2],
        [2, 1, 3],
      ]),
      false
    );
    assert.equal(symmetric([[NaN]]), false);
    assert.equal(
      symmetric([
        [1, 2],
        [2, NaN],
      ]),
      false
    );

    // Safe empty guard matching A^T = A with transpose([]) === [].
    assert.equal(symmetric([]), true);

    // Defensive non-matrix JS inputs return false without throwing.
    assert.equal(symmetric([null]), false);
    assert.equal(symmetric([{ length: 1 }]), false);
    assert.equal(symmetric([1, 2]), false);
    assert.equal(symmetric([[1, 2], null]), false);
  });
});

describe('differential oracle parity with 1.x dist/jstat.js', () => {
  test('transpose, map, cumreduce, alter, copy, symmetric, and clear match dist/jstat.js', () => {
    const transposeFixtures = [
      [],
      [1, 2, 3],
      [[1], [2], [3]],
      [42],
      [[42]],
      [[1, 2, 3]],
      [
        [1, 2],
        [3, 4],
      ],
      [
        [1, 2, 3],
        [4, 5, 6],
      ],
      [[]],
      [[], []],
    ];
    for (const fixture of transposeFixtures) {
      assert.deepEqual(transpose(fixture), jStat.transpose(fixture));
    }

    const mapFn = (v, r, c) => v * 3 + r * 10 + c;
    const mapFixtures = [
      [],
      [1, 2, 3],
      [[1, 2]],
      [
        [1, 2],
        [3, 4],
      ],
      [[]],
      [[], []],
    ];
    for (const fixture of mapFixtures) {
      assert.deepEqual(map(fixture, mapFn, false), jStat.map(fixture, mapFn, false));

      const coreInput = copy(fixture);
      const legacyInput = copy(fixture);
      const coreOut = map(coreInput, mapFn, true);
      const legacyOut = jStat.map(legacyInput, mapFn, true);
      assert.deepEqual(coreOut, legacyOut);
      assert.deepEqual(coreInput, legacyInput);
      assert.equal(coreOut === coreInput, legacyOut === legacyInput);
      if (Array.isArray(coreInput[0])) {
        assert.equal(coreOut === coreInput[0], legacyOut === legacyInput[0]);
      }
    }

    const reduceFn = (acc, val) => acc * 2 + val;
    const reduceFixtures = [
      [],
      [42],
      [[42]],
      [1, 2, 3],
      [[1, 2]],
      [[1], [2]],
      [
        [1, 2, 3],
        [4, 5, 6],
      ],
      [[]],
      [[], []],
    ];
    for (const fixture of reduceFixtures) {
      assert.deepEqual(
        cumreduce(fixture, reduceFn, false),
        jStat.cumreduce(fixture, reduceFn, false)
      );

      const coreInput = copy(fixture);
      const legacyInput = copy(fixture);
      const coreOut = cumreduce(coreInput, reduceFn, true);
      const legacyOut = jStat.cumreduce(legacyInput, reduceFn, true);
      assert.deepEqual(coreOut, legacyOut);
      assert.deepEqual(coreInput, legacyInput);
      assert.equal(coreOut === coreInput, legacyOut === legacyInput);
      if (Array.isArray(coreInput[0])) {
        assert.equal(coreOut === coreInput[0], legacyOut === legacyInput[0]);
      }
    }

    for (const fixture of mapFixtures) {
      const coreAlterIn = copy(fixture);
      const legacyAlterIn = copy(fixture);
      assert.deepEqual(alter(coreAlterIn, mapFn), jStat.alter(legacyAlterIn, mapFn));
      assert.deepEqual(coreAlterIn, legacyAlterIn);

      const coreClearIn = copy(fixture);
      const legacyClearIn = copy(fixture);
      assert.deepEqual(clear(coreClearIn), jStat.clear(legacyClearIn));
      assert.deepEqual(coreClearIn, legacyClearIn);
    }

    for (const fixture of [
      [],
      [1, 2, 3],
      [[]],
      [
        [1, 2],
        [3, 4],
      ],
    ]) {
      assert.deepEqual(copy(fixture), jStat.copy(fixture));
    }

    for (const fixture of [
      [[7]],
      [
        [1, 2],
        [2, 1],
      ],
      [
        [1, 2, 3],
        [2, 5, 6],
        [3, 6, 9],
      ],
      [
        [1, 2],
        [1, 2],
      ],
      [
        [1, 2, 3],
        [4, 5, 6],
      ],
      [
        [1, 2],
        [3, 4],
        [5, 6],
      ],
      [[]],
      [[NaN]],
      [
        [1, 2],
        [2, NaN],
      ],
    ]) {
      assert.equal(symmetric(fixture), jStat.symmetric(fixture));
    }

    // Documented v2 safety guards where 1.x throws TypeError.
    assert.throws(() => jStat.symmetric([]), TypeError);
    assert.equal(symmetric([]), true);

    assert.throws(() => jStat.copy([1, NaN]), TypeError);
    const safeNanCopy = copy([1, NaN]);
    assert.equal(safeNanCopy[0], 1);
    assert.equal(Number.isNaN(safeNanCopy[1]), true);
  });
});
