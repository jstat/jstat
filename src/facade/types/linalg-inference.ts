import type {
  Matrix,
  NumericData,
  ReadonlyMatrix,
  ReadonlyNumericData,
  ReadonlyVector,
  RegressTResult,
  Vector,
} from '../../core/types.ts';
import type { OdeDerivative, ScalarIntegrand } from '../../core/linalg/numerical.ts';
import type { OptimizeOptions, OptimizeResult } from '../../core/linalg/optimize.ts';
import type { TukeyHsdPairResult } from '../../core/hypothesis.ts';
import type { BaseJStatCallback } from './base.ts';

/** Static linear algebra, iterative solver, and numerical analysis methods attached to `jStat` (38 keys). */
export interface JStatLinalgStatics<TInstance> {
  abs(arr: ReadonlyNumericData | TInstance): NumericData;
  add(
    arr: ReadonlyNumericData | TInstance,
    arg: number | ReadonlyNumericData | TInstance
  ): NumericData;
  angle(arr: ReadonlyNumericData | TInstance, arg: ReadonlyNumericData | TInstance): number;
  divide(
    arr: ReadonlyNumericData | TInstance,
    arg: number | ReadonlyNumericData | TInstance
  ): number | NumericData;
  dot(arr: ReadonlyNumericData | TInstance, arg: ReadonlyNumericData | TInstance): number | Vector;
  exp(arr: ReadonlyNumericData | TInstance): NumericData;
  log(arr: ReadonlyNumericData | TInstance): NumericData;
  multiply(
    arr: number | ReadonlyNumericData | TInstance,
    arg: number | ReadonlyNumericData | TInstance
  ): number | NumericData;
  norm(arr: ReadonlyNumericData | TInstance, p?: number): number;
  outer(a: ReadonlyVector, b: ReadonlyVector): Matrix;
  pow(arr: ReadonlyNumericData | TInstance, arg: number): NumericData;
  subtract(
    arr: ReadonlyNumericData | TInstance,
    arg: number | ReadonlyNumericData | TInstance
  ): NumericData;
  QR(A: ReadonlyMatrix | TInstance): [Matrix, Matrix];
  aug(a: ReadonlyMatrix | TInstance, b: ReadonlyMatrix | TInstance): Matrix;
  cholesky(A: ReadonlyMatrix | TInstance): Matrix;
  det(a: ReadonlyMatrix | TInstance): number;
  gauss_elimination(a: ReadonlyMatrix | TInstance, b: ReadonlyMatrix | TInstance): Vector;
  gauss_jordan(a: ReadonlyMatrix | TInstance, b: ReadonlyMatrix | TInstance): Matrix;
  householder(a: ReadonlyMatrix | TInstance): Matrix;
  inv(a: ReadonlyMatrix | TInstance): Matrix;
  lstsq(A: ReadonlyMatrix | TInstance, b: ReadonlyVector): Vector;
  lstsq(A: ReadonlyMatrix | TInstance, b: ReadonlyMatrix | TInstance): Matrix;
  lstsq<TB extends ReadonlyVector | ReadonlyMatrix | TInstance>(
    A: ReadonlyMatrix | TInstance,
    b: TB
  ): TB extends ReadonlyVector ? Vector : Matrix;
  lu(A: ReadonlyMatrix | TInstance): [Matrix, Matrix];
  triaLowSolve(A: ReadonlyMatrix | TInstance, b: ReadonlyVector): Vector;
  triaLowSolve(A: ReadonlyMatrix | TInstance, b: ReadonlyMatrix | TInstance): Matrix;
  triaLowSolve<TB extends ReadonlyVector | ReadonlyMatrix | TInstance>(
    A: ReadonlyMatrix | TInstance,
    b: TB
  ): TB extends ReadonlyVector ? Vector : Matrix;
  triaUpSolve(A: ReadonlyMatrix | TInstance, b: ReadonlyVector): Vector;
  triaUpSolve(A: ReadonlyMatrix | TInstance, b: ReadonlyMatrix | TInstance): Matrix;
  triaUpSolve<TB extends ReadonlyVector | ReadonlyMatrix | TInstance>(
    A: ReadonlyMatrix | TInstance,
    b: TB
  ): TB extends ReadonlyVector ? Vector : Matrix;
  PCA(X: ReadonlyMatrix | TInstance): [Matrix, Vector, Matrix, Matrix];
  SOR(
    a: ReadonlyMatrix | TInstance,
    b: ReadonlyMatrix | TInstance,
    x: ReadonlyMatrix | TInstance,
    r: number,
    w: number
  ): Matrix;
  gauss_jacobi(
    a: ReadonlyMatrix | TInstance,
    b: ReadonlyMatrix | TInstance,
    x: ReadonlyMatrix | TInstance,
    r: number
  ): Matrix;
  gauss_seidel(
    a: ReadonlyMatrix | TInstance,
    b: ReadonlyMatrix | TInstance,
    x: ReadonlyMatrix | TInstance,
    r: number
  ): Matrix;
  jacobi(a: ReadonlyMatrix | TInstance): [Matrix, Vector];
  cubic_spline(X: ReadonlyVector, F: ReadonlyVector, value: number): number;
  gauss_quadrature(f: ScalarIntegrand, a: number, b: number, n: number): number;
  hermite(X: ReadonlyVector, F: ReadonlyVector, dF: ReadonlyVector, value: number): number;
  lagrange(X: ReadonlyVector, F: ReadonlyVector, value: number): number;
  optimize(
    f: ScalarIntegrand,
    lower: number,
    upper: number,
    options?: number | OptimizeOptions
  ): OptimizeResult;
  richardson(X: ReadonlyVector, f: ReadonlyVector, x: number, h: number): Vector;
  romberg(f: ScalarIntegrand, a: number, b: number, order: number): Vector;
  rungekutta(
    f: OdeDerivative,
    h: number,
    p: number,
    t_j: number,
    u_j: number,
    order: 2 | 4
  ): number;
  simpson(f: ScalarIntegrand, a: number, b: number, n: number): number;
}

