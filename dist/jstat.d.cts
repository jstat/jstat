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

/** Pairwise comparison result `[[groupIndexA, groupIndexB], pValue]` from `tukeyhsd()`. */
type TukeyHsdPairResult = [[number, number], number];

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

/** Complete `jStat` instance contract (exact 106 v2 prototype keys + numeric row index signature). */
interface JStatInstance extends JStatCorePrototype<JStatInstance>, JStatMatrixPrototype<JStatInstance>, JStatSpecialPrototype<JStatInstance>, JStatVectorPrototype<JStatInstance>, JStatDistributionPrototype<JStatInstance>, JStatLinalgPrototype<JStatInstance>, JStatHypothesisPrototype {
    [index: number]: Vector;
}
/** Complete callable & constructable `jStat` facade contract (exact 188 static keys). */
interface JStatStatic extends JStatConstructorSignature<JStatInstance>, JStatCoreStatics<JStatInstance, JStatStatic, JStatInstance>, JStatMatrixStatics<JStatInstance>, JStatSpecialStatics, JStatVectorStatics, JStatDistributionStatics<JStatInstance>, JStatLinalgStatics<JStatInstance>, JStatHypothesisStatics, JStatRegressionStatics<JStatInstance> {
    models: JStatModels;
}

declare const jStat: JStatStatic;

export = jStat;
