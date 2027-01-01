import jStat, {
  JSTAT_V2_VERSION,
  arcsine,
  binomial,
  chisquare,
  gammafn,
  hypgeom,
  jStat as namedJStat,
  kumaraswamy,
  laplace,
  mean,
  negbin,
  noncentralF,
  noncentralt,
  normal,
  ols,
  optimize,
  rand,
  randg,
  randn,
  regresst,
  rungekutta,
  skewnormal,
  stdev,
  ttest2,
  tukey,
  tukeyhsd,
  uppRegGamma,
  welchDof,
  welchttest,
  type Dimensions,
  type JStatCallback,
  type JStatInstance,
  type JStatLaplaceConstructor,
  type JStatLaplaceInstance,
  type JStatModels,
  type JStatNoncentralFConstructor,
  type JStatNoncentralFInstance,
  type JStatNormalConstructor,
  type JStatNormalInstance,
  type JStatSkewnormalConstructor,
  type JStatSkewnormalInstance,
  type JStatStatic,
  type JStatUtils,
  type LaplaceDistribution,
  type Matrix,
  type NoncentralFDistribution,
  type NormalDistribution,
  type NumericData,
  type OdeDerivative,
  type OlsFTestResult,
  type OlsResult,
  type OlsTTestResult,
  type OptimizeOptions,
  type OptimizeResult,
  type ReadonlyMatrix,
  type ReadonlyVector,
  type RegressTResult,
  type RegressionAnovaResult,
  type Rng,
  type RungeKuttaOptions,
  type ScalarIntegrand,
  type SkewnormalDistribution,
  type TukeyHsdPairResult,
  type Vector,
} from '../../src/index.ts';
import { expectAssignable, expectType, type Exact } from './helpers.ts';

export function verifyFacadeConstructorModes(): void {
  const emptyCall = jStat();
  const emptyNew = new jStat();
  const vecCall = jStat([1, 2, 3]);
  const vecNew = new jStat([1, 2, 3]);
  const matCall = jStat([
    [1, 2],
    [3, 4],
  ]);
  const matNew = new jStat([
    [1, 2],
    [3, 4],
  ]);
  const seqCall = jStat(0, 10, 5);
  const seqNew = new jStat(0, 10, 5);
  const seqMapped = jStat(0, 10, 5, (val, idx) => val + idx);
  const vecMapped = jStat([1, 2, 3], (val, row, col) => val + row + col);
  const cloneCall = jStat(vecCall);
  const cloneNew = new jStat(matNew);

  expectType<Exact<typeof emptyCall, JStatInstance>>(true, emptyCall);
  expectType<Exact<typeof emptyNew, JStatInstance>>(true, emptyNew);
  expectType<Exact<typeof vecCall, JStatInstance>>(true, vecCall);
  expectType<Exact<typeof vecNew, JStatInstance>>(true, vecNew);
  expectType<Exact<typeof matCall, JStatInstance>>(true, matCall);
  expectType<Exact<typeof matNew, JStatInstance>>(true, matNew);
  expectType<Exact<typeof seqCall, JStatInstance>>(true, seqCall);
  expectType<Exact<typeof seqNew, JStatInstance>>(true, seqNew);
  expectType<Exact<typeof seqMapped, JStatInstance>>(true, seqMapped);
  expectType<Exact<typeof vecMapped, JStatInstance>>(true, vecMapped);
  expectType<Exact<typeof cloneCall, JStatInstance>>(true, cloneCall);
  expectType<Exact<typeof cloneNew, JStatInstance>>(true, cloneNew);
}

