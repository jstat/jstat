import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { describe, test } from 'node:test';
import { createBaseJStat } from '../../../src/facade/jstat.ts';
import { attachInferenceMethods } from '../../../src/facade/inference-methods.ts';

const require = createRequire(import.meta.url);
const { assertApproxEqual, assertApproxDeepEqual } = require('../../helpers.js');

const SAMPLE = [2, 4, 6, 8];
const MEAN = 5;
const POP_SD = Math.sqrt(5);
const SAMPLE_SD = Math.sqrt(20 / 3);
const UNEQUAL_GROUPS = [
  [1, 3],
  [3, 5, 7, 5],
  [7, 9],
];

const X1_DATA = [1, 1, 2, 2, 3, 3, 4, 4];
const ROWS_2P = [
  [1, 0],
  [1, 2],
  [2, 1],
  [2, 3],
  [3, 0],
  [3, 2],
  [4, 3],
  [4, 5],
];
const Y_DATA = [8, 4, 7, 7, 10, 10, 11, 7];

const EXPECTED_REGRESST_KEYS = ['anova', 'regress', 'stats', 'yBar'];
const EXPECTED_ANOVA_KEYS = [
  'fratio',
  'mse',
  'msr',
  'mst',
  'pvalue',
  'r2',
  'r2adj',
  'residuals',
  'rmse',
  'sse',
  'ssr',
  'sst',
];

function createInferenceFacade() {
  const jStat = createBaseJStat();
  attachInferenceMethods(jStat);
  return jStat;
}

function assertRegresstStructure(jStat, result, expected) {
  assert.deepEqual(Object.keys(result).sort(), EXPECTED_REGRESST_KEYS);
  assert.deepEqual(Object.keys(result.anova).sort(), EXPECTED_ANOVA_KEYS);
  assert.strictEqual(result.regress instanceof jStat, true);
  assert.strictEqual(result.yBar instanceof jStat, true);
  assert.strictEqual(result.anova.residuals instanceof jStat, true);

  assertApproxDeepEqual(result.regress.toArray(), expected.beta, 1e-10, 'regress');
  assertApproxDeepEqual(result.yBar.toArray(), expected.yBar, 1e-10, 'yBar');
  assertApproxDeepEqual(result.anova.residuals.toArray(), expected.residuals, 1e-10, 'residuals');
  assertApproxEqual(result.anova.ssr, expected.ssr, 1e-10, 'ssr');
  assertApproxEqual(result.anova.msr, expected.msr, 1e-10, 'msr');
  assertApproxEqual(result.anova.sse, expected.sse, 1e-10, 'sse');
  assertApproxEqual(result.anova.mse, expected.mse, 1e-10, 'mse');
  assertApproxEqual(result.anova.sst, expected.sst, 1e-10, 'sst');
  assertApproxEqual(result.anova.mst, expected.mst, 1e-10, 'mst');
  assertApproxEqual(result.anova.r2, expected.r2, 1e-10, 'r2');
  assertApproxEqual(result.anova.r2adj, expected.r2adj, 1e-10, 'r2adj');
  assertApproxEqual(result.anova.fratio, expected.fratio, 1e-10, 'fratio');
  assertApproxEqual(result.anova.rmse, expected.rmse, 1e-10, 'rmse');
  assertApproxEqual(result.anova.pvalue, expected.pvalue, 1e-7, 'pvalue');

  assert.strictEqual(result.stats.length, expected.coef.length);
  for (let i = 0; i < expected.coef.length; i += 1) {
    const row = result.stats[i];
    assert.strictEqual(row.length, 4);
    assert.strictEqual(Array.isArray(row[0]), true);
    assert.strictEqual(row[0].length, 1);
    assertApproxEqual(row[0][0], expected.coef[i], 1e-10, `stats[${i}][0][0]`);
    assertApproxEqual(row[1], expected.se[i], 1e-10, `stats[${i}][1]`);
    assertApproxEqual(row[2], expected.absT[i], 1e-10, `stats[${i}][2]`);
  }
}

