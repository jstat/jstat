/** Mutable 1D numeric vector. */
export type Vector = number[];

/** Read-only 1D numeric vector accepted by pure core operations. */
export type ReadonlyVector = readonly number[];

/** Mutable 2D numeric matrix (array of row vectors). */
export type Matrix = number[][];

/** Read-only 2D numeric matrix accepted by pure core operations. */
export type ReadonlyMatrix = readonly ReadonlyVector[];

/** Mutable vector or matrix numeric input. */
export type NumericData = Vector | Matrix;

/** Read-only vector or matrix numeric input. */
export type ReadonlyNumericData = ReadonlyVector | ReadonlyMatrix;

/** Pure uniform PRNG contract returning samples in [0, 1) (REQ-036 / ADR-006). */
export type Rng = () => number;

/** Matrix dimensions returned by `dimensions()`. */
export interface Dimensions {
  readonly rows: number;
  readonly cols: number;
}

/** Half-open slice bounds along one matrix axis (negative indices supported). */
export interface SliceBounds {
  readonly start?: number;
  readonly end?: number;
  readonly step?: number;
}

/** Row/column slice specification accepted by `slice()` and `sliceAssign()`. */
export interface MatrixSliceSpec {
  readonly row?: number | SliceBounds;
  readonly col?: number | SliceBounds;
}

/** Element generator callback for `create(rows, cols, fn)`. */
export type CreateCallback<T = number> = (row: number, col: number) => T;

/** Element transform callback for `map()` and `alter()`. */
export type MapCallback<T = number> = (value: number, row: number, col: number) => T;

/** Cumulative reduction callback for `cumreduce()`. */
export type CumreduceCallback = (accumulator: number, current: number) => number;

/** Sequence mapping callback for `seq(min, max, length, fn)`. */
export type SeqCallback<T = number> = (value: number, index: number) => T;

/** Comparison mode for `percentileOfScore()`. */
export type PercentileOfScoreKind = 'strict' | 'weak';

/** Per-coefficient t-test summary returned under `OlsResult.t` (5 exact keys). */
export interface OlsTTestResult {
  readonly se: Vector;
  readonly t: Vector;
  readonly p: Vector;
  readonly sigmaHat: number;
  readonly interval95: [number, number][];
}

/** Overall model F-test summary returned under `OlsResult.f` (2 exact keys). */
export interface OlsFTestResult {
  readonly F_statistic: number;
  readonly pvalue: number;
}

/** Full OLS regression result matching `src/models.js` (16 exact keys). */
export interface OlsResult {
  readonly exog: Matrix;
  readonly endog: Vector;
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
  readonly t: OlsTTestResult;
  readonly f: OlsFTestResult;
  readonly adjust_R2: number;
}

/** ANOVA table returned under `RegressTResult.anova` (12 exact keys; parameterized for M04 core / M05 facade). */
export interface RegressionAnovaResult<TMatrix = Matrix> {
  readonly residuals: TMatrix;
  readonly ssr: number;
  readonly msr: number;
  readonly sse: number;
  readonly mse: number;
  readonly sst: number;
  readonly mst: number;
  readonly r2: number;
  readonly fratio: number;
  readonly pvalue: number;
  readonly rmse: number;
  readonly r2adj: number;
}

/** Full regression summary returned by `regresst()` (4 exact keys; `stats[i][0]` is a 1-element `[coef]` tuple per `test/regression/regression-test.js`). */
export interface RegressTResult<TMatrix = Matrix> {
  readonly yBar: TMatrix;
  readonly anova: RegressionAnovaResult<TMatrix>;
  readonly stats: [[number], number, number, number][];
  readonly regress: TMatrix;
}

export {};
