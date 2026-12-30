import jStat, {
  JSTAT_V2_VERSION,
  arcsine,
  gammafn,
  jStat as namedJStat,
  kumaraswamy,
  mean,
  normal,
  ols,
  rand,
  randg,
  randn,
  regresst,
  rungekutta,
  stdev,
  tukeyhsd,
  type Dimensions,
  type JStatCallback,
  type JStatInstance,
  type JStatModels,
  type JStatNormalConstructor,
  type JStatNormalInstance,
  type JStatStatic,
  type JStatUtils,
  type Matrix,
  type NormalDistribution,
  type NumericData,
  type OdeDerivative,
  type OlsFTestResult,
  type OlsResult,
  type OlsTTestResult,
  type ReadonlyMatrix,
  type ReadonlyVector,
  type RegressTResult,
  type RegressionAnovaResult,
  type Rng,
  type RungeKuttaOptions,
  type ScalarIntegrand,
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

  expectType<Exact<typeof facadeRk, number>>(true, facadeRk);
  expectType<Exact<typeof facadeRand, Matrix>>(true, facadeRand);
  expectType<Exact<typeof facadeRandnScalar, number>>(true, facadeRandnScalar);
  expectType<Exact<typeof facadeRandnMat, Matrix>>(true, facadeRandnMat);
  expectType<Exact<typeof facadeRandgScalar, number>>(true, facadeRandgScalar);
  expectType<Exact<typeof facadeRandgMat, Matrix>>(true, facadeRandgMat);
  expectType<Exact<typeof facadeNormalSample, number>>(true, facadeNormalSample);

  // Distribution constructors & instances (including ADR-001 and ADR-011).
  const normalCtor: JStatNormalConstructor = jStat.normal;
  const normalDist: JStatNormalInstance = normalCtor(0, 1);
  const cdfScalar = normalDist.cdf(0);
  const cdfVector = normalDist.cdf([0, 1]);
  const pdfScalar = normalDist.pdf(0);
  const invScalar = normalDist.inv(0.5);
  const sampleScalar = normalDist.sample();
  const meanVal = normalDist.mean();
  const varianceVal = normalDist.variance();
  const arcsineMode = jStat.arcsine(0, 1).mode();
  const kumaraswamyVar = jStat.kumaraswamy(2, 3).variance();

  expectType<Exact<typeof cdfScalar, number>>(true, cdfScalar);
  expectType<Exact<typeof cdfVector, JStatInstance>>(true, cdfVector);
  expectType<Exact<typeof pdfScalar, number>>(true, pdfScalar);
  expectType<Exact<typeof invScalar, number>>(true, invScalar);
  expectType<Exact<typeof sampleScalar, number>>(true, sampleScalar);
  expectType<Exact<typeof meanVal, number>>(true, meanVal);
  expectType<Exact<typeof varianceVal, number>>(true, varianceVal);
  expectType<Exact<typeof arcsineMode, undefined>>(true, arcsineMode);
  expectType<Exact<typeof kumaraswamyVar, number>>(true, kumaraswamyVar);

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
  const coreNormal: NormalDistribution = normal;
  const coreNormalPdf = normal.pdf(0, 0, 1);
  const coreNormalCdf = normal.cdf(0, 0, 1);
  const coreNormalInv = normal.inv(0.5, 0, 1);
  const coreNormalMean = coreNormal.mean(0, 1);
  const coreNormalMedian = coreNormal.median(0, 1);
  const coreNormalMode = coreNormal.mode(0, 1);
  const coreNormalVar = coreNormal.variance(0, 1);
  const coreNormalSample = coreNormal.sample(0, 1, rng);
  const coreArcsineMode = arcsine.mode(0, 1);
  const coreKumaraswamyVar = kumaraswamy.variance(2, 3);
  const coreOls = ols(vec, roMat);
  const coreTukey = tukeyhsd([
    [1, 2, 3],
    [4, 5, 6],
  ]);
  const coreReg = regresst(roMat, mat);
  const coreAnova: RegressionAnovaResult<Matrix> = coreReg.anova;

  expectType<Exact<typeof coreMean, number>>(true, coreMean);
  expectType<Exact<typeof coreStdevPop, number>>(true, coreStdevPop);
  expectType<Exact<typeof coreStdevSample, number>>(true, coreStdevSample);
  expectType<Exact<typeof coreGamma, number>>(true, coreGamma);
  expectType<Exact<typeof coreNormalPdf, number>>(true, coreNormalPdf);
  expectType<Exact<typeof coreNormalCdf, number>>(true, coreNormalCdf);
  expectType<Exact<typeof coreNormalInv, number>>(true, coreNormalInv);
  expectType<Exact<typeof coreNormalMean, number>>(true, coreNormalMean);
  expectType<Exact<typeof coreNormalMedian, number>>(true, coreNormalMedian);
  expectType<Exact<typeof coreNormalMode, number>>(true, coreNormalMode);
  expectType<Exact<typeof coreNormalVar, number>>(true, coreNormalVar);
  expectType<Exact<typeof coreNormalSample, number>>(true, coreNormalSample);
  expectType<Exact<typeof coreArcsineMode, undefined>>(true, coreArcsineMode);
  expectType<Exact<typeof coreKumaraswamyVar, number>>(true, coreKumaraswamyVar);
  expectType<Exact<typeof coreOls, OlsResult>>(true, coreOls);
  expectType<Exact<typeof coreTukey, TukeyHsdPairResult[]>>(true, coreTukey);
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

  jStat([
    [1, 2],
    [3, 4],
  ]).mean(true, function (res) {
    // @ts-expect-error deferred callback result for fullbool=true mean is number, not string
    const wrongType: string = res;
    void wrongType;
  });
}