export function verifyFacadeStaticsAndChaining(unknownInput: unknown): void {
  expectType<Exact<typeof jStat, JStatStatic>>(true, jStat);
  expectType<Exact<typeof namedJStat, JStatStatic>>(true, namedJStat);
  expectType<Exact<typeof jStat.jStat, JStatStatic>>(true, jStat.jStat);
  expectType<Exact<typeof jStat.fn, JStatInstance>>(true, jStat.fn);
  expectType<Exact<typeof jStat._random_fn, Rng>>(true, jStat._random_fn);

  const initInst = new jStat._init([1, 2, 3]);
  expectType<Exact<typeof initInst, JStatInstance>>(true, initInst);
  expectType<Exact<typeof jStat._init.prototype, JStatInstance>>(true, jStat._init.prototype);
  expectType<Exact<typeof jStat._init.constructor, JStatStatic>>(true, jStat._init.constructor);

  const setRes = jStat.setRandom(() => 0.5);
  expectType<Exact<typeof setRes, void>>(true, setRes);

  // jStat.utils namespace and type-guard narrowing.
  const utils: JStatUtils = jStat.utils;
  const rdx = utils.calcRdx(1, 10);
  const flattened = utils.toVector<number>([1, [2, 3]]);
  expectType<Exact<typeof rdx, number>>(true, rdx);
  expectType<Exact<typeof flattened, number[]>>(true, flattened);

  if (utils.isArray(unknownInput)) {
    expectType<Exact<typeof unknownInput, unknown[]>>(true, unknownInput);
  }
  if (utils.isFunction(unknownInput)) {
    expectType<Exact<typeof unknownInput, (...args: never[]) => unknown>>(true, unknownInput);
  }
  if (utils.isNumber(unknownInput)) {
    expectType<Exact<typeof unknownInput, number>>(true, unknownInput);
  }

  // jStat.models.ols contract.
  const models: JStatModels = jStat.models;
  const olsFit = models.ols(
    [1, 3, 5],
    [
      [1, 0],
      [1, 1],
      [1, 2],
    ]
  );
  expectType<Exact<typeof olsFit, OlsResult>>(true, olsFit);
  expectType<Exact<typeof olsFit.t, OlsTTestResult>>(true, olsFit.t);
  expectType<Exact<typeof olsFit.f, OlsFTestResult>>(true, olsFit.f);

  // jStat.extend 1-arg self extension and multi-arg object extension.
  const selfExtended = jStat.extend({ customMetric: 42 });
  expectType<Exact<typeof selfExtended.customMetric, number>>(true, selfExtended.customMetric);
  expectType<Exact<ReturnType<typeof selfExtended>, JStatInstance>>(true, selfExtended);

  const twoObj = jStat.extend({ a: 1 }, { b: 'ok' });
  expectType<Exact<typeof twoObj.a, number>>(true, twoObj.a);
  expectType<Exact<typeof twoObj.b, string>>(true, twoObj.b);

  const threeObj = jStat.extend({ a: 1 }, { b: 'ok' }, { a: true });
  expectType<Exact<typeof threeObj.a, boolean>>(true, threeObj.a);
  expectType<Exact<typeof threeObj.b, string>>(true, threeObj.b);

  // 1.x facade signatures (ADR-006): 6-arg rungekutta and implicit-RNG samplers.
  const deriv: OdeDerivative = (t, u) => -2 * t * u;
  const facadeRk = jStat.rungekutta(deriv, 0.0625, 0.9375, 0, 1, 4);
  const facadeRand = jStat.rand(2, 3);
  const facadeRandnScalar = jStat.randn();
  const facadeRandnMat = jStat.randn(2, 3);
  const facadeRandgScalar = jStat.randg();
  const facadeRandgMat = jStat.randg(2, 2, 3);
  const facadeNormalSample = jStat.normal.sample(0, 1);
  const facadeUppRegGamma = jStat.uppRegGamma(2, 1);
  const facadeWelchDofArr = jStat.welchDof([1, 2, 3], [4, 5, 6]);
  const facadeWelchDofStats = jStat.welchDof(1.5, 5, 2.5, 10);
  const facadeWelchTTest = jStat.welchttest([1, 2, 3], [4, 5, 6], 2);
  const facadeTTest2 = jStat.ttest2([1, 2, 3], [4, 5, 6], 2, true);
  const facadeOptDefault = jStat.optimize((x) => (x - 1 / 3) ** 2, 0, 1);
  const facadeOptTol = jStat.optimize((x) => (x - 1 / 3) ** 2, 0, 1, 1e-8);
  const facadeOptOpts: OptimizeOptions = { tol: 1e-8, maximum: true, maxIter: 200 };
  const facadeOptMax = jStat.optimize((x) => jStat.normal.pdf(x, 2.5, 1.2), -5, 10, facadeOptOpts);

  expectType<Exact<typeof facadeRk, number>>(true, facadeRk);
  expectType<Exact<typeof facadeRand, Matrix>>(true, facadeRand);
  expectType<Exact<typeof facadeRandnScalar, number>>(true, facadeRandnScalar);
  expectType<Exact<typeof facadeRandnMat, Matrix>>(true, facadeRandnMat);
  expectType<Exact<typeof facadeRandgScalar, number>>(true, facadeRandgScalar);
  expectType<Exact<typeof facadeRandgMat, Matrix>>(true, facadeRandgMat);
  expectType<Exact<typeof facadeNormalSample, number>>(true, facadeNormalSample);
  expectType<Exact<typeof facadeUppRegGamma, number>>(true, facadeUppRegGamma);
  expectType<Exact<typeof facadeWelchDofArr, number>>(true, facadeWelchDofArr);
  expectType<Exact<typeof facadeWelchDofStats, number>>(true, facadeWelchDofStats);
  expectType<Exact<typeof facadeWelchTTest, number>>(true, facadeWelchTTest);
  expectType<Exact<typeof facadeTTest2, number>>(true, facadeTTest2);
  expectType<Exact<typeof facadeOptDefault, OptimizeResult>>(true, facadeOptDefault);
  expectType<Exact<typeof facadeOptTol, OptimizeResult>>(true, facadeOptTol);
  expectType<Exact<typeof facadeOptMax, OptimizeResult>>(true, facadeOptMax);

  // Distribution constructors & instances (including ADR-001, ADR-011, and M08 sf/logpdf/inv).
  const normalCtor: JStatNormalConstructor = jStat.normal;
  const normalDist: JStatNormalInstance = normalCtor(0, 1);
  const cdfScalar = normalDist.cdf(0);
  const cdfVector = normalDist.cdf([0, 1]);
  const sfScalar = normalDist.sf(25);
  const sfVector = normalDist.sf([0, 1]);
  const pdfScalar = normalDist.pdf(0);
  const logpdfScalar = normalDist.logpdf(100);
  const logpdfVector = normalDist.logpdf([0, 1]);
  const invScalar = normalDist.inv(0.5);
  const sampleScalar = normalDist.sample();
  const meanVal = normalDist.mean();
  const varianceVal = normalDist.variance();
  const arcsineMode = jStat.arcsine(0, 1).mode();
  const kumaraswamyVar = jStat.kumaraswamy(2, 3).variance();
  const facadeChisqSf = jStat.chisquare.sf(161.1336015828745, 4);
  const facadeChisqInstSf = jStat.chisquare(4).sf(161.1336015828745);
  const facadeNormalLogpdf = jStat.normal.logpdf(100, 0, 1);
  const facadeBinomInv = jStat.binomial.inv(0.016462853, 200, 0.3);
  const facadeBinomInstInv = jStat.binomial(200, 0.3).inv(0.016462853);
  const laplaceCtor: JStatLaplaceConstructor = jStat.laplace;
  const laplaceDist: JStatLaplaceInstance = laplaceCtor(0, 1);
  const facadeLaplaceInv = jStat.laplace.inv(0.5, 0, 1);
  const facadeLaplaceInstInvScalar = laplaceDist.inv(0.5);
  const facadeLaplaceInstInvVec = laplaceDist.inv([0.2, 0.5, 0.8]);
  const boundLaplaceInv = jStat([0.2, 0.5, 0.8]).laplace(0, 1).inv();
  const facadeNctInv = jStat.noncentralt.inv(0.5, 10, 2);
  const facadeNctInstInv = jStat.noncentralt(10, 2).inv(0.5);
  const facadeTukeySf = jStat.tukey.sf(3, 2, 100);
  const facadeTukeyInstSf = jStat.tukey(2, 100).sf(3);
  const facadeHypgeomInstLogpdf = jStat.hypgeom(20, 8, 5).logpdf(2);
  const facadeNegbinInstLogpdf = jStat.negbin(5, 0.4).logpdf(3);
  const boundSf = jStat([0, 1]).normal(0, 1).sf();
  const boundLogpdf = jStat([0, 1]).normal(0, 1).logpdf();
  const skewnormalCtor: JStatSkewnormalConstructor = jStat.skewnormal;
  const skewnormalDist: JStatSkewnormalInstance = skewnormalCtor(0, 1, 4);
  const facadeSnPdf = jStat.skewnormal.pdf(1, 0, 1, 4);
  const facadeSnCdf = jStat.skewnormal.cdf(1, 0, 1, 4);
  const facadeSnSf = jStat.skewnormal.sf(1, 0, 1, 4);
  const facadeSnLogpdf = jStat.skewnormal.logpdf(1, 0, 1, 4);
  const facadeSnInv = skewnormalDist.inv(0.75);
  const facadeSnMean = skewnormalDist.mean();
  const facadeSnMedian = skewnormalDist.median();
  const facadeSnMode = skewnormalDist.mode();
  const facadeSnVar = skewnormalDist.variance();
  const facadeSnSample = skewnormalDist.sample();
  const boundSnPdf = jStat([1]).skewnormal(0, 1, 4).pdf();
  const noncentralFCtor: JStatNoncentralFConstructor = jStat.noncentralF;
  const noncentralFDist: JStatNoncentralFInstance = noncentralFCtor(5, 10, 4);
  const facadeNcfPdf = jStat.noncentralF.pdf(2, 5, 10, 4);
  const facadeNcfCdf = jStat.noncentralF.cdf(2, 5, 10, 4);
  const facadeNcfSf = jStat.noncentralF.sf(1e308, 4, 2, 4);
  const facadeNcfLogpdf = jStat.noncentralF.logpdf(2, 5, 10, 4);
  const facadeNcfInv = noncentralFDist.inv(0.95);
  const facadeNcfMean = noncentralFDist.mean();
  const facadeNcfVar = noncentralFDist.variance();
  const facadeNcfSample = noncentralFDist.sample();
  const boundNcfPdf = jStat([2]).noncentralF(5, 10, 4).pdf();

  expectType<Exact<typeof cdfScalar, number>>(true, cdfScalar);
  expectType<Exact<typeof cdfVector, JStatInstance>>(true, cdfVector);
  expectType<Exact<typeof sfScalar, number>>(true, sfScalar);
  expectType<Exact<typeof sfVector, JStatInstance>>(true, sfVector);
  expectType<Exact<typeof pdfScalar, number>>(true, pdfScalar);
  expectType<Exact<typeof logpdfScalar, number>>(true, logpdfScalar);
  expectType<Exact<typeof logpdfVector, JStatInstance>>(true, logpdfVector);
  expectType<Exact<typeof invScalar, number>>(true, invScalar);
  expectType<Exact<typeof sampleScalar, number>>(true, sampleScalar);
  expectType<Exact<typeof meanVal, number>>(true, meanVal);
  expectType<Exact<typeof varianceVal, number>>(true, varianceVal);
  expectType<Exact<typeof arcsineMode, undefined>>(true, arcsineMode);
  expectType<Exact<typeof kumaraswamyVar, number>>(true, kumaraswamyVar);
  expectType<Exact<typeof facadeChisqSf, number>>(true, facadeChisqSf);
  expectType<Exact<typeof facadeChisqInstSf, number>>(true, facadeChisqInstSf);
  expectType<Exact<typeof facadeNormalLogpdf, number>>(true, facadeNormalLogpdf);
  expectType<Exact<typeof facadeBinomInv, number>>(true, facadeBinomInv);
  expectType<Exact<typeof facadeBinomInstInv, number>>(true, facadeBinomInstInv);
  expectType<Exact<typeof facadeLaplaceInv, number>>(true, facadeLaplaceInv);
  expectType<Exact<typeof facadeLaplaceInstInvScalar, number>>(true, facadeLaplaceInstInvScalar);
  expectType<Exact<typeof facadeLaplaceInstInvVec, JStatInstance>>(true, facadeLaplaceInstInvVec);
  expectType<Exact<typeof boundLaplaceInv, JStatInstance>>(true, boundLaplaceInv);
  expectType<Exact<typeof facadeNctInv, number>>(true, facadeNctInv);
  expectType<Exact<typeof facadeNctInstInv, number>>(true, facadeNctInstInv);
  expectType<Exact<typeof facadeTukeySf, number>>(true, facadeTukeySf);
  expectType<Exact<typeof facadeTukeyInstSf, number>>(true, facadeTukeyInstSf);
  expectType<Exact<typeof facadeHypgeomInstLogpdf, number>>(true, facadeHypgeomInstLogpdf);
  expectType<Exact<typeof facadeNegbinInstLogpdf, number>>(true, facadeNegbinInstLogpdf);
  expectType<Exact<typeof boundSf, JStatInstance>>(true, boundSf);
  expectType<Exact<typeof boundLogpdf, JStatInstance>>(true, boundLogpdf);
  expectType<Exact<typeof facadeSnPdf, number>>(true, facadeSnPdf);
  expectType<Exact<typeof facadeSnCdf, number>>(true, facadeSnCdf);
  expectType<Exact<typeof facadeSnSf, number>>(true, facadeSnSf);
  expectType<Exact<typeof facadeSnLogpdf, number>>(true, facadeSnLogpdf);
  expectType<Exact<typeof facadeSnInv, number>>(true, facadeSnInv);
  expectType<Exact<typeof facadeSnMean, number>>(true, facadeSnMean);
  expectType<Exact<typeof facadeSnMedian, number>>(true, facadeSnMedian);
  expectType<Exact<typeof facadeSnMode, number>>(true, facadeSnMode);
  expectType<Exact<typeof facadeSnVar, number>>(true, facadeSnVar);
  expectType<Exact<typeof facadeSnSample, number>>(true, facadeSnSample);
  expectType<Exact<typeof boundSnPdf, JStatInstance>>(true, boundSnPdf);
  expectType<Exact<typeof facadeNcfPdf, number>>(true, facadeNcfPdf);
  expectType<Exact<typeof facadeNcfCdf, number>>(true, facadeNcfCdf);
  expectType<Exact<typeof facadeNcfSf, number>>(true, facadeNcfSf);
  expectType<Exact<typeof facadeNcfLogpdf, number>>(true, facadeNcfLogpdf);
  expectType<Exact<typeof facadeNcfInv, number>>(true, facadeNcfInv);
  expectType<Exact<typeof facadeNcfMean, number | undefined>>(true, facadeNcfMean);
  expectType<Exact<typeof facadeNcfVar, number | undefined>>(true, facadeNcfVar);
  expectType<Exact<typeof facadeNcfSample, number>>(true, facadeNcfSample);
  expectType<Exact<typeof boundNcfPdf, JStatInstance>>(true, boundNcfPdf);

  // Instance stats, hypothesis methods, and deferred callback chaining.
  const vecInst = jStat([1, 2, 3]);
  const matInst = jStat([
    [1, 2],
    [3, 4],
  ]);
  const instMean = vecInst.mean();
  const instMeanFull = matInst.mean(true);
  const anovaNew = matInst.anovaftest();
  const anovaLegacy = matInst.anovaftes();
  const transposed = matInst.transpose();
  const dims: Dimensions = matInst.dimensions();

  expectType<Exact<typeof instMean, number | Vector>>(true, instMean);
  expectType<Exact<typeof instMeanFull, number>>(true, instMeanFull);
  expectType<Exact<typeof anovaNew, number>>(true, anovaNew);
  expectType<Exact<typeof anovaLegacy, number>>(true, anovaLegacy);
  expectType<Exact<typeof transposed, JStatInstance>>(true, transposed);
  expectType<Exact<typeof dims, Dimensions>>(true, dims);

  const cbMean: JStatCallback<number | Vector> = function (res) {
    expectType<Exact<typeof this, JStatInstance>>(true, this);
    expectType<Exact<typeof res, number | Vector>>(true, res);
  };
  const deferredMean = vecInst.mean(cbMean);
  const deferredFullSum = matInst.sum(true, function (res) {
    expectType<Exact<typeof this, JStatInstance>>(true, this);
    expectType<Exact<typeof res, number>>(true, res);
  });
  const chainedMean = vecInst
    .add(1, function (res) {
      expectType<Exact<typeof this, JStatInstance>>(true, this);
      expectType<Exact<typeof res, JStatInstance>>(true, res);
    })
    .mean(true);

  expectType<Exact<typeof deferredMean, JStatInstance>>(true, deferredMean);
  expectType<Exact<typeof deferredFullSum, JStatInstance>>(true, deferredFullSum);
  expectType<Exact<typeof chainedMean, number>>(true, chainedMean);
}

