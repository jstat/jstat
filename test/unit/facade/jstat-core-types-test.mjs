import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import path from 'node:path';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..', '..', '..');
const FACADE_TYPES_PATH = path.join(ROOT_DIR, 'src', 'facade', 'types.ts');
const require = createRequire(import.meta.url);
const apiSurfaceData = require('../../compat/api-surface-data.js');

function formatDiagnostics(diagnostics) {
  return diagnostics
    .map((diag) => {
      const message = ts.flattenDiagnosticMessageText(diag.messageText, '\n');
      if (diag.file && diag.start !== undefined) {
        const { line, character } = diag.file.getLineAndCharacterOfPosition(diag.start);
        return `${path.relative(ROOT_DIR, diag.file.fileName)}:${line + 1}:${character + 1} TS${diag.code}: ${message}`;
      }
      return `TS${diag.code}: ${message}`;
    })
    .join('\n');
}

function compileVirtualFacadeCaller(sourceText, tsconfigName = 'tsconfig.json') {
  const virtualFile = path.join(ROOT_DIR, 'src', 'facade', '__facade_types_probe__.ts');
  const tsconfigPath = path.join(ROOT_DIR, tsconfigName);
  const configRead = ts.readConfigFile(tsconfigPath, ts.sys.readFile);
  assert.strictEqual(configRead.error, undefined, `expected valid ${tsconfigName}`);

  const parsed = ts.parseJsonConfigFileContent(configRead.config, ts.sys, ROOT_DIR);
  const options = { ...parsed.options, noEmit: true };
  const baseHost = ts.createCompilerHost(options);

  const host = {
    ...baseHost,
    fileExists(fileName) {
      if (path.resolve(fileName) === virtualFile) {
        return true;
      }
      return baseHost.fileExists(fileName);
    },
    readFile(fileName) {
      if (path.resolve(fileName) === virtualFile) {
        return sourceText;
      }
      return baseHost.readFile(fileName);
    },
    getSourceFile(fileName, languageVersion, onError, shouldCreateNewSourceFile) {
      if (path.resolve(fileName) === virtualFile) {
        return ts.createSourceFile(fileName, sourceText, languageVersion, true);
      }
      return baseHost.getSourceFile(fileName, languageVersion, onError, shouldCreateNewSourceFile);
    },
  };

  const program = ts.createProgram([virtualFile, FACADE_TYPES_PATH], options, host);
  return {
    program,
    virtualFile,
    diagnostics: ts.getPreEmitDiagnostics(program),
  };
}

