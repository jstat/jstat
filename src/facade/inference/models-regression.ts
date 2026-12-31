import type {
  Matrix,
  OlsResult,
  ReadonlyMatrix,
  ReadonlyNumericData,
  ReadonlyVector,
  RegressTResult,
} from '../../core/types.ts';
import { ols as coreOls } from '../../core/models.ts';
import {
  builddxmatrix as coreBuilddxmatrix,
  buildjxmatrix as coreBuildjxmatrix,
  buildjymatrix as coreBuildjymatrix,
  buildxmatrix as coreBuildxmatrix,
  buildymatrix as coreBuildymatrix,
  jMatYBar as coreJMatYBar,
  matrixmult as coreMatrixmult,
  matrixsubtract as coreMatrixsubtract,
  regress as coreRegress,
  regresst as coreRegresst,
  residuals as coreResiduals,
  sse as coreSse,
  ssr as coreSsr,
  sst as coreSst,
  xtranspx as coreXtranspx,
  xtranspxinv as coreXtranspxinv,
} from '../../core/regression.ts';
import type { JStatBuilderTarget, JStatInstance } from '../types.ts';
import { isJStatInstance, toPlainNumericData, toRowMatrix } from '../helpers.ts';
import { toColumnOrVectorData, toPlainVector, toScalarOrVectorArg } from './helpers.ts';

function normalizeDesignRows(
  rows: readonly (number | ReadonlyVector)[],
  ctor: new () => JStatInstance
): (number | ReadonlyVector)[] {
  const source: readonly unknown[] = isJStatInstance(rows, ctor) ? toRowMatrix(rows) : rows;
  const normalized: (number | ReadonlyVector)[] = [];
  for (let i = 0; i < source.length; i += 1) {
    const item = source[i];
    normalized.push(typeof item === 'number' ? item : toPlainVector(item, ctor));
  }
  return normalized;
}

function attachModelsAndMatrixBuilders(jStat: JStatBuilderTarget): void {
  function ols(endog: ReadonlyVector, exog: ReadonlyMatrix): OlsResult {
    return coreOls(toPlainVector(endog, jStat), toPlainNumericData(exog, jStat));
  }

  function buildxmatrix(...rows: readonly (number | ReadonlyVector)[]): JStatInstance {
    return jStat(coreBuildxmatrix(...normalizeDesignRows(rows, jStat)));
  }

  function builddxmatrix(rows: readonly (number | ReadonlyVector)[]): JStatInstance {
    return jStat(coreBuilddxmatrix(normalizeDesignRows(rows, jStat)));
  }

  function buildjxmatrix(jMat: ReadonlyMatrix | JStatInstance): JStatInstance {
    return jStat(coreBuildjxmatrix(toPlainNumericData(jMat, jStat)));
  }

  function buildymatrix(array: ReadonlyVector): JStatInstance {
    return jStat(coreBuildymatrix(toPlainVector(array, jStat)));
  }

  function buildjymatrix(jMat: ReadonlyNumericData | JStatInstance): JStatInstance {
    return jStat(coreBuildjymatrix(toPlainNumericData(jMat, jStat)));
  }

  function matrixmult(
    A: ReadonlyMatrix | JStatInstance,
    B: ReadonlyMatrix | JStatInstance
  ): JStatInstance | undefined {
    const result = coreMatrixmult(toPlainNumericData(A, jStat), toPlainNumericData(B, jStat));
    return result === undefined ? undefined : jStat(result);
  }

  function matrixsubtract(
    A: ReadonlyMatrix | JStatInstance,
    B: ReadonlyMatrix | JStatInstance
  ): JStatInstance {
    return jStat(coreMatrixsubtract(toPlainNumericData(A, jStat), toPlainNumericData(B, jStat)));
  }

  jStat.models = { ols };
  jStat.buildxmatrix = buildxmatrix;
  jStat.builddxmatrix = builddxmatrix;
  jStat.buildjxmatrix = buildjxmatrix;
  jStat.buildymatrix = buildymatrix;
  jStat.buildjymatrix = buildjymatrix;
  jStat.matrixmult = matrixmult;
  jStat.matrixsubtract = matrixsubtract;
}