describe('hypothesis z, t, and anova statics and self-contained prototypes', () => {
  test('zscore and ztest cover all overloads, jStat inputs, NaN scalar guard, and prototype shapes', () => {
    const jStat = createInferenceFacade();
    assert.strictEqual('mean' in jStat.prototype, false);
    assert.strictEqual('stdev' in jStat.prototype, false);
    assert.strictEqual('cols' in jStat.prototype, false);

    const expectedPop = 2 / POP_SD;
    const expectedSample = 2 / SAMPLE_SD;
    const inst = jStat(SAMPLE);
    const colInst = jStat([[2], [4], [6], [8]]);
    const multiCol = jStat([
      [1, 2],
      [3, 4],
    ]);
    const zeroLen = jStat([1]);
    zeroLen.splice(0, 1);

    assertApproxEqual(jStat.zscore(7, MEAN, POP_SD), expectedPop, 1e-12);
    assertApproxEqual(jStat.zscore(7, SAMPLE), expectedPop, 1e-12);
    assertApproxEqual(jStat.zscore(7, jStat(SAMPLE), false), expectedPop, 1e-12);
    assertApproxEqual(jStat.zscore(7, jStat(SAMPLE), true), expectedSample, 1e-12);
    assertApproxEqual(jStat.zscore(7, colInst, true), expectedSample, 1e-12);
    assert.strictEqual(Number.isNaN(jStat.zscore(7, NaN, 2)), true);

    assertApproxEqual(inst.zscore(7), expectedPop, 1e-12);
    assertApproxEqual(inst.zscore(7, true), expectedSample, 1e-12);
    assertApproxEqual(colInst.zscore(7), expectedPop, 1e-12);
    assertApproxEqual(colInst.zscore(7, true), expectedPop, 1e-12);
    assert.strictEqual(Number.isNaN(multiCol.zscore(2)), true);
    assert.strictEqual(Number.isNaN(zeroLen.zscore(2)), true);

    const pTwo = jStat.ztest(expectedPop, 2);
    const pOne = jStat.ztest(expectedPop, 1);
    const pSampleTwo = jStat.ztest(expectedSample, 2);
    assertApproxEqual(pTwo, 2 * pOne, 1e-12);
    assertApproxEqual(jStat.ztest(expectedPop), pTwo, 1e-12);
    assertApproxEqual(jStat.ztest(7, MEAN, POP_SD), pTwo, 1e-12);
    assertApproxEqual(jStat.ztest(7, MEAN, POP_SD, 1), pOne, 1e-12);
    assertApproxEqual(jStat.ztest(7, MEAN, POP_SD, 2), pTwo, 1e-12);
    assertApproxEqual(jStat.ztest(7, jStat(SAMPLE), 1, false), pOne, 1e-12);
    assertApproxEqual(jStat.ztest(7, jStat(SAMPLE), 2, true), pSampleTwo, 1e-12);
    assert.strictEqual(Number.isNaN(jStat.ztest(7, NaN, 2, 1)), true);
    assertApproxEqual(inst.ztest(7, 1), pOne, 1e-12);
    assertApproxEqual(inst.ztest(7, 2), pTwo, 1e-12);
    assertApproxEqual(inst.ztest(7, 2, true), pSampleTwo, 1e-12);
    assertApproxEqual(colInst.ztest(7, 2), pTwo, 1e-12);
    assertApproxEqual(colInst.ztest(7, 2, true), pTwo, 1e-12);
    assert.strictEqual(Number.isNaN(multiCol.ztest(2)), true);
    assert.strictEqual(Number.isNaN(zeroLen.ztest(2)), true);
  });

  test('tscore and ttest cover all overloads, jStat inputs, NaN scalar guard, and prototype shapes', () => {
    const jStat = createInferenceFacade();
    const se = SAMPLE_SD / Math.sqrt(SAMPLE.length);
    const expectedT = (7 - MEAN) / se;
    const inst = jStat(SAMPLE);
    const colInst = jStat([[2], [4], [6], [8]]);
    const multiCol = jStat([
      [1, 2],
      [3, 4],
    ]);
    const zeroLen = jStat([1]);
    zeroLen.splice(0, 1);

    assertApproxEqual(jStat.tscore(7, MEAN, SAMPLE_SD, SAMPLE.length), expectedT, 1e-12);
    assertApproxEqual(jStat.tscore(7, SAMPLE), expectedT, 1e-12);
    assertApproxEqual(jStat.tscore(7, jStat(SAMPLE)), expectedT, 1e-12);
    assertApproxEqual(inst.tscore(7), expectedT, 1e-12);
    assertApproxEqual(colInst.tscore(7), (7 - MEAN) / POP_SD, 1e-12);
    assert.strictEqual(Number.isNaN(multiCol.tscore(2)), true);
    assert.strictEqual(Number.isNaN(zeroLen.tscore(2)), true);

    const arr = [1, 2, 3];
    const value = 2 + Math.sqrt(2 / 3);
    const expectedTwo = 1 - 1 / Math.SQRT2;
    const expectedOne = expectedTwo / 2;
    const arrInst = jStat(arr);

    assertApproxEqual(jStat.ttest(Math.SQRT2, 3, 1), expectedOne, 1e-12);
    assertApproxEqual(jStat.ttest(Math.SQRT2, 3, 2), expectedTwo, 1e-12);
    assertApproxEqual(jStat.ttest(Math.SQRT2, 3), expectedTwo, 1e-12);
    assertApproxEqual(jStat.ttest(value, 2, 1, 3), expectedTwo, 1e-12);
    assertApproxEqual(jStat.ttest(3, 2, 1, 3), jStat.ttest(3, 2, 1, 3, 2), 1e-12);
    assertApproxEqual(jStat.ttest(value, 2, 1, 3, 1), expectedOne, 1e-12);
    assertApproxEqual(jStat.ttest(value, 2, 1, 3, 2), expectedTwo, 1e-12);
    assertApproxEqual(jStat.ttest(value, jStat(arr), 1), expectedOne, 1e-12);
    assertApproxEqual(jStat.ttest(value, jStat(arr), 2), expectedTwo, 1e-12);
    assert.strictEqual(Number.isNaN(jStat.ttest(1, NaN, 2)), true);
    assertApproxEqual(arrInst.ttest(value, 1), expectedOne, 1e-12);
    assertApproxEqual(arrInst.ttest(value, 2), expectedTwo, 1e-12);
    assertApproxEqual(arrInst.ttest(value), expectedTwo, 1e-12);
    assertApproxEqual(colInst.ttest(7), jStat.ttest(colInst.tscore(7), 1), 1e-12);
    assertApproxEqual(colInst.ttest(7, 2), jStat.ttest(colInst.tscore(7), 1, 2), 1e-12);
    assert.strictEqual(Number.isNaN(multiCol.ttest(2)), true);
    assert.strictEqual(Number.isNaN(zeroLen.ttest(2)), true);
  });

  test('anovafscore, anovaftest, ftest, and prototype anovaftes/anovaftest match across inputs', () => {
    const jStat = createInferenceFacade();
    const [g1, g2, g3] = UNEQUAL_GROUPS;
    const expectedF = 7.5;
    const expectedP = 1 / 32;

    assertApproxEqual(jStat.anovafscore(g1, g2, g3), expectedF, 1e-12);
    assertApproxEqual(jStat.anovafscore(UNEQUAL_GROUPS), expectedF, 1e-12);
    assertApproxEqual(jStat.anovafscore(jStat(UNEQUAL_GROUPS)), expectedF, 1e-12);
    assertApproxEqual(jStat.anovafscore(jStat(g1), jStat(g2), jStat(g3)), expectedF, 1e-12);
    assertApproxEqual(jStat.anovafscore([jStat(g1), jStat(g2), jStat(g3)]), expectedF, 1e-12);

    assertApproxEqual(jStat.anovaftest(g1, g2, g3), expectedP, 1e-12);
    assertApproxEqual(jStat.anovaftest(UNEQUAL_GROUPS), expectedP, 1e-12);
    assertApproxEqual(jStat.anovaftest(jStat(UNEQUAL_GROUPS)), expectedP, 1e-12);
    assertApproxEqual(jStat.anovaftest(expectedF, 2, 5), expectedP, 1e-12);
    assert.strictEqual(Number.isNaN(jStat.anovaftest(NaN, 2, 5)), true);
    assertApproxEqual(jStat.ftest(expectedF, 2, 5), expectedP, 1e-12);
    assertApproxEqual(jStat.ftest(0, 2, 5), 1, 1e-12);

    const groupedInst = jStat(UNEQUAL_GROUPS);
    assertApproxEqual(groupedInst.anovafscore(), expectedF, 1e-12);
    assertApproxEqual(groupedInst.anovaftes(), expectedP, 1e-12);
    assertApproxEqual(groupedInst.anovaftest(), expectedP, 1e-12);
    assert.strictEqual(jStat.prototype.anovaftest, jStat.prototype.anovaftes);

    const singleRow = jStat([1, 2, 3]);
    const zeroLen = jStat([1]);
    zeroLen.splice(0, 1);
    assert.strictEqual(Number.isNaN(singleRow.anovafscore()), true);
    assert.strictEqual(Number.isNaN(singleRow.anovaftes()), true);
    assert.strictEqual(Number.isNaN(singleRow.anovaftest()), true);
    assert.strictEqual(Number.isNaN(zeroLen.anovafscore()), true);
    assert.strictEqual(Number.isNaN(zeroLen.anovaftest()), true);
  });
});

