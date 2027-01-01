import jStat, {
  JSTAT_V2_VERSION,
  binomial,
  chisquare,
  gammafn,
  jStat as namedJStat,
  laplace,
  mean,
  noncentralF,
  noncentralt,
  normal,
  ols,
  optimize,
  rand,
  randg,
  randn,
  rungekutta,
  skewnormal,
  stdev,
  ttest2,
  tukey,
  uppRegGamma,
  welchDof,
  welchttest,
  type JStatInstance,
  type JStatStatic,
  type LaplaceDistribution,
  type Matrix,
  type NoncentralFDistribution,
  type NormalDistribution,
  type OlsResult,
  type OptimizeOptions,
  type OptimizeResult,
  type Rng,
  type RungeKuttaOptions,
  type SkewnormalDistribution,
  type Vector,
} from 'jstat';
import type * as DistDts from '../../dist/jstat.d.mts';
import type * as DistLegacyDts from '../../dist/jstat.d.ts';
import type * as PkgSelf from 'jstat';
import type * as SrcEntry from '../../src/index.ts';
import { expectAssignable, expectType, type Exact } from './helpers.ts';

type ExactParityKey = Exclude<keyof typeof SrcEntry, 'seq'>;

type AllFourExact<K extends ExactParityKey> = [
  Exact<(typeof PkgSelf)[K], (typeof DistDts)[K]>,
  Exact<(typeof DistLegacyDts)[K], (typeof DistDts)[K]>,
  Exact<(typeof DistDts)[K], (typeof SrcEntry)[K]>,
] extends [true, true, true]
  ? true
  : false;

type MutualAssignable<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;

type AllFourAssignable<K extends keyof typeof SrcEntry> = [
  MutualAssignable<(typeof PkgSelf)[K], (typeof DistDts)[K]>,
  MutualAssignable<(typeof DistLegacyDts)[K], (typeof DistDts)[K]>,
  MutualAssignable<(typeof DistDts)[K], (typeof SrcEntry)[K]>,
] extends [true, true, true]
  ? true
  : false;

type ParityByKey = { [K in ExactParityKey]: AllFourExact<K> };
type FailingParityKeys = {
  [K in ExactParityKey]: ParityByKey[K] extends true ? never : K;
}[ExactParityKey];