function attachRegressionFitStatics(jStat: JStatBuilderTarget): void {
  function xtranspx(jMatX: ReadonlyMatrix | JStatInstance): JStatInstance {
    return jStat(coreXtranspx(toPlainNumericData(jMatX, jStat)));
  }

  function xtranspxinv(jMatX: ReadonlyMatrix | JStatInstance): Matrix {
    return coreXtranspxinv(toPlainNumericData(jMatX, jStat));
  }

  function regress(
    jMatX: ReadonlyMatrix | JStatInstance,
    jMatY: ReadonlyMatrix | JStatInstance
  ): JStatInstance {
    return jStat(coreRegress(toPlainNumericData(jMatX, jStat), toPlainNumericData(jMatY, jStat)));
  }

  function regresst(
    jMatX: ReadonlyMatrix | JStatInstance,
    jMatY: ReadonlyMatrix | JStatInstance,
    sides?: number
  ): RegressTResult<JStatInstance> {
    const res = coreRegresst(
      toPlainNumericData(jMatX, jStat),
      toPlainNumericData(jMatY, jStat),
      sides
    );
    return {
      yBar: jStat(res.yBar),
      anova: {
        residuals: jStat(res.anova.residuals),
        ssr: res.anova.ssr,
        msr: res.anova.msr,
        sse: res.anova.sse,
        mse: res.anova.mse,
        sst: res.anova.sst,
        mst: res.anova.mst,
        r2: res.anova.r2,
        fratio: res.anova.fratio,
        pvalue: res.anova.pvalue,
        rmse: res.anova.rmse,
        r2adj: res.anova.r2adj,
      },
      stats: res.stats,
      regress: jStat(res.regress),
    };
  }

  function jMatYBar(
    jMatX: ReadonlyMatrix | JStatInstance,
    beta: ReadonlyMatrix | JStatInstance
  ): JStatInstance {
    return jStat(coreJMatYBar(toPlainNumericData(jMatX, jStat), toPlainNumericData(beta, jStat)));
  }

  function residuals(
    jMatY: ReadonlyMatrix | JStatInstance,
    jMatYBarVal: ReadonlyMatrix | JStatInstance
  ): JStatInstance {
    return jStat(
      coreResiduals(toPlainNumericData(jMatY, jStat), toPlainNumericData(jMatYBarVal, jStat))
    );
  }

  function ssr(
    jMatYBarVal: ReadonlyMatrix | ReadonlyVector | JStatInstance,
    yAverage: number | ReadonlyVector
  ): number {
    return coreSsr(toColumnOrVectorData(jMatYBarVal, jStat), toScalarOrVectorArg(yAverage, jStat));
  }

  function sse(
    jMatY: ReadonlyMatrix | ReadonlyVector | JStatInstance,
    jMatYBarVal: ReadonlyMatrix | ReadonlyVector | JStatInstance
  ): number {
    return coreSse(toColumnOrVectorData(jMatY, jStat), toColumnOrVectorData(jMatYBarVal, jStat));
  }

  function sst(
    jMatY: ReadonlyMatrix | ReadonlyVector | JStatInstance,
    yAverage: number | ReadonlyVector
  ): number {
    return coreSst(toColumnOrVectorData(jMatY, jStat), toScalarOrVectorArg(yAverage, jStat));
  }

  jStat.xtranspx = xtranspx;
  jStat.xtranspxinv = xtranspxinv;
  jStat.regress = regress;
  jStat.regresst = regresst;
  jStat.jMatYBar = jMatYBar;
  jStat.residuals = residuals;
  jStat.ssr = ssr;
  jStat.sse = sse;
  jStat.sst = sst;
}

/**
 * Attaches `jStat.models = { ols }` and all 16 regression statics onto `jStat`
 * (`REQ-017`, `AC-05`).
 */
export function attachModelsAndRegression(jStat: JStatBuilderTarget): void {
  attachModelsAndMatrixBuilders(jStat);
  attachRegressionFitStatics(jStat);
}