/** Prototype linear algebra methods attached to `jStat.prototype` (11 keys; 2nd-arg deferred callback). */
export interface JStatLinalgPrototype<TInstance> {
  add(arg: number | ReadonlyNumericData | TInstance): TInstance;
  add(
    arg: number | ReadonlyNumericData | TInstance,
    cb: BaseJStatCallback<TInstance, TInstance>
  ): TInstance;
  subtract(arg: number | ReadonlyNumericData | TInstance): TInstance;
  subtract(
    arg: number | ReadonlyNumericData | TInstance,
    cb: BaseJStatCallback<TInstance, TInstance>
  ): TInstance;
  divide(arg: number | ReadonlyNumericData | TInstance): number | TInstance;
  divide(
    arg: number | ReadonlyNumericData | TInstance,
    cb: BaseJStatCallback<number | TInstance, TInstance>
  ): TInstance;
  multiply(arg: number | ReadonlyNumericData | TInstance): number | TInstance;
  multiply(
    arg: number | ReadonlyNumericData | TInstance,
    cb: BaseJStatCallback<number | TInstance, TInstance>
  ): TInstance;
  dot(arg: ReadonlyNumericData | TInstance): number | TInstance;
  dot(
    arg: ReadonlyNumericData | TInstance,
    cb: BaseJStatCallback<number | TInstance, TInstance>
  ): TInstance;
  pow(arg: number): TInstance;
  pow(arg: number, cb: BaseJStatCallback<TInstance, TInstance>): TInstance;
  exp(): TInstance;
  exp(arg: undefined, cb: BaseJStatCallback<TInstance, TInstance>): TInstance;
  log(): TInstance;
  log(arg: undefined, cb: BaseJStatCallback<TInstance, TInstance>): TInstance;
  abs(): TInstance;
  abs(arg: undefined, cb: BaseJStatCallback<TInstance, TInstance>): TInstance;
  norm(p?: number): number;
  norm(p: number | undefined, cb: BaseJStatCallback<number, TInstance>): TInstance;
  angle(arg: ReadonlyNumericData | TInstance): number;
  angle(arg: ReadonlyNumericData | TInstance, cb: BaseJStatCallback<number, TInstance>): TInstance;
}

