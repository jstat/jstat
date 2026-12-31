import jStat, {
  JSTAT_V2_VERSION,
  binomial,
  chisquare,
  gammafn,
  jStat as namedJStat,
  mean,
  noncentralt,
  normal,
  ols,
  rand,
  randg,
  randn,
  rungekutta,
  stdev,
  tukey,
  uppRegGamma,
  type JStatInstance,
  type JStatStatic,
  type Matrix,
  type NormalDistribution,
  type OlsResult,
  type Rng,
  type RungeKuttaOptions,
  type Vector,
} from 'jstat';
import type * as DistDts from '../../dist/jstat.d.mts';
import type * as DistLegacyDts from '../../dist/jstat.d.ts';
import type * as PkgSelf from 'jstat';
import type * as SrcEntry from '../../src/index.ts';
import { expectAssignable, expectType, type Exact } from './helpers.ts';

type ParitySymbol =
  | 'default'
  | 'jStat'
  | 'JSTAT_V2_VERSION'
  | 'mean'
  | 'stdev'
  | 'gammafn'
  | 'ols'
  | 'rungekutta'
  | 'rand'
  | 'randn'
  | 'randg'
  | 'uppRegGamma'
  | 'arcsine'
  | 'beta'
  | 'binomial'
  | 'cauchy'
  | 'centralF'
  | 'chisquare'
  | 'exponential'
  | 'gamma'
  | 'hypgeom'
  | 'invgamma'
  | 'kumaraswamy'
  | 'laplace'
  | 'lognormal'
  | 'negbin'
  | 'noncentralt'
  | 'normal'
  | 'pareto'
  | 'poisson'
  | 'studentt'
  | 'triangular'
  | 'tukey'
  | 'uniform'
  | 'weibull';

type AllFourExact<K extends ParitySymbol> = [
  Exact<(typeof PkgSelf)[K], (typeof DistDts)[K]>,
  Exact<(typeof DistLegacyDts)[K], (typeof DistDts)[K]>,
  Exact<(typeof DistDts)[K], (typeof SrcEntry)[K]>,
] extends [true, true, true]
  ? true
  : false;

export function verifyDistDeclarationParity(): void {
  // Confirm package self-reference `'jstat'` resolves identically to dist/jstat.d.mts,
  // dist/jstat.d.ts, and src/index.ts across all 185 exported value keys.
  expectType<Exact<keyof typeof PkgSelf, keyof typeof DistDts>>(true);
  expectType<Exact<keyof typeof DistDts, keyof typeof DistLegacyDts>>(true);
  expectType<Exact<keyof typeof DistDts, keyof typeof SrcEntry>>(true);

  expectType<Exact<typeof PkgSelf.JSTAT_V2_VERSION, '2.0.0'>>(true);

  // Assert exact 4-way signature equality across PkgSelf, DistDts, DistLegacyDts, and SrcEntry.
  expectType<AllFourExact<'default'>>(true);
  expectType<AllFourExact<'jStat'>>(true);
  expectType<AllFourExact<'JSTAT_V2_VERSION'>>(true);
  expectType<AllFourExact<'mean'>>(true);
  expectType<AllFourExact<'stdev'>>(true);
  expectType<AllFourExact<'gammafn'>>(true);
  expectType<AllFourExact<'ols'>>(true);
  expectType<AllFourExact<'rungekutta'>>(true);
  expectType<AllFourExact<'rand'>>(true);
  expectType<AllFourExact<'randn'>>(true);
  expectType<AllFourExact<'randg'>>(true);
  expectType<AllFourExact<'uppRegGamma'>>(true);
  expectType<AllFourExact<'arcsine'>>(true);
  expectType<AllFourExact<'beta'>>(true);
  expectType<AllFourExact<'binomial'>>(true);
  expectType<AllFourExact<'cauchy'>>(true);
  expectType<AllFourExact<'centralF'>>(true);
  expectType<AllFourExact<'chisquare'>>(true);
  expectType<AllFourExact<'exponential'>>(true);
  expectType<AllFourExact<'gamma'>>(true);
  expectType<AllFourExact<'hypgeom'>>(true);
  expectType<AllFourExact<'invgamma'>>(true);
  expectType<AllFourExact<'kumaraswamy'>>(true);
  expectType<AllFourExact<'laplace'>>(true);
  expectType<AllFourExact<'lognormal'>>(true);
  expectType<AllFourExact<'negbin'>>(true);
  expectType<AllFourExact<'noncentralt'>>(true);
  expectType<AllFourExact<'normal'>>(true);
  expectType<AllFourExact<'pareto'>>(true);
  expectType<AllFourExact<'poisson'>>(true);
  expectType<AllFourExact<'studentt'>>(true);
  expectType<AllFourExact<'triangular'>>(true);
  expectType<AllFourExact<'tukey'>>(true);
  expectType<AllFourExact<'uniform'>>(true);
  expectType<AllFourExact<'weibull'>>(true);
}

