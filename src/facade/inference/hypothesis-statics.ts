import type { ReadonlyMatrix, ReadonlyVector } from '../../core/types.ts';
import type { TukeyHsdPairResult } from '../../core/hypothesis.ts';
import {
  anovafscore as coreAnovafscore,
  anovaftest as coreAnovaftest,
  ftest as coreFtest,
  normalci as coreNormalci,
  qscore as coreQscore,
  qtest as coreQtest,
  significant as coreSignificant,
  tci as coreTci,
  tscore as coreTscore,
  ttest as coreTtest,
  ttest2 as coreTtest2,
  tukeyhsd as coreTukeyhsd,
  welchDof as coreWelchDof,
  welchttest as coreWelchttest,
  zscore as coreZscore,
  ztest as coreZtest,
} from '../../core/hypothesis.ts';
import type { JStatBuilderTarget } from '../types.ts';
import {
  isVectorOrInstance,
  normalizeAnovaArgs,
  normalizeGroupMatrix,
  toPlainVector,
} from './helpers.ts';

function attachZAndTStatics(jStat: JStatBuilderTarget): void {
  function zscore(value: number, mean: number, sd: number): number;
  function zscore(value: number, array: ReadonlyVector, flag?: boolean): number;
  function zscore(value: number, arg1: number | ReadonlyVector, arg2?: number | boolean): number {
    if (isVectorOrInstance(arg1, jStat)) {
      return coreZscore(value, toPlainVector(arg1, jStat), arg2 as boolean | undefined);
    }
    return coreZscore(value, arg1 as number, arg2 as number);
  }

  function ztest(zscoreVal: number, sides?: number): number;
  function ztest(value: number, mean: number, sd: number, sides?: number): number;
  function ztest(value: number, array: ReadonlyVector, sides?: number, flag?: boolean): number;
  function ztest(...args: readonly unknown[]): number {
    if (isVectorOrInstance(args[1], jStat)) {
      return coreZtest(
        args[0] as number,
        toPlainVector(args[1], jStat),
        args[2] as number | undefined,
        args[3] as boolean | undefined
      );
    }
    if (args.length === 3 || args.length === 4) {
      return coreZtest(
        args[0] as number,
        args[1] as number,
        args[2] as number,
        args[3] as number | undefined
      );
    }
    return coreZtest(args[0] as number, args[1] as number | undefined);
  }

  function tscore(value: number, mean: number, sd: number, n: number): number;
  function tscore(value: number, array: ReadonlyVector): number;
  function tscore(...args: readonly unknown[]): number {
    if (args.length === 4) {
      return coreTscore(args[0] as number, args[1] as number, args[2] as number, args[3] as number);
    }
    return coreTscore(args[0] as number, toPlainVector(args[1], jStat));
  }

  function ttest(tscoreVal: number, n: number, sides?: number): number;
  function ttest(value: number, array: ReadonlyVector, sides?: number): number;
  function ttest(value: number, mean: number, sd: number, n: number, sides?: number): number;
  function ttest(...args: readonly unknown[]): number {
    if (isVectorOrInstance(args[1], jStat)) {
      return coreTtest(
        args[0] as number,
        toPlainVector(args[1], jStat),
        args[2] as number | undefined
      );
    }
    if (args.length === 4 || args.length === 5) {
      return coreTtest(
        args[0] as number,
        args[1] as number,
        args[2] as number,
        args[3] as number,
        args[4] as number | undefined
      );
    }
    return coreTtest(args[0] as number, args[1] as number, args[2] as number | undefined);
  }

  jStat.zscore = zscore;
  jStat.ztest = ztest;
  jStat.tscore = tscore;
  jStat.ttest = ttest;
}