/** Static hypothesis testing and confidence interval functions attached to `jStat` (16 keys). */
export interface JStatHypothesisStatics {
  anovafscore(groups: ReadonlyMatrix): number;
  anovafscore(...groups: readonly ReadonlyVector[]): number;
  anovaftest(fscore: number, df1: number, df2: number): number;
  anovaftest(groups: ReadonlyMatrix): number;
  anovaftest(...groups: readonly ReadonlyVector[]): number;
  ftest(fscore: number, df1: number, df2: number): number;
  normalci(value: number, alpha: number, sd: number, n: number): [number, number];
  normalci(value: number, alpha: number, array: ReadonlyVector): [number, number];
  qscore(mean1: number, mean2: number, n1: number, n2: number, sd: number): number;
  qscore(array1: ReadonlyVector, array2: ReadonlyVector, sd: number): number;
  qtest(qscore: number, n: number, k: number): number;
  qtest(array1: ReadonlyVector, array2: ReadonlyVector, sd: number, n: number, k: number): number;
  qtest(
    mean1: number,
    mean2: number,
    n1: number,
    n2: number,
    sd: number,
    n: number,
    k: number
  ): number;
  significant(pvalue: number, alpha: number): boolean;
  tci(value: number, alpha: number, sd: number, n: number): [number, number];
  tci(value: number, alpha: number, array: ReadonlyVector): [number, number];
  tscore(value: number, mean: number, sd: number, n: number): number;
  tscore(value: number, array: ReadonlyVector): number;
  ttest(tscore: number, n: number, sides?: number): number;
  ttest(value: number, array: ReadonlyVector, sides?: number): number;
  ttest(value: number, mean: number, sd: number, n: number, sides?: number): number;
  ttest2(
    array1: ReadonlyVector,
    array2: ReadonlyVector,
    sides?: number,
    equalVar?: boolean
  ): number;
  tukeyhsd(arrays: ReadonlyMatrix): TukeyHsdPairResult[];
  welchDof(array1: ReadonlyVector, array2: ReadonlyVector): number;
  welchDof(s1: number, n1: number, s2: number, n2: number): number;
  welchttest(array1: ReadonlyVector, array2: ReadonlyVector, sides?: number): number;
  zscore(value: number, mean: number, sd: number): number;
  zscore(value: number, array: ReadonlyVector, flag?: boolean): number;
  ztest(zscore: number, sides?: number): number;
  ztest(value: number, mean: number, sd: number, sides?: number): number;
  ztest(value: number, array: ReadonlyVector, sides?: number, flag?: boolean): number;
}

/** Prototype hypothesis testing & confidence interval methods attached to `jStat.prototype` (11 keys). */
export interface JStatHypothesisPrototype {
  zscore(value: number, flag?: boolean): number;
  ztest(value: number, sides?: number, flag?: boolean): number;
  tscore(value: number): number;
  ttest(value: number, sides?: number): number;
  anovafscore(): number;
  anovaftes(): number;
  anovaftest(): number;
  normalci(value: number, alpha: number): [number, number];
  tci(value: number, alpha: number): [number, number];
  oneSidedDifferenceOfProportions(p1: number, n1: number, p2: number, n2: number): number;
  twoSidedDifferenceOfProportions(p1: number, n1: number, p2: number, n2: number): number;
}

/** Static regression helpers attached to `jStat` (16 keys matching `src/regression.js`). */
export interface JStatRegressionStatics<TInstance> {
  buildxmatrix(...rows: readonly (number | ReadonlyVector)[]): TInstance;
  builddxmatrix(rows: readonly (number | ReadonlyVector)[]): TInstance;
  buildjxmatrix(jMat: ReadonlyMatrix | TInstance): TInstance;
  buildymatrix(array: ReadonlyVector): TInstance;
  buildjymatrix(jMat: ReadonlyNumericData | TInstance): TInstance;
  matrixmult(A: ReadonlyMatrix | TInstance, B: ReadonlyMatrix | TInstance): TInstance | undefined;
  matrixsubtract(A: ReadonlyMatrix | TInstance, B: ReadonlyMatrix | TInstance): TInstance;
  xtranspx(jMatX: ReadonlyMatrix | TInstance): TInstance;
  xtranspxinv(jMatX: ReadonlyMatrix | TInstance): Matrix;
  regress(jMatX: ReadonlyMatrix | TInstance, jMatY: ReadonlyMatrix | TInstance): TInstance;
  regresst(
    jMatX: ReadonlyMatrix | TInstance,
    jMatY: ReadonlyMatrix | TInstance,
    sides?: number
  ): RegressTResult<TInstance>;
  jMatYBar(jMatX: ReadonlyMatrix | TInstance, beta: ReadonlyMatrix | TInstance): TInstance;
  residuals(jMatY: ReadonlyMatrix | TInstance, jMatYBar: ReadonlyMatrix | TInstance): TInstance;
  ssr(
    jMatYBar: ReadonlyMatrix | ReadonlyVector | TInstance,
    yAverage: number | ReadonlyVector
  ): number;
  sse(
    jMatY: ReadonlyMatrix | ReadonlyVector | TInstance,
    jMatYBar: ReadonlyMatrix | ReadonlyVector | TInstance
  ): number;
  sst(
    jMatY: ReadonlyMatrix | ReadonlyVector | TInstance,
    yAverage: number | ReadonlyVector
  ): number;
}