export function verifyDistFacadeAndCoreUsage(): void {
  expectType<Exact<typeof jStat, JStatStatic>>(true, jStat);
  expectType<Exact<typeof namedJStat, JStatStatic>>(true, namedJStat);
  expectType<Exact<typeof jStat.jStat, JStatStatic>>(true, jStat.jStat);
  expectType<Exact<typeof JSTAT_V2_VERSION, '2.0.0'>>(true, JSTAT_V2_VERSION);

  const vecInst: JStatInstance = jStat([1, 2, 3]);
  const matInst: JStatInstance = new jStat([
    [1, 2],
    [3, 4],
  ]);
  const seqInst: JStatInstance = jStat(0, 10, 5);
  const cloned: JStatInstance = jStat(vecInst);
  const empty: JStatInstance = new jStat();

  expectAssignable<JStatInstance>(seqInst);
  expectAssignable<JStatInstance>(cloned);
  expectAssignable<JStatInstance>(empty);

  const facadeMean = vecInst.mean();
  const facadeAnova = matInst.anovaftest();
  const facadeCdf = jStat.normal(0, 1).cdf(0);
  const facadeSf = jStat.chisquare(4).sf(161.1336015828745);
  const facadeStaticSf = jStat.chisquare.sf(161.1336015828745, 4);
  const facadeLogpdf = jStat.normal(0, 1).logpdf(100);
  const facadeStaticLogpdf = jStat.normal.logpdf(100, 0, 1);
  const facadeBoundSf = vecInst.normal(0, 1).sf();
  const facadeBoundLogpdf = vecInst.normal(0, 1).logpdf();
  const facadeBinomInv = jStat.binomial.inv(0.016462853, 200, 0.3);
  const facadeBinomInstInv = jStat.binomial(200, 0.3).inv(0.016462853);
  const facadeNctInv = jStat.noncentralt.inv(0.5, 10, 2);
  const facadeNctInstInv = jStat.noncentralt(10, 2).inv(0.5);
  const facadeTukeySf = jStat.tukey.sf(3, 2, 100);
  const facadeTukeyInstSf = jStat.tukey(2, 100).sf(3);
  const facadeUppRegGamma = jStat.uppRegGamma(2, 1);
  const facadeRk = jStat.rungekutta((t, u) => -2 * t * u, 0.0625, 0.9375, 0, 1, 4);
  const facadeOls = jStat.models.ols(
    [1, 3, 5],
    [
      [1, 0],
      [1, 1],
      [1, 2],
    ]
  );
  const chained = matInst.mean(true, function (res) {
    expectType<Exact<typeof this, JStatInstance>>(true, this);
    expectType<Exact<typeof res, number>>(true, res);
  });

  jStat.setRandom(() => 0.25);

  expectType<Exact<typeof facadeMean, number | Vector>>(true, facadeMean);
  expectType<Exact<typeof facadeAnova, number>>(true, facadeAnova);
  expectType<Exact<typeof facadeCdf, number>>(true, facadeCdf);
  expectType<Exact<typeof facadeSf, number>>(true, facadeSf);
  expectType<Exact<typeof facadeStaticSf, number>>(true, facadeStaticSf);
  expectType<Exact<typeof facadeLogpdf, number>>(true, facadeLogpdf);
  expectType<Exact<typeof facadeStaticLogpdf, number>>(true, facadeStaticLogpdf);
  expectType<Exact<typeof facadeBoundSf, JStatInstance>>(true, facadeBoundSf);
  expectType<Exact<typeof facadeBoundLogpdf, JStatInstance>>(true, facadeBoundLogpdf);
  expectType<Exact<typeof facadeBinomInv, number>>(true, facadeBinomInv);
  expectType<Exact<typeof facadeBinomInstInv, number>>(true, facadeBinomInstInv);
  expectType<Exact<typeof facadeNctInv, number>>(true, facadeNctInv);
  expectType<Exact<typeof facadeNctInstInv, number>>(true, facadeNctInstInv);
  expectType<Exact<typeof facadeTukeySf, number>>(true, facadeTukeySf);
  expectType<Exact<typeof facadeTukeyInstSf, number>>(true, facadeTukeyInstSf);
  expectType<Exact<typeof facadeUppRegGamma, number>>(true, facadeUppRegGamma);
  expectType<Exact<typeof facadeRk, number>>(true, facadeRk);
  expectType<Exact<typeof facadeOls, OlsResult>>(true, facadeOls);
  expectType<Exact<typeof chained, JStatInstance>>(true, chained);

  // Named tree-shakeable pure-core exports against dist/jstat.d.mts.
  const rng: Rng = () => 0.5;
  const distNormal: NormalDistribution = normal;
  const rkOpts: RungeKuttaOptions = {
    f: (t, u) => -2 * t * u,
    h: 0.0625,
    p: 0.9375,
    t0: 0,
    u0: 1,
    order: 4,
  };

  const m = mean([1, 2, 3]);
  const s = stdev([1, 2, 3], true);
  const g = gammafn(5);
  const u = uppRegGamma(2, 1);
  const nPdf = distNormal.pdf(0, 0, 1);
  const nLogpdf = distNormal.logpdf(100, 0, 1);
  const nCdf = distNormal.cdf(0, 0, 1);
  const nSf = distNormal.sf(25, 0, 1);
  const nInv = distNormal.inv(0.5, 0, 1);
  const nSample = distNormal.sample(0, 1, rng);
  const cSf = chisquare.sf(161.1336015828745, 4);
  const cLogpdf = chisquare.logpdf(10, 4);
  const bSf = binomial.sf(50, 100, 0.5);
  const bLogpdf = binomial.logpdf(50, 100, 0.5);
  const bInv = binomial.inv(0.5, 100, 0.5);
  const tSf = noncentralt.sf(1, 10, 2);
  const tLogpdf = noncentralt.logpdf(1, 10, 2);
  const tInv = noncentralt.inv(0.5, 10, 2);
  const qSf = tukey.sf(3, 2, 100);
  const fit: OlsResult = ols(
    [1, 3, 5],
    [
      [1, 0],
      [1, 1],
      [1, 2],
    ]
  );
  const rk = rungekutta(rkOpts);
  const rMat: Matrix = rand(2, 3, rng);
  const rnVal = randn(rng);
  const rgVal = randg(2, rng);

  expectType<Exact<typeof m, number>>(true, m);
  expectType<Exact<typeof s, number>>(true, s);
  expectType<Exact<typeof g, number>>(true, g);
  expectType<Exact<typeof u, number>>(true, u);
  expectType<Exact<typeof nPdf, number>>(true, nPdf);
  expectType<Exact<typeof nLogpdf, number>>(true, nLogpdf);
  expectType<Exact<typeof nCdf, number>>(true, nCdf);
  expectType<Exact<typeof nSf, number>>(true, nSf);
  expectType<Exact<typeof nInv, number>>(true, nInv);
  expectType<Exact<typeof nSample, number>>(true, nSample);
  expectType<Exact<typeof cSf, number>>(true, cSf);
  expectType<Exact<typeof cLogpdf, number>>(true, cLogpdf);
  expectType<Exact<typeof bSf, number>>(true, bSf);
  expectType<Exact<typeof bLogpdf, number>>(true, bLogpdf);
  expectType<Exact<typeof bInv, number>>(true, bInv);
  expectType<Exact<typeof tSf, number>>(true, tSf);
  expectType<Exact<typeof tLogpdf, number>>(true, tLogpdf);
  expectType<Exact<typeof tInv, number>>(true, tInv);
  expectType<Exact<typeof qSf, number>>(true, qSf);
  expectType<Exact<typeof fit, OlsResult>>(true, fit);
  expectType<Exact<typeof rk, number>>(true, rk);
  expectType<Exact<typeof rMat, Matrix>>(true, rMat);
  expectType<Exact<typeof rnVal, number>>(true, rnVal);
  expectType<Exact<typeof rgVal, number>>(true, rgVal);
}

