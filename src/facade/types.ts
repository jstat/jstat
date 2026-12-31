import type { ReadonlyMatrix, ReadonlyNumericData, Vector } from '../core/types.ts';
import type {
  BaseJStatCallback,
  JStatConstructorSignature,
  JStatCorePrototype,
  JStatCoreStatics,
  JStatModels,
} from './types/base.ts';
import type {
  JStatMatrixPrototype,
  JStatMatrixStatics,
  JStatSpecialPrototype,
  JStatSpecialStatics,
} from './types/matrix-special.ts';
import type { JStatVectorPrototype, JStatVectorStatics } from './types/vector.ts';
import type {
  ArcsineDistributionConstructor,
  ArcsineDistributionInstance,
  BetaDistributionConstructor,
  BetaDistributionInstance,
  BinomialDistributionConstructor,
  BinomialDistributionInstance,
  CauchyDistributionConstructor,
  CauchyDistributionInstance,
  CentralFDistributionConstructor,
  CentralFDistributionInstance,
  ChisquareDistributionConstructor,
  ChisquareDistributionInstance,
  DistributionInstance,
  ExponentialDistributionConstructor,
  ExponentialDistributionInstance,
  GammaDistributionConstructor,
  GammaDistributionInstance,
  HypgeomDistributionConstructor,
  HypgeomDistributionInstance,
  InvgammaDistributionConstructor,
  InvgammaDistributionInstance,
  JStatDistributionPrototype,
  JStatDistributionStatics,
  KumaraswamyDistributionConstructor,
  KumaraswamyDistributionInstance,
  LaplaceDistributionConstructor,
  LaplaceDistributionInstance,
  LognormalDistributionConstructor,
  LognormalDistributionInstance,
  NegbinDistributionConstructor,
  NegbinDistributionInstance,
  NoncentralFDistributionConstructor,
  NoncentralFDistributionInstance,
  NoncentraltDistributionConstructor,
  NoncentraltDistributionInstance,
  NormalDistributionConstructor,
  NormalDistributionInstance,
  ParetoDistributionConstructor,
  ParetoDistributionInstance,
  PoissonDistributionConstructor,
  PoissonDistributionInstance,
  SkewnormalDistributionConstructor,
  SkewnormalDistributionInstance,
  StudenttDistributionConstructor,
  StudenttDistributionInstance,
  TriangularDistributionConstructor,
  TriangularDistributionInstance,
  TukeyDistributionConstructor,
  TukeyDistributionInstance,
  UniformDistributionConstructor,
  UniformDistributionInstance,
  WeibullDistributionConstructor,
  WeibullDistributionInstance,
} from './types/distributions.ts';
import type {
  JStatHypothesisPrototype,
  JStatHypothesisStatics,
  JStatLinalgPrototype,
  JStatLinalgStatics,
  JStatRegressionStatics,
} from './types/linalg-inference.ts';

export type {
  BaseJStatCallback,
  JStatConstructorSignature,
  JStatCorePrototype,
  JStatCoreStatics,
  JStatExtendMethod,
  JStatInitConstructor,
  JStatModels,
  JStatRandomHost,
  JStatUtils,
  Overwrite,
} from './types/base.ts';

export type {
  JStatMatrixPrototype,
  JStatMatrixStatics,
  JStatSpecialPrototype,
  JStatSpecialStatics,
} from './types/matrix-special.ts';

export type {
  CumulativeVectorProtoMethod,
  FlaggedScalarVectorProtoMethod,
  JStatModeValue,
  JStatVectorPrototype,
  JStatVectorStatics,
  OptionalScalarVectorProtoMethod,
  QuartilesTuple,
  ScalarVectorProtoMethod,
  VectorOutputProtoMethod,
} from './types/vector.ts';

