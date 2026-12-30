'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { jStat, assertApproxEqual } = require('../helpers.js');

const DATA = [
  [31, 35, 35, 37, 37, 39, 40, 41, 41, 43, 44, 44, 44, 44, 44, 44, 46, 46, 46, 47, 49, 49, 49, 49, 50, 52, 54, 54, 54, 54, 55, 57, 57, 57, 59, 59, 60, 60, 62, 62, 62, 62, 65, 65, 65, 65, 65],
  [31, 31, 31, 33, 33, 36, 37, 39, 39, 39, 40, 41, 41, 41, 41, 41, 41, 42, 44, 44, 44, 44, 44, 45, 46, 46, 46, 46, 46, 46, 47, 49, 49, 49, 49, 50, 52, 52, 52, 52, 52, 52, 52, 52, 53, 54, 54, 54, 54, 54, 54, 54, 54, 54, 55, 55, 57, 57, 57, 57, 57, 57, 57, 59, 59, 59, 59, 59, 59, 59, 59, 59, 59, 59, 59, 59, 59, 59, 59, 61, 62, 62, 62, 62, 62, 62, 62, 62, 63, 65, 65, 65, 65, 67, 67],
  [33, 33, 36, 38, 39, 40, 41, 41, 42, 44, 49, 49, 49, 52, 52, 52, 52, 52, 52, 54, 54, 54, 54, 57, 57, 59, 59, 59, 59, 59, 59, 59, 60, 60, 61, 61, 61, 62, 62, 62, 62, 62, 62, 63, 63, 63, 65, 65, 65, 65, 65, 65, 65, 67, 67, 67, 67, 67],
];

const POOLED_SD = jStat.pooledstdev(DATA);
const TOTAL_N = DATA[0].length + DATA[1].length + DATA[2].length;
const GROUP_K = DATA.length;

// Reference p-values from R's TukeyHSD()
const R_TUKEY_PVALUES = [
  [[0, 1], 0.7096950],
  [[0, 2], 0.0114079],
  [[1, 2], 0.0289035],
];

describe('jStat.qscore', () => {
  test('(mean1, mean2, n1, n2, sd) and (array1, array2, sd) match closed forms and are symmetric', () => {
    // Equal sizes: [1, 2, 3] (mean 2, n=3) vs [4, 5, 6] (mean 5, n=3), sd = 2
    // q = |2 - 5| / (2 * sqrt((1/3 + 1/3) / 2)) = 1.5 * sqrt(3)
    const g1 = [1, 2, 3];
    const g2 = [4, 5, 6];
    const expectedEqual = 1.5 * Math.sqrt(3);

    assertApproxEqual(jStat.qscore(2, 5, 3, 3, 2), expectedEqual, 1e-12);
    assertApproxEqual(jStat.qscore(g1, g2, 2), expectedEqual, 1e-12);
    assertApproxEqual(jStat.qscore(g2, g1, 2), expectedEqual, 1e-12);
    assertApproxEqual(jStat.qscore(5, 2, 3, 3, 2), expectedEqual, 1e-12);

    // Unequal sizes: [1, 3] (mean 2, n=2) vs [5, 7, 9, 7] (mean 7, n=4), sd = 2
    // q = |2 - 7| / (2 * sqrt((1/2 + 1/4) / 2)) = 5 * sqrt(2 / 3)
    const a = [1, 3];
    const b = [5, 7, 9, 7];
    const expectedUnequal = 5 * Math.sqrt(2 / 3);

    assertApproxEqual(jStat.qscore(2, 7, 2, 4, 2), expectedUnequal, 1e-12);
    assertApproxEqual(jStat.qscore(a, b, 2), expectedUnequal, 1e-12);
    assertApproxEqual(jStat.qscore(b, a, 2), expectedUnequal, 1e-12);

    // Equal means produce qscore = 0
    assertApproxEqual(jStat.qscore(5, 5, 3, 4, 2), 0, 1e-12);
    assertApproxEqual(jStat.qscore([4, 5, 6], [3, 5, 7], 2), 0, 1e-12);
  });
});

describe('jStat.qtest', () => {
  test('all three overloads match R TukeyHSD() reference p-values and agree with each other', () => {
    for (const [pair, expectedP] of R_TUKEY_PVALUES) {
      const groupA = DATA[pair[0]];
      const groupB = DATA[pair[1]];
      const meanA = jStat.mean(groupA);
      const meanB = jStat.mean(groupB);

      const pFromQ = jStat.qtest(jStat.qscore(groupA, groupB, POOLED_SD), TOTAL_N, GROUP_K);
      const pFromSevenArgs = jStat.qtest(
        meanA,
        meanB,
        groupA.length,
        groupB.length,
        POOLED_SD,
        TOTAL_N,
        GROUP_K
      );
      const pFromArrays = jStat.qtest(groupA, groupB, POOLED_SD, TOTAL_N, GROUP_K);

      assertApproxEqual(pFromQ, expectedP, 1e-7);
      assertApproxEqual(pFromSevenArgs, expectedP, 1e-7);
      assertApproxEqual(pFromArrays, expectedP, 1e-7);
      assertApproxEqual(pFromQ, pFromSevenArgs, 1e-12);
      assertApproxEqual(pFromQ, pFromArrays, 1e-12);
    }
  });

  test('returns 1 when qscore is 0', () => {
    assertApproxEqual(jStat.qtest(0, 10, 3), 1, 1e-12);
  });
});

describe('jStat.tukeyhsd', () => {
  test('returns [[i, j], p] entries matching R TukeyHSD() reference p-values', () => {
    const results = jStat.tukeyhsd(DATA);
    assert.equal(results.length, R_TUKEY_PVALUES.length);

    for (let i = 0; i < R_TUKEY_PVALUES.length; i += 1) {
      assert.deepEqual(results[i][0], R_TUKEY_PVALUES[i][0]);
      assertApproxEqual(results[i][1], R_TUKEY_PVALUES[i][1], 1e-7);
    }
  });

  test('returns all k*(k-1)/2 lexicographic pairs agreeing with qtest on four unequal groups', () => {
    const groups = [[1, 2], [3, 4, 5], [6, 7], [8, 9, 10]];
    const sd = jStat.pooledstdev(groups);
    const totalN = groups.reduce((sum, group) => sum + group.length, 0);
    const results = jStat.tukeyhsd(groups);
    const expectedPairs = [
      [0, 1],
      [0, 2],
      [0, 3],
      [1, 2],
      [1, 3],
      [2, 3],
    ];

    assert.equal(results.length, expectedPairs.length);
    for (let idx = 0; idx < expectedPairs.length; idx += 1) {
      const [i, j] = expectedPairs[idx];
      assert.deepEqual(results[idx][0], expectedPairs[idx]);
      const expectedP = jStat.qtest(groups[i], groups[j], sd, totalN, groups.length);
      assertApproxEqual(results[idx][1], expectedP, 1e-12);
    }
  });

  test('two-group tukeyhsd agrees with two-group anovaftest', () => {
    const g1 = [1, 2, 3];
    const g2 = [4, 5, 6];
    const results = jStat.tukeyhsd([g1, g2]);
    const anovaP = jStat.anovaftest(g1, g2);

    assert.equal(results.length, 1);
    assert.deepEqual(results[0][0], [0, 1]);
    assertApproxEqual(results[0][1], anovaP, 1e-5);
  });
});
