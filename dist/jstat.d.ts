/** Mutable 1D numeric vector. */
type Vector = number[];
/** Read-only 1D numeric vector accepted by pure core operations. */
type ReadonlyVector = readonly number[];
/** Mutable 2D numeric matrix (array of row vectors). */
type Matrix = number[][];
/** Read-only 2D numeric matrix accepted by pure core operations. */
type ReadonlyMatrix = readonly ReadonlyVector[];
/** Mutable vector or matrix numeric input. */
type NumericData = Vector | Matrix;
/** Read-only vector or matrix numeric input. */
type ReadonlyNumericData = ReadonlyVector | ReadonlyMatrix;
/** Pure uniform PRNG contract returning samples in [0, 1) (REQ-036 / ADR-006). */
type Rng = () => number;
/** Matrix dimensions returned by `dimensions()`. */
interface Dimensions {
    readonly rows: number;
    readonly cols: number;
}
/** Half-open slice bounds along one matrix axis (negative indices supported). */
interface SliceBounds {
    readonly start?: number;
    readonly end?: number;
    readonly step?: number;
}
/** Row/column slice specification accepted by `slice()` and `sliceAssign()`. */
interface MatrixSliceSpec {
    readonly row?: number | SliceBounds;
    readonly col?: number | SliceBounds;
}
/** Element generator callback for `create(rows, cols, fn)`. */
type CreateCallback<T = number> = (row: number, col: number) => T;
/** Element transform callback for `map()` and `alter()`. */
type MapCallback<T = number> = (value: number, row: number, col: number) => T;
/** Cumulative reduction callback for `cumreduce()`. */
type CumreduceCallback = (accumulator: number, current: number) => number;
/** Sequence mapping callback for `seq(min, max, length, fn)`. */
type SeqCallback<T = number> = (value: number, index: number) => T;
/** Comparison mode for `percentileOfScore()`. */
type PercentileOfScoreKind = 'strict' | 'weak';
/** Per-coefficient t-test summary returned under `OlsResult.t` (5 exact keys). */
interface OlsTTestResult {
    readonly se: Vector;
    readonly t: Vector;
    readonly p: Vector;
    readonly sigmaHat: number;
    readonly interval95: [number, number][];
}
/** Overall model F-test summary returned under `OlsResult.f` (2 exact keys). */
interface OlsFTestResult {
    readonly F_statistic: number;
    readonly pvalue: number;
}
/** Full OLS regression result matching `src/models.js` (16 exact keys). */
interface OlsResult {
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
interface RegressionAnovaResult<TMatrix = Matrix> {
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
interface RegressTResult<TMatrix = Matrix> {
    readonly yBar: TMatrix;
    readonly anova: RegressionAnovaResult<TMatrix>;
    readonly stats: [[number], number, number, number][];
    readonly regress: TMatrix;
}

/** Deferred callback invoked with the receiver bound to `this` and the computed result. */
type BaseJStatCallback<TResult, TContext> = (this: TContext, result: TResult) => void;
/** Merges `TSource` onto `TTarget` with `TSource` keys taking precedence over overwritten keys. */
type Overwrite<TTarget extends object, TSource extends object> = Omit<TTarget, keyof TSource> & TSource;
/** Public `jStat.utils` helper namespace (exact 5 keys matching `src/core/utils.ts`). */
interface JStatUtils {
    calcRdx(n: number, m: number): number;
    isArray(arg: unknown): arg is unknown[];
    isFunction(arg: unknown): arg is (...args: never[]) => unknown;
    isNumber(num: unknown): num is number;
    toVector<T>(arr: readonly (T | readonly T[])[]): T[];
}
/** Public `jStat.models` namespace (exact 1 key matching `src/core/models.ts`). */
interface JStatModels {
    ols(endog: ReadonlyVector, exog: ReadonlyMatrix): OlsResult;
}
/** Structural contract for hosts exposing dynamic `_random_fn` PRNG state (`AC-06`). */
interface JStatRandomHost {
    _random_fn: Rng;
}
/** Core array-like & transform methods attached to `jStat.prototype` (exact 9 keys). */
interface JStatCorePrototype<TInstance> {
    [index: number]: Vector;
    length: number;
    push(...items: Vector[]): number;
    sort(compareFn?: (a: Vector, b: Vector) => number): TInstance;
    splice(start: number, deleteCount?: number, ...items: Vector[]): Vector[];
    slice(start?: number, end?: number): Vector[];
    toArray(): NumericData | undefined;
    map(func: MapCallback<number>, toAlter?: boolean): TInstance;
    cumreduce(func: CumreduceCallback, toAlter?: boolean): TInstance;
    alter(func: MapCallback<number>): TInstance;
}
/** Callable and constructable overloads for `jStat(...)` and `new jStat(...)`. */
interface JStatConstructorSignature<TInstance> {
    (): TInstance;
    (data: ReadonlyVector, fn?: MapCallback<number>): TInstance;
    (data: ReadonlyMatrix, fn?: MapCallback<number>): TInstance;
    (data: ReadonlyNumericData, fn?: MapCallback<number>): TInstance;
    (min: number, max: number, length: number, fn?: SeqCallback<number>): TInstance;
    (instance: TInstance): TInstance;
    (value: unknown): TInstance;
    new (): TInstance;
    new (data: ReadonlyVector, fn?: MapCallback<number>): TInstance;
    new (data: ReadonlyMatrix, fn?: MapCallback<number>): TInstance;
    new (data: ReadonlyNumericData, fn?: MapCallback<number>): TInstance;
    new (min: number, max: number, length: number, fn?: SeqCallback<number>): TInstance;
    new (instance: TInstance): TInstance;
    new (value: unknown): TInstance;
}
/** Constructable `jStat._init` initializer wired to `jStat.prototype` and `jStat`. */
interface JStatInitConstructor<TInstance, TStatic> {
    new (args?: ArrayLike<unknown>): TInstance;
    prototype: TInstance;
    constructor: TStatic;
}
/** Typed `jStat.extend` supporting 1-argument self extension and multi-source object extension. */
interface JStatExtendMethod<TInstance, TStatic extends object> {
    <T extends object>(props: T): JStatConstructorSignature<TInstance> & Overwrite<TStatic, T>;
    <TTarget extends object, TSource extends object>(target: TTarget, source: TSource): Overwrite<TTarget, TSource>;
    <TTarget extends object, TSource1 extends object, TSource2 extends object>(target: TTarget, source1: TSource1, source2: TSource2): Overwrite<Overwrite<TTarget, TSource1>, TSource2>;
    <TTarget extends object>(target: TTarget, ...sources: readonly (object | null | undefined)[]): TTarget;
}
/** Base static properties owned by `createBaseJStat()` (exact 7 enumerable keys + `prototype`). */
interface JStatCoreStatics<TInstance, TStatic extends object, TProto = TInstance> {
    _init: JStatInitConstructor<TInstance, TStatic>;
    _random_fn: Rng;
    setRandom(fn: Rng): void;
    extend: JStatExtendMethod<TInstance, TStatic>;
    fn: TProto;
    prototype: TProto;
    jStat: TStatic;
    utils: JStatUtils;
}

/** Static matrix and sequence operations attached to `jStat` (26 keys). */
interface JStatMatrixStatics<TInstance> {
    alter(arr: NumericData | TInstance, func: MapCallback<number>): NumericData;
    antidiag(arr: ReadonlyMatrix | TInstance): Matrix;
    arange(start: number, end?: number, step?: number): Vector;
    clear(arr: NumericData | TInstance): NumericData;
    col(arr: ReadonlyMatrix | TInstance, index: number | ReadonlyVector): Matrix;
    cola(arr: ReadonlyMatrix | TInstance, i: number): Vector;
    cols(arr: ReadonlyNumericData | TInstance): number;
    copy(arr: ReadonlyNumericData | TInstance): NumericData;
    create<T = number>(rows: number, func: CreateCallback<T>): T[][];
    create<T = number>(rows: number, cols: number, func: CreateCallback<T>): T[][];
    cumreduce(arr: ReadonlyNumericData | TInstance, func: CumreduceCallback, toAlter?: false): NumericData;
    cumreduce(arr: NumericData | TInstance, func: CumreduceCallback, toAlter: true): NumericData;
    cumreduce(arr: NumericData | TInstance, func: CumreduceCallback, toAlter?: boolean): NumericData;
    diag(arr: ReadonlyMatrix | TInstance): Matrix;
    diagonal(diagArray: ReadonlyVector): Matrix;
    dimensions(arr: ReadonlyNumericData | TInstance): Dimensions;
    identity(rows: number, cols?: number): Matrix;
    map<T = number>(arr: ReadonlyNumericData | TInstance, func: MapCallback<T>, toAlter?: false): T[] | T[][];
    map(arr: NumericData | TInstance, func: MapCallback<number>, toAlter: true): NumericData;
    map(arr: NumericData | TInstance, func: MapCallback<number>, toAlter?: boolean): NumericData;
    ones(rows: number, cols?: number): Matrix;
    rand(rows: number, cols?: number): Matrix;
    row(arr: ReadonlyMatrix | TInstance, index: number): Vector;
    row(arr: ReadonlyMatrix | TInstance, index: ReadonlyVector): Matrix;
    row(arr: ReadonlyMatrix | TInstance, index: number | ReadonlyVector): Vector | Matrix;
    rowa(arr: ReadonlyMatrix | TInstance, i: number): Vector;
    rows(arr: ReadonlyNumericData | TInstance): number;
    seq(min: number, max: number, length: number): Vector;
    seq<T>(min: number, max: number, length: number, func: SeqCallback<T>): T[];
    seq<T = number>(min: number, max: number, length: number, func?: SeqCallback<T>): T[] | Vector;
    slice<TSpec extends MatrixSliceSpec | undefined = undefined>(list: ReadonlyMatrix | TInstance, rcSlice?: TSpec): TSpec extends {
        readonly row: number;
        readonly col: number;
    } ? number : TSpec extends {
        readonly row: number;
        readonly col?: SliceBounds;
    } ? Vector : TSpec extends {
        readonly col: number;
        readonly row?: SliceBounds;
    } ? Vector : TSpec extends {
        readonly row?: SliceBounds;
        readonly col?: SliceBounds;
    } | undefined ? Matrix : number | Vector | Matrix;
    sliceAssign<TSpec extends MatrixSliceSpec>(A: Matrix | TInstance, rcSlice: TSpec, B: TSpec extends {
        readonly row: number;
        readonly col: number;
    } ? number : TSpec extends {
        readonly row: number;
        readonly col?: SliceBounds;
    } ? ReadonlyVector : TSpec extends {
        readonly col: number;
        readonly row?: SliceBounds;
    } ? ReadonlyVector : TSpec extends {
        readonly row?: SliceBounds;
        readonly col?: SliceBounds;
    } ? ReadonlyNumericData : number | ReadonlyNumericData): TSpec extends {
        readonly row: number;
        readonly col: number;
    } ? number : TSpec extends {
        readonly row: number;
        readonly col?: SliceBounds;
    } ? Matrix : TSpec extends {
        readonly col: number;
        readonly row?: SliceBounds;
    } ? Matrix : TSpec extends {
        readonly row?: SliceBounds;
        readonly col?: SliceBounds;
    } ? Matrix : number | Matrix;
    symmetric(arr: ReadonlyMatrix | TInstance): boolean;
    transpose(arr: ReadonlyNumericData | TInstance): NumericData;
    zeros(rows: number, cols?: number): Matrix;
}
/** Static special mathematical functions and 1.x-signature samplers attached to `jStat` (22 keys). */
interface JStatSpecialStatics {
    betacf(x: number, a: number, b: number): number;
    betafn(x: number, y: number): number | undefined;
    betaln(x: number, y: number): number;
    combination(n: number, m: number): number;
    combinationln(n: number, m: number): number;
    erf(x: number): number;
    erfc(x: number): number;
    erfcinv(p: number): number;
    factorial(n: number): number;
    factorialln(n: number): number;
    gammafn(x: number): number;
    gammaln(x: number): number;
    gammap(a: number, x: number): number;
    gammapinv(p: number, a: number): number;
    ibeta(x: number, a: number, b: number): number | false;
    ibetainv(p: number, a: number, b: number): number;
    loggam(x: number): number;
    lowRegGamma(a: number, x: number): number;
    permutation(n: number, m: number): number;
    randg(shape?: number): number;
    randg(shape: number | undefined, n: number, m?: number): Matrix;
    randn(): number;
    randn(n: number, m?: number): Matrix;
    uppRegGamma(a: number, x: number): number;
}
/** Prototype matrix operations and factory shortcuts attached to `jStat.prototype` (15 keys). */
interface JStatMatrixPrototype<TInstance> {
    transpose(): TInstance;
    transpose(cb: BaseJStatCallback<TInstance, TInstance>): TInstance;
    clear(): TInstance;
    clear(cb: BaseJStatCallback<TInstance, TInstance>): TInstance;
    symmetric(): boolean;
    symmetric(cb: BaseJStatCallback<boolean, TInstance>): TInstance;
    rows(): number;
    rows(cb: BaseJStatCallback<number, TInstance>): TInstance;
    cols(): number;
    cols(cb: BaseJStatCallback<number, TInstance>): TInstance;
    dimensions(): Dimensions;
    dimensions(cb: BaseJStatCallback<Dimensions, TInstance>): TInstance;
    diag(): TInstance;
    diag(cb: BaseJStatCallback<TInstance, TInstance>): TInstance;
    antidiag(): TInstance;
    antidiag(cb: BaseJStatCallback<TInstance, TInstance>): TInstance;
    row(index: number | ReadonlyVector): TInstance;
    row(index: number | ReadonlyVector, cb: BaseJStatCallback<TInstance, TInstance>): TInstance;
    col(index: number | ReadonlyVector): TInstance;
    col(index: number | ReadonlyVector, cb: BaseJStatCallback<TInstance, TInstance>): TInstance;
    create(rows: number, func: CreateCallback<number>): TInstance;
    create(rows: number, cols: number, func: CreateCallback<number>): TInstance;
    zeros(rows: number, cols?: number): TInstance;
    ones(rows: number, cols?: number): TInstance;
    rand(rows: number, cols?: number): TInstance;
    identity(rows: number, cols?: number): TInstance;
}
/** Prototype special function wrappers attached to `jStat.prototype` (5 keys). */
interface JStatSpecialPrototype<TInstance> {
    gammaln(): TInstance;
    gammafn(): TInstance;
    factorial(): TInstance;
    factorialln(): TInstance;
    randn(n?: number, m?: number): TInstance;
}

/** `[Q1, Q2, Q3]` quartile tuple returned by `quartiles()`. */
type QuartilesTuple = [number | undefined, number | undefined, number | undefined];
/** Single-vector mode value: modal number, tied mode vector, or `undefined` for empty input. */
type JStatModeValue = number | Vector | undefined;
/** Cumulative prototype vector method (`cumsum`, `cumprod`) preserving row-wise output on `fullbool = true`. */
interface CumulativeVectorProtoMethod<TInstance> {
    (fullbool?: boolean): NumericData;
    (cb: BaseJStatCallback<NumericData, TInstance>): TInstance;
    (fullbool: boolean, cb: BaseJStatCallback<NumericData, TInstance>): TInstance;
}
/** Prototype vector method returning a scalar on vectors / `fullbool = true`, or a vector of column scalars. */
interface ScalarVectorProtoMethod<TInstance> {
    (): number | Vector;
    (fullbool: true): number;
    (fullbool: false): number | Vector;
    (fullbool?: boolean): number | Vector;
    (cb: BaseJStatCallback<number | Vector, TInstance>): TInstance;
    (fullbool: true, cb: BaseJStatCallback<number, TInstance>): TInstance;
    (fullbool: boolean, cb: BaseJStatCallback<number | Vector, TInstance>): TInstance;
}
/** Prototype vector method returning `number | undefined` on vectors / `fullbool = true` (`min`, `max`). */
interface OptionalScalarVectorProtoMethod<TInstance> {
    (): number | undefined | (number | undefined)[];
    (fullbool: true): number | undefined;
    (fullbool: false): number | undefined | (number | undefined)[];
    (fullbool?: boolean): number | undefined | (number | undefined)[];
    (cb: BaseJStatCallback<number | undefined | (number | undefined)[], TInstance>): TInstance;
    (fullbool: true, cb: BaseJStatCallback<number | undefined, TInstance>): TInstance;
    (fullbool: boolean, cb: BaseJStatCallback<number | undefined | (number | undefined)[], TInstance>): TInstance;
}
/** Prototype vector method accepting a sample flag or `fullbool` (`variance`, `stdev`). */
interface FlaggedScalarVectorProtoMethod<TInstance> {
    (): number | Vector;
    (flagOrFull: true): number;
    (flagOrFull: false | number): number | Vector;
    (flagOrFull?: boolean | number): number | Vector;
    (cb: BaseJStatCallback<number | Vector, TInstance>): TInstance;
    (flagOrFull: true, cb: BaseJStatCallback<number, TInstance>): TInstance;
    (flagOrFull: boolean | number, cb: BaseJStatCallback<number | Vector, TInstance>): TInstance;
}
/** Prototype vector method returning a vector on vectors / `fullbool = true`, or a matrix of column vectors. */
interface VectorOutputProtoMethod<TInstance> {
    (): NumericData;
    (fullbool: true): Vector;
    (fullbool: false): NumericData;
    (fullbool?: boolean): NumericData;
    (cb: BaseJStatCallback<NumericData, TInstance>): TInstance;
    (fullbool: true, cb: BaseJStatCallback<Vector, TInstance>): TInstance;
    (fullbool: boolean, cb: BaseJStatCallback<NumericData, TInstance>): TInstance;
}
/** Static descriptive & order vector statistics attached to `jStat` (37 keys). */
interface JStatVectorStatics {
    sum(arr: ReadonlyVector): number;
    sumsqrd(arr: ReadonlyVector): number;
    sumsqerr(arr: ReadonlyVector): number;
    sumrow(arr: ReadonlyVector): number;
    product(arr: ReadonlyVector): number;
    min(arr: ReadonlyVector): number | undefined;
    max(arr: ReadonlyVector): number | undefined;
    unique<T>(arr: readonly T[]): T[];
    mean(arr: ReadonlyVector): number;
    meansqerr(arr: ReadonlyVector): number;
    geomean(arr: ReadonlyVector): number;
    median(arr: ReadonlyVector): number;
    cumsum(arr: ReadonlyVector): Vector;
    cumprod(arr: ReadonlyVector): Vector;
    diff(arr: ReadonlyVector): Vector;
    rank<T extends number | string>(arr: readonly T[]): Vector;
    mode(arr: ReadonlyVector): JStatModeValue;
    range(arr: ReadonlyVector): number;
    variance(arr: ReadonlyVector, flag?: boolean | number): number;
    pooledvariance(arr: ReadonlyMatrix): number;
    deviation(arr: ReadonlyVector): Vector;
    stdev(arr: ReadonlyVector, flag?: boolean | number): number;
    pooledstdev(arr: ReadonlyMatrix): number;
    meandev(arr: ReadonlyVector): number;
    meddev(arr: ReadonlyVector): number;
    coeffvar(arr: ReadonlyVector): number;
    quartiles(arr: ReadonlyVector): QuartilesTuple;
    quantiles(arr: ReadonlyVector, quantilesArray: ReadonlyVector, alphap?: number, betap?: number): Vector;
    percentile(arr: ReadonlyVector, k: number, exclusive?: boolean): number | undefined;
    percentileOfScore(arr: ReadonlyVector, score: number, kind?: PercentileOfScoreKind): number;
    histogram(arr: ReadonlyVector, binCnt?: number): Vector;
    covariance(arr1: ReadonlyVector, arr2: ReadonlyVector): number;
    corrcoeff(arr1: ReadonlyVector, arr2: ReadonlyVector): number;
    spearmancoeff(arr1: ReadonlyVector, arr2: ReadonlyVector): number;
    stanMoment(arr: ReadonlyVector, n: number): number;
    skewness(arr: ReadonlyVector): number;
    kurtosis(arr: ReadonlyVector): number;
}
/** Prototype descriptive & order vector methods attached to `jStat.prototype` (30 keys). */
interface JStatVectorPrototype<TInstance> {
    cumsum: CumulativeVectorProtoMethod<TInstance>;
    cumprod: CumulativeVectorProtoMethod<TInstance>;
    sum: ScalarVectorProtoMethod<TInstance>;
    sumsqrd: ScalarVectorProtoMethod<TInstance>;
    sumsqerr: ScalarVectorProtoMethod<TInstance>;
    sumrow: ScalarVectorProtoMethod<TInstance>;
    product: ScalarVectorProtoMethod<TInstance>;
    mean: ScalarVectorProtoMethod<TInstance>;
    meansqerr: ScalarVectorProtoMethod<TInstance>;
    geomean: ScalarVectorProtoMethod<TInstance>;
    median: ScalarVectorProtoMethod<TInstance>;
    range: ScalarVectorProtoMethod<TInstance>;
    meandev: ScalarVectorProtoMethod<TInstance>;
    meddev: ScalarVectorProtoMethod<TInstance>;
    coeffvar: ScalarVectorProtoMethod<TInstance>;
    skewness: ScalarVectorProtoMethod<TInstance>;
    kurtosis: ScalarVectorProtoMethod<TInstance>;
    min: OptionalScalarVectorProtoMethod<TInstance>;
    max: OptionalScalarVectorProtoMethod<TInstance>;
    variance: FlaggedScalarVectorProtoMethod<TInstance>;
    stdev: FlaggedScalarVectorProtoMethod<TInstance>;
    diff: VectorOutputProtoMethod<TInstance>;
    rank: VectorOutputProtoMethod<TInstance>;
    deviation: VectorOutputProtoMethod<TInstance>;
    unique: VectorOutputProtoMethod<TInstance>;
    mode(): JStatModeValue | JStatModeValue[];
    mode(fullbool: true): JStatModeValue;
    mode(fullbool: false): JStatModeValue | JStatModeValue[];
    mode(fullbool?: boolean): JStatModeValue | JStatModeValue[];
    mode(cb: BaseJStatCallback<JStatModeValue | JStatModeValue[], TInstance>): TInstance;
    mode(fullbool: true, cb: BaseJStatCallback<JStatModeValue, TInstance>): TInstance;
    mode(fullbool: boolean, cb: BaseJStatCallback<JStatModeValue | JStatModeValue[], TInstance>): TInstance;
    quartiles(): QuartilesTuple | QuartilesTuple[];
    quartiles(fullbool: true): QuartilesTuple;
    quartiles(fullbool: false): QuartilesTuple | QuartilesTuple[];
    quartiles(fullbool?: boolean): QuartilesTuple | QuartilesTuple[];
    quartiles(cb: BaseJStatCallback<QuartilesTuple | QuartilesTuple[], TInstance>): TInstance;
    quartiles(fullbool: true, cb: BaseJStatCallback<QuartilesTuple, TInstance>): TInstance;
    quartiles(fullbool: boolean, cb: BaseJStatCallback<QuartilesTuple | QuartilesTuple[], TInstance>): TInstance;
    histogram(): NumericData;
    histogram(fullboolOrBinCnt: true): Vector;
    histogram(fullboolOrBinCnt: false | number): NumericData;
    histogram(fullboolOrBinCnt?: boolean | number): NumericData;
    histogram(cb: BaseJStatCallback<NumericData, TInstance>): TInstance;
    histogram(fullboolOrBinCnt: true, cb: BaseJStatCallback<Vector, TInstance>): TInstance;
    histogram(fullboolOrBinCnt: boolean | number, cb: BaseJStatCallback<NumericData, TInstance>): TInstance;
    quantiles(quantilesArray: ReadonlyVector, alphap?: number, betap?: number): NumericData;
    quantiles(quantilesArray: ReadonlyVector, cb: BaseJStatCallback<NumericData, TInstance>): TInstance;
    quantiles(quantilesArray: ReadonlyVector, alphap: number, cb: BaseJStatCallback<NumericData, TInstance>): TInstance;
    quantiles(quantilesArray: ReadonlyVector, alphap: number, betap: number, cb: BaseJStatCallback<NumericData, TInstance>): TInstance;
    percentileOfScore(score: number, kind?: PercentileOfScoreKind): number | Vector;
    percentileOfScore(score: number, cb: BaseJStatCallback<number | Vector, TInstance>): TInstance;
    percentileOfScore(score: number, kind: PercentileOfScoreKind, cb: BaseJStatCallback<number | Vector, TInstance>): TInstance;
}

/**
 * Parameterized distribution instance contract matching all 10 prototype methods
 * (`pdf`, `logpdf`, `cdf`, `sf`, `inv`, `mean`, `median`, `mode`, `sample`, `variance`) plus stored parameters.
 */
interface DistributionInstance<TInstance, TPdfReturn = number, TMeanReturn = number | undefined, TModeReturn = number | undefined, TVarianceReturn = number | undefined> {
    _a: number | undefined;
    _b: number | undefined;
    _c: number | undefined;
    data?: TInstance;
    pdf(x: number): TPdfReturn;
    pdf(x?: ReadonlyNumericData | TInstance): TInstance;
    logpdf(x: number): number;
    logpdf(x?: ReadonlyNumericData | TInstance): TInstance;
    cdf(x: number): number;
    cdf(x?: ReadonlyNumericData | TInstance): TInstance;
    sf(x: number): number;
    sf(x?: ReadonlyNumericData | TInstance): TInstance;
    inv(p: number): number;
    inv(p?: ReadonlyNumericData | TInstance): TInstance;
    mean(): TMeanReturn;
    median(): number;
    mode(): TModeReturn;
    sample(): number;
    sample<T extends NumericData>(arr: T): T;
    variance(): TVarianceReturn;
}
/** Generic per-distribution instance aliases preserving exact moment/PDF return types. */
type ArcsineDistributionInstance<TInstance> = DistributionInstance<TInstance, number, number, undefined, number>;
type BetaDistributionInstance<TInstance> = DistributionInstance<TInstance, number, number, number, number>;
type BinomialDistributionInstance<TInstance> = DistributionInstance<TInstance>;
type CauchyDistributionInstance<TInstance> = DistributionInstance<TInstance, number, number | undefined, number, number | undefined>;
type CentralFDistributionInstance<TInstance> = DistributionInstance<TInstance, number, number | undefined, number | undefined, number | undefined>;
type ChisquareDistributionInstance<TInstance> = DistributionInstance<TInstance, number, number, number, number>;
type ExponentialDistributionInstance<TInstance> = DistributionInstance<TInstance, number, number, number, number>;
type GammaDistributionInstance<TInstance> = DistributionInstance<TInstance, number, number, number | undefined, number>;
type HypgeomDistributionInstance<TInstance> = DistributionInstance<TInstance, number | false>;
type InvgammaDistributionInstance<TInstance> = DistributionInstance<TInstance, number, number | undefined, number, number | undefined>;
type KumaraswamyDistributionInstance<TInstance> = DistributionInstance<TInstance, number, number, number | undefined, number>;
type LaplaceDistributionInstance<TInstance> = DistributionInstance<TInstance, number, number, number, number>;
type LognormalDistributionInstance<TInstance> = DistributionInstance<TInstance, number, number, number, number>;
type NegbinDistributionInstance<TInstance> = DistributionInstance<TInstance, number | false>;
type NoncentralFDistributionInstance<TInstance> = DistributionInstance<TInstance, number, number | undefined, number | undefined, number | undefined>;
type NoncentraltDistributionInstance<TInstance> = DistributionInstance<TInstance>;
type NormalDistributionInstance<TInstance> = DistributionInstance<TInstance, number, number, number, number>;
type ParetoDistributionInstance<TInstance> = DistributionInstance<TInstance, number, number | undefined, number, number | undefined>;
type PoissonDistributionInstance<TInstance> = DistributionInstance<TInstance, number, number, number | undefined, number>;
type SkewnormalDistributionInstance<TInstance> = DistributionInstance<TInstance, number, number, number, number>;
type StudenttDistributionInstance<TInstance> = DistributionInstance<TInstance, number, number | undefined, number, number | undefined>;
type TriangularDistributionInstance<TInstance> = DistributionInstance<TInstance, number, number, number, number>;
type TukeyDistributionInstance<TInstance> = DistributionInstance<TInstance>;
type UniformDistributionInstance<TInstance> = DistributionInstance<TInstance, number, number, number, number>;
type WeibullDistributionInstance<TInstance> = DistributionInstance<TInstance, number, number, number, number>;
/** `jStat.arcsine` constructor and 10 static methods (`mode` returns `undefined` per `ADR-011`). */
interface ArcsineDistributionConstructor<TInstance> {
    (a: number, b: number): ArcsineDistributionInstance<TInstance>;
    new (a: number, b: number): ArcsineDistributionInstance<TInstance>;
    readonly prototype: ArcsineDistributionInstance<TInstance>;
    pdf(x: number, a: number, b: number): number;
    cdf(x: number, a: number, b: number): number;
    sf(x: number, a: number, b: number): number;
    logpdf(x: number, a: number, b: number): number;
    inv(p: number, a: number, b: number): number;
    mean(a: number, b: number): number;
    median(a: number, b: number): number;
    mode(a?: number, b?: number): undefined;
    sample(a: number, b: number): number;
    variance(a: number, b: number): number;
}
/** `jStat.beta` constructor and 10 static methods. */
interface BetaDistributionConstructor<TInstance> {
    (alpha: number, beta: number): BetaDistributionInstance<TInstance>;
    new (alpha: number, beta: number): BetaDistributionInstance<TInstance>;
    readonly prototype: BetaDistributionInstance<TInstance>;
    pdf(x: number, alpha: number, beta: number): number;
    cdf(x: number, alpha: number, beta: number): number;
    sf(x: number, alpha: number, beta: number): number;
    logpdf(x: number, alpha: number, beta: number): number;
    inv(p: number, alpha: number, beta: number): number;
    mean(alpha: number, beta: number): number;
    median(alpha: number, beta: number): number;
    mode(alpha: number, beta: number): number;
    sample(alpha: number, beta: number): number;
    variance(alpha: number, beta: number): number;
}
/** `jStat.binomial` constructor and 5 static methods (`pdf`, `cdf`, `sf`, `logpdf`, `inv`). */
interface BinomialDistributionConstructor<TInstance> {
    (n: number, p: number): BinomialDistributionInstance<TInstance>;
    new (n: number, p: number): BinomialDistributionInstance<TInstance>;
    readonly prototype: BinomialDistributionInstance<TInstance>;
    pdf(k: number, n: number, p: number): number;
    cdf(x: number, n: number, p: number): number;
    sf(x: number, n: number, p: number): number;
    logpdf(k: number, n: number, p: number): number;
    inv(p: number, n: number, prob: number): number;
}
/** `jStat.cauchy` constructor and 8 static methods. */
interface CauchyDistributionConstructor<TInstance> {
    (local: number, scale: number): CauchyDistributionInstance<TInstance>;
    new (local: number, scale: number): CauchyDistributionInstance<TInstance>;
    readonly prototype: CauchyDistributionInstance<TInstance>;
    pdf(x: number, local: number, scale: number): number;
    cdf(x: number, local: number, scale: number): number;
    sf(x: number, local: number, scale: number): number;
    logpdf(x: number, local: number, scale: number): number;
    inv(p: number, local: number, scale: number): number;
    median(local: number, scale?: number): number;
    mode(local: number, scale?: number): number;
    sample(local: number, scale: number): number;
}
/** `jStat.centralF` constructor and 9 static methods. */
interface CentralFDistributionConstructor<TInstance> {
    (df1: number, df2: number): CentralFDistributionInstance<TInstance>;
    new (df1: number, df2: number): CentralFDistributionInstance<TInstance>;
    readonly prototype: CentralFDistributionInstance<TInstance>;
    pdf(x: number, df1: number, df2: number): number;
    cdf(x: number, df1: number, df2: number): number;
    sf(x: number, df1: number, df2: number): number;
    logpdf(x: number, df1: number, df2: number): number;
    inv(p: number, df1: number, df2: number): number;
    mean(df1: number, df2: number): number | undefined;
    mode(df1: number, df2: number): number | undefined;
    sample(df1: number, df2: number): number;
    variance(df1: number, df2: number): number | undefined;
}
/** `jStat.chisquare` constructor and 10 static methods. */
interface ChisquareDistributionConstructor<TInstance> {
    (dof: number): ChisquareDistributionInstance<TInstance>;
    new (dof: number): ChisquareDistributionInstance<TInstance>;
    readonly prototype: ChisquareDistributionInstance<TInstance>;
    pdf(x: number, dof: number): number;
    cdf(x: number, dof: number): number;
    sf(x: number, dof: number): number;
    logpdf(x: number, dof: number): number;
    inv(p: number, dof: number): number;
    mean(dof: number): number;
    median(dof: number): number;
    mode(dof: number): number;
    sample(dof: number): number;
    variance(dof: number): number;
}
/** `jStat.exponential` constructor and 10 static methods. */
interface ExponentialDistributionConstructor<TInstance> {
    (rate: number): ExponentialDistributionInstance<TInstance>;
    new (rate: number): ExponentialDistributionInstance<TInstance>;
    readonly prototype: ExponentialDistributionInstance<TInstance>;
    pdf(x: number, rate: number): number;
    cdf(x: number, rate: number): number;
    sf(x: number, rate: number): number;
    logpdf(x: number, rate: number): number;
    inv(p: number, rate: number): number;
    mean(rate: number): number;
    median(rate: number): number;
    mode(rate?: number): number;
    sample(rate: number): number;
    variance(rate: number): number;
}
/** `jStat.gamma` constructor and 9 static methods. */
interface GammaDistributionConstructor<TInstance> {
    (shape: number, scale: number): GammaDistributionInstance<TInstance>;
    new (shape: number, scale: number): GammaDistributionInstance<TInstance>;
    readonly prototype: GammaDistributionInstance<TInstance>;
    pdf(x: number, shape: number, scale: number): number;
    cdf(x: number, shape: number, scale: number): number;
    sf(x: number, shape: number, scale: number): number;
    logpdf(x: number, shape: number, scale: number): number;
    inv(p: number, shape: number, scale: number): number;
    mean(shape: number, scale: number): number;
    mode(shape: number, scale: number): number | undefined;
    sample(shape: number, scale: number): number;
    variance(shape: number, scale: number): number;
}
/** `jStat.hypgeom` constructor and 4 static methods (`pdf`, `cdf`, `sf`, `logpdf`). */
interface HypgeomDistributionConstructor<TInstance> {
    (N: number, m: number, n: number): HypgeomDistributionInstance<TInstance>;
    new (N: number, m: number, n: number): HypgeomDistributionInstance<TInstance>;
    readonly prototype: HypgeomDistributionInstance<TInstance>;
    pdf(k: number, N: number, m: number, n: number): number | false;
    cdf(x: number, N: number, m: number, n: number): number;
    sf(x: number, N: number, m: number, n: number): number;
    logpdf(k: number, N: number, m: number, n: number): number;
}
/** `jStat.invgamma` constructor and 9 static methods. */
interface InvgammaDistributionConstructor<TInstance> {
    (shape: number, scale: number): InvgammaDistributionInstance<TInstance>;
    new (shape: number, scale: number): InvgammaDistributionInstance<TInstance>;
    readonly prototype: InvgammaDistributionInstance<TInstance>;
    pdf(x: number, shape: number, scale: number): number;
    cdf(x: number, shape: number, scale: number): number;
    sf(x: number, shape: number, scale: number): number;
    logpdf(x: number, shape: number, scale: number): number;
    inv(p: number, shape: number, scale: number): number;
    mean(shape: number, scale: number): number | undefined;
    mode(shape: number, scale: number): number;
    sample(shape: number, scale: number): number;
    variance(shape: number, scale: number): number | undefined;
}
/** `jStat.kumaraswamy` constructor and 9 static methods (omits `sample`; implements `variance` per `ADR-001`). */
interface KumaraswamyDistributionConstructor<TInstance> {
    (alpha: number, beta: number): KumaraswamyDistributionInstance<TInstance>;
    new (alpha: number, beta: number): KumaraswamyDistributionInstance<TInstance>;
    readonly prototype: KumaraswamyDistributionInstance<TInstance>;
    pdf(x: number, alpha: number, beta: number): number;
    cdf(x: number, alpha: number, beta: number): number;
    sf(x: number, alpha: number, beta: number): number;
    logpdf(x: number, alpha: number, beta: number): number;
    inv(p: number, alpha: number, beta: number): number;
    mean(alpha: number, beta: number): number;
    median(alpha: number, beta: number): number;
    mode(alpha: number, beta: number): number | undefined;
    variance(alpha: number, beta: number): number;
}
/** `jStat.laplace` constructor and 10 static methods. */
interface LaplaceDistributionConstructor<TInstance> {
    (mu: number, b: number): LaplaceDistributionInstance<TInstance>;
    new (mu: number, b: number): LaplaceDistributionInstance<TInstance>;
    readonly prototype: LaplaceDistributionInstance<TInstance>;
    pdf(x: number, mu: number, b: number): number;
    cdf(x: number, mu: number, b: number): number;
    sf(x: number, mu: number, b: number): number;
    logpdf(x: number, mu: number, b: number): number;
    inv(p: number, mu: number, b: number): number;
    mean(mu: number, b?: number): number;
    median(mu: number, b?: number): number;
    mode(mu: number, b?: number): number;
    sample(mu: number, b: number): number;
    variance(mu: number, b: number): number;
}
/** `jStat.lognormal` constructor and 10 static methods. */
interface LognormalDistributionConstructor<TInstance> {
    (mu: number, sigma: number): LognormalDistributionInstance<TInstance>;
    new (mu: number, sigma: number): LognormalDistributionInstance<TInstance>;
    readonly prototype: LognormalDistributionInstance<TInstance>;
    pdf(x: number, mu: number, sigma: number): number;
    cdf(x: number, mu: number, sigma: number): number;
    sf(x: number, mu: number, sigma: number): number;
    logpdf(x: number, mu: number, sigma: number): number;
    inv(p: number, mu: number, sigma: number): number;
    mean(mu: number, sigma: number): number;
    median(mu: number, sigma?: number): number;
    mode(mu: number, sigma: number): number;
    sample(mu: number, sigma: number): number;
    variance(mu: number, sigma: number): number;
}
/** `jStat.negbin` constructor and 4 static methods (`pdf`, `cdf`, `sf`, `logpdf`). */
interface NegbinDistributionConstructor<TInstance> {
    (r: number, p: number): NegbinDistributionInstance<TInstance>;
    new (r: number, p: number): NegbinDistributionInstance<TInstance>;
    readonly prototype: NegbinDistributionInstance<TInstance>;
    pdf(k: number, r: number, p: number): number | false;
    cdf(x: number, r: number, p: number): number;
    sf(x: number, r: number, p: number): number;
    logpdf(k: number, r: number, p: number): number;
}
/** `jStat.noncentralF` constructor and 8 static methods (omits `median` and `mode`). */
interface NoncentralFDistributionConstructor<TInstance> {
    (df1: number, df2: number, ncp: number): NoncentralFDistributionInstance<TInstance>;
    new (df1: number, df2: number, ncp: number): NoncentralFDistributionInstance<TInstance>;
    readonly prototype: NoncentralFDistributionInstance<TInstance>;
    pdf(x: number, df1: number, df2: number, ncp: number): number;
    cdf(x: number, df1: number, df2: number, ncp: number): number;
    sf(x: number, df1: number, df2: number, ncp: number): number;
    logpdf(x: number, df1: number, df2: number, ncp: number): number;
    inv(p: number, df1: number, df2: number, ncp: number): number;
    mean(df1: number, df2: number, ncp: number): number | undefined;
    sample(df1: number, df2: number, ncp: number): number;
    variance(df1: number, df2: number, ncp: number): number | undefined;
}
/** `jStat.noncentralt` constructor and 5 static methods (`pdf`, `cdf`, `sf`, `logpdf`, `inv`). */
interface NoncentraltDistributionConstructor<TInstance> {
    (dof: number, ncp: number): NoncentraltDistributionInstance<TInstance>;
    new (dof: number, ncp: number): NoncentraltDistributionInstance<TInstance>;
    readonly prototype: NoncentraltDistributionInstance<TInstance>;
    pdf(x: number, dof: number, ncp: number): number;
    cdf(x: number, dof: number, ncp: number): number;
    sf(x: number, dof: number, ncp: number): number;
    logpdf(x: number, dof: number, ncp: number): number;
    inv(p: number, dof: number, ncp: number): number;
}
/** `jStat.normal` constructor and 10 static methods. */
interface NormalDistributionConstructor<TInstance> {
    (mean: number, std: number): NormalDistributionInstance<TInstance>;
    new (mean: number, std: number): NormalDistributionInstance<TInstance>;
    readonly prototype: NormalDistributionInstance<TInstance>;
    pdf(x: number, mean: number, std: number): number;
    cdf(x: number, mean: number, std: number): number;
    sf(x: number, mean: number, std: number): number;
    logpdf(x: number, mean: number, std: number): number;
    inv(p: number, mean: number, std: number): number;
    mean(mean: number, std?: number): number;
    median(mean: number, std?: number): number;
    mode(mean: number, std?: number): number;
    sample(mean: number, std: number): number;
    variance(mean: number, std: number): number;
}
/** `jStat.pareto` constructor and 9 static methods (omits `sample`). */
interface ParetoDistributionConstructor<TInstance> {
    (scale: number, shape: number): ParetoDistributionInstance<TInstance>;
    new (scale: number, shape: number): ParetoDistributionInstance<TInstance>;
    readonly prototype: ParetoDistributionInstance<TInstance>;
    pdf(x: number, scale: number, shape: number): number;
    cdf(x: number, scale: number, shape: number): number;
    sf(x: number, scale: number, shape: number): number;
    logpdf(x: number, scale: number, shape: number): number;
    inv(p: number, scale: number, shape: number): number;
    mean(scale: number, shape: number): number | undefined;
    median(scale: number, shape: number): number;
    mode(scale: number, shape?: number): number;
    variance(scale: number, shape: number): number | undefined;
}
/** `jStat.poisson` constructor and 9 static methods (`pdf`, `cdf`, `sf`, `logpdf`, `mean`, `variance`, `sample`, `sampleSmall`, `sampleLarge`). */
interface PoissonDistributionConstructor<TInstance> {
    (l: number): PoissonDistributionInstance<TInstance>;
    new (l: number): PoissonDistributionInstance<TInstance>;
    readonly prototype: PoissonDistributionInstance<TInstance>;
    pdf(k: number, l: number): number;
    cdf(x: number, l: number): number;
    sf(x: number, l: number): number;
    logpdf(k: number, l: number): number;
    mean(l: number): number;
    sample(l: number): number;
    sampleLarge(l: number): number;
    sampleSmall(l: number): number;
    variance(l: number): number;
}
/** `jStat.skewnormal` constructor and 10 static methods. */
interface SkewnormalDistributionConstructor<TInstance> {
    (location: number, scale: number, alpha: number): SkewnormalDistributionInstance<TInstance>;
    new (location: number, scale: number, alpha: number): SkewnormalDistributionInstance<TInstance>;
    readonly prototype: SkewnormalDistributionInstance<TInstance>;
    pdf(x: number, location: number, scale: number, alpha: number): number;
    cdf(x: number, location: number, scale: number, alpha: number): number;
    sf(x: number, location: number, scale: number, alpha: number): number;
    logpdf(x: number, location: number, scale: number, alpha: number): number;
    inv(p: number, location: number, scale: number, alpha: number): number;
    mean(location: number, scale: number, alpha: number): number;
    median(location: number, scale: number, alpha: number): number;
    mode(location: number, scale: number, alpha: number): number;
    sample(location: number, scale: number, alpha: number): number;
    variance(location: number, scale: number, alpha: number): number;
}
/** `jStat.studentt` constructor and 10 static methods. */
interface StudenttDistributionConstructor<TInstance> {
    (dof: number): StudenttDistributionInstance<TInstance>;
    new (dof: number): StudenttDistributionInstance<TInstance>;
    readonly prototype: StudenttDistributionInstance<TInstance>;
    pdf(x: number, dof: number): number;
    cdf(x: number, dof: number): number;
    sf(x: number, dof: number): number;
    logpdf(x: number, dof: number): number;
    inv(p: number, dof: number): number;
    mean(dof: number): number | undefined;
    median(dof?: number): number;
    mode(dof?: number): number;
    sample(dof: number): number;
    variance(dof: number): number | undefined;
}
/** `jStat.triangular` constructor and 10 static methods. */
interface TriangularDistributionConstructor<TInstance> {
    (a: number, b: number, c: number): TriangularDistributionInstance<TInstance>;
    new (a: number, b: number, c: number): TriangularDistributionInstance<TInstance>;
    readonly prototype: TriangularDistributionInstance<TInstance>;
    pdf(x: number, a: number, b: number, c: number): number;
    cdf(x: number, a: number, b: number, c: number): number;
    sf(x: number, a: number, b: number, c: number): number;
    logpdf(x: number, a: number, b: number, c: number): number;
    inv(p: number, a: number, b: number, c: number): number;
    mean(a: number, b: number, c: number): number;
    median(a: number, b: number, c: number): number;
    mode(a: number, b: number, c: number): number;
    sample(a: number, b: number, c: number): number;
    variance(a: number, b: number, c: number): number;
}
/** `jStat.tukey` constructor and 3 static methods (`cdf`, `sf`, `inv`). */
interface TukeyDistributionConstructor<TInstance> {
    (nmeans: number, df: number): TukeyDistributionInstance<TInstance>;
    new (nmeans: number, df: number): TukeyDistributionInstance<TInstance>;
    readonly prototype: TukeyDistributionInstance<TInstance>;
    cdf(q: number, nmeans: number, df: number): number;
    sf(q: number, nmeans: number, df: number): number;
    inv(p: number, nmeans: number, df: number): number;
}
/** `jStat.uniform` constructor and 10 static methods. */
interface UniformDistributionConstructor<TInstance> {
    (a: number, b: number): UniformDistributionInstance<TInstance>;
    new (a: number, b: number): UniformDistributionInstance<TInstance>;
    readonly prototype: UniformDistributionInstance<TInstance>;
    pdf(x: number, a: number, b: number): number;
    cdf(x: number, a: number, b: number): number;
    sf(x: number, a: number, b: number): number;
    logpdf(x: number, a: number, b: number): number;
    inv(p: number, a: number, b: number): number;
    mean(a: number, b: number): number;
    median(a: number, b: number): number;
    mode(a: number, b: number): number;
    sample(a: number, b: number): number;
    variance(a: number, b: number): number;
}
/** `jStat.weibull` constructor and 10 static methods (scale-first parameter order). */
interface WeibullDistributionConstructor<TInstance> {
    (scale: number, shape: number): WeibullDistributionInstance<TInstance>;
    new (scale: number, shape: number): WeibullDistributionInstance<TInstance>;
    readonly prototype: WeibullDistributionInstance<TInstance>;
    pdf(x: number, scale: number, shape: number): number;
    cdf(x: number, scale: number, shape: number): number;
    sf(x: number, scale: number, shape: number): number;
    logpdf(x: number, scale: number, shape: number): number;
    inv(p: number, scale: number, shape: number): number;
    mean(scale: number, shape: number): number;
    median(scale: number, shape: number): number;
    mode(scale: number, shape: number): number;
    sample(scale: number, shape: number): number;
    variance(scale: number, shape: number): number;
}
/** Static distribution constructors attached to `jStat` (all 25 distributions). */
interface JStatDistributionStatics<TInstance> {
    arcsine: ArcsineDistributionConstructor<TInstance>;
    beta: BetaDistributionConstructor<TInstance>;
    binomial: BinomialDistributionConstructor<TInstance>;
    cauchy: CauchyDistributionConstructor<TInstance>;
    centralF: CentralFDistributionConstructor<TInstance>;
    chisquare: ChisquareDistributionConstructor<TInstance>;
    exponential: ExponentialDistributionConstructor<TInstance>;
    gamma: GammaDistributionConstructor<TInstance>;
    hypgeom: HypgeomDistributionConstructor<TInstance>;
    invgamma: InvgammaDistributionConstructor<TInstance>;
    kumaraswamy: KumaraswamyDistributionConstructor<TInstance>;
    laplace: LaplaceDistributionConstructor<TInstance>;
    lognormal: LognormalDistributionConstructor<TInstance>;
    negbin: NegbinDistributionConstructor<TInstance>;
    noncentralF: NoncentralFDistributionConstructor<TInstance>;
    noncentralt: NoncentraltDistributionConstructor<TInstance>;
    normal: NormalDistributionConstructor<TInstance>;
    pareto: ParetoDistributionConstructor<TInstance>;
    poisson: PoissonDistributionConstructor<TInstance>;
    skewnormal: SkewnormalDistributionConstructor<TInstance>;
    studentt: StudenttDistributionConstructor<TInstance>;
    triangular: TriangularDistributionConstructor<TInstance>;
    tukey: TukeyDistributionConstructor<TInstance>;
    uniform: UniformDistributionConstructor<TInstance>;
    weibull: WeibullDistributionConstructor<TInstance>;
}
/** Bound distribution factory methods attached to `jStat.prototype` (all 25 distributions). */
interface JStatDistributionPrototype<TInstance> {
    arcsine(a: number, b: number): ArcsineDistributionInstance<TInstance>;
    beta(alpha: number, beta: number): BetaDistributionInstance<TInstance>;
    binomial(n: number, p: number): BinomialDistributionInstance<TInstance>;
    cauchy(local: number, scale: number): CauchyDistributionInstance<TInstance>;
    centralF(df1: number, df2: number): CentralFDistributionInstance<TInstance>;
    chisquare(dof: number): ChisquareDistributionInstance<TInstance>;
    exponential(rate: number): ExponentialDistributionInstance<TInstance>;
    gamma(shape: number, scale: number): GammaDistributionInstance<TInstance>;
    hypgeom(N: number, m: number, n: number): HypgeomDistributionInstance<TInstance>;
    invgamma(shape: number, scale: number): InvgammaDistributionInstance<TInstance>;
    kumaraswamy(alpha: number, beta: number): KumaraswamyDistributionInstance<TInstance>;
    laplace(mu: number, b: number): LaplaceDistributionInstance<TInstance>;
    lognormal(mu: number, sigma: number): LognormalDistributionInstance<TInstance>;
    negbin(r: number, p: number): NegbinDistributionInstance<TInstance>;
    noncentralF(df1: number, df2: number, ncp: number): NoncentralFDistributionInstance<TInstance>;
    noncentralt(dof: number, ncp: number): NoncentraltDistributionInstance<TInstance>;
    normal(mean: number, std: number): NormalDistributionInstance<TInstance>;
    pareto(scale: number, shape: number): ParetoDistributionInstance<TInstance>;
    poisson(l: number): PoissonDistributionInstance<TInstance>;
    skewnormal(location: number, scale: number, alpha: number): SkewnormalDistributionInstance<TInstance>;
    studentt(dof: number): StudenttDistributionInstance<TInstance>;
    triangular(a: number, b: number, c: number): TriangularDistributionInstance<TInstance>;
    tukey(nmeans: number, df: number): TukeyDistributionInstance<TInstance>;
    uniform(a: number, b: number): UniformDistributionInstance<TInstance>;
    weibull(scale: number, shape: number): WeibullDistributionInstance<TInstance>;
}

/** Pure unary scalar integrand `f(x)` used by quadrature routines. */
type ScalarIntegrand = (x: number) => number;
/** Pure binary ODE derivative `f(t, u) = du/dt` used by `rungekutta()`. */
type OdeDerivative = (t: number, u: number) => number;
/** Options object accepted by pure-core `rungekutta()` (ADR-006). */
interface RungeKuttaOptions {
    readonly f: OdeDerivative;
    readonly h: number;
    readonly p: number;
    readonly t0: number;
    readonly u0: number;
    readonly order: 2 | 4;
}
/**
 * Solves the initial-value ODE `u'(t) = f(t, u)` starting at `(t0, u0)` with step `h`
 * using 2nd-order (Heun/RK2) or 4th-order (classical RK4) Runge-Kutta stepping while `t <= p`
 * (ADR-006). Throws `RangeError` if `h` is not finite and positive or cannot advance `t`.
 */
declare function rungekutta(options: RungeKuttaOptions): number;
/**
 * Integrates `f(x)` over `[a, b]` using composite Simpson's rule with an even integer `n >= 2`
 * subintervals (returns `NaN` for non-integer, `< 2`, or odd `n`).
 */
declare function simpson(f: ScalarIntegrand, a: number, b: number, n: number): number;
/**
 * Integrates `f(x)` over `[a, b]` via Simpson-based Romberg Richardson extrapolation,
 * returning a 1-element `[estimate]` vector (or `[]` when `order` is non-positive or non-finite).
 */
declare function romberg(f: ScalarIntegrand, a: number, b: number, order: number): Vector;
/**
 * Approximates the second derivative `f''(x)` from tabulated `(X, f)` samples via
 * central-difference Richardson extrapolation starting at step `h`, returning `[estimate]`.
 */
declare function richardson(X: ReadonlyVector, f: ReadonlyVector, x: number, h: number): Vector;
/**
 * Integrates `f(x)` over `[a, b]` using `n`-point Gauss-Legendre numerical quadrature
 * (exact for polynomials of degree `<= 2n - 1`; REQ-029 / AC-04).
 * Throws `RangeError` if `n` is not an integer `>= 1`.
 */
declare function gauss_quadrature(f: ScalarIntegrand, a: number, b: number, n: number): number;
/**
 * Evaluates the Hermite interpolating polynomial matching `(X[i], F[i])` and derivatives `dF[i]`
 * at `value` without mutating inputs.
 */
declare function hermite(X: ReadonlyVector, F: ReadonlyVector, dF: ReadonlyVector, value: number): number;
/**
 * Evaluates the Lagrange interpolating polynomial through `(X[i], F[i])` at `value`
 * without mutating inputs.
 */
declare function lagrange(X: ReadonlyVector, F: ReadonlyVector, value: number): number;
/**
 * Evaluates the natural cubic spline (`c_0 = c_{n-1} = 0`) through ascending knots `(X[i], F[i])`
 * at `value` using an `O(n)` Thomas tridiagonal solve without mutating inputs (ADR-004).
 */
declare function cubic_spline(X: ReadonlyVector, F: ReadonlyVector, value: number): number;

/** Options accepted by `optimize()`. */
interface OptimizeOptions {
    readonly tol?: number;
    readonly maximum?: boolean;
    readonly maxIter?: number;
}
/** Result returned by `optimize()`. */
interface OptimizeResult {
    readonly x: number;
    readonly objective: number;
    readonly minimum?: number;
    readonly maximum?: number;
    readonly iterations: number;
    readonly converged: boolean;
}
/**
 * Finds a local minimum (or maximum when `options.maximum` is `true`) of scalar function `f(x)`
 * on `[lower, upper]` using Richard Brent's (1973) golden-section and safeguarded inverse
 * parabolic interpolation method (matching R `stats::optimize`).
 */
declare function optimize(f: ScalarIntegrand, lower: number, upper: number, options?: number | OptimizeOptions): OptimizeResult;

/** Pairwise comparison result `[[groupIndexA, groupIndexB], pValue]` from `tukeyhsd()`. */
type TukeyHsdPairResult = [[number, number], number];
/**
 * Computes the signed z-score `(value - mean) / sd` from explicit parameters or from a data vector.
 * When given an array, `flag === true` uses the sample standard deviation; otherwise population `stdev`.
 */
declare function zscore(...args: readonly [value: number, mean: number, sd: number] | readonly [value: number, array: ReadonlyVector, flag?: boolean]): number;
/**
 * Computes the p-value of a one-sided (`sides === 1`) or two-sided (default) z-test from
 * `(zscore, sides?)`, `(value, mean, sd, sides?)`, or `(value, array, sides?, flag?)`.
 */
declare function ztest(...args: readonly [zscore: number, sides?: number] | readonly [value: number, mean: number, sd: number, sides?: number] | readonly [value: number, array: ReadonlyVector, sides?: number, flag?: boolean]): number;
/**
 * Computes the signed t-score `(value - mean) / (sd / Math.sqrt(n))` from explicit parameters
 * or from a data vector (using sample standard deviation `stdev(array, true)`).
 */
declare function tscore(...args: readonly [value: number, mean: number, sd: number, n: number] | readonly [value: number, array: ReadonlyVector]): number;
/**
 * Computes the p-value of a one-sided (`sides === 1`) or two-sided (default) Student's t-test
 * from `(tscore, n, sides?)`, `(value, array, sides?)`, or `(value, mean, sd, n, sides?)`
 * with `df = n - 1`.
 */
declare function ttest(...args: readonly [tscore: number, n: number, sides?: number] | readonly [value: number, array: ReadonlyVector, sides?: number] | readonly [value: number, mean: number, sd: number, n: number, sides?: number]): number;
/**
 * Computes the one-way ANOVA F-statistic for variadic group vectors or a single nested matrix of groups.
 */
declare function anovafscore(...args: readonly [groups: ReadonlyMatrix] | readonly ReadonlyVector[]): number;
/**
 * Computes the upper-tail p-value of a one-way ANOVA F-test from `(fscore, df1, df2)`,
 * variadic group vectors, or a single nested matrix of groups.
 */
declare function anovaftest(...args: readonly [fscore: number, df1: number, df2: number] | readonly [groups: ReadonlyMatrix] | readonly ReadonlyVector[]): number;
/**
 * Computes the upper-tail F-test p-value `1 - centralFCdf(fscore, df1, df2)`.
 */
declare function ftest(fscore: number, df1: number, df2: number): number;
/**
 * Computes Tukey's studentized range statistic `q` from `(mean1, mean2, n1, n2, sd)` or
 * `(array1, array2, sd)`.
 */
declare function qscore(...args: readonly [mean1: number, mean2: number, n1: number, n2: number, sd: number] | readonly [array1: ReadonlyVector, array2: ReadonlyVector, sd: number]): number;
/**
 * Computes the upper-tail Tukey studentized range p-value `1 - tukeyCdf(q, k, n - k)` from
 * `(qscore, n, k)`, `(array1, array2, sd, n, k)`, or `(mean1, mean2, n1, n2, sd, n, k)`.
 */
declare function qtest(...args: readonly [qscore: number, n: number, k: number] | readonly [array1: ReadonlyVector, array2: ReadonlyVector, sd: number, n: number, k: number] | readonly [
    mean1: number,
    mean2: number,
    n1: number,
    n2: number,
    sd: number,
    n: number,
    k: number
]): number;
/**
 * Performs Tukey's Honestly Significant Difference (HSD) test across all `k * (k - 1) / 2`
 * lexicographic group pairs `[[i, j], pValue]`.
 */
declare function tukeyhsd(arrays: ReadonlyMatrix): TukeyHsdPairResult[];
/**
 * Computes a `(1 - alpha)` normal confidence interval `[low, high]` around `value` from
 * `(value, alpha, sd, n)` or `(value, alpha, array)` (using population `stdev(array)`).
 */
declare function normalci(...args: readonly [value: number, alpha: number, sd: number, n: number] | readonly [value: number, alpha: number, array: ReadonlyVector]): [number, number];
/**
 * Computes a `(1 - alpha)` Student's t confidence interval `[low, high]` around `value` from
 * `(value, alpha, sd, n)` or `(value, alpha, array)` (using sample `stdev(array, true)` and `df = n - 1`).
 */
declare function tci(...args: readonly [value: number, alpha: number, sd: number, n: number] | readonly [value: number, alpha: number, array: ReadonlyVector]): [number, number];
/**
 * Returns `true` when `pvalue` is strictly less than significance level `alpha`.
 */
declare function significant(pvalue: number, alpha: number): boolean;
/**
 * Computes the one-sided p-value for a two-sample pooled z-test of difference of proportions.
 */
declare function oneSidedDifferenceOfProportions(p1: number, n1: number, p2: number, n2: number): number;
/**
 * Computes the two-sided p-value for a two-sample pooled z-test of difference of proportions.
 */
declare function twoSidedDifferenceOfProportions(p1: number, n1: number, p2: number, n2: number): number;
/**
 * Computes the exact unrounded Welch–Satterthwaite degrees of freedom from two data vectors
 * `(array1, array2)` or from summary statistics `(s1, n1, s2, n2)` (sample standard deviations
 * and sample sizes).
 */
declare function welchDof(...args: readonly [array1: ReadonlyVector, array2: ReadonlyVector] | readonly [s1: number, n1: number, s2: number, n2: number]): number;
/**
 * Computes the p-value of Welch's unequal-variance two-sample t-test using exact unrounded
 * Welch–Satterthwaite degrees of freedom and cancellation-free Student's t tails.
 * `sides === 1` computes a one-sided p-value; otherwise defaults to two-sided (`sides = 2`).
 */
declare function welchttest(array1: ReadonlyVector, array2: ReadonlyVector, sides?: number): number;
/**
 * Computes the p-value of a two-sample t-test for independent samples `array1` and `array2`.
 * Defaults to two-sided (`sides = 2`) Welch's unequal-variance test (`equalVar = false`);
 * pass `equalVar = true` for Student's pooled equal-variance two-sample t-test.
 */
declare function ttest2(array1: ReadonlyVector, array2: ReadonlyVector, sides?: number, equalVar?: boolean): number;

/** Static linear algebra, iterative solver, and numerical analysis methods attached to `jStat` (38 keys). */
interface JStatLinalgStatics<TInstance> {
    abs(arr: ReadonlyNumericData | TInstance): NumericData;
    add(arr: ReadonlyNumericData | TInstance, arg: number | ReadonlyNumericData | TInstance): NumericData;
    angle(arr: ReadonlyNumericData | TInstance, arg: ReadonlyNumericData | TInstance): number;
    divide(arr: ReadonlyNumericData | TInstance, arg: number | ReadonlyNumericData | TInstance): number | NumericData;
    dot(arr: ReadonlyNumericData | TInstance, arg: ReadonlyNumericData | TInstance): number | Vector;
    exp(arr: ReadonlyNumericData | TInstance): NumericData;
    log(arr: ReadonlyNumericData | TInstance): NumericData;
    multiply(arr: number | ReadonlyNumericData | TInstance, arg: number | ReadonlyNumericData | TInstance): number | NumericData;
    norm(arr: ReadonlyNumericData | TInstance, p?: number): number;
    outer(a: ReadonlyVector, b: ReadonlyVector): Matrix;
    pow(arr: ReadonlyNumericData | TInstance, arg: number): NumericData;
    subtract(arr: ReadonlyNumericData | TInstance, arg: number | ReadonlyNumericData | TInstance): NumericData;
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
    lstsq<TB extends ReadonlyVector | ReadonlyMatrix | TInstance>(A: ReadonlyMatrix | TInstance, b: TB): TB extends ReadonlyVector ? Vector : Matrix;
    lu(A: ReadonlyMatrix | TInstance): [Matrix, Matrix];
    triaLowSolve(A: ReadonlyMatrix | TInstance, b: ReadonlyVector): Vector;
    triaLowSolve(A: ReadonlyMatrix | TInstance, b: ReadonlyMatrix | TInstance): Matrix;
    triaLowSolve<TB extends ReadonlyVector | ReadonlyMatrix | TInstance>(A: ReadonlyMatrix | TInstance, b: TB): TB extends ReadonlyVector ? Vector : Matrix;
    triaUpSolve(A: ReadonlyMatrix | TInstance, b: ReadonlyVector): Vector;
    triaUpSolve(A: ReadonlyMatrix | TInstance, b: ReadonlyMatrix | TInstance): Matrix;
    triaUpSolve<TB extends ReadonlyVector | ReadonlyMatrix | TInstance>(A: ReadonlyMatrix | TInstance, b: TB): TB extends ReadonlyVector ? Vector : Matrix;
    PCA(X: ReadonlyMatrix | TInstance): [Matrix, Vector, Matrix, Matrix];
    SOR(a: ReadonlyMatrix | TInstance, b: ReadonlyMatrix | TInstance, x: ReadonlyMatrix | TInstance, r: number, w: number): Matrix;
    gauss_jacobi(a: ReadonlyMatrix | TInstance, b: ReadonlyMatrix | TInstance, x: ReadonlyMatrix | TInstance, r: number): Matrix;
    gauss_seidel(a: ReadonlyMatrix | TInstance, b: ReadonlyMatrix | TInstance, x: ReadonlyMatrix | TInstance, r: number): Matrix;
    jacobi(a: ReadonlyMatrix | TInstance): [Matrix, Vector];
    cubic_spline(X: ReadonlyVector, F: ReadonlyVector, value: number): number;
    gauss_quadrature(f: ScalarIntegrand, a: number, b: number, n: number): number;
    hermite(X: ReadonlyVector, F: ReadonlyVector, dF: ReadonlyVector, value: number): number;
    lagrange(X: ReadonlyVector, F: ReadonlyVector, value: number): number;
    optimize(f: ScalarIntegrand, lower: number, upper: number, options?: number | OptimizeOptions): OptimizeResult;
    richardson(X: ReadonlyVector, f: ReadonlyVector, x: number, h: number): Vector;
    romberg(f: ScalarIntegrand, a: number, b: number, order: number): Vector;
    rungekutta(f: OdeDerivative, h: number, p: number, t_j: number, u_j: number, order: 2 | 4): number;
    simpson(f: ScalarIntegrand, a: number, b: number, n: number): number;
}
/** Prototype linear algebra methods attached to `jStat.prototype` (11 keys; 2nd-arg deferred callback). */
interface JStatLinalgPrototype<TInstance> {
    add(arg: number | ReadonlyNumericData | TInstance): TInstance;
    add(arg: number | ReadonlyNumericData | TInstance, cb: BaseJStatCallback<TInstance, TInstance>): TInstance;
    subtract(arg: number | ReadonlyNumericData | TInstance): TInstance;
    subtract(arg: number | ReadonlyNumericData | TInstance, cb: BaseJStatCallback<TInstance, TInstance>): TInstance;
    divide(arg: number | ReadonlyNumericData | TInstance): number | TInstance;
    divide(arg: number | ReadonlyNumericData | TInstance, cb: BaseJStatCallback<number | TInstance, TInstance>): TInstance;
    multiply(arg: number | ReadonlyNumericData | TInstance): number | TInstance;
    multiply(arg: number | ReadonlyNumericData | TInstance, cb: BaseJStatCallback<number | TInstance, TInstance>): TInstance;
    dot(arg: ReadonlyNumericData | TInstance): number | TInstance;
    dot(arg: ReadonlyNumericData | TInstance, cb: BaseJStatCallback<number | TInstance, TInstance>): TInstance;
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
interface JStatHypothesisStatics {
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
    qtest(mean1: number, mean2: number, n1: number, n2: number, sd: number, n: number, k: number): number;
    significant(pvalue: number, alpha: number): boolean;
    tci(value: number, alpha: number, sd: number, n: number): [number, number];
    tci(value: number, alpha: number, array: ReadonlyVector): [number, number];
    tscore(value: number, mean: number, sd: number, n: number): number;
    tscore(value: number, array: ReadonlyVector): number;
    ttest(tscore: number, n: number, sides?: number): number;
    ttest(value: number, array: ReadonlyVector, sides?: number): number;
    ttest(value: number, mean: number, sd: number, n: number, sides?: number): number;
    ttest2(array1: ReadonlyVector, array2: ReadonlyVector, sides?: number, equalVar?: boolean): number;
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
interface JStatHypothesisPrototype {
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
interface JStatRegressionStatics<TInstance> {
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
    regresst(jMatX: ReadonlyMatrix | TInstance, jMatY: ReadonlyMatrix | TInstance, sides?: number): RegressTResult<TInstance>;
    jMatYBar(jMatX: ReadonlyMatrix | TInstance, beta: ReadonlyMatrix | TInstance): TInstance;
    residuals(jMatY: ReadonlyMatrix | TInstance, jMatYBar: ReadonlyMatrix | TInstance): TInstance;
    ssr(jMatYBar: ReadonlyMatrix | ReadonlyVector | TInstance, yAverage: number | ReadonlyVector): number;
    sse(jMatY: ReadonlyMatrix | ReadonlyVector | TInstance, jMatYBar: ReadonlyMatrix | ReadonlyVector | TInstance): number;
    sst(jMatY: ReadonlyMatrix | ReadonlyVector | TInstance, yAverage: number | ReadonlyVector): number;
}

/** Deferred facade callback bound to a `JStatInstance` receiver. */
type JStatCallback<TResult> = BaseJStatCallback<TResult, JStatInstance>;
/** Plain numeric data or `JStatInstance` input accepted by facade statics. */
type JStatNumericInput = ReadonlyNumericData | JStatInstance;
/** Plain 2D matrix or `JStatInstance` input accepted by matrix/linalg/regression facade statics. */
type JStatMatrixInput = ReadonlyMatrix | JStatInstance;
/** Distribution instance bound to `JStatInstance` (exact 8 prototype methods + `_a`/`_b`/`_c`/`data`). */
type JStatDistributionInstance<TPdfReturn = number, TMeanReturn = number | undefined, TModeReturn = number | undefined, TVarianceReturn = number | undefined> = DistributionInstance<JStatInstance, TPdfReturn, TMeanReturn, TModeReturn, TVarianceReturn>;
/** Bound per-distribution instance aliases (all 25 distributions bound to `JStatInstance`). */
type JStatArcsineInstance = ArcsineDistributionInstance<JStatInstance>;
type JStatBetaInstance = BetaDistributionInstance<JStatInstance>;
type JStatBinomialInstance = BinomialDistributionInstance<JStatInstance>;
type JStatCauchyInstance = CauchyDistributionInstance<JStatInstance>;
type JStatCentralFInstance = CentralFDistributionInstance<JStatInstance>;
type JStatChisquareInstance = ChisquareDistributionInstance<JStatInstance>;
type JStatExponentialInstance = ExponentialDistributionInstance<JStatInstance>;
type JStatGammaInstance = GammaDistributionInstance<JStatInstance>;
type JStatHypgeomInstance = HypgeomDistributionInstance<JStatInstance>;
type JStatInvgammaInstance = InvgammaDistributionInstance<JStatInstance>;
type JStatKumaraswamyInstance = KumaraswamyDistributionInstance<JStatInstance>;
type JStatLaplaceInstance = LaplaceDistributionInstance<JStatInstance>;
type JStatLognormalInstance = LognormalDistributionInstance<JStatInstance>;
type JStatNegbinInstance = NegbinDistributionInstance<JStatInstance>;
type JStatNoncentralFInstance = NoncentralFDistributionInstance<JStatInstance>;
type JStatNoncentraltInstance = NoncentraltDistributionInstance<JStatInstance>;
type JStatNormalInstance = NormalDistributionInstance<JStatInstance>;
type JStatParetoInstance = ParetoDistributionInstance<JStatInstance>;
type JStatPoissonInstance = PoissonDistributionInstance<JStatInstance>;
type JStatSkewnormalInstance = SkewnormalDistributionInstance<JStatInstance>;
type JStatStudenttInstance = StudenttDistributionInstance<JStatInstance>;
type JStatTriangularInstance = TriangularDistributionInstance<JStatInstance>;
type JStatTukeyInstance = TukeyDistributionInstance<JStatInstance>;
type JStatUniformInstance = UniformDistributionInstance<JStatInstance>;
type JStatWeibullInstance = WeibullDistributionInstance<JStatInstance>;
/** Bound per-distribution constructor aliases (all 25 distributions bound to `JStatInstance`). */
type JStatArcsineConstructor = ArcsineDistributionConstructor<JStatInstance>;
type JStatBetaConstructor = BetaDistributionConstructor<JStatInstance>;
type JStatBinomialConstructor = BinomialDistributionConstructor<JStatInstance>;
type JStatCauchyConstructor = CauchyDistributionConstructor<JStatInstance>;
type JStatCentralFConstructor = CentralFDistributionConstructor<JStatInstance>;
type JStatChisquareConstructor = ChisquareDistributionConstructor<JStatInstance>;
type JStatExponentialConstructor = ExponentialDistributionConstructor<JStatInstance>;
type JStatGammaConstructor = GammaDistributionConstructor<JStatInstance>;
type JStatHypgeomConstructor = HypgeomDistributionConstructor<JStatInstance>;
type JStatInvgammaConstructor = InvgammaDistributionConstructor<JStatInstance>;
type JStatKumaraswamyConstructor = KumaraswamyDistributionConstructor<JStatInstance>;
type JStatLaplaceConstructor = LaplaceDistributionConstructor<JStatInstance>;
type JStatLognormalConstructor = LognormalDistributionConstructor<JStatInstance>;
type JStatNegbinConstructor = NegbinDistributionConstructor<JStatInstance>;
type JStatNoncentralFConstructor = NoncentralFDistributionConstructor<JStatInstance>;
type JStatNoncentraltConstructor = NoncentraltDistributionConstructor<JStatInstance>;
type JStatNormalConstructor = NormalDistributionConstructor<JStatInstance>;
type JStatParetoConstructor = ParetoDistributionConstructor<JStatInstance>;
type JStatPoissonConstructor = PoissonDistributionConstructor<JStatInstance>;
type JStatSkewnormalConstructor = SkewnormalDistributionConstructor<JStatInstance>;
type JStatStudenttConstructor = StudenttDistributionConstructor<JStatInstance>;
type JStatTriangularConstructor = TriangularDistributionConstructor<JStatInstance>;
type JStatTukeyConstructor = TukeyDistributionConstructor<JStatInstance>;
type JStatUniformConstructor = UniformDistributionConstructor<JStatInstance>;
type JStatWeibullConstructor = WeibullDistributionConstructor<JStatInstance>;
/** Complete `jStat` instance contract (exact 106 v2 prototype keys + numeric row index signature). */
interface JStatInstance extends JStatCorePrototype<JStatInstance>, JStatMatrixPrototype<JStatInstance>, JStatSpecialPrototype<JStatInstance>, JStatVectorPrototype<JStatInstance>, JStatDistributionPrototype<JStatInstance>, JStatLinalgPrototype<JStatInstance>, JStatHypothesisPrototype {
    [index: number]: Vector;
}
/** Complete callable & constructable `jStat` facade contract (exact 188 static keys). */
interface JStatStatic extends JStatConstructorSignature<JStatInstance>, JStatCoreStatics<JStatInstance, JStatStatic, JStatInstance>, JStatMatrixStatics<JStatInstance>, JStatSpecialStatics, JStatVectorStatics, JStatDistributionStatics<JStatInstance>, JStatLinalgStatics<JStatInstance>, JStatHypothesisStatics, JStatRegressionStatics<JStatInstance> {
    models: JStatModels;
}

declare const jStat: JStatStatic;

/**
 * Target semantic version for the jStat v2 clean-room TypeScript core.
 * Serves as the initial pure-core anchor for Setsumei strict gating during M01.
 */
declare const JSTAT_V2_VERSION = "2.0.0";

/**
 * Computes the IEEE-754 power-of-10 scaling radix used by `seq` across `[n, m]`.
 * Preserves bitwise `~~` (`ToInt32`) truncation so `0`, `±Infinity`, and `NaN` yield `1e17`.
 */
declare function calcRdx(n: number, m: number): number;
/**
 * Returns `true` when `arg` is a standard JavaScript `Array`.
 */
declare function isArray(arg: unknown): arg is unknown[];
/**
 * Returns `true` when `arg` is a callable function.
 */
declare function isFunction(arg: unknown): arg is (...args: never[]) => unknown;
/**
 * Returns `true` iff `num` is a finite `number` primitive.
 * Rejects `NaN`, `±Infinity`, numeric strings, boxed numbers, `BigInt`, booleans, and objects.
 */
declare function isNumber(num: unknown): num is number;
/**
 * Flattens one level of nested arrays into a new flat array without mutating inputs.
 */
declare function toVector<T>(arr: readonly (T | readonly T[])[]): T[];

/**
 * Generates a `rows x cols` matrix by invoking `func(row, col)` in row-major order.
 * Defaults to a square `rows x rows` matrix when the second argument is the generator callback.
 */
declare function create<T = number>(rows: number, colsOrFunc: number | CreateCallback<T>, func?: CreateCallback<T>): T[][];
/**
 * Generates a `rows x cols` matrix filled with `0`.
 * Defaults to a square `rows x rows` matrix when `cols` is omitted or non-finite.
 */
declare function zeros(rows: number, cols?: number): Matrix;
/**
 * Generates a `rows x cols` matrix filled with `1`.
 * Defaults to a square `rows x rows` matrix when `cols` is omitted or non-finite.
 */
declare function ones(rows: number, cols?: number): Matrix;
/**
 * Generates a `rows x cols` matrix of uniform random values drawn from an explicit PRNG
 * in exact row-major order matching 1.x `create(rows, cols, rng)`.
 * Defaults to a square `rows x rows` matrix when the second argument is `rng` or non-finite.
 */
declare function rand(rows: number, colsOrRng: number | Rng, rng?: Rng): Matrix;
/**
 * Generates a `rows x cols` identity matrix (`1` on the main diagonal, `0` elsewhere).
 * Defaults to a square `rows x rows` matrix when `cols` is omitted or non-finite.
 */
declare function identity(rows: number, cols?: number): Matrix;
/**
 * Constructs a square diagonal matrix with entries from `diagArray` along the main diagonal.
 */
declare function diagonal(diagArray: ReadonlyVector): Matrix;
/**
 * Generates an evenly spaced sequence of `length` values across `[min, max]` using
 * `calcRdx` IEEE-754 compensation, optionally transformed by `func(value, index)`.
 */
declare function seq<TRest extends [] | [SeqCallback<unknown> | undefined]>(min: number, max: number, length: number, ...rest: TRest): TRest extends [infer TFunc] ? TFunc extends SeqCallback<infer TResult> ? TResult[] : Vector : Vector;
/**
 * Generates an arithmetic progression over `[0, start)` (1-arg) or `[start, end)` (2/3-arg).
 * Falsy or omitted `step` (including `0` and `NaN`) defaults to `1`, matching 1.x behavior.
 */
declare function arange(start: number, end?: number, step?: number): Vector;

/**
 * Transposes a 1D vector or 2D matrix without mutating the input.
 * Safely guards empty arrays (`[] -> []`) without indexing `arr[0]`.
 */
declare function transpose(arr: ReadonlyNumericData): NumericData;
/**
 * Maps `func(value, row, col)` across a 1D vector or 2D matrix.
 * Returns a new array by default, or mutates entries in place when `toAlter` is `true`,
 * preserving 1.x single-row unwrapping (`res.length === 1 ? res[0] : res`).
 */
declare function map<T = number, TAlter extends boolean = false>(arr: [TAlter] extends [false] ? ReadonlyNumericData : NumericData, func: [TAlter] extends [false] ? MapCallback<T> : MapCallback<number>, toAlter?: TAlter): [TAlter] extends [false] ? T[] | T[][] : NumericData;
/**
 * Cumulatively combines elements along each row of a 1D vector or 2D matrix via `func(acc, val)`.
 * Returns a new array by default, or mutates entries in place when `toAlter` is `true`,
 * preserving 1.x single-row unwrapping (`res.length === 1 ? res[0] : res`).
 */
declare function cumreduce<TAlter extends boolean = false>(arr: [TAlter] extends [false] ? ReadonlyNumericData : NumericData, func: CumreduceCallback, toAlter?: TAlter): NumericData;
/**
 * Destructively maps `func(value, row, col)` over a vector or matrix in place.
 */
declare function alter(arr: NumericData, func: MapCallback<number>): NumericData;
/**
 * Returns an independent deep copy of a 2D matrix or shallow copy of a 1D vector.
 */
declare function copy(arr: ReadonlyNumericData): NumericData;
/**
 * Returns `true` when `arr` is a square symmetric matrix (`arr[j][i] === arr[i][j]`).
 * Safely handles empty arrays (`[] -> true`), non-square matrices, and jagged rows.
 */
declare function symmetric(arr: ReadonlyMatrix): boolean;
/**
 * Sets all elements of a vector or matrix to `0` in place.
 */
declare function clear(arr: NumericData): NumericData;

/**
 * Returns the row count of a matrix or vector, defaulting to `1` when empty.
 */
declare function rows(arr: ReadonlyNumericData): number;
/**
 * Returns the column count of a matrix, guarding empty arrays and non-array first elements
 * to return fallback `1` without throwing `TypeError` (REQ-027 / `V2-MAT-COLS-EMPTY`).
 */
declare function cols(arr: ReadonlyNumericData): number;
/**
 * Returns `{ rows, cols }` dimensions for a matrix or vector.
 */
declare function dimensions(arr: ReadonlyNumericData): Dimensions;
/**
 * Extracts a single row vector by numeric index, or a sub-matrix of selected rows
 * when `index` is an array of row indices.
 */
declare function row<TRow extends ReadonlyVector, TIndex extends number | ReadonlyVector>(arr: readonly TRow[], index: TIndex): TIndex extends number ? TRow : TRow[];
/**
 * Returns the specified row `i` of a matrix as a flat vector.
 */
declare function rowa<TRow extends ReadonlyVector>(arr: readonly TRow[], i: number): TRow;
/**
 * Extracts a single column as an `arr.length x 1` matrix for numeric `index`,
 * or an `arr.length x index.length` sub-matrix when `index` is an array of column indices.
 */
declare function col(arr: ReadonlyMatrix, index: number | ReadonlyVector): Matrix;
/**
 * Returns the specified column `i` of a matrix as a flat vector.
 */
declare function cola(arr: ReadonlyMatrix, i: number): Vector;
/**
 * Extracts the main diagonal as an `nrow x 1` column matrix, guarding empty `[]` safely.
 */
declare function diag(arr: ReadonlyMatrix): Matrix;
/**
 * Extracts the anti-diagonal as an `nrow x 1` column matrix (`[[arr[i][nrow - 1 - i]], ...]`),
 * guarding empty `[]` safely and avoiding 1.x's `rows - 1` off-by-one allocation (REQ-027).
 */
declare function antidiag(arr: ReadonlyMatrix): Matrix;
/**
 * Extracts a scalar cell, 1D row/column slice, or 2D sub-matrix using NumPy-style slice bounds.
 * Always returns independent array copies for non-scalar results and never mutates inputs.
 */
declare function slice<TSpec extends MatrixSliceSpec | undefined = undefined>(list: ReadonlyMatrix, rcSlice?: TSpec): TSpec extends {
    readonly row: number;
    readonly col: number;
} ? number : TSpec extends {
    readonly row: number;
    readonly col?: SliceBounds;
} ? Vector : TSpec extends {
    readonly col: number;
    readonly row?: SliceBounds;
} ? Vector : TSpec extends {
    readonly row?: SliceBounds;
    readonly col?: SliceBounds;
} | undefined ? Matrix : number | Vector | Matrix;
/**
 * Mutates a target matrix `A` in place at the cells selected by `rcSlice` without mutating
 * the caller's `rcSlice` specification. Returns the assigned scalar `B` for scalar cell
 * assignments and `A` for row, column, and 2D range assignments.
 */
declare function sliceAssign<TSpec extends MatrixSliceSpec>(A: Matrix, rcSlice: TSpec, B: TSpec extends {
    readonly row: number;
    readonly col: number;
} ? number : TSpec extends {
    readonly row: number;
    readonly col?: SliceBounds;
} ? ReadonlyVector : TSpec extends {
    readonly col: number;
    readonly row?: SliceBounds;
} ? ReadonlyVector : TSpec extends {
    readonly row?: SliceBounds;
    readonly col?: SliceBounds;
} ? ReadonlyNumericData : number | ReadonlyNumericData): TSpec extends {
    readonly row: number;
    readonly col: number;
} ? number : TSpec extends {
    readonly row: number;
    readonly col?: SliceBounds;
} ? Matrix : TSpec extends {
    readonly col: number;
    readonly row?: SliceBounds;
} ? Matrix : TSpec extends {
    readonly row?: SliceBounds;
    readonly col?: SliceBounds;
} ? Matrix : number | Matrix;

/**
 * Returns the sum of all elements in a numeric vector (`[] -> 0`).
 */
declare function sum(arr: ReadonlyVector): number;
/**
 * Returns the sum of squared elements in a numeric vector (`[] -> 0`).
 */
declare function sumsqrd(arr: ReadonlyVector): number;
/**
 * Returns the sum of squared deviations from the arithmetic mean (`[] -> 0`).
 */
declare function sumsqerr(arr: ReadonlyVector): number;
/**
 * Returns the sum of a row vector (`[] -> 0`), matching 1.x `jStat.sumrow`.
 */
declare function sumrow(arr: ReadonlyVector): number;
/**
 * Returns the product of all elements in a numeric vector (`[] -> 1`).
 */
declare function product(arr: ReadonlyVector): number;
/**
 * Returns the minimum element in a numeric vector, or `undefined` for an empty array.
 */
declare function min(arr: ReadonlyVector): number | undefined;
/**
 * Returns the maximum element in a numeric vector, or `undefined` for an empty array.
 */
declare function max(arr: ReadonlyVector): number | undefined;
/**
 * Returns the arithmetic mean of a numeric vector (`[] -> NaN`).
 */
declare function mean(arr: ReadonlyVector): number;
/**
 * Returns the mean squared deviation from the arithmetic mean (`[] -> NaN`).
 */
declare function meansqerr(arr: ReadonlyVector): number;
/**
 * Returns the geometric mean computed in log space (`Math.exp(mean(logs))`) using
 * compensated summation and log-extrema clamping to avoid intermediate overflow,
 * underflow, and summation drift (REQ-020).
 */
declare function geomean(arr: ReadonlyVector): number;
/**
 * Returns the cumulative sum of a numeric vector without mutating the input.
 */
declare function cumsum(arr: ReadonlyVector): Vector;
/**
 * Returns the cumulative product of a numeric vector without mutating the input.
 */
declare function cumprod(arr: ReadonlyVector): Vector;
/**
 * Returns the successive differences `[arr[1] - arr[0], ...]` (`[]` for length `<= 1`).
 */
declare function diff(arr: ReadonlyVector): Vector;

/**
 * Returns the range `max(arr) - min(arr)` of a numeric vector (`[] -> NaN`).
 */
declare function range(arr: ReadonlyVector): number;
/**
 * Returns the population variance by default, or the sample variance (Bessel's correction)
 * when `flag` is truthy.
 */
declare function variance(arr: ReadonlyVector, flag?: boolean | number): number;
/**
 * Returns the pooled sample variance across an array of sample vectors.
 */
declare function pooledvariance(arr: ReadonlyMatrix): number;
/**
 * Returns the vector of deviations `arr[i] - mean(arr)` without mutating the input.
 */
declare function deviation(arr: ReadonlyVector): Vector;
/**
 * Returns the population standard deviation by default, or the sample standard deviation
 * when `flag` is truthy.
 */
declare function stdev(arr: ReadonlyVector, flag?: boolean | number): number;
/**
 * Returns the pooled sample standard deviation across an array of sample vectors.
 */
declare function pooledstdev(arr: ReadonlyMatrix): number;
/**
 * Returns the mean absolute deviation from the arithmetic mean (`[] -> NaN`).
 */
declare function meandev(arr: ReadonlyVector): number;
/**
 * Returns the coefficient of variation `stdev(arr) / mean(arr)` using population `stdev`.
 */
declare function coeffvar(arr: ReadonlyVector): number;
/**
 * Returns the `n`-th standardized central moment using population `stdev(arr)`.
 */
declare function stanMoment(arr: ReadonlyVector, n: number): number;
/**
 * Returns Pearson's moment coefficient of skewness (`stanMoment(arr, 3)`).
 */
declare function skewness(arr: ReadonlyVector): number;
/**
 * Returns Pearson's excess kurtosis (`stanMoment(arr, 4) - 3`).
 */
declare function kurtosis(arr: ReadonlyVector): number;

/**
 * Returns the median of a numeric vector without mutating the input (`[] -> NaN`).
 */
declare function median(arr: ReadonlyVector): number;
/**
 * Returns the median absolute deviation from `median(arr)` (`[] -> NaN`).
 */
declare function meddev(arr: ReadonlyVector): number;
/**
 * Returns the modal value of a numeric vector, a sorted array of tied modes, or `undefined`
 * for an empty array without mutating the input.
 */
declare function mode(arr: ReadonlyVector): number | Vector | undefined;
/**
 * Returns unique values in first-seen order using `Set<T>` so distinct types and
 * `Object.prototype` property names never collide (REQ-026).
 */
declare function unique<T>(arr: readonly T[]): T[];
/**
 * Returns 1-based average ranks using `Map<T, number>` so `Object.prototype` keys work cleanly
 * while numeric inputs sort numerically via `(a, b) => a - b` (REQ-026).
 */
declare function rank<T extends number | string>(arr: readonly T[]): number[];
/**
 * Returns `[Q1, Q2, Q3]` quartiles matching 1.x indexing without mutating the input.
 * Positions whose 1.x index is negative (`arr.length < 2`) return `undefined`.
 */
declare function quartiles(arr: ReadonlyVector): [number | undefined, number | undefined, number | undefined];
/**
 * Computes SciPy-compatible quantiles with default `alphap = 3 / 8` and `betap = 3 / 8`.
 * Returns `[]` for an empty `quantilesArray` without mutating inputs (REQ-024).
 */
declare function quantiles(arr: ReadonlyVector, quantilesArray: ReadonlyVector, alphap?: number, betap?: number): Vector;
/**
 * Returns the `k`-th percentile (`k` in `[0, 1]`) with optional exclusive endpoint ranking.
 * Clamps out-of-range ranks to array min/max and interpolates all interior intervals including
 * the top interval `(n - 1, n)` without mutating the input (REQ-025 / ADR-004 / ADR-005).
 */
declare function percentile(arr: ReadonlyVector, k: number, exclusive?: boolean): number | undefined;
/**
 * Returns the fraction of elements in `arr` strictly less than (`'strict'`) or less than or
 * equal to (`'weak'`, default) `score` (`[] -> NaN`).
 */
declare function percentileOfScore(arr: ReadonlyVector, score: number, kind?: PercentileOfScoreKind): number;
/**
 * Returns equal-width histogram bin counts across `[min(arr), max(arr)]` with default `binCnt = 4`.
 */
declare function histogram(arr: ReadonlyVector, binCnt?: number): Vector;

/**
 * Returns the sample covariance `sum((arr1[i] - mean(arr1)) * (arr2[i] - mean(arr2))) / (n - 1)`.
 */
declare function covariance(arr1: ReadonlyVector, arr2: ReadonlyVector): number;
/**
 * Returns Pearson's correlation coefficient between two numeric vectors using sample `stdev`.
 */
declare function corrcoeff(arr1: ReadonlyVector, arr2: ReadonlyVector): number;
/**
 * Returns Spearman's rank correlation coefficient (`corrcoeff(rank(arr1), rank(arr2))`).
 */
declare function spearmancoeff(arr1: ReadonlyVector, arr2: ReadonlyVector): number;

/**
 * Evaluates the natural logarithm of the gamma function `ln(Gamma(x))` via the 9-term Lanczos (`g = 7`) approximation.
 */
declare function gammaln(x: number): number;
/**
 * Evaluates `ln(Gamma(x))` via the SPECFUN Stirling/Bernoulli asymptotic expansion (used by Poisson sampling).
 */
declare function loggam(x: number): number;
/**
 * Evaluates the gamma function `Gamma(x)` using exact factorials on `1..23`, 9-term Lanczos (`g = 7`),
 * and Euler's reflection formula with reduced-angle sine for `x < 0`.
 * Overflows to `Infinity` at and above `171.6243769536076`.
 */
declare function gammafn(x: number): number;
/**
 * Evaluates the lower regularized incomplete gamma function `P(a, x)`.
 * Returns `NaN` for `x < 0 || a <= 0`, and `0` at `x === 0` for finite `a > 0`.
 */
declare function lowRegGamma(a: number, x: number): number;
/**
 * Internal helper evaluating the upper regularized incomplete gamma function `Q(a, x) = 1 - P(a, x)`
 * directly via continued fraction when `x >= a + 1` to avoid upper-tail cancellation.
 */
declare function uppRegGamma(a: number, x: number): number;
/**
 * Evaluates the unregularized lower incomplete gamma function `gamma(a, x) = P(a, x) * Gamma(a)`.
 * Evaluates the unregularized series or log-domain form directly when `Gamma(a)` overflows.
 */
declare function gammap(a: number, x: number): number;
/**
 * Evaluates the inverse of the lower regularized incomplete gamma function `P(a, x) = p`
 * via tail-aware initial estimate followed by safeguarded bracketed Halley iterations.
 */
declare function gammapinv(p: number, a: number): number;

/**
 * Evaluates the natural logarithm of the factorial `ln(n!)`. Returns `NaN` for `n < 0`.
 */
declare function factorialln(n: number): number;
/**
 * Evaluates the factorial `n! = Gamma(n + 1)`. Returns `NaN` for `n < 0`.
 */
declare function factorial(n: number): number;
/**
 * Evaluates the natural logarithm of the binomial coefficient `ln(C(n, m))`.
 */
declare function combinationln(n: number, m: number): number;
/**
 * Evaluates the binomial coefficient `C(n, m)`. Uses the logarithmic branch when `n > 170 || m > 170`.
 */
declare function combination(n: number, m: number): number;
/**
 * Evaluates the permutation count `P(n, m) = n! / (n - m)!`.
 * Avoids numerator overflow when `n > 170` via direct product (finite integer counts) or log-domain.
 */
declare function permutation(n: number, m: number): number;

/**
 * Evaluates the natural logarithm of the beta function `ln(B(x, y))`.
 */
declare function betaln(x: number, y: number): number;
/**
 * Evaluates the Euler beta function `B(x, y)`.
 * Returns `undefined` when `x <= 0 || y <= 0`, and uses the logarithmic branch when `x + y > 170`.
 */
declare function betafn(x: number, y: number): number | undefined;
/**
 * Evaluates the continued fraction for the incomplete beta function via modified Lentz's method.
 */
declare function betacf(x: number, a: number, b: number): number;
/**
 * Evaluates the regularized incomplete beta function `I_x(a, b)`.
 * Returns `false` when `x < 0 || x > 1`, `0` at `0`, `1` at `1`, and uses the symmetry transform
 * above `(a + 1) / (a + b + 2)`, falling back to Temme's uniform asymptotic expansion when the
 * continued fraction exhausts its iteration limit on very large shapes.
 */
declare function ibeta(x: number, a: number, b: number): number | false;
/**
 * Evaluates the inverse of the regularized incomplete beta function `I_x(a, b) = p`.
 * Clamps `p <= 0` to `0` and `p >= 1` to `1`.
 */
declare function ibetainv(p: number, a: number, b: number): number;

/**
 * Evaluates the Gauss error function `erf(x)` via a 28-term Chebyshev rational approximation.
 */
declare function erf(x: number): number;
/**
 * Evaluates the complementary error function `erfc(x) = 1 - erf(x)` directly in the right tail
 * to avoid catastrophic cancellation when `x > 0`.
 */
declare function erfc(x: number): number;
/**
 * Evaluates the inverse complementary error function `erfc(x) = p`.
 * Clamps `p <= 0` to `100` and `p >= 2` to `-100`.
 */
declare function erfcinv(p: number): number;

/**
 * Draws a standard normal deviate `N(0, 1)` or an `n x m` matrix of deviates using Leva's
 * ratio-of-uniforms algorithm and an explicit deterministic PRNG (`REQ-036` / `ADR-006`).
 */
declare function randn<TArgs extends readonly [rng: Rng] | readonly [n: number, rng: Rng] | readonly [n: number, m: number | undefined, rng: Rng]>(...args: TArgs): TArgs extends readonly [Rng] ? number : Matrix;
/**
 * Draws a `Gamma(shape, 1)` deviate or an `n x m` matrix of deviates using Marsaglia-Tsang's
 * method and an explicit deterministic PRNG (`REQ-036` / `ADR-006` / `ADR-004`).
 * Falsy or `undefined` `shape` defaults to `1`.
 */
declare function randg<TArgs extends readonly [rng: Rng] | readonly [shape: number | undefined, rng: Rng] | readonly [shape: number | undefined, n: number, rng: Rng] | readonly [shape: number | undefined, n: number, m: number | undefined, rng: Rng]>(...args: TArgs): TArgs extends readonly [Rng] | readonly [number | undefined, Rng] ? number : Matrix;

/** Pure continuous normal distribution namespace contract. */
interface NormalDistribution {
    readonly pdf: (x: number, mean: number, std: number) => number;
    readonly cdf: (x: number, mean: number, std: number) => number;
    readonly sf: (x: number, mean: number, std: number) => number;
    readonly logpdf: (x: number, mean: number, std: number) => number;
    readonly inv: (p: number, mean: number, std: number) => number;
    readonly mean: (mean: number, std?: number) => number;
    readonly median: (mean: number, std?: number) => number;
    readonly mode: (mean: number, std?: number) => number;
    readonly sample: (mean: number, std: number, rng: Rng) => number;
    readonly variance: (mean: number, std: number) => number;
}
/** Pure continuous lognormal distribution namespace contract. */
interface LognormalDistribution {
    readonly pdf: (x: number, mu: number, sigma: number) => number;
    readonly cdf: (x: number, mu: number, sigma: number) => number;
    readonly sf: (x: number, mu: number, sigma: number) => number;
    readonly logpdf: (x: number, mu: number, sigma: number) => number;
    readonly inv: (p: number, mu: number, sigma: number) => number;
    readonly mean: (mu: number, sigma: number) => number;
    readonly median: (mu: number, sigma?: number) => number;
    readonly mode: (mu: number, sigma: number) => number;
    readonly sample: (mu: number, sigma: number, rng: Rng) => number;
    readonly variance: (mu: number, sigma: number) => number;
}
/** Pure continuous Cauchy distribution namespace contract. */
interface CauchyDistribution {
    readonly pdf: (x: number, local: number, scale: number) => number;
    readonly cdf: (x: number, local: number, scale: number) => number;
    readonly sf: (x: number, local: number, scale: number) => number;
    readonly logpdf: (x: number, local: number, scale: number) => number;
    readonly inv: (p: number, local: number, scale: number) => number;
    readonly median: (local: number, scale?: number) => number;
    readonly mode: (local: number, scale?: number) => number;
    readonly sample: (local: number, scale: number, rng: Rng) => number;
}
/**
 * Pure normal continuous distribution
 * (`pdf`, `cdf`, `sf`, `logpdf`, `inv`, `mean`, `median`, `mode`, `sample`, `variance`).
 */
declare const normal: NormalDistribution;
/**
 * Pure lognormal continuous distribution
 * (`pdf`, `cdf`, `sf`, `logpdf`, `inv`, `mean`, `median`, `mode`, `sample`, `variance`).
 */
declare const lognormal: LognormalDistribution;
/**
 * Pure Cauchy continuous distribution
 * (`pdf`, `cdf`, `sf`, `logpdf`, `inv`, `median`, `mode`, `sample`).
 */
declare const cauchy: CauchyDistribution;

/** Pure continuous Laplace distribution namespace contract. */
interface LaplaceDistribution {
    readonly pdf: (x: number, mu: number, b: number) => number;
    readonly cdf: (x: number, mu: number, b: number) => number;
    readonly sf: (x: number, mu: number, b: number) => number;
    readonly logpdf: (x: number, mu: number, b: number) => number;
    readonly inv: (p: number, mu: number, b: number) => number;
    readonly mean: (mu: number, b?: number) => number;
    readonly median: (mu: number, b?: number) => number;
    readonly mode: (mu: number, b?: number) => number;
    readonly sample: (mu: number, b: number, rng: Rng) => number;
    readonly variance: (mu: number, b: number) => number;
}
/** Pure continuous Student's t distribution namespace contract. */
interface StudenttDistribution {
    readonly pdf: (x: number, dof: number) => number;
    readonly cdf: (x: number, dof: number) => number;
    readonly sf: (x: number, dof: number) => number;
    readonly logpdf: (x: number, dof: number) => number;
    readonly inv: (p: number, dof: number) => number;
    readonly mean: (dof: number) => number | undefined;
    readonly median: (dof?: number) => number;
    readonly mode: (dof?: number) => number;
    readonly sample: (dof: number, rng: Rng) => number;
    readonly variance: (dof: number) => number | undefined;
}
/** Pure continuous noncentral t distribution namespace contract. */
interface NoncentraltDistribution {
    readonly pdf: (x: number, dof: number, ncp: number) => number;
    readonly cdf: (x: number, dof: number, ncp: number) => number;
    readonly sf: (x: number, dof: number, ncp: number) => number;
    readonly logpdf: (x: number, dof: number, ncp: number) => number;
    readonly inv: (p: number, dof: number, ncp: number) => number;
}
/**
 * Pure Laplace continuous distribution
 * (`pdf`, `cdf`, `sf`, `logpdf`, `inv`, `mean`, `median`, `mode`, `sample`, `variance`).
 */
declare const laplace: LaplaceDistribution;
/**
 * Pure Student's t continuous distribution
 * (`pdf`, `cdf`, `sf`, `logpdf`, `inv`, `mean`, `median`, `mode`, `sample`, `variance`).
 */
declare const studentt: StudenttDistribution;
/**
 * Pure noncentral t continuous distribution (`pdf`, `cdf`, `sf`, `logpdf`, `inv`).
 */
declare const noncentralt: NoncentraltDistribution;

/** Pure continuous skew-normal distribution namespace contract. */
interface SkewnormalDistribution {
    readonly pdf: (x: number, location: number, scale: number, alpha: number) => number;
    readonly cdf: (x: number, location: number, scale: number, alpha: number) => number;
    readonly sf: (x: number, location: number, scale: number, alpha: number) => number;
    readonly logpdf: (x: number, location: number, scale: number, alpha: number) => number;
    readonly inv: (p: number, location: number, scale: number, alpha: number) => number;
    readonly mean: (location: number, scale: number, alpha: number) => number;
    readonly median: (location: number, scale: number, alpha: number) => number;
    readonly mode: (location: number, scale: number, alpha: number) => number;
    readonly sample: (location: number, scale: number, alpha: number, rng: Rng) => number;
    readonly variance: (location: number, scale: number, alpha: number) => number;
}
/**
 * Pure skew-normal continuous distribution
 * (`pdf`, `cdf`, `sf`, `logpdf`, `inv`, `mean`, `median`, `mode`, `sample`, `variance`).
 */
declare const skewnormal: SkewnormalDistribution;

/** Pure continuous gamma distribution namespace contract. */
interface GammaDistribution {
    readonly pdf: (x: number, shape: number, scale: number) => number;
    readonly cdf: (x: number, shape: number, scale: number) => number;
    readonly sf: (x: number, shape: number, scale: number) => number;
    readonly logpdf: (x: number, shape: number, scale: number) => number;
    readonly inv: (p: number, shape: number, scale: number) => number;
    readonly mean: (shape: number, scale: number) => number;
    readonly mode: (shape: number, scale: number) => number | undefined;
    readonly sample: (shape: number, scale: number, rng: Rng) => number;
    readonly variance: (shape: number, scale: number) => number;
}
/** Pure continuous inverse-gamma distribution namespace contract. */
interface InvgammaDistribution {
    readonly pdf: (x: number, shape: number, scale: number) => number;
    readonly cdf: (x: number, shape: number, scale: number) => number;
    readonly sf: (x: number, shape: number, scale: number) => number;
    readonly logpdf: (x: number, shape: number, scale: number) => number;
    readonly inv: (p: number, shape: number, scale: number) => number;
    readonly mean: (shape: number, scale: number) => number | undefined;
    readonly mode: (shape: number, scale: number) => number;
    readonly sample: (shape: number, scale: number, rng: Rng) => number;
    readonly variance: (shape: number, scale: number) => number | undefined;
}
/** Pure continuous chi-square distribution namespace contract. */
interface ChisquareDistribution {
    readonly pdf: (x: number, dof: number) => number;
    readonly cdf: (x: number, dof: number) => number;
    readonly sf: (x: number, dof: number) => number;
    readonly logpdf: (x: number, dof: number) => number;
    readonly inv: (p: number, dof: number) => number;
    readonly mean: (dof: number) => number;
    readonly median: (dof: number) => number;
    readonly mode: (dof: number) => number;
    readonly sample: (dof: number, rng: Rng) => number;
    readonly variance: (dof: number) => number;
}
/** Pure gamma continuous distribution (`pdf`, `cdf`, `sf`, `logpdf`, `inv`, `mean`, `mode`, `sample`, `variance`). */
declare const gamma: GammaDistribution;
/**
 * Pure inverse-gamma continuous distribution
 * (`pdf`, `cdf`, `sf`, `logpdf`, `inv`, `mean`, `mode`, `sample`, `variance`).
 */
declare const invgamma: InvgammaDistribution;
/**
 * Pure chi-square continuous distribution
 * (`pdf`, `cdf`, `sf`, `logpdf`, `inv`, `mean`, `median`, `mode`, `sample`, `variance`).
 */
declare const chisquare: ChisquareDistribution;

/** Pure continuous exponential distribution namespace contract. */
interface ExponentialDistribution {
    readonly pdf: (x: number, rate: number) => number;
    readonly cdf: (x: number, rate: number) => number;
    readonly sf: (x: number, rate: number) => number;
    readonly logpdf: (x: number, rate: number) => number;
    readonly inv: (p: number, rate: number) => number;
    readonly mean: (rate: number) => number;
    readonly median: (rate: number) => number;
    readonly mode: (rate?: number) => number;
    readonly sample: (rate: number, rng: Rng) => number;
    readonly variance: (rate: number) => number;
}
/** Pure continuous Weibull distribution namespace contract (scale-first parameter order). */
interface WeibullDistribution {
    readonly pdf: (x: number, scale: number, shape: number) => number;
    readonly cdf: (x: number, scale: number, shape: number) => number;
    readonly sf: (x: number, scale: number, shape: number) => number;
    readonly logpdf: (x: number, scale: number, shape: number) => number;
    readonly inv: (p: number, scale: number, shape: number) => number;
    readonly mean: (scale: number, shape: number) => number;
    readonly median: (scale: number, shape: number) => number;
    readonly mode: (scale: number, shape: number) => number;
    readonly sample: (scale: number, shape: number, rng: Rng) => number;
    readonly variance: (scale: number, shape: number) => number;
}
/** Pure continuous central F distribution namespace contract. */
interface CentralFDistribution {
    readonly pdf: (x: number, df1: number, df2: number) => number;
    readonly cdf: (x: number, df1: number, df2: number) => number;
    readonly sf: (x: number, df1: number, df2: number) => number;
    readonly logpdf: (x: number, df1: number, df2: number) => number;
    readonly inv: (p: number, df1: number, df2: number) => number;
    readonly mean: (df1: number, df2: number) => number | undefined;
    readonly mode: (df1: number, df2: number) => number | undefined;
    readonly sample: (df1: number, df2: number, rng: Rng) => number;
    readonly variance: (df1: number, df2: number) => number | undefined;
}
/**
 * Pure exponential continuous distribution
 * (`pdf`, `cdf`, `sf`, `logpdf`, `inv`, `mean`, `median`, `mode`, `sample`, `variance`).
 */
declare const exponential: ExponentialDistribution;
/**
 * Pure Weibull continuous distribution (scale-first `(scale, shape)`)
 * (`pdf`, `cdf`, `sf`, `logpdf`, `inv`, `mean`, `median`, `mode`, `sample`, `variance`).
 */
declare const weibull: WeibullDistribution;
/**
 * Pure central F continuous distribution
 * (`pdf`, `cdf`, `sf`, `logpdf`, `inv`, `mean`, `mode`, `sample`, `variance`).
 */
declare const centralF: CentralFDistribution;

/** Pure continuous non-central F distribution namespace contract. */
interface NoncentralFDistribution {
    readonly pdf: (x: number, df1: number, df2: number, ncp: number) => number;
    readonly cdf: (x: number, df1: number, df2: number, ncp: number) => number;
    readonly sf: (x: number, df1: number, df2: number, ncp: number) => number;
    readonly logpdf: (x: number, df1: number, df2: number, ncp: number) => number;
    readonly inv: (p: number, df1: number, df2: number, ncp: number) => number;
    readonly mean: (df1: number, df2: number, ncp: number) => number | undefined;
    readonly sample: (df1: number, df2: number, ncp: number, rng: Rng) => number;
    readonly variance: (df1: number, df2: number, ncp: number) => number | undefined;
}
/**
 * Pure non-central F continuous distribution
 * (`pdf`, `cdf`, `sf`, `logpdf`, `inv`, `mean`, `sample`, `variance`).
 */
declare const noncentralF: NoncentralFDistribution;

/** Pure-core static namespace interface for the Beta distribution. */
interface BetaDistribution {
    readonly pdf: (x: number, alpha: number, beta: number) => number;
    readonly cdf: (x: number, alpha: number, beta: number) => number;
    readonly sf: (x: number, alpha: number, beta: number) => number;
    readonly logpdf: (x: number, alpha: number, beta: number) => number;
    readonly inv: (p: number, alpha: number, beta: number) => number;
    readonly mean: (alpha: number, beta: number) => number;
    readonly median: (alpha: number, beta: number) => number;
    readonly mode: (alpha: number, beta: number) => number;
    readonly sample: (alpha: number, beta: number, rng: Rng) => number;
    readonly variance: (alpha: number, beta: number) => number;
}
/** Pure-core static namespace interface for the Kumaraswamy distribution. */
interface KumaraswamyDistribution {
    readonly pdf: (x: number, alpha: number, beta: number) => number;
    readonly cdf: (x: number, alpha: number, beta: number) => number;
    readonly sf: (x: number, alpha: number, beta: number) => number;
    readonly logpdf: (x: number, alpha: number, beta: number) => number;
    readonly inv: (p: number, alpha: number, beta: number) => number;
    readonly mean: (alpha: number, beta: number) => number;
    readonly median: (alpha: number, beta: number) => number;
    readonly mode: (alpha: number, beta: number) => number | undefined;
    readonly variance: (alpha: number, beta: number) => number;
}
/** Pure-core static namespace interface for the Pareto (Type I) distribution. */
interface ParetoDistribution {
    readonly pdf: (x: number, scale: number, shape: number) => number;
    readonly cdf: (x: number, scale: number, shape: number) => number;
    readonly sf: (x: number, scale: number, shape: number) => number;
    readonly logpdf: (x: number, scale: number, shape: number) => number;
    readonly inv: (p: number, scale: number, shape: number) => number;
    readonly mean: (scale: number, shape: number) => number | undefined;
    readonly median: (scale: number, shape: number) => number;
    readonly mode: (scale: number, shape?: number) => number;
    readonly variance: (scale: number, shape: number) => number | undefined;
}
/** Pure-core Beta distribution namespace. */
declare const beta: BetaDistribution;
/** Pure-core Kumaraswamy distribution namespace. */
declare const kumaraswamy: KumaraswamyDistribution;
/** Pure-core Pareto (Type I) distribution namespace. */
declare const pareto: ParetoDistribution;

/** Pure-core static namespace interface for the continuous Uniform distribution. */
interface UniformDistribution {
    readonly pdf: (x: number, a: number, b: number) => number;
    readonly cdf: (x: number, a: number, b: number) => number;
    readonly sf: (x: number, a: number, b: number) => number;
    readonly logpdf: (x: number, a: number, b: number) => number;
    readonly inv: (p: number, a: number, b: number) => number;
    readonly mean: (a: number, b: number) => number;
    readonly median: (a: number, b: number) => number;
    readonly mode: (a: number, b: number) => number;
    readonly sample: (a: number, b: number, rng: Rng) => number;
    readonly variance: (a: number, b: number) => number;
}
/** Pure-core static namespace interface for the Triangular distribution. */
interface TriangularDistribution {
    readonly pdf: (x: number, a: number, b: number, c: number) => number;
    readonly cdf: (x: number, a: number, b: number, c: number) => number;
    readonly sf: (x: number, a: number, b: number, c: number) => number;
    readonly logpdf: (x: number, a: number, b: number, c: number) => number;
    readonly inv: (p: number, a: number, b: number, c: number) => number;
    readonly mean: (a: number, b: number, c: number) => number;
    readonly median: (a: number, b: number, c: number) => number;
    readonly mode: (a: number, b: number, c: number) => number;
    readonly sample: (a: number, b: number, c: number, rng: Rng) => number;
    readonly variance: (a: number, b: number, c: number) => number;
}
/** Pure-core static namespace interface for the Arcsine distribution. */
interface ArcsineDistribution {
    readonly pdf: (x: number, a: number, b: number) => number;
    readonly cdf: (x: number, a: number, b: number) => number;
    readonly sf: (x: number, a: number, b: number) => number;
    readonly logpdf: (x: number, a: number, b: number) => number;
    readonly inv: (p: number, a: number, b: number) => number;
    readonly mean: (a: number, b: number) => number;
    readonly median: (a: number, b: number) => number;
    readonly mode: (a?: number, b?: number) => undefined;
    readonly sample: (a: number, b: number, rng: Rng) => number;
    readonly variance: (a: number, b: number) => number;
}
/** Pure-core continuous Uniform distribution namespace. */
declare const uniform: UniformDistribution;
/** Pure-core Triangular distribution namespace. */
declare const triangular: TriangularDistribution;
/** Pure-core Arcsine distribution namespace. */
declare const arcsine: ArcsineDistribution;

/** Pure-core static namespace interface for the Tukey studentized range distribution. */
interface TukeyDistribution {
    readonly cdf: (q: number, nmeans: number, df: number) => number;
    readonly sf: (q: number, nmeans: number, df: number) => number;
    readonly inv: (p: number, nmeans: number, df: number) => number;
}
/** Pure-core Tukey studentized range distribution namespace. */
declare const tukey: TukeyDistribution;

/** Pure discrete binomial distribution namespace contract. */
interface BinomialDistribution {
    readonly pdf: (k: number, n: number, p: number) => number;
    readonly cdf: (x: number, n: number, p: number) => number;
    readonly sf: (x: number, n: number, p: number) => number;
    readonly logpdf: (k: number, n: number, p: number) => number;
    readonly inv: (p: number, n: number, prob: number) => number;
}
/** Pure discrete negative binomial distribution namespace contract. */
interface NegbinDistribution {
    readonly pdf: (k: number, r: number, p: number) => number | false;
    readonly cdf: (x: number, r: number, p: number) => number;
    readonly sf: (x: number, r: number, p: number) => number;
    readonly logpdf: (k: number, r: number, p: number) => number;
}
/** Pure discrete hypergeometric distribution namespace contract. */
interface HypgeomDistribution {
    readonly pdf: (k: number, N: number, m: number, n: number) => number | false;
    readonly cdf: (x: number, N: number, m: number, n: number) => number;
    readonly sf: (x: number, N: number, m: number, n: number) => number;
    readonly logpdf: (k: number, N: number, m: number, n: number) => number;
}
/** Pure binomial discrete distribution (`pdf`, `cdf`, `sf`, `logpdf`, `inv`). */
declare const binomial: BinomialDistribution;
/** Pure negative binomial discrete distribution (`pdf`, `cdf`, `sf`, `logpdf`). */
declare const negbin: NegbinDistribution;
/** Pure hypergeometric discrete distribution (`pdf`, `cdf`, `sf`, `logpdf`). */
declare const hypgeom: HypgeomDistribution;

/** Pure discrete Poisson distribution namespace contract. */
interface PoissonDistribution {
    readonly pdf: (k: number, l: number) => number;
    readonly cdf: (x: number, l: number) => number;
    readonly sf: (x: number, l: number) => number;
    readonly logpdf: (k: number, l: number) => number;
    readonly mean: (l: number) => number;
    readonly variance: (l: number) => number;
    readonly sampleSmall: (l: number, rng: Rng) => number;
    readonly sampleLarge: (l: number, rng: Rng) => number;
    readonly sample: (l: number, rng: Rng) => number;
}
/**
 * Pure Poisson discrete distribution
 * (`pdf`, `cdf`, `sf`, `logpdf`, `mean`, `variance`, `sampleSmall`, `sampleLarge`, `sample`).
 */
declare const poisson: PoissonDistribution;

/**
 * Adds a scalar or element-wise vector/matrix operand to `arr` without mutating inputs.
 * Missing or shape-mismatched indices in `arg` yield `NaN` rather than throwing.
 */
declare function add(arr: ReadonlyNumericData, arg: number | ReadonlyNumericData): NumericData;
/**
 * Subtracts a scalar or element-wise vector/matrix operand from `arr` without mutating inputs
 * (REQ-023 / AC-02). Preserves `NaN` for `NaN` operands, `Infinity - Infinity`, and missing or
 * shape-mismatched entries without 1.x's `|| 0` coercion.
 */
declare function subtract(arr: ReadonlyNumericData, arg: number | ReadonlyNumericData): NumericData;
/**
 * Divides `arr` element-wise by a scalar, or right-divides by a square matrix via
 * `multiply(arr, inv(arg))` (returning a scalar `number` for `1x1 / 1x1`) without mutating inputs.
 */
declare function divide(arr: ReadonlyNumericData, arg: number | ReadonlyNumericData): number | NumericData;
/**
 * Multiplies scalars, scalar-by-array/matrix pairs, or matrices via standard matrix product
 * without mutating inputs. Returns a scalar `number` for scalar-by-scalar and `1xN * Nx1`
 * products, and `Matrix` for all other matrix products.
 */
declare function multiply(arr: number | ReadonlyNumericData, arg: number | ReadonlyNumericData): number | NumericData;
/**
 * Computes the outer product matrix `a[i] * b[j]` of dimensions `a.length x b.length`
 * without mutating either input vector.
 */
declare function outer(a: ReadonlyVector, b: ReadonlyVector): Matrix;
/**
 * Computes the dot product of 1D vectors, 1-row matrices, column vectors (`n x 1`, `n !== 1`),
 * or row-wise dot products of multi-row matrices without mutating inputs.
 */
declare function dot(arr: ReadonlyNumericData, arg: ReadonlyNumericData): number | Vector;
/**
 * Raises every element of `arr` to the scalar power `arg` without mutating `arr`.
 */
declare function pow(arr: ReadonlyNumericData, arg: number): NumericData;
/**
 * Computes `Math.exp(value)` element-wise across `arr` without mutating `arr`.
 */
declare function exp(arr: ReadonlyNumericData): NumericData;
/**
 * Computes the natural logarithm `Math.log(value)` element-wise across `arr` without mutating `arr`.
 */
declare function log(arr: ReadonlyNumericData): NumericData;
/**
 * Computes `Math.abs(value)` element-wise across `arr` without mutating `arr`.
 */
declare function abs(arr: ReadonlyNumericData): NumericData;
/**
 * Computes the `p`-norm of a vector (or the first row of a 2D matrix), defaulting `p = 2`
 * when `p` is omitted or `NaN`.
 */
declare function norm(arr: ReadonlyNumericData, p?: number): number;
/**
 * Computes the angle in radians between two vectors (or the first rows of 2D matrices),
 * clamping finite floating-point cosine round-off overshoot to `[-1, 1]` while preserving `NaN`
 * for zero-norm, non-finite, or `NaN` inputs.
 */
declare function angle(arr: ReadonlyNumericData, arg: ReadonlyNumericData): number;

/**
 * Horizontally concatenates matrices `a` and `b` (`[a | b]`) without mutating either input.
 */
declare function aug(a: ReadonlyMatrix, b: ReadonlyMatrix): Matrix;
/**
 * Performs Gauss-Jordan elimination with `Math.abs` partial pivoting on the augmented matrix
 * `[a | b]`, reducing it to `[I | X]` without mutating either input.
 */
declare function gauss_jordan(a: ReadonlyMatrix, b: ReadonlyMatrix): Matrix;
/**
 * Computes the inverse of a square matrix via `gauss_jordan(a, identity(rows, cols))`
 * without mutating the input.
 */
declare function inv(a: ReadonlyMatrix): Matrix;
/**
 * Computes the determinant of a square matrix in O(n^3) time via Gaussian elimination
 * with `Math.abs` partial pivoting (REQ-021 / AC-02), normalizing `-0` to `0` without
 * mutating the input.
 */
declare function det(a: ReadonlyMatrix): number;
/**
 * Solves `a * x = b` via Gaussian elimination with absolute-value partial pivoting
 * (REQ-022 / AC-02) and back-substitution without mutating inputs.
 */
declare function gauss_elimination(a: ReadonlyMatrix, b: ReadonlyMatrix): Vector;

/**
 * Solves an upper-triangular linear system `A * x = b` via back-substitution.
 * Accepts either a 1D vector `b` (returns `Vector`) or an `n x 1` column matrix `b`
 * (returns `Matrix`), without mutating inputs.
 */
declare function triaUpSolve<TB extends ReadonlyVector | ReadonlyMatrix>(A: ReadonlyMatrix, b: TB): TB extends ReadonlyVector ? Vector : Matrix;
/**
 * Solves a lower-triangular linear system `A * x = b` via forward-substitution.
 * Accepts either a 1D vector `b` (returns `Vector`) or an `n x 1` column matrix `b`
 * (returns `Matrix`), without mutating inputs.
 */
declare function triaLowSolve<TB extends ReadonlyVector | ReadonlyMatrix>(A: ReadonlyMatrix, b: TB): TB extends ReadonlyVector ? Vector : Matrix;
/**
 * Computes the Doolittle LU factorization `A = L * U` with unit lower-triangular `L`
 * and upper-triangular `U`, preserving 1.x behavior without mutating `A`.
 */
declare function lu(A: ReadonlyMatrix): [Matrix, Matrix];
/**
 * Computes the lower-triangular Cholesky factor `T` satisfying `T * T^T = A`
 * for a symmetric positive-definite matrix `A`, without mutating `A`.
 */
declare function cholesky(A: ReadonlyMatrix): Matrix;

/**
 * Computes the thin Modified Gram-Schmidt QR factorization `[Q, R]` of an `n x p` (`n >= p`)
 * matrix (`Q` is `n x p` with orthonormal columns, `R` is `p x p` upper triangular, `Q * R = A`)
 * without mutating `A`.
 */
declare function QR(A: ReadonlyMatrix): [Matrix, Matrix];
/**
 * Reduces a real symmetric matrix to symmetric tridiagonal form via orthogonal Householder
 * similarity transformations `P * A * P` (`HOUSEHOLDER-TRIDIAG-001`), preserving symmetry
 * and trace without mutating the input.
 */
declare function householder(a: ReadonlyMatrix): Matrix;
/**
 * Solves the linear least-squares problem `min ||A * x - b||_2` via thin QR factorization
 * (`R * x = Q^T * b`) without importing `arithmetic.ts` or mutating inputs.
 * Accepts either a 1D vector `b` (returns `Vector`) or an `n x 1` column matrix `b`
 * (returns `Matrix`), including 1-regressor (`m x 1`) design matrices.
 */
declare function lstsq<TB extends ReadonlyVector | ReadonlyMatrix>(A: ReadonlyMatrix, b: TB): TB extends ReadonlyVector ? Vector : Matrix;

/**
 * Solves `a * x = b` iteratively using the Gauss-Jacobi splitting `A = L + D + U`
 * until the full Euclidean step norm `||x_{k+1} - x_k||_2 <= r` (capped at 100,000
 * iterations) without mutating inputs.
 */
declare function gauss_jacobi(a: ReadonlyMatrix, b: ReadonlyMatrix, x: ReadonlyMatrix, r: number): Matrix;
/**
 * Solves `a * x = b` iteratively using the Gauss-Seidel splitting `A = L + D + U`
 * until the full Euclidean step norm `||x_{k+1} - x_k||_2 <= r` (capped at 100,000
 * iterations) without mutating inputs.
 */
declare function gauss_seidel(a: ReadonlyMatrix, b: ReadonlyMatrix, x: ReadonlyMatrix, r: number): Matrix;
/**
 * Solves `a * x = b` iteratively using Successive Over-Relaxation (SOR) with relaxation
 * factor `w` until the full Euclidean step norm `||x_{k+1} - x_k||_2 <= r` (capped at
 * 100,000 iterations) without mutating inputs.
 */
declare function SOR(a: ReadonlyMatrix, b: ReadonlyMatrix, x: ReadonlyMatrix, r: number, w: number): Matrix;
/**
 * Computes `[eigenvectors, eigenvalues]` of a real symmetric matrix `a` via orthogonal
 * Jacobi Givens rotations until all off-diagonal entries satisfy `|a[i][j]| <= 1e-12`
 * (capped at `100 * n * n` rotations) without mutating `a`.
 */
declare function jacobi(a: ReadonlyMatrix): [Matrix, Vector];
/**
 * Performs Principal Component Analysis on an `m x n` (`m` features by `n` observations)
 * matrix `X`, returning `[copy(X), D, Vt, Y]` with eigenvalues `D` sorted descending,
 * orthonormal component rows `Vt`, and projected scores `Y = Vt * B` without mutating `X`.
 */
declare function PCA(X: ReadonlyMatrix): [Matrix, Vector, Matrix, Matrix];

/**
 * Fits an Ordinary Least Squares (OLS) linear regression model of `endog` on design matrix `exog`
 * without mutating inputs. The caller must include any desired intercept column in `exog`.
 */
declare function ols(endog: ReadonlyVector, exog: ReadonlyMatrix): OlsResult;

/**
 * Prepends a leading intercept `1` to each variadic observation (scalar or vector row),
 * returning an `n x (1 + k)` plain 2D design matrix without mutating inputs.
 */
declare function buildxmatrix(...rows: readonly (number | ReadonlyVector)[]): Matrix;
/**
 * Prepends a leading intercept `1` to each observation in an array of scalar or vector rows,
 * returning an `n x (1 + k)` plain 2D design matrix without mutating inputs.
 */
declare function builddxmatrix(rows: readonly (number | ReadonlyVector)[]): Matrix;
/**
 * Prepends a leading intercept `1` to each row of an existing 2D matrix without mutating the input.
 */
declare function buildjxmatrix(mat: ReadonlyMatrix): Matrix;
/**
 * Converts a 1D response vector into an `n x 1` column matrix (always 2D, even when `n === 1`).
 */
declare function buildymatrix(array: ReadonlyVector): Matrix;
/**
 * Converts a 1D response vector to an `n x 1` column matrix, or transposes a 2D matrix to
 * `cols x rows`, always returning a 2D `Matrix` without unwrapping single-row results.
 */
declare function buildjymatrix(mat: ReadonlyNumericData): Matrix;
/**
 * Computes the 2D matrix product `A * B` directly on plain matrices without inner-loop
 * re-allocations (REQ-030), returning `undefined` when operands are empty or shape-incompatible.
 */
declare function matrixmult(A: ReadonlyMatrix, B: ReadonlyMatrix): Matrix | undefined;
/**
 * Subtracts equal-shape matrices element-wise (`A[i][j] - B[i][j]`), returning a fresh `Matrix`.
 */
declare function matrixsubtract(A: ReadonlyMatrix, B: ReadonlyMatrix): Matrix;
/**
 * Computes the Gram matrix `X^T * X` using a 2D-preserving transpose (safe for 1-column `X`).
 */
declare function xtranspx(X: ReadonlyMatrix): Matrix;
/**
 * Computes the inverse Gram matrix `(X^T * X)^(-1)`.
 */
declare function xtranspxinv(X: ReadonlyMatrix): Matrix;
/**
 * Computes OLS regression coefficients `(X^T * X)^(-1) * X^T * Y` as a `p x 1` matrix.
 */
declare function regress(X: ReadonlyMatrix, Y: ReadonlyMatrix): Matrix;
/**
 * Computes fitted response values `X * beta` as an `n x 1` matrix.
 */
declare function jMatYBar(X: ReadonlyMatrix, beta: ReadonlyMatrix): Matrix;
/**
 * Computes residual values `Y - yBar` as an `n x 1` matrix.
 */
declare function residuals(Y: ReadonlyMatrix, yBar: ReadonlyMatrix): Matrix;
/**
 * Computes the regression (explained) sum of squares `sum((yBar_i - yAverage)^2)`,
 * accepting `n x 1` matrix or 1D vector `yBar` and scalar or 1-element `[mean]` `yAverage`.
 */
declare function ssr(yBar: ReadonlyMatrix | ReadonlyVector, yAverage: number | ReadonlyVector): number;
/**
 * Computes the residual (error) sum of squares `sum((Y_i - yBar_i)^2)`,
 * accepting `n x 1` matrix or 1D vector inputs for `Y` and `yBar`.
 */
declare function sse(Y: ReadonlyMatrix | ReadonlyVector, yBar: ReadonlyMatrix | ReadonlyVector): number;
/**
 * Computes the total sum of squares `sum((Y_i - yAverage)^2)`,
 * accepting `n x 1` matrix or 1D vector `Y` and scalar or 1-element `[mean]` `yAverage`.
 */
declare function sst(Y: ReadonlyMatrix | ReadonlyVector, yAverage: number | ReadonlyVector): number;
/**
 * Fits OLS regression on design matrix `X` (`n x p`) and response column `Y` (`n x 1`),
 * returning fitted values, ANOVA table, coefficients, and per-coefficient t-test statistics
 * using residual degrees of freedom `df = n - p` (REQ-030 / AC-05).
 */
declare function regresst(X: ReadonlyMatrix, Y: ReadonlyMatrix, sides?: number): RegressTResult<Matrix>;

export { JSTAT_V2_VERSION, PCA, QR, SOR, abs, add, alter, angle, anovafscore, anovaftest, antidiag, arange, arcsine, aug, beta, betacf, betafn, betaln, binomial, builddxmatrix, buildjxmatrix, buildjymatrix, buildxmatrix, buildymatrix, calcRdx, cauchy, centralF, chisquare, cholesky, clear, coeffvar, col, cola, cols, combination, combinationln, copy, corrcoeff, covariance, create, cubic_spline, cumprod, cumreduce, cumsum, jStat as default, det, deviation, diag, diagonal, diff, dimensions, divide, dot, erf, erfc, erfcinv, exp, exponential, factorial, factorialln, ftest, gamma, gammafn, gammaln, gammap, gammapinv, gauss_elimination, gauss_jacobi, gauss_jordan, gauss_quadrature, gauss_seidel, geomean, hermite, histogram, householder, hypgeom, ibeta, ibetainv, identity, inv, invgamma, isArray, isFunction, isNumber, jMatYBar, jStat, jacobi, kumaraswamy, kurtosis, lagrange, laplace, log, loggam, lognormal, lowRegGamma, lstsq, lu, map, matrixmult, matrixsubtract, max, mean, meandev, meansqerr, meddev, median, min, mode, multiply, negbin, noncentralF, noncentralt, norm, normal, normalci, ols, oneSidedDifferenceOfProportions, ones, optimize, outer, pareto, percentile, percentileOfScore, permutation, poisson, pooledstdev, pooledvariance, pow, product, qscore, qtest, quantiles, quartiles, rand, randg, randn, range, rank, regress, regresst, residuals, richardson, romberg, row, rowa, rows, rungekutta, seq, significant, simpson, skewness, skewnormal, slice, sliceAssign, spearmancoeff, sse, ssr, sst, stanMoment, stdev, studentt, subtract, sum, sumrow, sumsqerr, sumsqrd, symmetric, tci, toVector, transpose, triaLowSolve, triaUpSolve, triangular, tscore, ttest, ttest2, tukey, tukeyhsd, twoSidedDifferenceOfProportions, uniform, unique, uppRegGamma, variance, weibull, welchDof, welchttest, xtranspx, xtranspxinv, zeros, zscore, ztest };
export type { ArcsineDistribution, ArcsineDistributionConstructor, ArcsineDistributionInstance, BaseJStatCallback, BetaDistribution, BetaDistributionConstructor, BetaDistributionInstance, BinomialDistribution, BinomialDistributionConstructor, BinomialDistributionInstance, CauchyDistribution, CauchyDistributionConstructor, CauchyDistributionInstance, CentralFDistribution, CentralFDistributionConstructor, CentralFDistributionInstance, ChisquareDistribution, ChisquareDistributionConstructor, ChisquareDistributionInstance, CreateCallback, CumreduceCallback, CumulativeVectorProtoMethod, Dimensions, DistributionInstance, ExponentialDistribution, ExponentialDistributionConstructor, ExponentialDistributionInstance, FlaggedScalarVectorProtoMethod, GammaDistribution, GammaDistributionConstructor, GammaDistributionInstance, HypgeomDistribution, HypgeomDistributionConstructor, HypgeomDistributionInstance, InvgammaDistribution, InvgammaDistributionConstructor, InvgammaDistributionInstance, JStatArcsineConstructor, JStatArcsineInstance, JStatBetaConstructor, JStatBetaInstance, JStatBinomialConstructor, JStatBinomialInstance, JStatCallback, JStatCauchyConstructor, JStatCauchyInstance, JStatCentralFConstructor, JStatCentralFInstance, JStatChisquareConstructor, JStatChisquareInstance, JStatConstructorSignature, JStatCorePrototype, JStatCoreStatics, JStatDistributionInstance, JStatDistributionPrototype, JStatDistributionStatics, JStatExponentialConstructor, JStatExponentialInstance, JStatExtendMethod, JStatGammaConstructor, JStatGammaInstance, JStatHypgeomConstructor, JStatHypgeomInstance, JStatHypothesisPrototype, JStatHypothesisStatics, JStatInitConstructor, JStatInstance, JStatInvgammaConstructor, JStatInvgammaInstance, JStatKumaraswamyConstructor, JStatKumaraswamyInstance, JStatLaplaceConstructor, JStatLaplaceInstance, JStatLinalgPrototype, JStatLinalgStatics, JStatLognormalConstructor, JStatLognormalInstance, JStatMatrixInput, JStatMatrixPrototype, JStatMatrixStatics, JStatModeValue, JStatModels, JStatNegbinConstructor, JStatNegbinInstance, JStatNoncentralFConstructor, JStatNoncentralFInstance, JStatNoncentraltConstructor, JStatNoncentraltInstance, JStatNormalConstructor, JStatNormalInstance, JStatNumericInput, JStatParetoConstructor, JStatParetoInstance, JStatPoissonConstructor, JStatPoissonInstance, JStatRandomHost, JStatRegressionStatics, JStatSkewnormalConstructor, JStatSkewnormalInstance, JStatSpecialPrototype, JStatSpecialStatics, JStatStatic, JStatStudenttConstructor, JStatStudenttInstance, JStatTriangularConstructor, JStatTriangularInstance, JStatTukeyConstructor, JStatTukeyInstance, JStatUniformConstructor, JStatUniformInstance, JStatUtils, JStatVectorPrototype, JStatVectorStatics, JStatWeibullConstructor, JStatWeibullInstance, KumaraswamyDistribution, KumaraswamyDistributionConstructor, KumaraswamyDistributionInstance, LaplaceDistribution, LaplaceDistributionConstructor, LaplaceDistributionInstance, LognormalDistribution, LognormalDistributionConstructor, LognormalDistributionInstance, MapCallback, Matrix, MatrixSliceSpec, NegbinDistribution, NegbinDistributionConstructor, NegbinDistributionInstance, NoncentralFDistribution, NoncentralFDistributionConstructor, NoncentralFDistributionInstance, NoncentraltDistribution, NoncentraltDistributionConstructor, NoncentraltDistributionInstance, NormalDistribution, NormalDistributionConstructor, NormalDistributionInstance, NumericData, OdeDerivative, OlsFTestResult, OlsResult, OlsTTestResult, OptimizeOptions, OptimizeResult, OptionalScalarVectorProtoMethod, Overwrite, ParetoDistribution, ParetoDistributionConstructor, ParetoDistributionInstance, PercentileOfScoreKind, PoissonDistribution, PoissonDistributionConstructor, PoissonDistributionInstance, QuartilesTuple, ReadonlyMatrix, ReadonlyNumericData, ReadonlyVector, RegressTResult, RegressionAnovaResult, Rng, RungeKuttaOptions, ScalarIntegrand, ScalarVectorProtoMethod, SeqCallback, SkewnormalDistribution, SkewnormalDistributionConstructor, SkewnormalDistributionInstance, SliceBounds, StudenttDistribution, StudenttDistributionConstructor, StudenttDistributionInstance, TriangularDistribution, TriangularDistributionConstructor, TriangularDistributionInstance, TukeyDistribution, TukeyDistributionConstructor, TukeyDistributionInstance, TukeyHsdPairResult, UniformDistribution, UniformDistributionConstructor, UniformDistributionInstance, Vector, VectorOutputProtoMethod, WeibullDistribution, WeibullDistributionConstructor, WeibullDistributionInstance };