describe('hypothesis two-sample and Welch t-tests (#256, #265)', () => {
  test('welchDof, welchttest, and ttest2 cover #256 checkpoints, jStat inputs, NaN guards, and degenerate limits', () => {
    const jStat = createInferenceFacade();
    const a = [0, 5, 29, 3, 4];
    const b = [9, 4, 5, 6, 4, 2, 3, 1, 2, 4];
    const expectedDf = 4.154605213705262;
    const expectedWelchTwo = 0.47224236678397613;
    const expectedWelchOne = 0.23612118339198807;
    const expectedPooledTwo = 0.28048607510982404;

    const rowA = jStat(a);
    const rowB = jStat(b);
    const colA = jStat([[0], [5], [29], [3], [4]]);
    const colB = jStat([[9], [4], [5], [6], [4], [2], [3], [1], [2], [4]]);

    assertApproxEqual(jStat.welchDof(a, b), expectedDf, 1e-12);
    assertApproxEqual(jStat.welchDof(rowA, rowB), expectedDf, 1e-12);
    assertApproxEqual(jStat.welchDof(colA, colB), expectedDf, 1e-12);
    assertApproxEqual(jStat.welchDof(rowA, b), expectedDf, 1e-12);
    assertApproxEqual(jStat.welchDof(a, colB), expectedDf, 1e-12);
    assertApproxEqual(
      jStat.welchDof(Math.sqrt(138.7), 5, Math.sqrt(16 / 3), 10),
      expectedDf,
      1e-12
    );

    assertApproxEqual(jStat.welchttest(a, b), expectedWelchTwo, 1e-12);
    assertApproxEqual(jStat.welchttest(rowA, colB, 2), expectedWelchTwo, 1e-12);
    assertApproxEqual(jStat.welchttest(colA, rowB, 1), expectedWelchOne, 1e-12);
    assertApproxEqual(jStat.ttest2(a, b), expectedWelchTwo, 1e-12);
    assertApproxEqual(jStat.ttest2(rowA, rowB, 2, false), expectedWelchTwo, 1e-12);
    assertApproxEqual(jStat.ttest2(rowA, rowB, 1, false), expectedWelchOne, 1e-12);
    assertApproxEqual(jStat.ttest2(colA, colB, 2, true), expectedPooledTwo, 1e-12);
    assertApproxEqual(jStat.ttest2(a, rowB, 1, true), expectedPooledTwo / 2, 1e-12);
    assertApproxEqual(jStat.ttest2(a, b, 2, true), jStat.anovaftest(a, b), 1e-12);

    assert.strictEqual(jStat.welchttest.length, 3);
    assert.strictEqual(jStat.ttest2.length, 4);

    assert.strictEqual(jStat.welchttest(jStat([5, 5, 5]), jStat([5, 5]), 1), 1);
    assert.strictEqual(jStat.welchttest(jStat([5, 5, 5]), jStat([6, 6]), 2), 0);
    assert.strictEqual(jStat.ttest2(jStat([5, 5, 5]), jStat([5, 5]), 1, true), 1);
    assert.strictEqual(jStat.ttest2(jStat([5, 5, 5]), jStat([6, 6]), 2, true), 0);

    const emptyInst = jStat([1]);
    emptyInst.splice(0, 1);
    assert.strictEqual(Number.isNaN(jStat.welchDof(1, NaN, 2, 5)), true);
    assert.strictEqual(Number.isNaN(jStat.welchDof(rowA, 5)), true);
    assert.strictEqual(Number.isNaN(jStat.welchDof(emptyInst, rowB)), true);
    assert.strictEqual(Number.isNaN(jStat.welchttest(emptyInst, rowB)), true);
    assert.strictEqual(Number.isNaN(jStat.ttest2(rowA, emptyInst, 2, true)), true);
  });
});

