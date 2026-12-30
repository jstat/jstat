import jStat, {
  JSTAT_V2_VERSION,
  gammafn,
  jStat as namedJStat,
  mean,
  normal,
  ols,
  rand,
  randg,
  randn,
  rungekutta,
  stdev,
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
  | 'normal'
  | 'gammafn'
  | 'ols'
  | 'rungekutta'
  | 'rand'
  | 'randn'
  | 'randg';

type AllFourExact<K extends ParitySymbol> = [
  Exact<(typeof PkgSelf)[K], (typeof DistDts)[K]>,
  Exact<(typeof DistLegacyDts)[K], (typeof DistDts)[K]>,
  Exact<(typeof DistDts)[K], (typeof SrcEntry)[K]>,
] extends [true, true, true]
  ? true
  : false;

export function verifyDistDeclarationParity(): void {
  // Confirm package self-reference `'jstat'` resolves identically to dist/jstat.d.mts,
  // dist/jstat.d.ts, and src/index.ts across all 184 exported value keys.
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
  expectType<AllFourExact<'normal'>>(true);
  expectType<AllFourExact<'gammafn'>>(true);
  expectType<AllFourExact<'ols'>>(true);
  expectType<AllFourExact<'rungekutta'>>(true);
  expectType<AllFourExact<'rand'>>(true);
  expectType<AllFourExact<'randn'>>(true);
  expectType<AllFourExact<'randg'>>(true);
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
  const nPdf = distNormal.pdf(0, 0, 1);
  const nCdf = distNormal.cdf(0, 0, 1);
  const nInv = distNormal.inv(0.5, 0, 1);
  const nSample = distNormal.sample(0, 1, rng);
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
  expectType<Exact<typeof nPdf, number>>(true, nPdf);
  expectType<Exact<typeof nCdf, number>>(true, nCdf);
  expectType<Exact<typeof nInv, number>>(true, nInv);
  expectType<Exact<typeof nSample, number>>(true, nSample);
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
}