export function verifyDistNegativeTypeErrors(): void {
  // @ts-expect-error dist/jstat.d.mts pure-core normal.sample requires an explicit rng
  normal.sample(0, 1);

  // @ts-expect-error dist/jstat.d.mts pure-core rungekutta requires an options object
  rungekutta((t: number, u: number) => t + u, 0.1, 1, 0, 1, 4);

  // @ts-expect-error dist/jstat.d.mts mean rejects string inputs
  mean('not-a-vector');

  // @ts-expect-error dist/jstat.d.mts jStat.setRandom requires a function
  jStat.setRandom('not-a-fn');

  // @ts-expect-error dist/jstat.d.mts facade jStat.rungekutta expects 6 positional args
  jStat.rungekutta({ f: (t: number, u: number) => t + u, h: 0.1, p: 1, t0: 0, u0: 1, order: 4 });

  // @ts-expect-error dist/jstat.d.mts pure-core randn requires a trailing rng
  randn();

  // @ts-expect-error dist/jstat.d.mts pure-core randg requires a trailing rng
  randg(2);

  // @ts-expect-error dist/jstat.d.mts pure-core rand requires at least rows and colsOrRng
  rand(2);

  // @ts-expect-error dist/jstat.d.mts pure-core uppRegGamma requires both (a, x) arguments
  uppRegGamma(2);

  // @ts-expect-error dist/jstat.d.mts pure-core uppRegGamma requires numeric arguments
  uppRegGamma('2', 1);

  // @ts-expect-error dist/jstat.d.mts facade jStat.uppRegGamma requires both (a, x) arguments
  jStat.uppRegGamma(2);

  // @ts-expect-error dist/jstat.d.mts facade jStat.uppRegGamma requires numeric arguments
  jStat.uppRegGamma(2, '1');

  // @ts-expect-error dist/jstat.d.mts pure-core tukey omits logpdf
  void tukey.logpdf;

  // @ts-expect-error dist/jstat.d.mts facade jStat.tukey omits static logpdf
  void jStat.tukey.logpdf;

  // @ts-expect-error dist/jstat.d.mts pure-core binomial.inv requires all 3 arguments
  binomial.inv(0.5, 10);

  // @ts-expect-error dist/jstat.d.mts pure-core noncentralt.inv requires all 3 arguments
  noncentralt.inv(0.5, 10);

  // @ts-expect-error dist/jstat.d.mts facade instance sf rejects non-numeric scalar arguments
  jStat.normal(0, 1).sf('0');

  // @ts-expect-error dist/jstat.d.mts facade instance logpdf rejects non-numeric scalar arguments
  jStat.normal(0, 1).logpdf('0');
}
