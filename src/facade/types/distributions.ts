import type { NumericData, ReadonlyNumericData } from '../../core/types.ts';

/**
 * Parameterized distribution instance contract matching all 10 prototype methods
 * (`pdf`, `logpdf`, `cdf`, `sf`, `inv`, `mean`, `median`, `mode`, `sample`, `variance`) plus stored parameters.
 */
export interface DistributionInstance<
  TInstance,
  TPdfReturn = number,
  TMeanReturn = number | undefined,
  TModeReturn = number | undefined,
  TVarianceReturn = number | undefined,
> {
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
export type ArcsineDistributionInstance<TInstance> = DistributionInstance<
  TInstance,
  number,
  number,
  undefined,
  number
>;
export type BetaDistributionInstance<TInstance> = DistributionInstance<
  TInstance,
  number,
  number,
  number,
  number
>;
export type BinomialDistributionInstance<TInstance> = DistributionInstance<TInstance>;
export type CauchyDistributionInstance<TInstance> = DistributionInstance<
  TInstance,
  number,
  number | undefined,
  number,
  number | undefined
>;
export type CentralFDistributionInstance<TInstance> = DistributionInstance<
  TInstance,
  number,
  number | undefined,
  number | undefined,
  number | undefined
>;
export type ChisquareDistributionInstance<TInstance> = DistributionInstance<
  TInstance,
  number,
  number,
  number,
  number
>;
export type ExponentialDistributionInstance<TInstance> = DistributionInstance<
  TInstance,
  number,
  number,
  number,
  number
>;
export type GammaDistributionInstance<TInstance> = DistributionInstance<
  TInstance,
  number,
  number,
  number | undefined,
  number
>;
export type HypgeomDistributionInstance<TInstance> = DistributionInstance<
  TInstance,
  number | false
>;
export type InvgammaDistributionInstance<TInstance> = DistributionInstance<
  TInstance,
  number,
  number | undefined,
  number,
  number | undefined
>;
export type KumaraswamyDistributionInstance<TInstance> = DistributionInstance<
  TInstance,
  number,
  number,
  number | undefined,
  number
>;
export type LaplaceDistributionInstance<TInstance> = DistributionInstance<
  TInstance,
  number,
  number,
  number,
  number
>;
export type LognormalDistributionInstance<TInstance> = DistributionInstance<
  TInstance,
  number,
  number,
  number,
  number
>;
export type NegbinDistributionInstance<TInstance> = DistributionInstance<TInstance, number | false>;
export type NoncentralFDistributionInstance<TInstance> = DistributionInstance<
  TInstance,
  number,
  number | undefined,
  number | undefined,
  number | undefined
>;
export type NoncentraltDistributionInstance<TInstance> = DistributionInstance<TInstance>;
export type NormalDistributionInstance<TInstance> = DistributionInstance<
  TInstance,
  number,
  number,
  number,
  number
>;
export type ParetoDistributionInstance<TInstance> = DistributionInstance<
  TInstance,
  number,
  number | undefined,
  number,
  number | undefined
>;
export type PoissonDistributionInstance<TInstance> = DistributionInstance<
  TInstance,
  number,
  number,
  number | undefined,
  number
>;
export type SkewnormalDistributionInstance<TInstance> = DistributionInstance<
  TInstance,
  number,
  number,
  number,
  number
>;
export type StudenttDistributionInstance<TInstance> = DistributionInstance<
  TInstance,
  number,
  number | undefined,
  number,
  number | undefined
>;
export type TriangularDistributionInstance<TInstance> = DistributionInstance<
  TInstance,
  number,
  number,
  number,
  number
>;
export type TukeyDistributionInstance<TInstance> = DistributionInstance<TInstance>;
export type UniformDistributionInstance<TInstance> = DistributionInstance<
  TInstance,
  number,
  number,
  number,
  number
>;
export type WeibullDistributionInstance<TInstance> = DistributionInstance<
  TInstance,
  number,
  number,
  number,
  number
>;

/** `jStat.arcsine` constructor and 10 static methods (`mode` returns `undefined` per `ADR-011`). */
export interface ArcsineDistributionConstructor<TInstance> {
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
export interface BetaDistributionConstructor<TInstance> {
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
export interface BinomialDistributionConstructor<TInstance> {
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
export interface CauchyDistributionConstructor<TInstance> {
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
export interface CentralFDistributionConstructor<TInstance> {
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
export interface ChisquareDistributionConstructor<TInstance> {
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
export interface ExponentialDistributionConstructor<TInstance> {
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
export interface GammaDistributionConstructor<TInstance> {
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
export interface HypgeomDistributionConstructor<TInstance> {
  (N: number, m: number, n: number): HypgeomDistributionInstance<TInstance>;
  new (N: number, m: number, n: number): HypgeomDistributionInstance<TInstance>;
  readonly prototype: HypgeomDistributionInstance<TInstance>;
  pdf(k: number, N: number, m: number, n: number): number | false;
  cdf(x: number, N: number, m: number, n: number): number;
  sf(x: number, N: number, m: number, n: number): number;
  logpdf(k: number, N: number, m: number, n: number): number;
}

/** `jStat.invgamma` constructor and 9 static methods. */
export interface InvgammaDistributionConstructor<TInstance> {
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
export interface KumaraswamyDistributionConstructor<TInstance> {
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
export interface LaplaceDistributionConstructor<TInstance> {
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
export interface LognormalDistributionConstructor<TInstance> {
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
export interface NegbinDistributionConstructor<TInstance> {
  (r: number, p: number): NegbinDistributionInstance<TInstance>;
  new (r: number, p: number): NegbinDistributionInstance<TInstance>;
  readonly prototype: NegbinDistributionInstance<TInstance>;
  pdf(k: number, r: number, p: number): number | false;
  cdf(x: number, r: number, p: number): number;
  sf(x: number, r: number, p: number): number;
  logpdf(k: number, r: number, p: number): number;
}

/** `jStat.noncentralF` constructor and 8 static methods (omits `median` and `mode`). */
export interface NoncentralFDistributionConstructor<TInstance> {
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
export interface NoncentraltDistributionConstructor<TInstance> {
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
export interface NormalDistributionConstructor<TInstance> {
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
export interface ParetoDistributionConstructor<TInstance> {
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
export interface PoissonDistributionConstructor<TInstance> {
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
export interface SkewnormalDistributionConstructor<TInstance> {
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
export interface StudenttDistributionConstructor<TInstance> {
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
export interface TriangularDistributionConstructor<TInstance> {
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
export interface TukeyDistributionConstructor<TInstance> {
  (nmeans: number, df: number): TukeyDistributionInstance<TInstance>;
  new (nmeans: number, df: number): TukeyDistributionInstance<TInstance>;
  readonly prototype: TukeyDistributionInstance<TInstance>;
  cdf(q: number, nmeans: number, df: number): number;
  sf(q: number, nmeans: number, df: number): number;
  inv(p: number, nmeans: number, df: number): number;
}

/** `jStat.uniform` constructor and 10 static methods. */
export interface UniformDistributionConstructor<TInstance> {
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
export interface WeibullDistributionConstructor<TInstance> {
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
export interface JStatDistributionStatics<TInstance> {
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
export interface JStatDistributionPrototype<TInstance> {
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
  skewnormal(
    location: number,
    scale: number,
    alpha: number
  ): SkewnormalDistributionInstance<TInstance>;
  studentt(dof: number): StudenttDistributionInstance<TInstance>;
  triangular(a: number, b: number, c: number): TriangularDistributionInstance<TInstance>;
  tukey(nmeans: number, df: number): TukeyDistributionInstance<TInstance>;
  uniform(a: number, b: number): UniformDistributionInstance<TInstance>;
  weibull(scale: number, shape: number): WeibullDistributionInstance<TInstance>;
}