describe('hypothesis tukey, confidence intervals, and difference of proportions', () => {
  test('qscore, qtest, and tukeyhsd cover all overloads, jStat inputs, and R TukeyHSD references', () => {
    const jStat = createInferenceFacade();
    const g1 = [1, 2, 3];
    const g2 = [4, 5, 6];
    const expectedQ = 1.5 * Math.sqrt(3);

    assertApproxEqual(jStat.qscore(2, 5, 3, 3, 2), expectedQ, 1e-12);
    assertApproxEqual(jStat.qscore(g1, g2, 2), expectedQ, 1e-12);
    assertApproxEqual(jStat.qscore(jStat(g1), jStat(g2), 2), expectedQ, 1e-12);

    const pFromQ = jStat.qtest(expectedQ, 6, 2);
    const pFromArrays = jStat.qtest(jStat(g1), jStat(g2), 2, 6, 2);
    const pFromMeans = jStat.qtest(2, 5, 3, 3, 2, 6, 2);
    assertApproxEqual(pFromArrays, pFromQ, 1e-12);
    assertApproxEqual(pFromMeans, pFromQ, 1e-12);
    assertApproxEqual(jStat.qtest(0, 10, 3), 1, 1e-12);

    const twoGroupHsd = jStat.tukeyhsd(jStat([g1, g2]));
    assert.strictEqual(twoGroupHsd.length, 1);
    assert.deepEqual(twoGroupHsd[0][0], [0, 1]);
    assertApproxEqual(twoGroupHsd[0][1], jStat.anovaftest(g1, g2), 1e-5);

    const nestedHsd = jStat.tukeyhsd([jStat(g1), jStat(g2)]);
    assertApproxEqual(nestedHsd[0][1], twoGroupHsd[0][1], 1e-12);
  });

  test('normalci, tci, significant, and difference of proportions match 1.x semantics and error bounds', () => {
    const jStat = createInferenceFacade();
    const normParam = jStat.normalci(MEAN, 0.05, POP_SD, SAMPLE.length);
    assertApproxDeepEqual(jStat.normalci(MEAN, 0.05, SAMPLE), normParam, 1e-12);
    assertApproxDeepEqual(jStat.normalci(MEAN, 0.05, jStat(SAMPLE)), normParam, 1e-12);
    assertApproxDeepEqual(jStat(SAMPLE).normalci(MEAN, 0.05), normParam, 1e-12);

    const tParam = jStat.tci(MEAN, 0.05, SAMPLE_SD, SAMPLE.length);
    assertApproxDeepEqual(jStat.tci(MEAN, 0.05, SAMPLE), tParam, 1e-12);
    assertApproxDeepEqual(jStat.tci(MEAN, 0.05, jStat(SAMPLE)), tParam, 1e-12);
    assertApproxDeepEqual(jStat(SAMPLE).tci(MEAN, 0.05), tParam, 1e-12);

    const col3 = jStat([[1], [2], [3]]);
    assertApproxDeepEqual(col3.normalci(2, 0.05), [-116.82009435935754, 120.82009435935754], 1e-8);
    assertApproxDeepEqual(col3.tci(2, 0.05), [-317.4653251684326, 321.4653251684326], 1e-6);

    const multiCol = jStat([
      [1, 2],
      [3, 4],
    ]);
    assertApproxDeepEqual(multiCol.normalci(2, 0.05), [NaN, NaN], 0);
    assertApproxDeepEqual(multiCol.tci(2, 0.05), [NaN, NaN], 0);

    const zeroLen = jStat([1]);
    zeroLen.splice(0, 1);
    assert.throws(() => zeroLen.normalci(2, 0.05), TypeError);
    assert.throws(() => zeroLen.tci(2, 0.05), TypeError);

    assert.strictEqual(jStat.significant(0.049, 0.05), true);
    assert.strictEqual(jStat.significant(0.05, 0.05), false);
    assert.strictEqual(jStat.significant(0.051, 0.05), false);

    const inst = jStat();
    const refOne = 0.14137272996638717;
    const fnOne = jStat.fn.oneSidedDifferenceOfProportions(0.12, 500, 0.14, 1000);
    assertApproxEqual(fnOne, refOne, 1e-12);
    assertApproxEqual(inst.oneSidedDifferenceOfProportions(0.12, 500, 0.14, 1000), refOne, 1e-12);
    assertApproxEqual(
      jStat.fn.twoSidedDifferenceOfProportions(0.12, 500, 0.14, 1000),
      2 * refOne,
      1e-12
    );
    assertApproxEqual(
      inst.twoSidedDifferenceOfProportions(0.14, 1000, 0.12, 500),
      2 * refOne,
      1e-12
    );
    assertApproxEqual(inst.oneSidedDifferenceOfProportions(0.4, 100, 0.4, 200), 0.5, 1e-12);
    assertApproxEqual(inst.twoSidedDifferenceOfProportions(0.4, 100, 0.4, 200), 1, 1e-12);

    assertApproxEqual(
      jStat.fn.oneSidedDifferenceOfProportions(0, 20, 0.2, 20),
      0.017507490509831254,
      1e-12
    );
    assertApproxEqual(
      inst.oneSidedDifferenceOfProportions(0, 20, 0.2, 20),
      0.017507490509831254,
      1e-12
    );
    assertApproxEqual(
      jStat.fn.twoSidedDifferenceOfProportions(0, 20, 0.2, 20),
      0.03501498101966251,
      1e-12
    );
    assertApproxEqual(
      inst.twoSidedDifferenceOfProportions(0, 20, 0.2, 20),
      0.03501498101966251,
      1e-12
    );
    assert.strictEqual(
      Number.isNaN(jStat.fn.oneSidedDifferenceOfProportions(0, 100, 0, 100)),
      true
    );
    assert.strictEqual(
      Number.isNaN(jStat.fn.twoSidedDifferenceOfProportions(0, 100, 0, 100)),
      true
    );
    assert.strictEqual(Number.isNaN(inst.oneSidedDifferenceOfProportions(0, 100, 0, 100)), true);
    assert.strictEqual(Number.isNaN(inst.twoSidedDifferenceOfProportions(0, 100, 0, 100)), true);

    const propErr = /Proportions should be between 0 and 1, inclusive/;
    for (const badArgs of [
      [-0.1, 100, 0.5, 100],
      [1.01, 100, 0.5, 100],
      [0.5, 100, -0.2, 100],
      [0.5, 100, 1.2, 100],
    ]) {
      assert.throws(() => inst.oneSidedDifferenceOfProportions(...badArgs), propErr);
      assert.throws(() => jStat.fn.twoSidedDifferenceOfProportions(...badArgs), propErr);
    }
  });
});