function attachAnovaAndTukeyStatics(jStat: JStatBuilderTarget): void {
  function anovafscore(groups: ReadonlyMatrix): number;
  function anovafscore(...groups: readonly ReadonlyVector[]): number;
  function anovafscore(...args: readonly unknown[]): number {
    return coreAnovafscore(normalizeAnovaArgs(args, jStat));
  }

  function anovaftest(fscore: number, df1: number, df2: number): number;
  function anovaftest(groups: ReadonlyMatrix): number;
  function anovaftest(...groups: readonly ReadonlyVector[]): number;
  function anovaftest(...args: readonly unknown[]): number {
    if (typeof args[0] === 'number') {
      return coreAnovaftest(args[0], args[1] as number, args[2] as number);
    }
    return coreAnovaftest(normalizeAnovaArgs(args, jStat));
  }

  function ftest(fscore: number, df1: number, df2: number): number {
    return coreFtest(fscore, df1, df2);
  }

  function qscore(mean1: number, mean2: number, n1: number, n2: number, sd: number): number;
  function qscore(array1: ReadonlyVector, array2: ReadonlyVector, sd: number): number;
  function qscore(...args: readonly unknown[]): number {
    if (args.length === 5) {
      return coreQscore(
        args[0] as number,
        args[1] as number,
        args[2] as number,
        args[3] as number,
        args[4] as number
      );
    }
    return coreQscore(
      toPlainVector(args[0], jStat),
      toPlainVector(args[1], jStat),
      args[2] as number
    );
  }

  function qtest(qscoreVal: number, n: number, k: number): number;
  function qtest(
    array1: ReadonlyVector,
    array2: ReadonlyVector,
    sd: number,
    n: number,
    k: number
  ): number;
  function qtest(
    mean1: number,
    mean2: number,
    n1: number,
    n2: number,
    sd: number,
    n: number,
    k: number
  ): number;
  function qtest(...args: readonly unknown[]): number {
    if (args.length === 3) {
      return coreQtest(args[0] as number, args[1] as number, args[2] as number);
    }
    if (args.length === 7) {
      return coreQtest(
        args[0] as number,
        args[1] as number,
        args[2] as number,
        args[3] as number,
        args[4] as number,
        args[5] as number,
        args[6] as number
      );
    }
    return coreQtest(
      toPlainVector(args[0], jStat),
      toPlainVector(args[1], jStat),
      args[2] as number,
      args[3] as number,
      args[4] as number
    );
  }

  function tukeyhsd(arrays: ReadonlyMatrix): TukeyHsdPairResult[] {
    return coreTukeyhsd(normalizeGroupMatrix(arrays, jStat));
  }

  jStat.anovafscore = anovafscore;
  jStat.anovaftest = anovaftest;
  jStat.ftest = ftest;
  jStat.qscore = qscore;
  jStat.qtest = qtest;
  jStat.tukeyhsd = tukeyhsd;
}

function attachIntervalStatics(jStat: JStatBuilderTarget): void {
  function normalci(value: number, alpha: number, sd: number, n: number): [number, number];
  function normalci(value: number, alpha: number, array: ReadonlyVector): [number, number];
  function normalci(...args: readonly unknown[]): [number, number] {
    if (args.length === 4) {
      return coreNormalci(
        args[0] as number,
        args[1] as number,
        args[2] as number,
        args[3] as number
      );
    }
    return coreNormalci(args[0] as number, args[1] as number, toPlainVector(args[2], jStat));
  }

  function tci(value: number, alpha: number, sd: number, n: number): [number, number];
  function tci(value: number, alpha: number, array: ReadonlyVector): [number, number];
  function tci(...args: readonly unknown[]): [number, number] {
    if (args.length === 4) {
      return coreTci(args[0] as number, args[1] as number, args[2] as number, args[3] as number);
    }
    return coreTci(args[0] as number, args[1] as number, toPlainVector(args[2], jStat));
  }

  function significant(pvalue: number, alpha: number): boolean {
    return coreSignificant(pvalue, alpha);
  }

  jStat.normalci = normalci;
  jStat.tci = tci;
  jStat.significant = significant;
}

function attachTwoSampleTStatics(jStat: JStatBuilderTarget): void {
  function welchDof(array1: ReadonlyVector, array2: ReadonlyVector): number;
  function welchDof(s1: number, n1: number, s2: number, n2: number): number;
  function welchDof(...args: readonly unknown[]): number {
    if (
      args.length === 2 &&
      isVectorOrInstance(args[0], jStat) &&
      isVectorOrInstance(args[1], jStat)
    ) {
      return coreWelchDof(toPlainVector(args[0], jStat), toPlainVector(args[1], jStat));
    }
    return coreWelchDof(args[0] as number, args[1] as number, args[2] as number, args[3] as number);
  }

  function welchttest(array1: ReadonlyVector, array2: ReadonlyVector, sides?: number): number {
    return coreWelchttest(toPlainVector(array1, jStat), toPlainVector(array2, jStat), sides);
  }

  function ttest2(
    array1: ReadonlyVector,
    array2: ReadonlyVector,
    sides?: number,
    equalVar?: boolean
  ): number {
    return coreTtest2(toPlainVector(array1, jStat), toPlainVector(array2, jStat), sides, equalVar);
  }

  jStat.welchDof = welchDof;
  jStat.welchttest = welchttest;
  jStat.ttest2 = ttest2;
}

/**
 * Attaches all 16 static hypothesis-testing and confidence-interval functions to `jStat`
 * (`REQ-016`, M09 `#256`/`#265`).
 */
export function attachHypothesisStatics(jStat: JStatBuilderTarget): void {
  attachZAndTStatics(jStat);
  attachTwoSampleTStatics(jStat);
  attachAnovaAndTukeyStatics(jStat);
  attachIntervalStatics(jStat);
}