export type {
  ArcsineDistributionConstructor,
  ArcsineDistributionInstance,
  BetaDistributionConstructor,
  BetaDistributionInstance,
  BinomialDistributionConstructor,
  BinomialDistributionInstance,
  CauchyDistributionConstructor,
  CauchyDistributionInstance,
  CentralFDistributionConstructor,
  CentralFDistributionInstance,
  ChisquareDistributionConstructor,
  ChisquareDistributionInstance,
  DistributionInstance,
  ExponentialDistributionConstructor,
  ExponentialDistributionInstance,
  GammaDistributionConstructor,
  GammaDistributionInstance,
  HypgeomDistributionConstructor,
  HypgeomDistributionInstance,
  InvgammaDistributionConstructor,
  InvgammaDistributionInstance,
  JStatDistributionPrototype,
  JStatDistributionStatics,
  KumaraswamyDistributionConstructor,
  KumaraswamyDistributionInstance,
  LaplaceDistributionConstructor,
  LaplaceDistributionInstance,
  LognormalDistributionConstructor,
  LognormalDistributionInstance,
  NegbinDistributionConstructor,
  NegbinDistributionInstance,
  NoncentralFDistributionConstructor,
  NoncentralFDistributionInstance,
  NoncentraltDistributionConstructor,
  NoncentraltDistributionInstance,
  NormalDistributionConstructor,
  NormalDistributionInstance,
  ParetoDistributionConstructor,
  ParetoDistributionInstance,
  PoissonDistributionConstructor,
  PoissonDistributionInstance,
  SkewnormalDistributionConstructor,
  SkewnormalDistributionInstance,
  StudenttDistributionConstructor,
  StudenttDistributionInstance,
  TriangularDistributionConstructor,
  TriangularDistributionInstance,
  TukeyDistributionConstructor,
  TukeyDistributionInstance,
  UniformDistributionConstructor,
  UniformDistributionInstance,
  WeibullDistributionConstructor,
  WeibullDistributionInstance,
} from './types/distributions.ts';

export type {
  JStatHypothesisPrototype,
  JStatHypothesisStatics,
  JStatLinalgPrototype,
  JStatLinalgStatics,
  JStatRegressionStatics,
} from './types/linalg-inference.ts';

/** Deferred facade callback bound to a `JStatInstance` receiver. */
export type JStatCallback<TResult> = BaseJStatCallback<TResult, JStatInstance>;

/** Plain numeric data or `JStatInstance` input accepted by facade statics. */
export type JStatNumericInput = ReadonlyNumericData | JStatInstance;

/** Plain 2D matrix or `JStatInstance` input accepted by matrix/linalg/regression facade statics. */
export type JStatMatrixInput = ReadonlyMatrix | JStatInstance;

/** Distribution instance bound to `JStatInstance` (exact 8 prototype methods + `_a`/`_b`/`_c`/`data`). */
export type JStatDistributionInstance<
  TPdfReturn = number,
  TMeanReturn = number | undefined,
  TModeReturn = number | undefined,
  TVarianceReturn = number | undefined,
> = DistributionInstance<JStatInstance, TPdfReturn, TMeanReturn, TModeReturn, TVarianceReturn>;

/** Bound per-distribution instance aliases (all 25 distributions bound to `JStatInstance`). */
export type JStatArcsineInstance = ArcsineDistributionInstance<JStatInstance>;
export type JStatBetaInstance = BetaDistributionInstance<JStatInstance>;
export type JStatBinomialInstance = BinomialDistributionInstance<JStatInstance>;
export type JStatCauchyInstance = CauchyDistributionInstance<JStatInstance>;
export type JStatCentralFInstance = CentralFDistributionInstance<JStatInstance>;
export type JStatChisquareInstance = ChisquareDistributionInstance<JStatInstance>;
export type JStatExponentialInstance = ExponentialDistributionInstance<JStatInstance>;
export type JStatGammaInstance = GammaDistributionInstance<JStatInstance>;
export type JStatHypgeomInstance = HypgeomDistributionInstance<JStatInstance>;
export type JStatInvgammaInstance = InvgammaDistributionInstance<JStatInstance>;
export type JStatKumaraswamyInstance = KumaraswamyDistributionInstance<JStatInstance>;
export type JStatLaplaceInstance = LaplaceDistributionInstance<JStatInstance>;
export type JStatLognormalInstance = LognormalDistributionInstance<JStatInstance>;
export type JStatNegbinInstance = NegbinDistributionInstance<JStatInstance>;
export type JStatNoncentralFInstance = NoncentralFDistributionInstance<JStatInstance>;
export type JStatNoncentraltInstance = NoncentraltDistributionInstance<JStatInstance>;
export type JStatNormalInstance = NormalDistributionInstance<JStatInstance>;
export type JStatParetoInstance = ParetoDistributionInstance<JStatInstance>;
export type JStatPoissonInstance = PoissonDistributionInstance<JStatInstance>;
export type JStatSkewnormalInstance = SkewnormalDistributionInstance<JStatInstance>;
export type JStatStudenttInstance = StudenttDistributionInstance<JStatInstance>;
export type JStatTriangularInstance = TriangularDistributionInstance<JStatInstance>;
export type JStatTukeyInstance = TukeyDistributionInstance<JStatInstance>;
export type JStatUniformInstance = UniformDistributionInstance<JStatInstance>;
export type JStatWeibullInstance = WeibullDistributionInstance<JStatInstance>;