describe('jStat.models.ols and regression matrix builders/ops', () => {
  test('jStat.models.ols matches closed-form 10x2 regression for plain and jStat inputs without mutation', () => {
    const jStat = createInferenceFacade();
    const exog = [
      [1, 0.9],
      [1, 2.1],
      [1, 2.9],
      [1, 4.1],
      [1, 4.9],
      [1, 6.1],
      [1, 6.9],
      [1, 8.1],
      [1, 8.9],
      [1, 10.1],
    ];
    const endog = [11, 12, 13, 14, 15, 16, 17, 18, 19, 20];
    const snapExog = structuredClone(exog);
    const snapEndog = structuredClone(endog);

    const plainFit = jStat.models.ols(endog, exog);
    assert.strictEqual(Object.keys(plainFit).length, 16);
    assertApproxDeepEqual(plainFit.coef, [763 / 76, 415 / 418], 1e-10);
    assertApproxEqual(plainFit.R2, 6889 / 6897, 1e-10);
    assertApproxEqual(plainFit.t.t[1], 83, 1e-9);
    assertApproxEqual(plainFit.f.F_statistic, 6889, 1e-7);
    assertApproxEqual(plainFit.f.pvalue, plainFit.t.p[1], 1e-13);

    const rowEndogFit = jStat.models.ols(jStat(endog), jStat(exog));
    const colEndogFit = jStat.models.ols(jStat.buildymatrix(endog), jStat(exog));
    assertApproxDeepEqual(rowEndogFit.coef, plainFit.coef, 1e-12);
    assertApproxDeepEqual(colEndogFit.coef, plainFit.coef, 1e-12);
    assert.deepEqual(exog, snapExog);
    assert.deepEqual(endog, snapEndog);
  });

  test('design/response builders, matrixmult, and matrixsubtract preserve jStat wrapping and undefined mismatch', () => {
    const jStat = createInferenceFacade();
    const x1 = jStat.buildxmatrix(...X1_DATA);
    const dx1 = jStat.builddxmatrix(X1_DATA);
    const jx2 = jStat.buildjxmatrix(jStat(ROWS_2P));
    const yCol = jStat.buildymatrix(Y_DATA);
    const jyFromVecInst = jStat.buildjymatrix(jStat(Y_DATA));
    const jyFromPlain = jStat.buildjymatrix(Y_DATA);
    const jyFromMat = jStat.buildjymatrix(
      jStat([
        [1, 2],
        [3, 4],
      ])
    );

    assert.strictEqual(x1 instanceof jStat, true);
    assert.strictEqual(dx1 instanceof jStat, true);
    assert.strictEqual(jx2 instanceof jStat, true);
    assert.strictEqual(yCol instanceof jStat, true);
    assert.strictEqual(jyFromVecInst instanceof jStat, true);
    assert.strictEqual(jyFromPlain instanceof jStat, true);
    assert.strictEqual(jyFromMat instanceof jStat, true);

    assert.deepEqual(x1.toArray(), dx1.toArray());
    assert.strictEqual(jx2.length, 8);
    assert.deepEqual(jx2[0], [1, 1, 0]);
    assert.deepEqual(yCol.toArray(), jyFromVecInst.toArray());
    assert.deepEqual(yCol.toArray(), jyFromPlain.toArray());
    assert.deepEqual(jyFromMat.toArray(), [
      [1, 3],
      [2, 4],
    ]);

    const expectedTwoRows = [
      [1, 1, 2],
      [1, 3, 4],
    ];
    const dxFromInst = jStat.builddxmatrix(
      jStat([
        [1, 2],
        [3, 4],
      ])
    );
    const xFromInstRows = jStat.buildxmatrix(jStat([1, 2]), jStat([3, 4]));
    const dxWithInstRow = jStat.builddxmatrix([jStat([1, 2]), [3, 4]]);
    assert.strictEqual(dxFromInst instanceof jStat, true);
    assert.strictEqual(xFromInstRows instanceof jStat, true);
    assert.strictEqual(dxWithInstRow instanceof jStat, true);
    assert.deepEqual(dxFromInst.toArray(), expectedTwoRows);
    assert.deepEqual(xFromInstRows.toArray(), expectedTwoRows);
    assert.deepEqual(dxWithInstRow.toArray(), expectedTwoRows);

    const prodRect = jStat.matrixmult(
      jStat([
        [1, 2],
        [3, 4],
      ]),
      jStat([
        [1, 0, -1],
        [0, 1, 2],
      ])
    );
    assert.strictEqual(prodRect instanceof jStat, true);
    assert.deepEqual(prodRect.toArray(), [
      [1, 2, 3],
      [3, 4, 5],
    ]);

    const prodSingleRowRight = jStat.matrixmult(jStat([[2], [3]]), jStat([[10, 20]]));
    assert.strictEqual(prodSingleRowRight instanceof jStat, true);
    assert.deepEqual(prodSingleRowRight.toArray(), [
      [20, 40],
      [30, 60],
    ]);

    assert.strictEqual(
      jStat.matrixmult(
        jStat([
          [1, 2],
          [3, 4],
        ]),
        jStat([[1], [2], [3]])
      ),
      undefined
    );

    const diff = jStat.matrixsubtract(
      jStat([
        [10, 20],
        [30, 40],
      ]),
      jStat([
        [1, 2],
        [3, 4],
      ])
    );
    assert.strictEqual(diff instanceof jStat, true);
    assert.deepEqual(diff.toArray(), [
      [9, 18],
      [27, 36],
    ]);
  });
});

