import type {
  Matrix,
  OlsFTestResult,
  OlsResult,
  OlsTTestResult,
  ReadonlyMatrix,
  ReadonlyVector,
  Vector,
} from './types.ts';
import { lstsq } from './linalg/decomposition.ts';
import { col, cola } from './matrix/access.ts';
import { copy } from './matrix/transform.ts';
import { mean, sum } from './vector/aggregate.ts';
import {
  studenttCdf,
  studenttInv,
} from './distributions/continuous-location/laplace-studentt-noncentralt.ts';
import { betaCdf } from './distributions/continuous-bounded/beta-kumaraswamy-pareto.ts';

export type { OlsFTestResult, OlsResult, OlsTTestResult } from './types.ts';

interface OlsCoreFit {
  readonly nobs: number;
  readonly df_model: number;
  readonly df_resid: number;
  readonly coef: Vector;
  readonly predict: Vector;
  readonly resid: Vector;
  readonly ybar: number;
  readonly SST: number;
  readonly SSE: number;
  readonly SSR: number;
  readonly R2: number;
}

function multiplyMatrixVector(exog: ReadonlyMatrix, coef: ReadonlyVector): Vector {
  const rowCount = exog.length;
  const colCount = coef.length;
  const out: Vector = [];

  for (let i = 0; i < rowCount; i += 1) {
    const row = exog[i];
    let acc = 0;
    for (let j = 0; j < colCount; j += 1) {
      acc += row[j] * coef[j];
    }
    out.push(acc);
  }

  return out;
}

function subtractVectors(left: ReadonlyVector, right: ReadonlyVector): Vector {
  const len = left.length;
  const out: Vector = [];

  for (let i = 0; i < len; i += 1) {
    out.push(left[i] - right[i]);
  }

  return out;
}

function fitOlsCore(endog: ReadonlyVector, exog: ReadonlyMatrix): OlsCoreFit {
  const nobs = endog.length;
  const df_model = exog[0].length - 1;
  const df_resid = nobs - df_model - 1;
  const coef = lstsq(exog, endog);
  const predict = multiplyMatrixVector(exog, coef);
  const resid = subtractVectors(endog, predict);
  const ybar = mean(endog);

  const sseTerms: Vector = [];
  const ssrTerms: Vector = [];
  for (let i = 0; i < nobs; i += 1) {
    const explainedDiff = predict[i] - ybar;
    sseTerms.push(explainedDiff * explainedDiff);
    const residual = resid[i];
    ssrTerms.push(residual * residual);
  }

  // Lock 1.x convention: SSE = explained SS, SSR = residual SS, SST = SSE + SSR.
  // Defining SST = SSE + SSR is also required by subRegress for constant intercept columns.
  const SSE = sum(sseTerms);
  const SSR = sum(ssrTerms);
  const SST = SSE + SSR;
  const R2 = SSE / SST;

  return {
    nobs,
    df_model,
    df_resid,
    coef,
    predict,
    resid,
    ybar,
    SST,
    SSE,
    SSR,
    R2,
  };
}

function subRegress(exog: ReadonlyMatrix): OlsCoreFit[] {
  const varCount = exog[0].length;
  const models: OlsCoreFit[] = [];

  for (let endogIndex = 0; endogIndex < varCount; endogIndex += 1) {
    const exogIndices: Vector = [];
    for (let i = 0; i < varCount; i += 1) {
      if (i !== endogIndex) {
        exogIndices.push(i);
      }
    }
    const subEndog = cola(exog, endogIndex);
    const subExog = col(exog, exogIndices);
    models.push(fitOlsCore(subEndog, subExog));
  }

  return models;
}

function computeTTest(exog: ReadonlyMatrix, core: OlsCoreFit): OlsTTestResult {
  const subModels = subRegress(exog);
  const sigmaHat = Math.sqrt(core.SSR / core.df_resid);
  const crit = studenttInv(0.975, core.df_resid);

  const se: Vector = [];
  const t: Vector = [];
  const p: Vector = [];
  const interval95: [number, number][] = [];

  for (let j = 0; j < core.coef.length; j += 1) {
    const sub = subModels[j];
    const seVal = sigmaHat / Math.sqrt(sub.SST * (1 - sub.R2));
    const coefVal = core.coef[j];
    const tVal = coefVal / seVal;
    const left = studenttCdf(tVal, core.df_resid);
    const pVal = (left > 0.5 ? 1 - left : left) * 2;
    const halfWidth = crit * seVal;

    se.push(seVal);
    t.push(tVal);
    p.push(pVal);
    interval95.push([coefVal - halfWidth, coefVal + halfWidth]);
  }

  return {
    se,
    t,
    p,
    sigmaHat,
    interval95,
  };
}

function computeFTest(core: OlsCoreFit): OlsFTestResult {
  const msModel = core.R2 / core.df_model;
  const msResid = (1 - core.R2) / core.df_resid;
  const F_statistic = msModel / msResid;
  const x = F_statistic / (core.df_resid / core.df_model + F_statistic);
  const pvalue = 1 - betaCdf(x, core.df_model / 2, core.df_resid / 2);

  return {
    F_statistic,
    pvalue,
  };
}

/**
 * Fits an Ordinary Least Squares (OLS) linear regression model of `endog` on design matrix `exog`
 * without mutating inputs. The caller must include any desired intercept column in `exog`.
 */
export function ols(endog: ReadonlyVector, exog: ReadonlyMatrix): OlsResult {
  const core = fitOlsCore(endog, exog);
  const t = computeTTest(exog, core);
  const f = computeFTest(core);
  const adjust_R2 = 1 - (1 - core.R2) * ((core.nobs - 1) / core.df_resid);

  return {
    exog: copy(exog) as Matrix,
    endog: endog.slice(),
    nobs: core.nobs,
    df_model: core.df_model,
    df_resid: core.df_resid,
    coef: core.coef,
    predict: core.predict,
    resid: core.resid,
    ybar: core.ybar,
    SST: core.SST,
    SSE: core.SSE,
    SSR: core.SSR,
    R2: core.R2,
    t,
    f,
    adjust_R2,
  };
}
