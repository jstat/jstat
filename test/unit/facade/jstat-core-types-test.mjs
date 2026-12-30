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
  test('exports bound constructor and instance aliases for all 23 distributions alongside generic declarations', () => {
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
  JStatNoncentraltConstructor,
  JStatNoncentraltInstance,
  JStatNormalConstructor,
  JStatNormalInstance,
  JStatParetoConstructor,
  JStatParetoInstance,
  JStatPoissonConstructor,
  JStatPoissonInstance,
  JStatPrototypeTarget,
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
  NormalDistributionConstructor,
  NormalDistributionInstance,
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

  // All 23 bound constructor aliases match JStatStatic[name] exactly.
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
  expectType<Exact<JStatStatic['noncentralt'], JStatNoncentraltConstructor>>(true);
  expectType<Exact<JStatStatic['normal'], JStatNormalConstructor>>(true);
  expectType<Exact<JStatStatic['pareto'], JStatParetoConstructor>>(true);
  expectType<Exact<JStatStatic['poisson'], JStatPoissonConstructor>>(true);
  expectType<Exact<JStatStatic['studentt'], JStatStudenttConstructor>>(true);
  expectType<Exact<JStatStatic['triangular'], JStatTriangularConstructor>>(true);
  expectType<Exact<JStatStatic['tukey'], JStatTukeyConstructor>>(true);
  expectType<Exact<JStatStatic['uniform'], JStatUniformConstructor>>(true);
  expectType<Exact<JStatStatic['weibull'], JStatWeibullConstructor>>(true);

  // All 23 bound instance aliases match constructor and prototype return types exactly.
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
  expectType<Exact<ReturnType<JStatNoncentraltConstructor>, JStatNoncentraltInstance>>(true);
  expectType<Exact<ReturnType<JStatNormalConstructor>, JStatNormalInstance>>(true);
  expectType<Exact<ReturnType<JStatParetoConstructor>, JStatParetoInstance>>(true);
  expectType<Exact<ReturnType<JStatPoissonConstructor>, JStatPoissonInstance>>(true);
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
  expectType<Exact<JStatDistributionStatics<CustomReceiver>['normal'], NormalDistributionConstructor<CustomReceiver>>>(true);
  expectType<Exact<ReturnType<JStatDistributionPrototype<CustomReceiver>['normal']>, NormalDistributionInstance<CustomReceiver>>>(true);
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
    assert.strictEqual(totalDistStatics, 145);
  });
});