export function verifyNamedCoreExportsAndTypes(): void {
  expectType<Exact<typeof JSTAT_V2_VERSION, '2.0.0'>>(true, JSTAT_V2_VERSION);

  const rng: Rng = () => 0.5;
  const roVec: ReadonlyVector = [1, 2, 3, 4];
  const roMat: ReadonlyMatrix = [
    [1, 0],
    [1, 1],
    [1, 2],
  ];
  const vec: Vector = [1, 3, 5];
  const mat: Matrix = [[1], [3], [5]];
  const numeric: NumericData = vec;
  const integrand: ScalarIntegrand = (x) => x * x;

  expectAssignable<NumericData>(numeric);
  expectAssignable<ScalarIntegrand>(integrand);

  const coreMean = mean(roVec);
  const coreStdevPop = stdev(roVec);
  const coreStdevSample = stdev(roVec, true);
  const coreGamma = gammafn(5);
  const coreUppRegGamma = uppRegGamma(2, 1);
  const coreNormal: NormalDistribution = normal;
  const coreNormalPdf = normal.pdf(0, 0, 1);
  const coreNormalLogpdf = normal.logpdf(100, 0, 1);
  const coreNormalCdf = normal.cdf(0, 0, 1);
  const coreNormalSf = normal.sf(25, 0, 1);
  const coreNormalInv = normal.inv(0.5, 0, 1);
  const coreChisqSf = chisquare.sf(161.1336015828745, 4);
  const coreChisqLogpdf = chisquare.logpdf(10, 4);
  const coreBinomSf = binomial.sf(50, 100, 0.5);
  const coreBinomLogpdf = binomial.logpdf(50, 100, 0.5);
  const coreBinomInv = binomial.inv(0.5, 100, 0.5);
  const coreLaplace: LaplaceDistribution = laplace;
  const coreLaplaceInv = coreLaplace.inv(0.5, 0, 1);
  const coreNctSf = noncentralt.sf(1, 10, 2);
  const coreNctLogpdf = noncentralt.logpdf(1, 10, 2);
  const coreNctInv = noncentralt.inv(0.5, 10, 2);
  const coreHypgeomSf = hypgeom.sf(2, 20, 8, 5);
  const coreHypgeomLogpdf = hypgeom.logpdf(2, 20, 8, 5);
  const coreNegbinSf = negbin.sf(3, 5, 0.4);
  const coreNegbinLogpdf = negbin.logpdf(3, 5, 0.4);
  const coreTukeySf = tukey.sf(3, 2, 100);
  const coreNormalMean = coreNormal.mean(0, 1);
  const coreNormalMedian = coreNormal.median(0, 1);
  const coreNormalMode = coreNormal.mode(0, 1);
  const coreNormalVar = coreNormal.variance(0, 1);
  const coreNormalSample = coreNormal.sample(0, 1, rng);
  const coreSkewnormal: SkewnormalDistribution = skewnormal;
  const coreSnPdf = coreSkewnormal.pdf(1, 0, 1, 4);
  const coreSnLogpdf = coreSkewnormal.logpdf(1, 0, 1, 4);
  const coreSnCdf = coreSkewnormal.cdf(1, 0, 1, 4);
  const coreSnSf = coreSkewnormal.sf(1, 0, 1, 4);
  const coreSnInv = coreSkewnormal.inv(0.75, 0, 1, 4);
  const coreSnMean = coreSkewnormal.mean(0, 1, 4);
  const coreSnMedian = coreSkewnormal.median(0, 1, 4);
  const coreSnMode = coreSkewnormal.mode(0, 1, 4);
  const coreSnVar = coreSkewnormal.variance(0, 1, 4);
  const coreSnSample = coreSkewnormal.sample(0, 1, 4, rng);
  const coreNoncentralF: NoncentralFDistribution = noncentralF;
  const coreNcfPdf = coreNoncentralF.pdf(2, 5, 10, 4);
  const coreNcfLogpdf = coreNoncentralF.logpdf(2, 5, 10, 4);
  const coreNcfCdf = coreNoncentralF.cdf(2, 5, 10, 4);
  const coreNcfSf = coreNoncentralF.sf(1e308, 4, 2, 4);
  const coreNcfInv = coreNoncentralF.inv(0.95, 5, 10, 4);
  const coreNcfMean = coreNoncentralF.mean(5, 10, 4);
  const coreNcfVar = coreNoncentralF.variance(5, 10, 4);
  const coreNcfSample = coreNoncentralF.sample(5, 10, 4, rng);
  const coreArcsineMode = arcsine.mode(0, 1);
  const coreKumaraswamyVar = kumaraswamy.variance(2, 3);
  const coreOls = ols(vec, roMat);
  const coreTukey = tukeyhsd([
    [1, 2, 3],
    [4, 5, 6],
  ]);
  const coreWelchDofArr = welchDof(roVec, vec);
  const coreWelchDofStats = welchDof(1.5, 5, 2.5, 10);
  const coreWelchTTest = welchttest(roVec, vec, 1);
  const coreTTest2 = ttest2(roVec, vec, 2, true);
  const coreReg = regresst(roMat, mat);
  const coreAnova: RegressionAnovaResult<Matrix> = coreReg.anova;

  expectType<Exact<typeof coreMean, number>>(true, coreMean);
  expectType<Exact<typeof coreStdevPop, number>>(true, coreStdevPop);
  expectType<Exact<typeof coreStdevSample, number>>(true, coreStdevSample);
  expectType<Exact<typeof coreGamma, number>>(true, coreGamma);
  expectType<Exact<typeof coreUppRegGamma, number>>(true, coreUppRegGamma);
  expectType<Exact<typeof coreNormalPdf, number>>(true, coreNormalPdf);
  expectType<Exact<typeof coreNormalLogpdf, number>>(true, coreNormalLogpdf);
  expectType<Exact<typeof coreNormalCdf, number>>(true, coreNormalCdf);
  expectType<Exact<typeof coreNormalSf, number>>(true, coreNormalSf);
  expectType<Exact<typeof coreNormalInv, number>>(true, coreNormalInv);
  expectType<Exact<typeof coreChisqSf, number>>(true, coreChisqSf);
  expectType<Exact<typeof coreChisqLogpdf, number>>(true, coreChisqLogpdf);
  expectType<Exact<typeof coreBinomSf, number>>(true, coreBinomSf);
  expectType<Exact<typeof coreBinomLogpdf, number>>(true, coreBinomLogpdf);
  expectType<Exact<typeof coreBinomInv, number>>(true, coreBinomInv);
  expectType<Exact<typeof coreLaplaceInv, number>>(true, coreLaplaceInv);
  expectType<Exact<typeof coreNctSf, number>>(true, coreNctSf);
  expectType<Exact<typeof coreNctLogpdf, number>>(true, coreNctLogpdf);
  expectType<Exact<typeof coreNctInv, number>>(true, coreNctInv);
  expectType<Exact<typeof coreHypgeomSf, number>>(true, coreHypgeomSf);
  expectType<Exact<typeof coreHypgeomLogpdf, number>>(true, coreHypgeomLogpdf);
  expectType<Exact<typeof coreNegbinSf, number>>(true, coreNegbinSf);
  expectType<Exact<typeof coreNegbinLogpdf, number>>(true, coreNegbinLogpdf);
  expectType<Exact<typeof coreTukeySf, number>>(true, coreTukeySf);
  expectType<Exact<typeof coreNormalMean, number>>(true, coreNormalMean);
  expectType<Exact<typeof coreNormalMedian, number>>(true, coreNormalMedian);
  expectType<Exact<typeof coreNormalMode, number>>(true, coreNormalMode);
  expectType<Exact<typeof coreNormalVar, number>>(true, coreNormalVar);
  expectType<Exact<typeof coreNormalSample, number>>(true, coreNormalSample);
  expectType<Exact<typeof coreSnPdf, number>>(true, coreSnPdf);
  expectType<Exact<typeof coreSnLogpdf, number>>(true, coreSnLogpdf);
  expectType<Exact<typeof coreSnCdf, number>>(true, coreSnCdf);
  expectType<Exact<typeof coreSnSf, number>>(true, coreSnSf);
  expectType<Exact<typeof coreSnInv, number>>(true, coreSnInv);
  expectType<Exact<typeof coreSnMean, number>>(true, coreSnMean);
  expectType<Exact<typeof coreSnMedian, number>>(true, coreSnMedian);
  expectType<Exact<typeof coreSnMode, number>>(true, coreSnMode);
  expectType<Exact<typeof coreSnVar, number>>(true, coreSnVar);
  expectType<Exact<typeof coreSnSample, number>>(true, coreSnSample);
  expectType<Exact<typeof coreNcfPdf, number>>(true, coreNcfPdf);
  expectType<Exact<typeof coreNcfLogpdf, number>>(true, coreNcfLogpdf);
  expectType<Exact<typeof coreNcfCdf, number>>(true, coreNcfCdf);
  expectType<Exact<typeof coreNcfSf, number>>(true, coreNcfSf);
  expectType<Exact<typeof coreNcfInv, number>>(true, coreNcfInv);
  expectType<Exact<typeof coreNcfMean, number | undefined>>(true, coreNcfMean);
  expectType<Exact<typeof coreNcfVar, number | undefined>>(true, coreNcfVar);
  expectType<Exact<typeof coreNcfSample, number>>(true, coreNcfSample);
  expectType<Exact<typeof coreArcsineMode, undefined>>(true, coreArcsineMode);
  expectType<Exact<typeof coreKumaraswamyVar, number>>(true, coreKumaraswamyVar);
  expectType<Exact<typeof coreOls, OlsResult>>(true, coreOls);
  expectType<Exact<typeof coreTukey, TukeyHsdPairResult[]>>(true, coreTukey);
  expectType<Exact<typeof coreWelchDofArr, number>>(true, coreWelchDofArr);
  expectType<Exact<typeof coreWelchDofStats, number>>(true, coreWelchDofStats);
  expectType<Exact<typeof coreWelchTTest, number>>(true, coreWelchTTest);
  expectType<Exact<typeof coreTTest2, number>>(true, coreTTest2);
  expectType<Exact<typeof coreReg, RegressTResult<Matrix>>>(true, coreReg);
  expectType<Exact<typeof coreAnova, RegressionAnovaResult<Matrix>>>(true, coreAnova);

  const rkOptions: RungeKuttaOptions = {
    f: (t, u) => -2 * t * u,
    h: 0.0625,
    p: 0.9375,
    t0: 0,
    u0: 1,
    order: 4,
  };
  const coreRk = rungekutta(rkOptions);
  expectType<Exact<typeof coreRk, number>>(true, coreRk);

  const coreOptOpts: OptimizeOptions = { tol: 1e-8, maximum: false, maxIter: 500 };
  const coreOptDefault = optimize(integrand, 0, 1);
  const coreOptTol = optimize(integrand, 0, 1, 1e-8);
  const coreOptObj = optimize(integrand, 0, 1, coreOptOpts);
  expectType<Exact<typeof coreOptDefault, OptimizeResult>>(true, coreOptDefault);
  expectType<Exact<typeof coreOptTol, OptimizeResult>>(true, coreOptTol);
  expectType<Exact<typeof coreOptObj, OptimizeResult>>(true, coreOptObj);

  // Pure-core explicit-RNG samplers (ADR-006).
  const rSq = rand(2, rng);
  const rRect = rand(2, 3, rng);
  const rnScalar = randn(rng);
  const rnSq = randn(2, rng);
  const rnRect = randn(2, 3, rng);
  const rgDefault = randg(rng);
  const rgScalar = randg(2, rng);
  const rgSq = randg(2, 2, rng);
  const rgRect = randg(2, 2, 3, rng);

  expectType<Exact<typeof rSq, Matrix>>(true, rSq);
  expectType<Exact<typeof rRect, Matrix>>(true, rRect);
  expectType<Exact<typeof rnScalar, number>>(true, rnScalar);
  expectType<Exact<typeof rnSq, Matrix>>(true, rnSq);
  expectType<Exact<typeof rnRect, Matrix>>(true, rnRect);
  expectType<Exact<typeof rgDefault, number>>(true, rgDefault);
  expectType<Exact<typeof rgScalar, number>>(true, rgScalar);
  expectType<Exact<typeof rgSq, Matrix>>(true, rgSq);
  expectType<Exact<typeof rgRect, Matrix>>(true, rgRect);
}