describe('src/facade/types.ts TypeScript compile-time contract', () => {
  test('exports bound constructor and instance aliases for all 25 distributions alongside generic declarations', () => {
    const callerSource = `
import type {
  ArcsineDistributionConstructor,
  ArcsineDistributionInstance,
  DistributionInstance,
  JStatArcsineConstructor,
  JStatArcsineInstance,
  JStatBetaConstructor,
  JStatBetaInstance,
  JStatBinomialConstructor,
  JStatBinomialInstance,
  JStatBuilderTarget,
  JStatCauchyConstructor,
  JStatCauchyInstance,
  JStatCentralFConstructor,
  JStatCentralFInstance,
  JStatChisquareConstructor,
  JStatChisquareInstance,
  JStatDistributionInstance,
  JStatDistributionPrototype,
  JStatDistributionStatics,
  JStatExponentialConstructor,
  JStatExponentialInstance,
  JStatGammaConstructor,
  JStatGammaInstance,
  JStatHypgeomConstructor,
  JStatHypgeomInstance,
  JStatInstance,
  JStatInvgammaConstructor,
  JStatInvgammaInstance,
  JStatKumaraswamyConstructor,
  JStatKumaraswamyInstance,
  JStatLaplaceConstructor,
  JStatLaplaceInstance,
  JStatLognormalConstructor,
  JStatLognormalInstance,
  JStatNegbinConstructor,
  JStatNegbinInstance,
  JStatNoncentralFConstructor,
  JStatNoncentralFInstance,
  JStatNoncentraltConstructor,
  JStatNoncentraltInstance,
  JStatNormalConstructor,
  JStatNormalInstance,
  JStatParetoConstructor,
  JStatParetoInstance,
  JStatPoissonConstructor,
  JStatPoissonInstance,
  JStatPrototypeTarget,
  JStatSkewnormalConstructor,
  JStatSkewnormalInstance,
  JStatStatic,
  JStatStudenttConstructor,
  JStatStudenttInstance,
  JStatTriangularConstructor,
  JStatTriangularInstance,
  JStatTukeyConstructor,
  JStatTukeyInstance,
  JStatUniformConstructor,
  JStatUniformInstance,
  JStatWeibullConstructor,
  JStatWeibullInstance,
  NoncentralFDistributionConstructor,
  NoncentralFDistributionInstance,
  NormalDistributionConstructor,
  NormalDistributionInstance,
  SkewnormalDistributionConstructor,
  SkewnormalDistributionInstance,
} from './types.ts';

type Exact<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : never;

function expectType<T extends true>(_ok: T): void {
  void _ok;
}

export function verifyBoundAndGenericDistributions(
  jStat: JStatStatic,
  inst: JStatInstance
): void {
  // Subtype assignability between final facade types and Wave 2 builder targets.
  const builderTarget: JStatBuilderTarget = jStat;
  const protoTarget: JStatPrototypeTarget = inst;
  void builderTarget;
  void protoTarget;

  // All 25 bound constructor aliases match JStatStatic[name] exactly.
  expectType<Exact<JStatStatic['arcsine'], JStatArcsineConstructor>>(true);
  expectType<Exact<JStatStatic['beta'], JStatBetaConstructor>>(true);
  expectType<Exact<JStatStatic['binomial'], JStatBinomialConstructor>>(true);
  expectType<Exact<JStatStatic['cauchy'], JStatCauchyConstructor>>(true);
  expectType<Exact<JStatStatic['centralF'], JStatCentralFConstructor>>(true);
  expectType<Exact<JStatStatic['chisquare'], JStatChisquareConstructor>>(true);
  expectType<Exact<JStatStatic['exponential'], JStatExponentialConstructor>>(true);
  expectType<Exact<JStatStatic['gamma'], JStatGammaConstructor>>(true);
  expectType<Exact<JStatStatic['hypgeom'], JStatHypgeomConstructor>>(true);
  expectType<Exact<JStatStatic['invgamma'], JStatInvgammaConstructor>>(true);
  expectType<Exact<JStatStatic['kumaraswamy'], JStatKumaraswamyConstructor>>(true);
  expectType<Exact<JStatStatic['laplace'], JStatLaplaceConstructor>>(true);
  expectType<Exact<JStatStatic['lognormal'], JStatLognormalConstructor>>(true);
  expectType<Exact<JStatStatic['negbin'], JStatNegbinConstructor>>(true);
  expectType<Exact<JStatStatic['noncentralF'], JStatNoncentralFConstructor>>(true);
  expectType<Exact<JStatStatic['noncentralt'], JStatNoncentraltConstructor>>(true);
  expectType<Exact<JStatStatic['normal'], JStatNormalConstructor>>(true);
  expectType<Exact<JStatStatic['pareto'], JStatParetoConstructor>>(true);
  expectType<Exact<JStatStatic['poisson'], JStatPoissonConstructor>>(true);
  expectType<Exact<JStatStatic['skewnormal'], JStatSkewnormalConstructor>>(true);
  expectType<Exact<JStatStatic['studentt'], JStatStudenttConstructor>>(true);
  expectType<Exact<JStatStatic['triangular'], JStatTriangularConstructor>>(true);
  expectType<Exact<JStatStatic['tukey'], JStatTukeyConstructor>>(true);
  expectType<Exact<JStatStatic['uniform'], JStatUniformConstructor>>(true);
  expectType<Exact<JStatStatic['weibull'], JStatWeibullConstructor>>(true);

  // All 25 bound instance aliases match constructor and prototype return types exactly.
  expectType<Exact<ReturnType<JStatArcsineConstructor>, JStatArcsineInstance>>(true);
  expectType<Exact<ReturnType<JStatBetaConstructor>, JStatBetaInstance>>(true);
  expectType<Exact<ReturnType<JStatBinomialConstructor>, JStatBinomialInstance>>(true);
  expectType<Exact<ReturnType<JStatCauchyConstructor>, JStatCauchyInstance>>(true);
  expectType<Exact<ReturnType<JStatCentralFConstructor>, JStatCentralFInstance>>(true);
  expectType<Exact<ReturnType<JStatChisquareConstructor>, JStatChisquareInstance>>(true);
  expectType<Exact<ReturnType<JStatExponentialConstructor>, JStatExponentialInstance>>(true);
  expectType<Exact<ReturnType<JStatGammaConstructor>, JStatGammaInstance>>(true);
  expectType<Exact<ReturnType<JStatHypgeomConstructor>, JStatHypgeomInstance>>(true);
  expectType<Exact<ReturnType<JStatInvgammaConstructor>, JStatInvgammaInstance>>(true);
  expectType<Exact<ReturnType<JStatKumaraswamyConstructor>, JStatKumaraswamyInstance>>(true);
  expectType<Exact<ReturnType<JStatLaplaceConstructor>, JStatLaplaceInstance>>(true);
  expectType<Exact<ReturnType<JStatLognormalConstructor>, JStatLognormalInstance>>(true);
  expectType<Exact<ReturnType<JStatNegbinConstructor>, JStatNegbinInstance>>(true);
  expectType<Exact<ReturnType<JStatNoncentralFConstructor>, JStatNoncentralFInstance>>(true);
  expectType<Exact<ReturnType<JStatNoncentraltConstructor>, JStatNoncentraltInstance>>(true);
  expectType<Exact<ReturnType<JStatNormalConstructor>, JStatNormalInstance>>(true);
  expectType<Exact<ReturnType<JStatParetoConstructor>, JStatParetoInstance>>(true);
  expectType<Exact<ReturnType<JStatPoissonConstructor>, JStatPoissonInstance>>(true);
  expectType<Exact<ReturnType<JStatSkewnormalConstructor>, JStatSkewnormalInstance>>(true);
  expectType<Exact<ReturnType<JStatStudenttConstructor>, JStatStudenttInstance>>(true);
  expectType<Exact<ReturnType<JStatTriangularConstructor>, JStatTriangularInstance>>(true);
  expectType<Exact<ReturnType<JStatTukeyConstructor>, JStatTukeyInstance>>(true);
  expectType<Exact<ReturnType<JStatUniformConstructor>, JStatUniformInstance>>(true);
  expectType<Exact<ReturnType<JStatWeibullConstructor>, JStatWeibullInstance>>(true);

  // Representative bound consumer calls preserve precise return types and JStatInstance binding.
  const arcsineInst: JStatArcsineInstance = jStat.arcsine(0, 1);
  expectType<Exact<ReturnType<typeof arcsineInst.mode>, undefined>>(true);
  const arcsineMapped = arcsineInst.pdf([0.25, 0.75]);
  expectType<Exact<typeof arcsineMapped, JStatInstance>>(true);

  const hypgeomInst: JStatHypgeomInstance = inst.hypgeom(20, 7, 5);
  const hypgeomScalar = hypgeomInst.pdf(2);
  expectType<Exact<typeof hypgeomScalar, number | false>>(true);

  const centralFInst: JStatCentralFInstance = new jStat.centralF(4, 6);
  expectType<Exact<ReturnType<typeof centralFInst.mean>, number | undefined>>(true);
  expectType<Exact<ReturnType<typeof centralFInst.variance>, number | undefined>>(true);

  const normalCtor: JStatNormalConstructor = jStat.normal;
  const normalInst: JStatNormalInstance = normalCtor(0, 1);
  expectType<Exact<ReturnType<typeof normalInst.mean>, number>>(true);
  expectType<Exact<typeof normalInst.data, JStatInstance | undefined>>(true);

  // M08 special function and instance sf/logpdf/inv probes.
  const uppRegGammaVal = jStat.uppRegGamma(2, 1);
  expectType<Exact<typeof uppRegGammaVal, number>>(true);
  // @ts-expect-error jStat.uppRegGamma requires both (a, x) arguments
  jStat.uppRegGamma(2);
  // @ts-expect-error jStat.uppRegGamma requires numeric arguments
  jStat.uppRegGamma('2', 1);

  const normalSfScalar = normalInst.sf(25);
  const normalLogpdfScalar = normalInst.logpdf(100);
  const normalSfVec = normalInst.sf([0, 1]);
  const normalLogpdfMat = normalInst.logpdf([
    [0, 1],
    [2, 3],
  ]);
  const normalSfInst = normalInst.sf(inst);
  const boundNormalSf = inst.normal(0, 1).sf();
  const boundNormalLogpdf = inst.normal(0, 1).logpdf();
  expectType<Exact<typeof normalSfScalar, number>>(true);
  expectType<Exact<typeof normalLogpdfScalar, number>>(true);
  expectType<Exact<typeof normalSfVec, JStatInstance>>(true);
  expectType<Exact<typeof normalLogpdfMat, JStatInstance>>(true);
  expectType<Exact<typeof normalSfInst, JStatInstance>>(true);
  expectType<Exact<typeof boundNormalSf, JStatInstance>>(true);
  expectType<Exact<typeof boundNormalLogpdf, JStatInstance>>(true);

  // hypgeom and negbin instance logpdf/sf always return number (unlike pdf returning number | false).
  const hypgeomLogpdfScalar = hypgeomInst.logpdf(2);
  const hypgeomSfScalar = hypgeomInst.sf(2);
  const negbinInst: JStatNegbinInstance = inst.negbin(5, 0.4);
  const negbinLogpdfScalar = negbinInst.logpdf(3);
  const negbinSfScalar = negbinInst.sf(3);
  expectType<Exact<typeof hypgeomLogpdfScalar, number>>(true);
  expectType<Exact<typeof hypgeomSfScalar, number>>(true);
  expectType<Exact<typeof negbinLogpdfScalar, number>>(true);
  expectType<Exact<typeof negbinSfScalar, number>>(true);

  // @ts-expect-error instance sf rejects non-numeric scalar arguments
  normalInst.sf('0');
  // @ts-expect-error instance logpdf rejects non-numeric scalar arguments
  normalInst.logpdf('0');
  // @ts-expect-error jStat.binomial.inv requires all 3 arguments (p, n, prob)
  jStat.binomial.inv(0.5, 10);
  // @ts-expect-error jStat.noncentralt.inv requires all 3 arguments (p, dof, ncp)
  jStat.noncentralt.inv(0.5, 10);

  // Bounded & tukey static sf/logpdf contracts (tukey intentionally omits logpdf).
  const arcsineSfVal = jStat.arcsine.sf(0.5, 0, 1);
  const arcsineLogpdfVal = jStat.arcsine.logpdf(0.5, 0, 1);
  const betaSfVal = jStat.beta.sf(0.99, 2, 10);
  const betaLogpdfVal = jStat.beta.logpdf(0.5, 1000, 5000);
  const kumaraswamySfVal = jStat.kumaraswamy.sf(0.5, 2, 3);
  const kumaraswamyLogpdfVal = jStat.kumaraswamy.logpdf(0.5, 2, 3);
  const paretoSfVal = jStat.pareto.sf(4, 2, 3);
  const paretoLogpdfVal = jStat.pareto.logpdf(4, 2, 3);
  const triangularSfVal = jStat.triangular.sf(5, 1, 11, 5);
  const triangularLogpdfVal = jStat.triangular.logpdf(5, 1, 11, 5);
  const tukeySfVal = jStat.tukey.sf(3, 2, 100);
  const uniformSfVal = jStat.uniform.sf(0.5, 0, 1);
  const uniformLogpdfVal = jStat.uniform.logpdf(0.5, 0, 1);
  expectType<Exact<typeof arcsineSfVal, number>>(true);
  expectType<Exact<typeof arcsineLogpdfVal, number>>(true);
  expectType<Exact<typeof betaSfVal, number>>(true);
  expectType<Exact<typeof betaLogpdfVal, number>>(true);
  expectType<Exact<typeof kumaraswamySfVal, number>>(true);
  expectType<Exact<typeof kumaraswamyLogpdfVal, number>>(true);
  expectType<Exact<typeof paretoSfVal, number>>(true);
  expectType<Exact<typeof paretoLogpdfVal, number>>(true);
  expectType<Exact<typeof triangularSfVal, number>>(true);
  expectType<Exact<typeof triangularLogpdfVal, number>>(true);
  expectType<Exact<typeof tukeySfVal, number>>(true);
  expectType<Exact<typeof uniformSfVal, number>>(true);
  expectType<Exact<typeof uniformLogpdfVal, number>>(true);
  // @ts-expect-error tukey intentionally omits logpdf
  void jStat.tukey.logpdf;

  // Gamma-family static sf/logpdf contracts.
  const centralFSfVal = jStat.centralF.sf(1e308, 4, 2);
  const centralFLogpdfVal = jStat.centralF.logpdf(1e308, 4, 2);
  const chisquareSfVal = jStat.chisquare.sf(161.1336015828745, 4);
  const chisquareLogpdfVal = jStat.chisquare.logpdf(1000, 4);
  const exponentialSfVal = jStat.exponential.sf(500, 1);
  const exponentialLogpdfVal = jStat.exponential.logpdf(1000, 1);
  const gammaSfVal = jStat.gamma.sf(100, 2, 1);
  const gammaLogpdfVal = jStat.gamma.logpdf(1000, 5, 1);
  const invgammaSfVal = jStat.invgamma.sf(1e10, 5, 2);
  const invgammaLogpdfVal = jStat.invgamma.logpdf(1e300, 2, 1);
  const weibullSfVal = jStat.weibull.sf(10, 1, 2);
  const weibullLogpdfVal = jStat.weibull.logpdf(100, 1, 2);
  const noncentralFCtor: JStatNoncentralFConstructor = jStat.noncentralF;
  const noncentralFInst: JStatNoncentralFInstance = noncentralFCtor(5, 10, 4);
  const noncentralFNewInst: JStatNoncentralFInstance = new jStat.noncentralF(3, 20, 12);
  const noncentralFBoundInst: JStatNoncentralFInstance = inst.noncentralF(5, 10, 4);
  const noncentralFPdfVal = jStat.noncentralF.pdf(2, 5, 10, 4);
  const noncentralFCdfVal = jStat.noncentralF.cdf(2, 5, 10, 4);
  const noncentralFSfVal = jStat.noncentralF.sf(1e308, 4, 2, 4);
  const noncentralFLogpdfVal = jStat.noncentralF.logpdf(2, 5, 10, 4);
  const noncentralFInvVal = jStat.noncentralF.inv(0.95, 5, 10, 4);
  const noncentralFMeanVal = noncentralFInst.mean();
  const noncentralFVarVal = noncentralFInst.variance();
  const noncentralFSampleVal = noncentralFNewInst.sample();
  const noncentralFBoundCdf = noncentralFBoundInst.cdf();
  expectType<Exact<typeof centralFSfVal, number>>(true);
  expectType<Exact<typeof centralFLogpdfVal, number>>(true);
  expectType<Exact<typeof chisquareSfVal, number>>(true);
  expectType<Exact<typeof chisquareLogpdfVal, number>>(true);
  expectType<Exact<typeof exponentialSfVal, number>>(true);
  expectType<Exact<typeof exponentialLogpdfVal, number>>(true);
  expectType<Exact<typeof gammaSfVal, number>>(true);
  expectType<Exact<typeof gammaLogpdfVal, number>>(true);
  expectType<Exact<typeof invgammaSfVal, number>>(true);
  expectType<Exact<typeof invgammaLogpdfVal, number>>(true);
  expectType<Exact<typeof weibullSfVal, number>>(true);
  expectType<Exact<typeof weibullLogpdfVal, number>>(true);
  expectType<Exact<typeof noncentralFPdfVal, number>>(true);
  expectType<Exact<typeof noncentralFCdfVal, number>>(true);
  expectType<Exact<typeof noncentralFSfVal, number>>(true);
  expectType<Exact<typeof noncentralFLogpdfVal, number>>(true);
  expectType<Exact<typeof noncentralFInvVal, number>>(true);
  expectType<Exact<typeof noncentralFMeanVal, number | undefined>>(true);
  expectType<Exact<typeof noncentralFVarVal, number | undefined>>(true);
  expectType<Exact<typeof noncentralFSampleVal, number>>(true);
  expectType<Exact<typeof noncentralFBoundCdf, JStatInstance>>(true);
  // @ts-expect-error noncentralF intentionally omits static median
  void jStat.noncentralF.median;
  // @ts-expect-error noncentralF intentionally omits static mode
  void jStat.noncentralF.mode;
  // @ts-expect-error jStat.noncentralF requires all 3 parameters (df1, df2, ncp)
  jStat.noncentralF(5, 10);
  // @ts-expect-error jStat.noncentralF.cdf requires all 4 arguments (x, df1, df2, ncp)
  jStat.noncentralF.cdf(2, 5, 10);
  // @ts-expect-error noncentralF instance sf rejects non-numeric scalar arguments
  noncentralFInst.sf('2');

  // Discrete static sf/logpdf/inv and binomial prototype inv contracts.
  const binomialSfVal = jStat.binomial.sf(50, 100, 0.5);
  const binomialLogpdfVal = jStat.binomial.logpdf(5000, 10000, 0.5);
  const binomialInvVal = jStat.binomial.inv(0.016462853, 200, 0.3);
  const binomialInst = jStat.binomial(10, 0.5);
  const binomialInstInvScalar = binomialInst.inv(0.5);
  const binomialInstInvVec = binomialInst.inv([0.2, 0.5, 0.8]);
  const hypgeomSfVal = jStat.hypgeom.sf(9, 100, 10, 10);
  const hypgeomLogpdfVal = jStat.hypgeom.logpdf(2, 20, 8, 5);
  const negbinSfVal = jStat.negbin.sf(1, 1e-10, 0.25);
  const negbinLogpdfVal = jStat.negbin.logpdf(3, 0.5, 0.4);
  const poissonSfVal = jStat.poisson.sf(50, 10);
  const poissonLogpdfVal = jStat.poisson.logpdf(4000, 4000);
  expectType<Exact<typeof binomialSfVal, number>>(true);
  expectType<Exact<typeof binomialLogpdfVal, number>>(true);
  expectType<Exact<typeof binomialInvVal, number>>(true);
  expectType<Exact<typeof binomialInstInvScalar, number>>(true);
  expectType<Exact<typeof binomialInstInvVec, JStatInstance>>(true);
  expectType<Exact<typeof hypgeomSfVal, number>>(true);
  expectType<Exact<typeof hypgeomLogpdfVal, number>>(true);
  expectType<Exact<typeof negbinSfVal, number>>(true);
  expectType<Exact<typeof negbinLogpdfVal, number>>(true);
  expectType<Exact<typeof poissonSfVal, number>>(true);
  expectType<Exact<typeof poissonLogpdfVal, number>>(true);

  // Location-family static sf/logpdf/inv and noncentralt prototype inv contracts.
  const normalSfVal = jStat.normal.sf(25, 0, 1);
  const normalLogpdfVal = jStat.normal.logpdf(100, 0, 1);
  const lognormalSfVal = jStat.lognormal.sf(Math.exp(25), 0, 1);
  const lognormalLogpdfVal = jStat.lognormal.logpdf(Math.exp(100), 0, 1);
  const cauchySfVal = jStat.cauchy.sf(1e12, 0, 1);
  const cauchyLogpdfVal = jStat.cauchy.logpdf(1e200, 0, 1);
  const laplaceSfVal = jStat.laplace.sf(100, 0, 1);
  const laplaceLogpdfVal = jStat.laplace.logpdf(1000, 0, 1);
  const laplaceInvVal = jStat.laplace.inv(0.5, 0, 1);
  const laplaceInst = jStat.laplace(0, 1);
  const laplaceInstInvScalar = laplaceInst.inv(0.5);
  const laplaceInstInvVec = laplaceInst.inv([0.2, 0.5, 0.8]);
  const studenttSfVal = jStat.studentt.sf(10, 400);
  const studenttLogpdfVal = jStat.studentt.logpdf(100, 10);
  const noncentraltSfVal = jStat.noncentralt.sf(1e6, 2, 1e6);
  const noncentraltLogpdfVal = jStat.noncentralt.logpdf(1e6, 2, 1e6);
  const noncentraltInvVal = jStat.noncentralt.inv(0.99, 10, 40);
  const noncentraltInst = jStat.noncentralt(10, 2);
  const noncentraltInstInvScalar = noncentraltInst.inv(0.5);
  const noncentraltInstInvVec = noncentraltInst.inv([0.2, 0.5, 0.8]);
  const skewnormalCtor: JStatSkewnormalConstructor = jStat.skewnormal;
  const skewnormalInst: JStatSkewnormalInstance = skewnormalCtor(0, 1, 4);
  const skewnormalNewInst: JStatSkewnormalInstance = new jStat.skewnormal(2, 3, -2.5);
  const skewnormalBoundInst: JStatSkewnormalInstance = inst.skewnormal(0, 1, 4);
  const skewnormalPdfVal = jStat.skewnormal.pdf(1, 0, 1, 4);
  const skewnormalCdfVal = jStat.skewnormal.cdf(1, 0, 1, 4);
  const skewnormalSfVal = jStat.skewnormal.sf(1, 0, 1, 4);
  const skewnormalLogpdfVal = jStat.skewnormal.logpdf(1, 0, 1, 4);
  const skewnormalInvVal = jStat.skewnormal.inv(0.75, 0, 1, 4);
  const skewnormalMeanVal = skewnormalInst.mean();
  const skewnormalMedianVal = skewnormalInst.median();
  const skewnormalModeVal = skewnormalInst.mode();
  const skewnormalVarVal = skewnormalInst.variance();
  const skewnormalSampleVal = skewnormalNewInst.sample();
  const skewnormalBoundCdf = skewnormalBoundInst.cdf();
  expectType<Exact<typeof normalSfVal, number>>(true);
  expectType<Exact<typeof normalLogpdfVal, number>>(true);
  expectType<Exact<typeof lognormalSfVal, number>>(true);
  expectType<Exact<typeof lognormalLogpdfVal, number>>(true);
  expectType<Exact<typeof cauchySfVal, number>>(true);
  expectType<Exact<typeof cauchyLogpdfVal, number>>(true);
  expectType<Exact<typeof laplaceSfVal, number>>(true);
  expectType<Exact<typeof laplaceLogpdfVal, number>>(true);
  expectType<Exact<typeof laplaceInvVal, number>>(true);
  expectType<Exact<typeof laplaceInstInvScalar, number>>(true);
  expectType<Exact<typeof laplaceInstInvVec, JStatInstance>>(true);
  expectType<Exact<typeof studenttSfVal, number>>(true);
  expectType<Exact<typeof studenttLogpdfVal, number>>(true);
  expectType<Exact<typeof noncentraltSfVal, number>>(true);
  expectType<Exact<typeof noncentraltLogpdfVal, number>>(true);
  expectType<Exact<typeof noncentraltInvVal, number>>(true);
  expectType<Exact<typeof noncentraltInstInvScalar, number>>(true);
  expectType<Exact<typeof noncentraltInstInvVec, JStatInstance>>(true);
  expectType<Exact<typeof skewnormalPdfVal, number>>(true);
  expectType<Exact<typeof skewnormalCdfVal, number>>(true);
  expectType<Exact<typeof skewnormalSfVal, number>>(true);
  expectType<Exact<typeof skewnormalLogpdfVal, number>>(true);
  expectType<Exact<typeof skewnormalInvVal, number>>(true);
  expectType<Exact<typeof skewnormalMeanVal, number>>(true);
  expectType<Exact<typeof skewnormalMedianVal, number>>(true);
  expectType<Exact<typeof skewnormalModeVal, number>>(true);
  expectType<Exact<typeof skewnormalVarVal, number>>(true);
  expectType<Exact<typeof skewnormalSampleVal, number>>(true);
  expectType<Exact<typeof skewnormalBoundCdf, JStatInstance>>(true);

  // @ts-expect-error jStat.laplace.inv requires all 3 arguments (p, mu, b)
  jStat.laplace.inv(0.5, 0);
  // @ts-expect-error laplace instance inv rejects non-numeric scalar arguments
  laplaceInst.inv('0.5');
  // @ts-expect-error jStat.skewnormal requires all 3 parameters (location, scale, alpha)
  jStat.skewnormal(0, 1);
  // @ts-expect-error jStat.skewnormal.cdf requires all 4 arguments (x, location, scale, alpha)
  jStat.skewnormal.cdf(1, 0, 1);
  // @ts-expect-error skewnormal instance sf rejects non-numeric scalar arguments
  skewnormalInst.sf('1');

  // Generic declarations remain accessible with custom receiver types.
  type CustomReceiver = { readonly tag: 'custom' };
  expectType<
    Exact<
      ArcsineDistributionInstance<CustomReceiver>,
      DistributionInstance<CustomReceiver, number, number, undefined, number>
    >
  >(true);
  expectType<
    Exact<ReturnType<ArcsineDistributionConstructor<CustomReceiver>>, ArcsineDistributionInstance<CustomReceiver>>
  >(true);
  expectType<
    Exact<ReturnType<NormalDistributionConstructor<CustomReceiver>>, NormalDistributionInstance<CustomReceiver>>
  >(true);
  expectType<
    Exact<
      ReturnType<NoncentralFDistributionConstructor<CustomReceiver>>,
      NoncentralFDistributionInstance<CustomReceiver>
    >
  >(true);
  expectType<
    Exact<
      ReturnType<SkewnormalDistributionConstructor<CustomReceiver>>,
      SkewnormalDistributionInstance<CustomReceiver>
    >
  >(true);
  expectType<Exact<JStatDistributionStatics<CustomReceiver>['noncentralF'], NoncentralFDistributionConstructor<CustomReceiver>>>(true);
  expectType<Exact<ReturnType<JStatDistributionPrototype<CustomReceiver>['noncentralF']>, NoncentralFDistributionInstance<CustomReceiver>>>(true);
  expectType<Exact<JStatDistributionStatics<CustomReceiver>['normal'], NormalDistributionConstructor<CustomReceiver>>>(true);
  expectType<Exact<ReturnType<JStatDistributionPrototype<CustomReceiver>['normal']>, NormalDistributionInstance<CustomReceiver>>>(true);
  expectType<Exact<JStatDistributionStatics<CustomReceiver>['skewnormal'], SkewnormalDistributionConstructor<CustomReceiver>>>(true);
  expectType<Exact<ReturnType<JStatDistributionPrototype<CustomReceiver>['skewnormal']>, SkewnormalDistributionInstance<CustomReceiver>>>(true);
  expectType<Exact<JStatDistributionInstance, DistributionInstance<JStatInstance>>>(true);
}
`;

    for (const tsconfigName of ['tsconfig.json', 'tsconfig.build.json']) {
      const { diagnostics } = compileVirtualFacadeCaller(callerSource, tsconfigName);
      assert.strictEqual(
        diagnostics.length,
        0,
        `${tsconfigName}:\n${formatDiagnostics(diagnostics)}`
      );
    }
  });

  test('create static and prototype signatures accept square and rectangular factories and reject missing callback', () => {
    const callerSource = `
import type { JStatBuilderTarget, JStatInstance, JStatStatic } from './types.ts';
import { create as coreCreate } from '../core/matrix.ts';

type Exact<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : never;

function expectType<T extends true>(_ok: T): void {
  void _ok;
}

export function verifyCreateSignatures(
  jStat: JStatStatic,
  inst: JStatInstance,
  builder: JStatBuilderTarget
): void {
  // Core create remains directly assignable onto JStatBuilderTarget.
  builder.create = coreCreate;

  // Valid static square and rectangular factory calls.
  const sqNum = jStat.create(2, (r, c) => r + c);
  const rectNum = jStat.create(2, 3, (r, c) => r * 10 + c);
  const sqStr = jStat.create(2, (r, c) => \`\${r}:\${c}\`);
  expectType<Exact<typeof sqNum, number[][]>>(true);
  expectType<Exact<typeof rectNum, number[][]>>(true);
  expectType<Exact<typeof sqStr, string[][]>>(true);

  // Valid prototype square and rectangular factory calls.
  const protoSq = inst.create(2, (r, c) => r + c);
  const protoRect = inst.create(2, 3, (r, c) => r * c);
  expectType<Exact<typeof protoSq, JStatInstance>>(true);
  expectType<Exact<typeof protoRect, JStatInstance>>(true);

  // @ts-expect-error static create rejects two numeric dimensions without a callback
  jStat.create(2, 3);
  // @ts-expect-error static create rejects a single numeric dimension without a callback
  jStat.create(2);
  // @ts-expect-error prototype create rejects two numeric dimensions without a callback
  inst.create(2, 3);
  // @ts-expect-error prototype create rejects a single numeric dimension without a callback
  inst.create(2);
}
`;

    for (const tsconfigName of ['tsconfig.json', 'tsconfig.build.json']) {
      const { diagnostics } = compileVirtualFacadeCaller(callerSource, tsconfigName);
      assert.strictEqual(
        diagnostics.length,
        0,
        `${tsconfigName}:\n${formatDiagnostics(diagnostics)}`
      );
    }
  });

  test('JStatStatic and JStatInstance property surfaces match api-surface-data.js exactly', () => {
    const probeSource = `
import type {
  JStatDistributionInstance,
  JStatInstance,
  JStatModels,
  JStatStatic,
  JStatUtils,
} from './types.ts';

export type SurfaceProbe = {
  staticType: JStatStatic;
  instanceType: JStatInstance;
  utilsType: JStatUtils;
  modelsType: JStatModels;
  distInstType: JStatDistributionInstance;
};
`;

    const { program, virtualFile, diagnostics } = compileVirtualFacadeCaller(probeSource);
    assert.strictEqual(diagnostics.length, 0, formatDiagnostics(diagnostics));

    const checker = program.getTypeChecker();
    const sf = program.getSourceFile(virtualFile);
    assert.ok(sf);
    const modSym = checker.getSymbolAtLocation(sf);
    assert.ok(modSym);
    const probeSym = checker.getExportsOfModule(modSym).find((s) => s.name === 'SurfaceProbe');
    assert.ok(probeSym);
    const probeType = checker.getDeclaredTypeOfSymbol(probeSym);

    function propNames(type, exclude = []) {
      const skip = new Set(exclude);
      return type
        .getProperties()
        .map((p) => p.name)
        .filter((n) => !skip.has(n))
        .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
    }

    const staticType = checker.getTypeOfSymbolAtLocation(probeType.getProperty('staticType'), sf);
    const instanceType = checker.getTypeOfSymbolAtLocation(
      probeType.getProperty('instanceType'),
      sf
    );
    const utilsType = checker.getTypeOfSymbolAtLocation(probeType.getProperty('utilsType'), sf);
    const modelsType = checker.getTypeOfSymbolAtLocation(probeType.getProperty('modelsType'), sf);
    const distInstType = checker.getTypeOfSymbolAtLocation(
      probeType.getProperty('distInstType'),
      sf
    );

    assert.deepEqual(propNames(staticType, ['prototype']), [
      ...apiSurfaceData.EXPECTED_STATIC_KEYS,
    ]);
    assert.deepEqual(propNames(instanceType), [...apiSurfaceData.EXPECTED_PROTOTYPE_KEYS_V2]);
    assert.deepEqual(propNames(utilsType), [...apiSurfaceData.EXPECTED_UTILS_KEYS]);
    assert.deepEqual(propNames(modelsType), [...apiSurfaceData.EXPECTED_MODELS_KEYS]);
    assert.deepEqual(propNames(distInstType, ['_a', '_b', '_c', 'data']), [
      ...apiSurfaceData.EXPECTED_DISTRIBUTION_PROTO_METHODS,
    ]);

    let totalDistStatics = 0;
    for (const dist of apiSurfaceData.EXPECTED_DISTRIBUTION_NAMES) {
      const distProp = staticType.getProperty(dist);
      assert.ok(distProp, `missing static distribution ${dist}`);
      const distType = checker.getTypeOfSymbolAtLocation(distProp, sf);
      const actual = propNames(distType, ['prototype']);
      assert.deepEqual(actual, [...apiSurfaceData.EXPECTED_DISTRIBUTION_STATIC_METHODS[dist]]);
      totalDistStatics += actual.length;
    }
    assert.strictEqual(totalDistStatics, 211);
  });
});
