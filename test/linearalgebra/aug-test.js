'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat } = require('../helpers.js');

describe('jStat.aug', () => {
  test('augments a matrix with a single-column RHS and returns a plain array', () => {
    const A = jStat([
      [1, 2],
      [3, 4],
    ]);
    const B = [[5], [6]];
    const result = jStat.aug(A, B);
    assert.ok(Array.isArray(result));
    assert.equal(result instanceof jStat, false);
    assert.deepEqual(result, [
      [1, 2, 5],
      [3, 4, 6],
    ]);
  });

  test('augments multi-column plain arrays and jStat instances', () => {
    assert.deepEqual(
      jStat.aug(
        [
          [1, 2],
          [3, 4],
        ],
        [
          [5, 6],
          [7, 8],
        ]
      ),
      [
        [1, 2, 5, 6],
        [3, 4, 7, 8],
      ]
    );
    assert.deepEqual(
      jStat.aug(
        jStat([
          [1, 2],
          [3, 4],
        ]),
        jStat([
          [5, 6],
          [7, 8],
        ])
      ),
      [
        [1, 2, 5, 6],
        [3, 4, 7, 8],
      ]
    );
  });

  test('does not mutate plain array or jStat inputs', () => {
    const A = [
      [1, 2],
      [3, 4],
    ];
    const B = [
      [5, 6],
      [7, 8],
    ];
    const snapA = structuredClone(A);
    const snapB = structuredClone(B);
    assert.deepEqual(jStat.aug(A, B), [
      [1, 2, 5, 6],
      [3, 4, 7, 8],
    ]);
    assert.deepEqual(A, snapA);
    assert.deepEqual(B, snapB);

    const jA = jStat([
      [1, 2],
      [3, 4],
    ]);
    const jB = jStat([[5], [6]]);
    const snapJA = structuredClone(jA.toArray());
    const snapJB = structuredClone(jB.toArray());
    assert.deepEqual(jStat.aug(jA, jB), [
      [1, 2, 5],
      [3, 4, 6],
    ]);
    assert.deepEqual(jA.toArray(), snapJA);
    assert.deepEqual(jB.toArray(), snapJB);
  });
});