export function verifyNegativeTypeErrors(): void {
  // @ts-expect-error pure-core normal.pdf requires all 3 arguments (x, mean, std)
  normal.pdf(0, 0);

  // @ts-expect-error pure-core normal.inv requires all 3 arguments (p, mean, std)
  normal.inv(0.5, 0);

  // @ts-expect-error pure-core normal.sample requires an explicit rng argument
  normal.sample(0, 1);

  // @ts-expect-error pure-core skewnormal.sample requires an explicit rng argument
  skewnormal.sample(0, 1, 4);

  // @ts-expect-error pure-core skewnormal.cdf requires all 4 arguments (x, location, scale, alpha)
  skewnormal.cdf(1, 0, 1);

  // @ts-expect-error facade jStat.skewnormal requires all 3 parameters (location, scale, alpha)
  jStat.skewnormal(0, 1);

  // @ts-expect-error facade skewnormal instance logpdf rejects non-numeric scalar arguments
  jStat.skewnormal(0, 1, 4).logpdf('1');

  // @ts-expect-error facade skewnormal instance sf rejects non-numeric scalar arguments
  jStat.skewnormal(0, 1, 4).sf('1');

  // @ts-expect-error pure-core noncentralF.sample requires an explicit rng argument
  noncentralF.sample(5, 10, 4);

  // @ts-expect-error pure-core noncentralF intentionally omits median
  void noncentralF.median;

  // @ts-expect-error pure-core noncentralF intentionally omits mode
  void noncentralF.mode;

  // @ts-expect-error facade jStat.noncentralF intentionally omits static median
  void jStat.noncentralF.median;

  // @ts-expect-error facade jStat.noncentralF intentionally omits static mode
  void jStat.noncentralF.mode;

  // @ts-expect-error facade jStat.noncentralF requires all 3 parameters (df1, df2, ncp)
  jStat.noncentralF(5, 10);

  // @ts-expect-error facade noncentralF instance sf rejects non-numeric scalar arguments
  jStat.noncentralF(5, 10, 4).sf('2');

  // @ts-expect-error facade noncentralF instance logpdf rejects non-numeric scalar arguments
  jStat.noncentralF(5, 10, 4).logpdf('2');

  // @ts-expect-error pure-core rungekutta accepts a RungeKuttaOptions object, not 6 positional args
  rungekutta((t: number, u: number) => t + u, 0.1, 1, 0, 1, 4);

  rungekutta({
    f: (t, u) => t + u,
    h: 0.1,
    p: 1,
    t0: 0,
    u0: 1,
    // @ts-expect-error pure-core rungekutta only allows order 2 or 4
    order: 3,
  });

  // @ts-expect-error mean requires a numeric vector, not a string
  mean('not-a-vector');

  // @ts-expect-error jStat.setRandom requires a callable Rng function
  jStat.setRandom(123);

  // @ts-expect-error facade jStat.rungekutta expects 6 positional args, not an options object
  jStat.rungekutta({ f: (t: number, u: number) => t + u, h: 0.1, p: 1, t0: 0, u0: 1, order: 4 });

  // @ts-expect-error facade jStat.rungekutta only allows order 2 or 4
  jStat.rungekutta((t, u) => t + u, 0.1, 1, 0, 1, 3);

  // @ts-expect-error pure-core randn requires a trailing rng argument
  randn();

  // @ts-expect-error pure-core randn matrix overload requires a trailing rng argument
  randn(2, 2);

  // @ts-expect-error pure-core randg requires a trailing rng argument
  randg(2);

  // @ts-expect-error pure-core randg matrix overload requires a trailing rng argument
  randg(2, 2, 3);

  // @ts-expect-error pure-core rand requires at least rows and colsOrRng
  rand(2);

  // @ts-expect-error jStat.mean rejects non-numeric array elements
  jStat.mean(['a', 'b']);

  // @ts-expect-error pure-core uppRegGamma requires both (a, x) arguments
  uppRegGamma(2);

  // @ts-expect-error pure-core uppRegGamma requires numeric arguments
  uppRegGamma('2', 1);

  // @ts-expect-error facade jStat.uppRegGamma requires both (a, x) arguments
  jStat.uppRegGamma(2);

  // @ts-expect-error facade jStat.uppRegGamma requires numeric arguments
  jStat.uppRegGamma(2, '1');

  // @ts-expect-error pure-core tukey intentionally omits logpdf
  void tukey.logpdf;

  // @ts-expect-error facade jStat.tukey intentionally omits static logpdf
  void jStat.tukey.logpdf;

  // @ts-expect-error pure-core normal.sf requires all 3 arguments (x, mean, std)
  normal.sf(0, 0);

  // @ts-expect-error pure-core normal.logpdf requires all 3 arguments (x, mean, std)
  normal.logpdf(0, 0);

  // @ts-expect-error pure-core binomial.inv requires all 3 arguments (p, n, prob)
  binomial.inv(0.5, 10);

  // @ts-expect-error pure-core laplace.inv requires all 3 arguments (p, mu, b)
  laplace.inv(0.5, 0);

  // @ts-expect-error pure-core laplace.inv requires numeric arguments
  laplace.inv('0.5', 0, 1);

  // @ts-expect-error facade jStat.laplace.inv requires all 3 arguments (p, mu, b)
  jStat.laplace.inv(0.5, 0);

  // @ts-expect-error facade jStat.laplace.inv requires numeric arguments
  jStat.laplace.inv('0.5', 0, 1);

  // @ts-expect-error facade laplace instance inv rejects non-numeric scalar arguments
  jStat.laplace(0, 1).inv('0.5');

  // @ts-expect-error pure-core noncentralt.inv requires all 3 arguments (p, dof, ncp)
  noncentralt.inv(0.5, 10);

  // @ts-expect-error facade jStat.binomial.inv requires numeric arguments
  jStat.binomial.inv('0.5', 10, 0.5);

  // @ts-expect-error facade jStat.noncentralt.inv requires numeric arguments
  jStat.noncentralt.inv(0.5, 10, '2');

  // @ts-expect-error facade instance sf rejects non-numeric scalar arguments
  jStat.normal(0, 1).sf('0');

  // @ts-expect-error facade instance logpdf rejects non-numeric scalar arguments
  jStat.normal(0, 1).logpdf('0');

  // @ts-expect-error pure-core welchDof rejects 3 arguments
  welchDof(1, 5, 2);

  // @ts-expect-error pure-core welchDof rejects mixed vector and number
  welchDof([1, 2, 3], 5);

  // @ts-expect-error pure-core welchttest sides must be numeric
  welchttest([1, 2, 3], [4, 5, 6], true);

  // @ts-expect-error pure-core ttest2 equalVar must be boolean
  ttest2([1, 2, 3], [4, 5, 6], 2, 1);

  // @ts-expect-error facade jStat.welchDof rejects 3 arguments
  jStat.welchDof(1, 5, 2);

  // @ts-expect-error facade jStat.welchDof rejects mixed vector and number
  jStat.welchDof([1, 2, 3], 5);

  // @ts-expect-error facade jStat.welchttest sides must be numeric
  jStat.welchttest([1, 2, 3], [4, 5, 6], true);

  // @ts-expect-error facade jStat.ttest2 equalVar must be boolean
  jStat.ttest2([1, 2, 3], [4, 5, 6], 2, 1);

  // @ts-expect-error pure-core optimize requires a ScalarIntegrand callback
  optimize('not-a-fn', 0, 1);

  // @ts-expect-error pure-core optimize requires numeric bounds
  optimize((x) => x * x, '0', 1);

  // @ts-expect-error pure-core optimize options.tol must be numeric
  optimize((x) => x * x, 0, 1, { tol: '1e-8' });

  // @ts-expect-error pure-core optimize options.maximum must be boolean
  optimize((x) => x * x, 0, 1, { maximum: 1 });

  // @ts-expect-error pure-core optimize options.maxIter must be numeric
  optimize((x) => x * x, 0, 1, { maxIter: '10' });

  // @ts-expect-error facade jStat.optimize requires a ScalarIntegrand callback
  jStat.optimize('not-a-fn', 0, 1);

  // @ts-expect-error facade jStat.optimize requires lower and upper bounds
  jStat.optimize((x) => x * x, 0);

  // @ts-expect-error facade jStat.optimize options.maxIter must be numeric
  jStat.optimize((x) => x * x, 0, 1, { maxIter: '10' });

  jStat([
    [1, 2],
    [3, 4],
  ]).mean(true, function (res) {
    // @ts-expect-error deferred callback result for fullbool=true mean is number, not string
    const wrongType: string = res;
    void wrongType;
  });
}