describe('regression normal equations, sums of squares, and regresst', () => {
  test('xtranspx, plain xtranspxinv, regress, jMatYBar, residuals, ssr, sse, and sst match exact solutions', () => {
    const jStat = createInferenceFacade();
    const X = jStat.buildxmatrix(...X1_DATA);
    const Y = jStat.buildymatrix(Y_DATA);

    const xtx = jStat.xtranspx(X);
    assert.strictEqual(xtx instanceof jStat, true);
    assertApproxDeepEqual(
      xtx.toArray(),
      [
        [8, 20],
        [20, 60],
      ],
      1e-10
    );

    const xtxinv = jStat.xtranspxinv(X);
    assert.strictEqual(Array.isArray(xtxinv), true);
    assert.strictEqual(xtxinv instanceof jStat, false);
    assertApproxDeepEqual(
      xtxinv,
      [
        [0.75, -0.25],
        [-0.25, 0.1],
      ],
      1e-10
    );

    const beta = jStat.regress(X, Y);
    const yBar = jStat.jMatYBar(X, beta);
    const resid = jStat.residuals(Y, yBar);
    assert.strictEqual(beta instanceof jStat, true);
    assert.strictEqual(yBar instanceof jStat, true);
    assert.strictEqual(resid instanceof jStat, true);
    assertApproxDeepEqual(beta.toArray(), [[5], [1.2]], 1e-10);

    const yBarPlainVec = [6.2, 6.2, 7.4, 7.4, 8.6, 8.6, 9.8, 9.8];
    const yBarPlainCol = [[6.2], [6.2], [7.4], [7.4], [8.6], [8.6], [9.8], [9.8]];
    const yPlainCol = [[8], [4], [7], [7], [10], [10], [11], [7]];
    const yBarRowInst = jStat(yBarPlainVec);
    assertApproxEqual(jStat.ssr(yBar, 8), 14.4, 1e-10);
    assertApproxEqual(jStat.ssr(yBar, [8]), 14.4, 1e-10);
    assertApproxEqual(jStat.ssr(yBar, jStat([8])), 14.4, 1e-10);
    assertApproxEqual(jStat.ssr(yBarRowInst, 8), 14.4, 1e-10);
    assertApproxEqual(jStat.ssr(yBarPlainVec, 8), 14.4, 1e-10);
    assertApproxEqual(jStat.ssr(yBarPlainCol, 8), 14.4, 1e-10);
    assertApproxEqual(jStat.sse(Y, yBar), 21.6, 1e-10);
    assertApproxEqual(jStat.sse(jStat(Y_DATA), yBarRowInst), 21.6, 1e-10);
    assertApproxEqual(jStat.sse(Y_DATA, yBarPlainVec), 21.6, 1e-10);
    assertApproxEqual(jStat.sse(yPlainCol, yBarPlainCol), 21.6, 1e-10);
    assertApproxEqual(jStat.sst(Y, 8), 36, 1e-10);
    assertApproxEqual(jStat.sst(Y, [8]), 36, 1e-10);
    assertApproxEqual(jStat.sst(jStat(Y_DATA), jStat([8])), 36, 1e-10);
    assertApproxEqual(jStat.sst(Y_DATA, 8), 36, 1e-10);
    assertApproxEqual(jStat.sst(yPlainCol, 8), 36, 1e-10);

    const zeroLen = jStat([1]);
    zeroLen.splice(0, 1);
    assert.strictEqual(jStat.sst(zeroLen, 8), jStat.sst([], 8));
    assert.strictEqual(jStat.ssr(zeroLen, 8), jStat.ssr([], 8));
    assert.strictEqual(jStat.sse(zeroLen, zeroLen), jStat.sse([], []));
    assert.deepEqual(jStat.buildymatrix(zeroLen).toArray(), jStat.buildymatrix([]).toArray());
  });

  test('regresst wraps matrices in jStat and computes v2 df = n - p p-values matching models.ols', () => {
    const jStat = createInferenceFacade();
    const X2 = jStat.buildxmatrix(...ROWS_2P);
    const Y = jStat.buildymatrix(Y_DATA);

    const regTwo = jStat.regresst(X2, Y, 2);
    const regDefault = jStat.regresst(X2, Y);
    const regOne = jStat.regresst(X2, Y, 1);
    const olsFit = jStat.models.ols(Y_DATA, X2.toArray());

    assertRegresstStructure(jStat, regTwo, {
      beta: [[5], [2], [-1]],
      coef: [5, 2, -1],
      yBar: [[7], [5], [8], [6], [11], [9], [10], [8]],
      residuals: [[1], [-1], [-1], [1], [-1], [1], [1], [-1]],
      ssr: 28,
      msr: 14,
      sse: 8,
      mse: 1.6,
      sst: 36,
      mst: 36 / 7,
      r2: 7 / 9,
      r2adj: 31 / 45,
      fratio: 8.75,
      rmse: Math.sqrt(1.6),
      pvalue: (4 * Math.sqrt(2)) / 243,
      se: [Math.sqrt(1.2), Math.sqrt(4 / 17), Math.sqrt(2 / 17)],
      absT: [Math.sqrt(125 / 6), Math.sqrt(17), Math.sqrt(17 / 2)],
    });

    for (let i = 0; i < olsFit.t.p.length; i += 1) {
      assertApproxEqual(regTwo.stats[i][3], olsFit.t.p[i], 1e-10, `two-sided p[${i}]`);
      assertApproxEqual(regDefault.stats[i][3], olsFit.t.p[i], 1e-10, `default p[${i}]`);
      assertApproxEqual(regOne.stats[i][3], olsFit.t.p[i] / 2, 1e-10, `one-sided p[${i}]`);
    }
  });
});
