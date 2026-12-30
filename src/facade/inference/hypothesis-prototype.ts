import type { ReadonlyVector } from '../../core/types.ts';
import { cols } from '../../core/matrix.ts';
import { mean, stdev } from '../../core/vector.ts';
import {
  anovafscore as coreAnovafscore,
  anovaftest as coreAnovaftest,
  normalci as coreNormalci,
  oneSidedDifferenceOfProportions as coreOneSidedDifferenceOfProportions,
  tci as coreTci,
  ttest as coreTtest,
  twoSidedDifferenceOfProportions as coreTwoSidedDifferenceOfProportions,
  ztest as coreZtest,
} from '../../core/hypothesis.ts';
import type { JStatBuilderTarget, JStatInstance } from '../types.ts';
import { flattenInstance, toRowMatrix } from '../helpers.ts';

interface InstanceTScore {
  readonly t: number;
  readonly colCount: number;
}

function computeInstanceZScore(inst: JStatInstance, value: number, flag?: boolean): number {
  if (inst.length === 0) {
    return NaN;
  }
  if (inst.length === 1) {
    const row = inst[0];
    return (value - mean(row)) / stdev(row, flag);
  }
  const firstRow = inst[0];
  if (!Array.isArray(firstRow) || firstRow.length !== 1) {
    return NaN;
  }
  const values = flattenInstance(inst);
  return (value - mean(values)) / stdev(values);
}

function computeInstanceTScore(inst: JStatInstance, value: number): InstanceTScore | undefined {
  if (inst.length === 0) {
    return undefined;
  }
  const colCount = cols(toRowMatrix(inst));
  if (inst.length === 1) {
    const row = inst[0];
    const t = (value - mean(row)) / (stdev(row, true) / Math.sqrt(colCount));
    return { t, colCount };
  }
  const firstRow = inst[0];
  if (!Array.isArray(firstRow) || firstRow.length !== 1) {
    return undefined;
  }
  const values = flattenInstance(inst);
  const t = (value - mean(values)) / (stdev(values) / Math.sqrt(colCount));
  return { t, colCount };
}

/**
 * Attaches all 11 hypothesis-testing and confidence-interval prototype methods onto
 * `jStat.prototype`, including the v2 enumerable `anovaftest` alias (`REQ-016`, `REQ-031`).
 * Uses direct `src/core/` imports to stay 100% independent of Wave 2 sibling tickets.
 */
export function attachHypothesisPrototypeMethods(jStat: JStatBuilderTarget): void {
  const proto = jStat.prototype;

  function zscore(this: JStatInstance, value: number, flag?: boolean): number {
    return computeInstanceZScore(this, value, flag);
  }

  function ztest(this: JStatInstance, value: number, sides?: number, flag?: boolean): number {
    return coreZtest(computeInstanceZScore(this, value, flag), sides);
  }

  function tscore(this: JStatInstance, value: number): number {
    const result = computeInstanceTScore(this, value);
    return result === undefined ? NaN : result.t;
  }

  function ttest(this: JStatInstance, value: number, sides?: number): number {
    const result = computeInstanceTScore(this, value);
    return result === undefined ? NaN : coreTtest(result.t, result.colCount, sides);
  }

  function anovafscore(this: JStatInstance): number {
    return coreAnovafscore(toRowMatrix(this));
  }

  function anovaftes(this: JStatInstance): number {
    return coreAnovaftest(toRowMatrix(this));
  }

  function normalci(this: JStatInstance, value: number, alpha: number): [number, number] {
    return coreNormalci(value, alpha, this.toArray() as ReadonlyVector);
  }

  function tci(this: JStatInstance, value: number, alpha: number): [number, number] {
    return coreTci(value, alpha, this.toArray() as ReadonlyVector);
  }

  function oneSidedDifferenceOfProportions(p1: number, n1: number, p2: number, n2: number): number {
    return coreOneSidedDifferenceOfProportions(p1, n1, p2, n2);
  }

  function twoSidedDifferenceOfProportions(p1: number, n1: number, p2: number, n2: number): number {
    return coreTwoSidedDifferenceOfProportions(p1, n1, p2, n2);
  }

  proto.zscore = zscore;
  proto.ztest = ztest;
  proto.tscore = tscore;
  proto.ttest = ttest;
  proto.anovafscore = anovafscore;
  proto.anovaftes = anovaftes;
  proto.anovaftest = anovaftes;
  proto.normalci = normalci;
  proto.tci = tci;
  proto.oneSidedDifferenceOfProportions = oneSidedDifferenceOfProportions;
  proto.twoSidedDifferenceOfProportions = twoSidedDifferenceOfProportions;
}
