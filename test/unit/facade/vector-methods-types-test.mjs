import assert from 'node:assert/strict';
import path from 'node:path';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..', '..', '..');
const VECTOR_METHODS_PATH = path.join(ROOT_DIR, 'src', 'facade', 'vector-methods.ts');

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

function compileVirtualCaller(sourceText, tsconfigName) {
  const virtualFile = path.join(ROOT_DIR, 'src', 'facade', '__vector_methods_types_probe__.ts');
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

  const program = ts.createProgram([virtualFile, VECTOR_METHODS_PATH], options, host);
  return ts.getPreEmitDiagnostics(program);
}

describe('src/facade/vector-methods.ts TypeScript compile-time contract', () => {
  test('verifies all 37 static return types, all 30 prototype methods & overloads, callback bindings, and negative checks', () => {
    const callerSource = `
import type { NumericData, Vector } from '../core/types.ts';
import { createBaseJStat } from './jstat.ts';
import type {
  CumulativeVectorProtoMethod,
  FlaggedScalarVectorProtoMethod,
  JStatBuilderTarget,
  JStatInstance,
  JStatModeValue,
  JStatStatic,
  OptionalScalarVectorProtoMethod,
  QuartilesTuple,
  ScalarVectorProtoMethod,
  VectorOutputProtoMethod,
} from './types.ts';
import {
  attachVectorMethods,
  attachVectorPrototype,
  attachVectorStatics,
} from './vector-methods.ts';

type Exact<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : never;

function expectType<T extends true>(_ok: T): void {
  void _ok;
}

export function verifyAll37VectorStatics(jStat: JStatStatic): void {
  const built: JStatBuilderTarget = attachVectorMethods(createBaseJStat());
  attachVectorStatics(built);
  attachVectorPrototype(built.prototype);

  const vec = [1, 2, 3, 4];
  const mat = [
    [1, 2],
    [3, 4],
  ];

  // All 37 static vector signatures and exact return types.
  const sSum = jStat.sum(vec);
  const sSumsqrd = jStat.sumsqrd(vec);
  const sSumsqerr = jStat.sumsqerr(vec);
  const sSumrow = jStat.sumrow(vec);
  const sProduct = jStat.product(vec);
  const sMin = jStat.min(vec);
  const sMax = jStat.max(vec);
  const sUniqueNum = jStat.unique(vec);
  const sUniqueStr = jStat.unique(['a', 'b', 'a']);
  const sMean = jStat.mean(vec);
  const sMeansqerr = jStat.meansqerr(vec);
  const sGeomean = jStat.geomean(vec);
  const sMedian = jStat.median(vec);
  const sCumsum = jStat.cumsum(vec);
  const sCumprod = jStat.cumprod(vec);
  const sDiff = jStat.diff(vec);
  const sRankNum = jStat.rank(vec);
  const sRankStr = jStat.rank(['b', 'a']);
  const sMode = jStat.mode(vec);
  const sRange = jStat.range(vec);
  const sVarianceDefault = jStat.variance(vec);
  const sVarianceFlag = jStat.variance(vec, true);
  const sVarianceNum = jStat.variance(vec, 1);
  const sPooledVariance = jStat.pooledvariance(mat);
  const sDeviation = jStat.deviation(vec);
  const sStdevDefault = jStat.stdev(vec);
  const sStdevFlag = jStat.stdev(vec, true);
  const sStdevNum = jStat.stdev(vec, 1);
  const sPooledStdev = jStat.pooledstdev(mat);
  const sMeandev = jStat.meandev(vec);
  const sMeddev = jStat.meddev(vec);
  const sCoeffvar = jStat.coeffvar(vec);
  const sQuartiles = jStat.quartiles(vec);
  const sQuantilesDefault = jStat.quantiles(vec, [0.25, 0.75]);
  const sQuantilesParams = jStat.quantiles(vec, [0.25, 0.75], 0, 0);
  const sPercentileDefault = jStat.percentile(vec, 0.5);
  const sPercentileExcl = jStat.percentile(vec, 0.5, true);
  const sPosDefault = jStat.percentileOfScore(vec, 2);
  const sPosStrict = jStat.percentileOfScore(vec, 2, 'strict');
  const sHistDefault = jStat.histogram(vec);
  const sHistBins = jStat.histogram(vec, 5);
  const sCovariance = jStat.covariance(vec, vec);
  const sCorrcoeff = jStat.corrcoeff(vec, vec);
  const sSpearman = jStat.spearmancoeff(vec, vec);
  const sStanMoment = jStat.stanMoment(vec, 2);
  const sSkewness = jStat.skewness(vec);
  const sKurtosis = jStat.kurtosis(vec);

  expectType<Exact<typeof sSum, number>>(true);
  expectType<Exact<typeof sSumsqrd, number>>(true);
  expectType<Exact<typeof sSumsqerr, number>>(true);
  expectType<Exact<typeof sSumrow, number>>(true);
  expectType<Exact<typeof sProduct, number>>(true);
  expectType<Exact<typeof sMin, number | undefined>>(true);
  expectType<Exact<typeof sMax, number | undefined>>(true);
  expectType<Exact<typeof sUniqueNum, number[]>>(true);
  expectType<Exact<typeof sUniqueStr, string[]>>(true);
  expectType<Exact<typeof sMean, number>>(true);
  expectType<Exact<typeof sMeansqerr, number>>(true);
  expectType<Exact<typeof sGeomean, number>>(true);
  expectType<Exact<typeof sMedian, number>>(true);
  expectType<Exact<typeof sCumsum, Vector>>(true);
  expectType<Exact<typeof sCumprod, Vector>>(true);
  expectType<Exact<typeof sDiff, Vector>>(true);
  expectType<Exact<typeof sRankNum, Vector>>(true);
  expectType<Exact<typeof sRankStr, Vector>>(true);
  expectType<Exact<typeof sMode, JStatModeValue>>(true);
  expectType<Exact<typeof sRange, number>>(true);
  expectType<Exact<typeof sVarianceDefault, number>>(true);
  expectType<Exact<typeof sVarianceFlag, number>>(true);
  expectType<Exact<typeof sVarianceNum, number>>(true);
  expectType<Exact<typeof sPooledVariance, number>>(true);
  expectType<Exact<typeof sDeviation, Vector>>(true);
  expectType<Exact<typeof sStdevDefault, number>>(true);
  expectType<Exact<typeof sStdevFlag, number>>(true);
  expectType<Exact<typeof sStdevNum, number>>(true);
  expectType<Exact<typeof sPooledStdev, number>>(true);
  expectType<Exact<typeof sMeandev, number>>(true);
  expectType<Exact<typeof sMeddev, number>>(true);
  expectType<Exact<typeof sCoeffvar, number>>(true);
  expectType<Exact<typeof sQuartiles, QuartilesTuple>>(true);
  expectType<Exact<typeof sQuantilesDefault, Vector>>(true);
  expectType<Exact<typeof sQuantilesParams, Vector>>(true);
  expectType<Exact<typeof sPercentileDefault, number | undefined>>(true);
  expectType<Exact<typeof sPercentileExcl, number | undefined>>(true);
  expectType<Exact<typeof sPosDefault, number>>(true);
  expectType<Exact<typeof sPosStrict, number>>(true);
  expectType<Exact<typeof sHistDefault, Vector>>(true);
  expectType<Exact<typeof sHistBins, Vector>>(true);
  expectType<Exact<typeof sCovariance, number>>(true);
  expectType<Exact<typeof sCorrcoeff, number>>(true);
  expectType<Exact<typeof sSpearman, number>>(true);
  expectType<Exact<typeof sStanMoment, number>>(true);
  expectType<Exact<typeof sSkewness, number>>(true);
  expectType<Exact<typeof sKurtosis, number>>(true);
}

export function verifyAll30PrototypeOverloads(
  inst: JStatInstance,
  boolFlag: boolean,
  flagOrNum: boolean | number
): void {
  // Confirm every one of the 15 scalar prototype methods shares ScalarVectorProtoMethod.
  expectType<Exact<JStatInstance['sum'], ScalarVectorProtoMethod<JStatInstance>>>(true);
  expectType<Exact<JStatInstance['sumsqrd'], ScalarVectorProtoMethod<JStatInstance>>>(true);
  expectType<Exact<JStatInstance['sumsqerr'], ScalarVectorProtoMethod<JStatInstance>>>(true);
  expectType<Exact<JStatInstance['sumrow'], ScalarVectorProtoMethod<JStatInstance>>>(true);
  expectType<Exact<JStatInstance['product'], ScalarVectorProtoMethod<JStatInstance>>>(true);
  expectType<Exact<JStatInstance['mean'], ScalarVectorProtoMethod<JStatInstance>>>(true);
  expectType<Exact<JStatInstance['meansqerr'], ScalarVectorProtoMethod<JStatInstance>>>(true);
  expectType<Exact<JStatInstance['geomean'], ScalarVectorProtoMethod<JStatInstance>>>(true);
  expectType<Exact<JStatInstance['median'], ScalarVectorProtoMethod<JStatInstance>>>(true);
  expectType<Exact<JStatInstance['range'], ScalarVectorProtoMethod<JStatInstance>>>(true);
  expectType<Exact<JStatInstance['meandev'], ScalarVectorProtoMethod<JStatInstance>>>(true);
  expectType<Exact<JStatInstance['meddev'], ScalarVectorProtoMethod<JStatInstance>>>(true);
  expectType<Exact<JStatInstance['coeffvar'], ScalarVectorProtoMethod<JStatInstance>>>(true);
  expectType<Exact<JStatInstance['skewness'], ScalarVectorProtoMethod<JStatInstance>>>(true);
  expectType<Exact<JStatInstance['kurtosis'], ScalarVectorProtoMethod<JStatInstance>>>(true);

  // All 7 overloads of ScalarVectorProtoMethod.
  const sumDefault = inst.sum();
  const sumTrue = inst.sum(true);
  const sumFalse = inst.sum(false);
  const sumBool = inst.sum(boolFlag);
  const sumCb = inst.sum(function (res) {
    expectType<Exact<typeof this, JStatInstance>>(true);
    expectType<Exact<typeof res, number | Vector>>(true);
  });
  const sumTrueCb = inst.sum(true, function (res) {
    expectType<Exact<typeof this, JStatInstance>>(true);
    expectType<Exact<typeof res, number>>(true);
  });
  const sumFalseCb = inst.sum(false, function (res) {
    expectType<Exact<typeof this, JStatInstance>>(true);
    expectType<Exact<typeof res, number | Vector>>(true);
  });
  const sumBoolCb = inst.sum(boolFlag, function (res) {
    expectType<Exact<typeof this, JStatInstance>>(true);
    expectType<Exact<typeof res, number | Vector>>(true);
  });
  expectType<Exact<typeof sumDefault, number | Vector>>(true);
  expectType<Exact<typeof sumTrue, number>>(true);
  expectType<Exact<typeof sumFalse, number | Vector>>(true);
  expectType<Exact<typeof sumBool, number | Vector>>(true);
  expectType<Exact<typeof sumCb, JStatInstance>>(true);
  expectType<Exact<typeof sumTrueCb, JStatInstance>>(true);
  expectType<Exact<typeof sumFalseCb, JStatInstance>>(true);
  expectType<Exact<typeof sumBoolCb, JStatInstance>>(true);

  // All 7 overloads of OptionalScalarVectorProtoMethod (min, max).
  expectType<Exact<JStatInstance['min'], OptionalScalarVectorProtoMethod<JStatInstance>>>(true);
  expectType<Exact<JStatInstance['max'], OptionalScalarVectorProtoMethod<JStatInstance>>>(true);
  const minDefault = inst.min();
  const minTrue = inst.min(true);
  const minFalse = inst.min(false);
  const minBool = inst.min(boolFlag);
  const minCb = inst.min(function (res) {
    expectType<Exact<typeof this, JStatInstance>>(true);
    expectType<Exact<typeof res, number | undefined | (number | undefined)[]>>(true);
  });
  const minTrueCb = inst.min(true, function (res) {
    expectType<Exact<typeof this, JStatInstance>>(true);
    expectType<Exact<typeof res, number | undefined>>(true);
  });
  const minFalseCb = inst.min(false, function (res) {
    expectType<Exact<typeof this, JStatInstance>>(true);
    expectType<Exact<typeof res, number | undefined | (number | undefined)[]>>(true);
  });
  const maxBoolCb = inst.max(boolFlag, function (res) {
    expectType<Exact<typeof this, JStatInstance>>(true);
    expectType<Exact<typeof res, number | undefined | (number | undefined)[]>>(true);
  });
  expectType<Exact<typeof minDefault, number | undefined | (number | undefined)[]>>(true);
  expectType<Exact<typeof minTrue, number | undefined>>(true);
  expectType<Exact<typeof minFalse, number | undefined | (number | undefined)[]>>(true);
  expectType<Exact<typeof minBool, number | undefined | (number | undefined)[]>>(true);
  expectType<Exact<typeof minCb, JStatInstance>>(true);
  expectType<Exact<typeof minTrueCb, JStatInstance>>(true);
  expectType<Exact<typeof minFalseCb, JStatInstance>>(true);
  expectType<Exact<typeof maxBoolCb, JStatInstance>>(true);

  // All 7 overloads of FlaggedScalarVectorProtoMethod (variance, stdev).
  expectType<Exact<JStatInstance['variance'], FlaggedScalarVectorProtoMethod<JStatInstance>>>(true);
  expectType<Exact<JStatInstance['stdev'], FlaggedScalarVectorProtoMethod<JStatInstance>>>(true);
  const varDefault = inst.variance();
  const varTrue = inst.variance(true);
  const varFalse = inst.variance(false);
  const varNum = inst.variance(1);
  const varUnion = inst.variance(flagOrNum);
  const varCb = inst.variance(function (res) {
    expectType<Exact<typeof this, JStatInstance>>(true);
    expectType<Exact<typeof res, number | Vector>>(true);
  });
  const varTrueCb = inst.variance(true, function (res) {
    expectType<Exact<typeof this, JStatInstance>>(true);
    expectType<Exact<typeof res, number>>(true);
  });
  const varFalseCb = inst.variance(false, function (res) {
    expectType<Exact<typeof this, JStatInstance>>(true);
    expectType<Exact<typeof res, number | Vector>>(true);
  });
  const varNumCb = inst.variance(1, function (res) {
    expectType<Exact<typeof this, JStatInstance>>(true);
    expectType<Exact<typeof res, number | Vector>>(true);
  });
  const stdevUnionCb = inst.stdev(flagOrNum, function (res) {
    expectType<Exact<typeof this, JStatInstance>>(true);
    expectType<Exact<typeof res, number | Vector>>(true);
  });
  expectType<Exact<typeof varDefault, number | Vector>>(true);
  expectType<Exact<typeof varTrue, number>>(true);
  expectType<Exact<typeof varFalse, number | Vector>>(true);
  expectType<Exact<typeof varNum, number | Vector>>(true);
  expectType<Exact<typeof varUnion, number | Vector>>(true);
  expectType<Exact<typeof varCb, JStatInstance>>(true);
  expectType<Exact<typeof varTrueCb, JStatInstance>>(true);
  expectType<Exact<typeof varFalseCb, JStatInstance>>(true);
  expectType<Exact<typeof varNumCb, JStatInstance>>(true);
  expectType<Exact<typeof stdevUnionCb, JStatInstance>>(true);

  // All 7 overloads of VectorOutputProtoMethod (diff, rank, deviation, unique).
  expectType<Exact<JStatInstance['diff'], VectorOutputProtoMethod<JStatInstance>>>(true);
  expectType<Exact<JStatInstance['rank'], VectorOutputProtoMethod<JStatInstance>>>(true);
  expectType<Exact<JStatInstance['deviation'], VectorOutputProtoMethod<JStatInstance>>>(true);
  expectType<Exact<JStatInstance['unique'], VectorOutputProtoMethod<JStatInstance>>>(true);
  const diffDefault = inst.diff();
  const diffTrue = inst.diff(true);
  const diffFalse = inst.diff(false);
  const diffBool = inst.diff(boolFlag);
  const diffCb = inst.diff(function (res) {
    expectType<Exact<typeof this, JStatInstance>>(true);
    expectType<Exact<typeof res, NumericData>>(true);
  });
  const rankTrueCb = inst.rank(true, function (res) {
    expectType<Exact<typeof this, JStatInstance>>(true);
    expectType<Exact<typeof res, Vector>>(true);
  });
  const devFalseCb = inst.deviation(false, function (res) {
    expectType<Exact<typeof this, JStatInstance>>(true);
    expectType<Exact<typeof res, NumericData>>(true);
  });
  const uniqueBoolCb = inst.unique(boolFlag, function (res) {
    expectType<Exact<typeof this, JStatInstance>>(true);
    expectType<Exact<typeof res, NumericData>>(true);
  });
  expectType<Exact<typeof diffDefault, NumericData>>(true);
  expectType<Exact<typeof diffTrue, Vector>>(true);
  expectType<Exact<typeof diffFalse, NumericData>>(true);
  expectType<Exact<typeof diffBool, NumericData>>(true);
  expectType<Exact<typeof diffCb, JStatInstance>>(true);
  expectType<Exact<typeof rankTrueCb, JStatInstance>>(true);
  expectType<Exact<typeof devFalseCb, JStatInstance>>(true);
  expectType<Exact<typeof uniqueBoolCb, JStatInstance>>(true);

  // All 3 overloads of CumulativeVectorProtoMethod (cumsum, cumprod).
  expectType<Exact<JStatInstance['cumsum'], CumulativeVectorProtoMethod<JStatInstance>>>(true);
  expectType<Exact<JStatInstance['cumprod'], CumulativeVectorProtoMethod<JStatInstance>>>(true);
  const cumDefault = inst.cumsum();
  const cumTrue = inst.cumsum(true);
  const cumFalse = inst.cumsum(false);
  const cumCb = inst.cumsum(function (res) {
    expectType<Exact<typeof this, JStatInstance>>(true);
    expectType<Exact<typeof res, NumericData>>(true);
  });
  const cumTrueCb = inst.cumprod(true, function (res) {
    expectType<Exact<typeof this, JStatInstance>>(true);
    expectType<Exact<typeof res, NumericData>>(true);
  });
  const cumFalseCb = inst.cumprod(false, function (res) {
    expectType<Exact<typeof this, JStatInstance>>(true);
    expectType<Exact<typeof res, NumericData>>(true);
  });
  expectType<Exact<typeof cumDefault, NumericData>>(true);
  expectType<Exact<typeof cumTrue, NumericData>>(true);
  expectType<Exact<typeof cumFalse, NumericData>>(true);
  expectType<Exact<typeof cumCb, JStatInstance>>(true);
  expectType<Exact<typeof cumTrueCb, JStatInstance>>(true);
  expectType<Exact<typeof cumFalseCb, JStatInstance>>(true);

  // All 7 overloads of mode.
  const modeDefault = inst.mode();
  const modeTrue = inst.mode(true);
  const modeFalse = inst.mode(false);
  const modeBool = inst.mode(boolFlag);
  const modeCb = inst.mode(function (res) {
    expectType<Exact<typeof this, JStatInstance>>(true);
    expectType<Exact<typeof res, JStatModeValue | JStatModeValue[]>>(true);
  });
  const modeTrueCb = inst.mode(true, function (res) {
    expectType<Exact<typeof this, JStatInstance>>(true);
    expectType<Exact<typeof res, JStatModeValue>>(true);
  });
  const modeFalseCb = inst.mode(false, function (res) {
    expectType<Exact<typeof this, JStatInstance>>(true);
    expectType<Exact<typeof res, JStatModeValue | JStatModeValue[]>>(true);
  });
  expectType<Exact<typeof modeDefault, JStatModeValue | JStatModeValue[]>>(true);
  expectType<Exact<typeof modeTrue, JStatModeValue>>(true);
  expectType<Exact<typeof modeFalse, JStatModeValue | JStatModeValue[]>>(true);
  expectType<Exact<typeof modeBool, JStatModeValue | JStatModeValue[]>>(true);
  expectType<Exact<typeof modeCb, JStatInstance>>(true);
  expectType<Exact<typeof modeTrueCb, JStatInstance>>(true);
  expectType<Exact<typeof modeFalseCb, JStatInstance>>(true);

  // All 7 overloads of quartiles.
  const qrtDefault = inst.quartiles();
  const qrtTrue = inst.quartiles(true);
  const qrtFalse = inst.quartiles(false);
  const qrtBool = inst.quartiles(boolFlag);
  const qrtCb = inst.quartiles(function (res) {
    expectType<Exact<typeof this, JStatInstance>>(true);
    expectType<Exact<typeof res, QuartilesTuple | QuartilesTuple[]>>(true);
  });
  const qrtTrueCb = inst.quartiles(true, function (res) {
    expectType<Exact<typeof this, JStatInstance>>(true);
    expectType<Exact<typeof res, QuartilesTuple>>(true);
  });
  const qrtFalseCb = inst.quartiles(false, function (res) {
    expectType<Exact<typeof this, JStatInstance>>(true);
    expectType<Exact<typeof res, QuartilesTuple | QuartilesTuple[]>>(true);
  });
  expectType<Exact<typeof qrtDefault, QuartilesTuple | QuartilesTuple[]>>(true);
  expectType<Exact<typeof qrtTrue, QuartilesTuple>>(true);
  expectType<Exact<typeof qrtFalse, QuartilesTuple | QuartilesTuple[]>>(true);
  expectType<Exact<typeof qrtBool, QuartilesTuple | QuartilesTuple[]>>(true);
  expectType<Exact<typeof qrtCb, JStatInstance>>(true);
  expectType<Exact<typeof qrtTrueCb, JStatInstance>>(true);
  expectType<Exact<typeof qrtFalseCb, JStatInstance>>(true);

  // All 7 overloads of histogram (including false, numeric binCnt, and union with callbacks).
  const histDefault = inst.histogram();
  const histTrue = inst.histogram(true);
  const histFalse = inst.histogram(false);
  const histBins = inst.histogram(10);
  const histUnion = inst.histogram(flagOrNum);
  const histCb = inst.histogram(function (res) {
    expectType<Exact<typeof this, JStatInstance>>(true);
    expectType<Exact<typeof res, NumericData>>(true);
  });
  const histTrueCb = inst.histogram(true, function (res) {
    expectType<Exact<typeof this, JStatInstance>>(true);
    expectType<Exact<typeof res, Vector>>(true);
  });
  const histFalseCb = inst.histogram(false, function (res) {
    expectType<Exact<typeof this, JStatInstance>>(true);
    expectType<Exact<typeof res, NumericData>>(true);
  });
  const histBinsCb = inst.histogram(10, function (res) {
    expectType<Exact<typeof this, JStatInstance>>(true);
    expectType<Exact<typeof res, NumericData>>(true);
  });
  const histUnionCb = inst.histogram(flagOrNum, function (res) {
    expectType<Exact<typeof this, JStatInstance>>(true);
    expectType<Exact<typeof res, NumericData>>(true);
  });
  expectType<Exact<typeof histDefault, NumericData>>(true);
  expectType<Exact<typeof histTrue, Vector>>(true);
  expectType<Exact<typeof histFalse, NumericData>>(true);
  expectType<Exact<typeof histBins, NumericData>>(true);
  expectType<Exact<typeof histUnion, NumericData>>(true);
  expectType<Exact<typeof histCb, JStatInstance>>(true);
  expectType<Exact<typeof histTrueCb, JStatInstance>>(true);
  expectType<Exact<typeof histFalseCb, JStatInstance>>(true);
  expectType<Exact<typeof histBinsCb, JStatInstance>>(true);
  expectType<Exact<typeof histUnionCb, JStatInstance>>(true);

  // All 4 overloads of quantiles.
  const qDefault = inst.quantiles([0.25, 0.75]);
  const qAlphap = inst.quantiles([0.25, 0.75], 0.5);
  const qBoth = inst.quantiles([0.25, 0.75], 0.5, 0.5);
  const qCb1 = inst.quantiles([0.5], function (res) {
    expectType<Exact<typeof this, JStatInstance>>(true);
    expectType<Exact<typeof res, NumericData>>(true);
  });
  const qCb2 = inst.quantiles([0.5], 0.5, function (res) {
    expectType<Exact<typeof this, JStatInstance>>(true);
    expectType<Exact<typeof res, NumericData>>(true);
  });
  const qCb3 = inst.quantiles([0.5], 0.5, 0.5, function (res) {
    expectType<Exact<typeof this, JStatInstance>>(true);
    expectType<Exact<typeof res, NumericData>>(true);
  });
  expectType<Exact<typeof qDefault, NumericData>>(true);
  expectType<Exact<typeof qAlphap, NumericData>>(true);
  expectType<Exact<typeof qBoth, NumericData>>(true);
  expectType<Exact<typeof qCb1, JStatInstance>>(true);
  expectType<Exact<typeof qCb2, JStatInstance>>(true);
  expectType<Exact<typeof qCb3, JStatInstance>>(true);

  // All 3 overloads of percentileOfScore.
  const posDefault = inst.percentileOfScore(3);
  const posStrict = inst.percentileOfScore(3, 'strict');
  const posCb1 = inst.percentileOfScore(3, function (res) {
    expectType<Exact<typeof this, JStatInstance>>(true);
    expectType<Exact<typeof res, number | Vector>>(true);
  });
  const posCb2 = inst.percentileOfScore(3, 'weak', function (res) {
    expectType<Exact<typeof this, JStatInstance>>(true);
    expectType<Exact<typeof res, number | Vector>>(true);
  });
  expectType<Exact<typeof posDefault, number | Vector>>(true);
  expectType<Exact<typeof posStrict, number | Vector>>(true);
  expectType<Exact<typeof posCb1, JStatInstance>>(true);
  expectType<Exact<typeof posCb2, JStatInstance>>(true);

  // Negative compile-time checks.
  // @ts-expect-error sum(true) callback receives number, not string
  inst.sum(true, (res: string) => {
    void res;
  });
  // @ts-expect-error sum(false) callback receives number | Vector, not narrow number only
  inst.sum(false, (res: number) => {
    void res;
  });
  // @ts-expect-error histogram(10) callback receives NumericData, not narrow Vector only
  inst.histogram(10, (res: Vector) => {
    void res;
  });
  // @ts-expect-error percentileOfScore rejects unsupported kind literal
  inst.percentileOfScore(3, 'invalid');
  // @ts-expect-error quantiles requires quantilesArray argument
  inst.quantiles();
}
`;

    for (const tsconfigName of ['tsconfig.json', 'tsconfig.build.json']) {
      const diagnostics = compileVirtualCaller(callerSource, tsconfigName);
      assert.strictEqual(
        diagnostics.length,
        0,
        `${tsconfigName}:\n${formatDiagnostics(diagnostics)}`
      );
    }
  });
});