export function verifyDistDeclarationParity(): void {
  // Confirm package self-reference `'jstat'` resolves identically to dist/jstat.d.mts,
  // dist/jstat.d.ts, and src/index.ts across all 191 exported value keys.
  expectType<Exact<keyof typeof PkgSelf, keyof typeof DistDts>>(true);
  expectType<Exact<keyof typeof DistDts, keyof typeof DistLegacyDts>>(true);
  expectType<Exact<keyof typeof DistDts, keyof typeof SrcEntry>>(true);

  expectType<Exact<typeof PkgSelf.JSTAT_V2_VERSION, '2.0.0'>>(true);

  // Assert exact 4-way signature equality across all 190 non-`seq` exported value keys.
  expectType<Exact<FailingParityKeys, never>>(true);

  // Explicit anchor checks for facade entrypoints and M09 additions.
  expectType<AllFourExact<'default'>>(true);
  expectType<AllFourExact<'jStat'>>(true);
  expectType<AllFourExact<'JSTAT_V2_VERSION'>>(true);
  expectType<AllFourExact<'laplace'>>(true);
  expectType<AllFourExact<'mean'>>(true);
  expectType<AllFourExact<'optimize'>>(true);
  expectType<AllFourExact<'ttest2'>>(true);
  expectType<AllFourExact<'welchDof'>>(true);
  expectType<AllFourExact<'welchttest'>>(true);
  expectType<AllFourExact<'noncentralF'>>(true);
  expectType<AllFourExact<'skewnormal'>>(true);

  // `seq` uses a generic conditional `infer` return type across separate AST files: verify
  // exact PkgSelf/DistDts parity, 4-way mutual assignability, and concrete instantiation parity.
  expectType<Exact<(typeof PkgSelf)['seq'], (typeof DistDts)['seq']>>(true);
  expectType<AllFourAssignable<'seq'>>(true);
  const seqPkgNum = (null as unknown as (typeof PkgSelf)['seq'])(0, 1, 3);
  const seqDistNum = (null as unknown as (typeof DistDts)['seq'])(0, 1, 3);
  const seqLegacyNum = (null as unknown as (typeof DistLegacyDts)['seq'])(0, 1, 3);
  const seqSrcNum = (null as unknown as (typeof SrcEntry)['seq'])(0, 1, 3);
  expectType<Exact<typeof seqPkgNum, Vector>>(true, seqPkgNum);
  expectType<Exact<typeof seqDistNum, Vector>>(true, seqDistNum);
  expectType<Exact<typeof seqLegacyNum, Vector>>(true, seqLegacyNum);
  expectType<Exact<typeof seqSrcNum, Vector>>(true, seqSrcNum);
  const seqPkgMapped = (null as unknown as (typeof PkgSelf)['seq'])(0, 1, 3, (v) => String(v));
  const seqDistMapped = (null as unknown as (typeof DistDts)['seq'])(0, 1, 3, (v) => String(v));
  const seqLegacyMapped = (null as unknown as (typeof DistLegacyDts)['seq'])(0, 1, 3, (v) =>
    String(v)
  );
  const seqSrcMapped = (null as unknown as (typeof SrcEntry)['seq'])(0, 1, 3, (v) => String(v));
  expectType<Exact<typeof seqPkgMapped, string[]>>(true, seqPkgMapped);
  expectType<Exact<typeof seqDistMapped, string[]>>(true, seqDistMapped);
  expectType<Exact<typeof seqLegacyMapped, string[]>>(true, seqLegacyMapped);
  expectType<Exact<typeof seqSrcMapped, string[]>>(true, seqSrcMapped);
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
  const facadeLaplaceInv = jStat.laplace.inv(0.5, 0, 1);
  const facadeLaplaceInstInvScalar = jStat.laplace(0, 1).inv(0.5);
  const facadeLaplaceInstInvVec = jStat.laplace(0, 1).inv([0.2, 0.5, 0.8]);
  const facadeBoundLaplaceInv = vecInst.laplace(0, 1).inv();
  const facadeNctInv = jStat.noncentralt.inv(0.5, 10, 2);
  const facadeNctInstInv = jStat.noncentralt(10, 2).inv(0.5);
  const facadeSnPdf = jStat.skewnormal.pdf(1, 0, 1, 4);
  const facadeSnLogpdf = jStat.skewnormal.logpdf(1, 0, 1, 4);
  const facadeSnCdf = jStat.skewnormal.cdf(1, 0, 1, 4);
  const facadeSnSf = jStat.skewnormal.sf(1, 0, 1, 4);
  const facadeSnDist = jStat.skewnormal(2, 3, -2.5);
  const facadeSnInstInv = facadeSnDist.inv(0.75);
  const facadeSnMean = facadeSnDist.mean();
  const facadeSnMedian = facadeSnDist.median();
  const facadeSnMode = facadeSnDist.mode();
  const facadeSnVar = facadeSnDist.variance();
  const facadeSnSample = facadeSnDist.sample();
  const facadeBoundSnPdf = vecInst.skewnormal(0, 1, 4).pdf();
  const facadeNcfPdf = jStat.noncentralF.pdf(2, 5, 10, 4);
  const facadeNcfLogpdf = jStat.noncentralF.logpdf(2, 5, 10, 4);
  const facadeNcfCdf = jStat.noncentralF.cdf(2, 5, 10, 4);
  const facadeNcfSf = jStat.noncentralF.sf(1e308, 4, 2, 4);
  const facadeNcfDist = jStat.noncentralF(5, 10, 4);
  const facadeNcfInstInv = jStat.noncentralF(3, 20, 12).inv(0.95);
  const facadeNcfMean = facadeNcfDist.mean();
  const facadeNcfVar = facadeNcfDist.variance();
  const facadeNcfSample = facadeNcfDist.sample();
  const facadeBoundNcfPdf = vecInst.noncentralF(5, 10, 4).pdf();
  const facadeTukeySf = jStat.tukey.sf(3, 2, 100);
  const facadeTukeyInstSf = jStat.tukey(2, 100).sf(3);
  const facadeUppRegGamma = jStat.uppRegGamma(2, 1);
  const facadeWelchDofArr = jStat.welchDof([1, 2, 3], [4, 5, 6]);
  const facadeWelchDofStats = jStat.welchDof(1.5, 5, 2.5, 10);
  const facadeWelchTTest = jStat.welchttest([1, 2, 3], [4, 5, 6], 2);
  const facadeTTest2 = jStat.ttest2([1, 2, 3], [4, 5, 6], 2, true);
  const facadeOpt = jStat.optimize((x) => (x - 1 / 3) ** 2, 0, 1, { tol: 1e-8 });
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
  expectType<Exact<typeof facadeLaplaceInv, number>>(true, facadeLaplaceInv);
  expectType<Exact<typeof facadeLaplaceInstInvScalar, number>>(true, facadeLaplaceInstInvScalar);
  expectType<Exact<typeof facadeLaplaceInstInvVec, JStatInstance>>(true, facadeLaplaceInstInvVec);
  expectType<Exact<typeof facadeBoundLaplaceInv, JStatInstance>>(true, facadeBoundLaplaceInv);
  expectType<Exact<typeof facadeNctInv, number>>(true, facadeNctInv);
  expectType<Exact<typeof facadeNctInstInv, number>>(true, facadeNctInstInv);
  expectType<Exact<typeof facadeSnPdf, number>>(true, facadeSnPdf);
  expectType<Exact<typeof facadeSnLogpdf, number>>(true, facadeSnLogpdf);
  expectType<Exact<typeof facadeSnCdf, number>>(true, facadeSnCdf);
  expectType<Exact<typeof facadeSnSf, number>>(true, facadeSnSf);
  expectType<Exact<typeof facadeSnInstInv, number>>(true, facadeSnInstInv);
  expectType<Exact<typeof facadeSnMean, number>>(true, facadeSnMean);
  expectType<Exact<typeof facadeSnMedian, number>>(true, facadeSnMedian);
  expectType<Exact<typeof facadeSnMode, number>>(true, facadeSnMode);
  expectType<Exact<typeof facadeSnVar, number>>(true, facadeSnVar);
  expectType<Exact<typeof facadeSnSample, number>>(true, facadeSnSample);
  expectType<Exact<typeof facadeBoundSnPdf, JStatInstance>>(true, facadeBoundSnPdf);
  expectType<Exact<typeof facadeNcfPdf, number>>(true, facadeNcfPdf);
  expectType<Exact<typeof facadeNcfLogpdf, number>>(true, facadeNcfLogpdf);
  expectType<Exact<typeof facadeNcfCdf, number>>(true, facadeNcfCdf);
  expectType<Exact<typeof facadeNcfSf, number>>(true, facadeNcfSf);
  expectType<Exact<typeof facadeNcfInstInv, number>>(true, facadeNcfInstInv);
  expectType<Exact<typeof facadeNcfMean, number | undefined>>(true, facadeNcfMean);
  expectType<Exact<typeof facadeNcfVar, number | undefined>>(true, facadeNcfVar);
  expectType<Exact<typeof facadeNcfSample, number>>(true, facadeNcfSample);
  expectType<Exact<typeof facadeBoundNcfPdf, JStatInstance>>(true, facadeBoundNcfPdf);
  expectType<Exact<typeof facadeTukeySf, number>>(true, facadeTukeySf);
  expectType<Exact<typeof facadeTukeyInstSf, number>>(true, facadeTukeyInstSf);
  expectType<Exact<typeof facadeUppRegGamma, number>>(true, facadeUppRegGamma);
  expectType<Exact<typeof facadeWelchDofArr, number>>(true, facadeWelchDofArr);
  expectType<Exact<typeof facadeWelchDofStats, number>>(true, facadeWelchDofStats);
  expectType<Exact<typeof facadeWelchTTest, number>>(true, facadeWelchTTest);
  expectType<Exact<typeof facadeTTest2, number>>(true, facadeTTest2);
  expectType<Exact<typeof facadeOpt, OptimizeResult>>(true, facadeOpt);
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
  const wdArr = welchDof([1, 2, 3], [4, 5, 6]);
  const wdStats = welchDof(1.5, 5, 2.5, 10);
  const wtVal = welchttest([1, 2, 3], [4, 5, 6], 1);
  const t2Val = ttest2([1, 2, 3], [4, 5, 6], 2, true);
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
  const distLaplace: LaplaceDistribution = laplace;
  const lInv = distLaplace.inv(0.5, 0, 1);
  const tSf = noncentralt.sf(1, 10, 2);
  const tLogpdf = noncentralt.logpdf(1, 10, 2);
  const tInv = noncentralt.inv(0.5, 10, 2);
  const distSkewnormal: SkewnormalDistribution = skewnormal;
  const snPdf = distSkewnormal.pdf(1, 0, 1, 4);
  const snLogpdf = distSkewnormal.logpdf(1, 0, 1, 4);
  const snCdf = distSkewnormal.cdf(1, 0, 1, 4);
  const snSf = distSkewnormal.sf(1, 0, 1, 4);
  const snInv = distSkewnormal.inv(0.75, 0, 1, 4);
  const snMean = distSkewnormal.mean(0, 1, 4);
  const snMedian = distSkewnormal.median(0, 1, 4);
  const snMode = distSkewnormal.mode(0, 1, 4);
  const snVar = distSkewnormal.variance(0, 1, 4);
  const snSample = distSkewnormal.sample(0, 1, 4, rng);
  const distNoncentralF: NoncentralFDistribution = noncentralF;
  const ncfPdf = distNoncentralF.pdf(2, 5, 10, 4);
  const ncfLogpdf = distNoncentralF.logpdf(2, 5, 10, 4);
  const ncfCdf = distNoncentralF.cdf(2, 5, 10, 4);
  const ncfSf = distNoncentralF.sf(1e308, 4, 2, 4);
  const ncfInv = distNoncentralF.inv(0.95, 5, 10, 4);
  const ncfMean = distNoncentralF.mean(5, 10, 4);
  const ncfVar = distNoncentralF.variance(5, 10, 4);
  const ncfSample = distNoncentralF.sample(5, 10, 4, rng);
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
  const optOpts: OptimizeOptions = { tol: 1e-8, maximum: true, maxIter: 200 };
  const optRes = optimize((x) => x * x, 0, 1, optOpts);
  const optShort = optimize((x) => x * x, 0, 1, 1e-8);
  const rMat: Matrix = rand(2, 3, rng);
  const rnVal = randn(rng);
  const rgVal = randg(2, rng);

  expectType<Exact<typeof m, number>>(true, m);
  expectType<Exact<typeof s, number>>(true, s);
  expectType<Exact<typeof g, number>>(true, g);
  expectType<Exact<typeof u, number>>(true, u);
  expectType<Exact<typeof wdArr, number>>(true, wdArr);
  expectType<Exact<typeof wdStats, number>>(true, wdStats);
  expectType<Exact<typeof wtVal, number>>(true, wtVal);
  expectType<Exact<typeof t2Val, number>>(true, t2Val);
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
  expectType<Exact<typeof lInv, number>>(true, lInv);
  expectType<Exact<typeof tSf, number>>(true, tSf);
  expectType<Exact<typeof tLogpdf, number>>(true, tLogpdf);
  expectType<Exact<typeof tInv, number>>(true, tInv);
  expectType<Exact<typeof snPdf, number>>(true, snPdf);
  expectType<Exact<typeof snLogpdf, number>>(true, snLogpdf);
  expectType<Exact<typeof snCdf, number>>(true, snCdf);
  expectType<Exact<typeof snSf, number>>(true, snSf);
  expectType<Exact<typeof snInv, number>>(true, snInv);
  expectType<Exact<typeof snMean, number>>(true, snMean);
  expectType<Exact<typeof snMedian, number>>(true, snMedian);
  expectType<Exact<typeof snMode, number>>(true, snMode);
  expectType<Exact<typeof snVar, number>>(true, snVar);
  expectType<Exact<typeof snSample, number>>(true, snSample);
  expectType<Exact<typeof ncfPdf, number>>(true, ncfPdf);
  expectType<Exact<typeof ncfLogpdf, number>>(true, ncfLogpdf);
  expectType<Exact<typeof ncfCdf, number>>(true, ncfCdf);
  expectType<Exact<typeof ncfSf, number>>(true, ncfSf);
  expectType<Exact<typeof ncfInv, number>>(true, ncfInv);
  expectType<Exact<typeof ncfMean, number | undefined>>(true, ncfMean);
  expectType<Exact<typeof ncfVar, number | undefined>>(true, ncfVar);
  expectType<Exact<typeof ncfSample, number>>(true, ncfSample);
  expectType<Exact<typeof qSf, number>>(true, qSf);
  expectType<Exact<typeof fit, OlsResult>>(true, fit);
  expectType<Exact<typeof rk, number>>(true, rk);
  expectType<Exact<typeof optRes, OptimizeResult>>(true, optRes);
  expectType<Exact<typeof optShort, OptimizeResult>>(true, optShort);
  expectType<Exact<typeof rMat, Matrix>>(true, rMat);
  expectType<Exact<typeof rnVal, number>>(true, rnVal);
  expectType<Exact<typeof rgVal, number>>(true, rgVal);
}