/** Bound per-distribution constructor aliases (all 25 distributions bound to `JStatInstance`). */
export type JStatArcsineConstructor = ArcsineDistributionConstructor<JStatInstance>;
export type JStatBetaConstructor = BetaDistributionConstructor<JStatInstance>;
export type JStatBinomialConstructor = BinomialDistributionConstructor<JStatInstance>;
export type JStatCauchyConstructor = CauchyDistributionConstructor<JStatInstance>;
export type JStatCentralFConstructor = CentralFDistributionConstructor<JStatInstance>;
export type JStatChisquareConstructor = ChisquareDistributionConstructor<JStatInstance>;
export type JStatExponentialConstructor = ExponentialDistributionConstructor<JStatInstance>;
export type JStatGammaConstructor = GammaDistributionConstructor<JStatInstance>;
export type JStatHypgeomConstructor = HypgeomDistributionConstructor<JStatInstance>;
export type JStatInvgammaConstructor = InvgammaDistributionConstructor<JStatInstance>;
export type JStatKumaraswamyConstructor = KumaraswamyDistributionConstructor<JStatInstance>;
export type JStatLaplaceConstructor = LaplaceDistributionConstructor<JStatInstance>;
export type JStatLognormalConstructor = LognormalDistributionConstructor<JStatInstance>;
export type JStatNegbinConstructor = NegbinDistributionConstructor<JStatInstance>;
export type JStatNoncentralFConstructor = NoncentralFDistributionConstructor<JStatInstance>;
export type JStatNoncentraltConstructor = NoncentraltDistributionConstructor<JStatInstance>;
export type JStatNormalConstructor = NormalDistributionConstructor<JStatInstance>;
export type JStatParetoConstructor = ParetoDistributionConstructor<JStatInstance>;
export type JStatPoissonConstructor = PoissonDistributionConstructor<JStatInstance>;
export type JStatSkewnormalConstructor = SkewnormalDistributionConstructor<JStatInstance>;
export type JStatStudenttConstructor = StudenttDistributionConstructor<JStatInstance>;
export type JStatTriangularConstructor = TriangularDistributionConstructor<JStatInstance>;
export type JStatTukeyConstructor = TukeyDistributionConstructor<JStatInstance>;
export type JStatUniformConstructor = UniformDistributionConstructor<JStatInstance>;
export type JStatWeibullConstructor = WeibullDistributionConstructor<JStatInstance>;

/** Complete `jStat` instance contract (exact 106 v2 prototype keys + numeric row index signature). */
export interface JStatInstance
  extends
    JStatCorePrototype<JStatInstance>,
    JStatMatrixPrototype<JStatInstance>,
    JStatSpecialPrototype<JStatInstance>,
    JStatVectorPrototype<JStatInstance>,
    JStatDistributionPrototype<JStatInstance>,
    JStatLinalgPrototype<JStatInstance>,
    JStatHypothesisPrototype {
  [index: number]: Vector;
}

/** Complete callable & constructable `jStat` facade contract (exact 188 static keys). */
export interface JStatStatic
  extends
    JStatConstructorSignature<JStatInstance>,
    JStatCoreStatics<JStatInstance, JStatStatic, JStatInstance>,
    JStatMatrixStatics<JStatInstance>,
    JStatSpecialStatics,
    JStatVectorStatics,
    JStatDistributionStatics<JStatInstance>,
    JStatLinalgStatics<JStatInstance>,
    JStatHypothesisStatics,
    JStatRegressionStatics<JStatInstance> {
  models: JStatModels;
}

/** Mutable prototype assembly target shared across Wave 2 domain attachment modules (`T003`–`T006`). */
export interface JStatPrototypeTarget
  extends
    JStatCorePrototype<JStatInstance>,
    Partial<JStatMatrixPrototype<JStatInstance>>,
    Partial<JStatSpecialPrototype<JStatInstance>>,
    Partial<JStatVectorPrototype<JStatInstance>>,
    Partial<JStatDistributionPrototype<JStatInstance>>,
    Partial<JStatLinalgPrototype<JStatInstance>>,
    Partial<JStatHypothesisPrototype> {
  [index: number]: Vector;
}

/** Mutable facade builder target returned by `createBaseJStat()` and populated by `T003`–`T006`. */
export interface JStatBuilderTarget
  extends
    JStatConstructorSignature<JStatInstance>,
    JStatCoreStatics<JStatInstance, JStatBuilderTarget, JStatPrototypeTarget>,
    Partial<JStatMatrixStatics<JStatInstance>>,
    Partial<JStatSpecialStatics>,
    Partial<JStatVectorStatics>,
    Partial<JStatDistributionStatics<JStatInstance>>,
    Partial<JStatLinalgStatics<JStatInstance>>,
    Partial<JStatHypothesisStatics>,
    Partial<JStatRegressionStatics<JStatInstance>> {
  models?: JStatModels;
}