export function verifyDistNegativeTypeErrors(): void {
  // @ts-expect-error dist/jstat.d.mts pure-core normal.sample requires an explicit rng
  normal.sample(0, 1);

  // @ts-expect-error dist/jstat.d.mts pure-core skewnormal.sample requires an explicit rng
  skewnormal.sample(0, 1, 4);

  // @ts-expect-error dist/jstat.d.mts pure-core skewnormal.cdf requires all 4 arguments
  skewnormal.cdf(1, 0, 1);

  // @ts-expect-error dist/jstat.d.mts facade jStat.skewnormal requires 3 parameters
  jStat.skewnormal(0, 1);

  // @ts-expect-error dist/jstat.d.mts facade skewnormal instance logpdf rejects string inputs
  jStat.skewnormal(0, 1, 4).logpdf('1');

  // @ts-expect-error dist/jstat.d.mts pure-core noncentralF.sample requires an explicit rng
  noncentralF.sample(5, 10, 4);

  // @ts-expect-error dist/jstat.d.mts pure-core noncentralF omits median
  void noncentralF.median;

  // @ts-expect-error dist/jstat.d.mts pure-core noncentralF omits mode
  void noncentralF.mode;

  // @ts-expect-error dist/jstat.d.mts facade jStat.noncentralF omits static median
  void jStat.noncentralF.median;

  // @ts-expect-error dist/jstat.d.mts facade jStat.noncentralF omits static mode
  void jStat.noncentralF.mode;

  // @ts-expect-error dist/jstat.d.mts facade jStat.noncentralF requires 3 parameters
  jStat.noncentralF(5, 10);

  // @ts-expect-error dist/jstat.d.mts facade noncentralF instance sf rejects string inputs
  jStat.noncentralF(5, 10, 4).sf('2');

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

  // @ts-expect-error dist/jstat.d.mts pure-core laplace.inv requires all 3 arguments
  laplace.inv(0.5, 0);

  // @ts-expect-error dist/jstat.d.mts facade jStat.laplace.inv requires all 3 arguments
  jStat.laplace.inv(0.5, 0);

  // @ts-expect-error dist/jstat.d.mts facade jStat.laplace.inv requires numeric arguments
  jStat.laplace.inv('0.5', 0, 1);

  // @ts-expect-error dist/jstat.d.mts facade laplace instance inv rejects non-numeric scalar arguments
  jStat.laplace(0, 1).inv('0.5');

  // @ts-expect-error dist/jstat.d.mts pure-core noncentralt.inv requires all 3 arguments
  noncentralt.inv(0.5, 10);

  // @ts-expect-error dist/jstat.d.mts facade instance sf rejects non-numeric scalar arguments
  jStat.normal(0, 1).sf('0');

  // @ts-expect-error dist/jstat.d.mts facade instance logpdf rejects non-numeric scalar arguments
  jStat.normal(0, 1).logpdf('0');

  // @ts-expect-error dist/jstat.d.mts pure-core welchDof rejects 3 arguments
  welchDof(1, 5, 2);

  // @ts-expect-error dist/jstat.d.mts pure-core welchDof rejects mixed vector and number
  welchDof([1, 2, 3], 5);

  // @ts-expect-error dist/jstat.d.mts pure-core welchttest sides must be numeric
  welchttest([1, 2, 3], [4, 5, 6], true);

  // @ts-expect-error dist/jstat.d.mts pure-core ttest2 equalVar must be boolean
  ttest2([1, 2, 3], [4, 5, 6], 2, 1);

  // @ts-expect-error dist/jstat.d.mts facade jStat.welchDof rejects 3 arguments
  jStat.welchDof(1, 5, 2);

  // @ts-expect-error dist/jstat.d.mts facade jStat.welchDof rejects mixed array and number
  jStat.welchDof([1, 2, 3], 5);

  // @ts-expect-error dist/jstat.d.mts facade jStat.welchttest sides must be numeric
  jStat.welchttest([1, 2, 3], [4, 5, 6], true);

  // @ts-expect-error dist/jstat.d.mts facade jStat.ttest2 equalVar must be boolean
  jStat.ttest2([1, 2, 3], [4, 5, 6], 2, 1);

  // @ts-expect-error dist/jstat.d.mts pure-core optimize requires a callback
  optimize('not-a-fn', 0, 1);

  // @ts-expect-error dist/jstat.d.mts pure-core optimize requires numeric bounds
  optimize((x) => x * x, '0', 1);

  // @ts-expect-error dist/jstat.d.mts pure-core optimize options.tol must be numeric
  optimize((x) => x * x, 0, 1, { tol: '1e-8' });

  // @ts-expect-error dist/jstat.d.mts pure-core optimize options.maximum must be boolean
  optimize((x) => x * x, 0, 1, { maximum: 1 });

  // @ts-expect-error dist/jstat.d.mts facade jStat.optimize requires lower and upper bounds
  jStat.optimize((x) => x * x, 0);

  // @ts-expect-error dist/jstat.d.mts facade jStat.optimize options.maximum must be boolean
  jStat.optimize((x) => x * x, 0, 1, { maximum: 1 });

  // @ts-expect-error dist/jstat.d.mts facade jStat.optimize options.maxIter must be numeric
  jStat.optimize((x) => x * x, 0, 1, { maxIter: '10' });
}
