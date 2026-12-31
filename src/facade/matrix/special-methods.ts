import type { Matrix } from '../../core/types.ts';
import { map as coreMap } from '../../core/matrix.ts';
import {
  betacf,
  betafn,
  betaln,
  combination,
  combinationln,
  erf,
  erfc,
  erfcinv,
  factorial,
  factorialln,
  gammafn,
  gammaln,
  gammap,
  gammapinv,
  ibeta,
  ibetainv,
  loggam,
  lowRegGamma,
  permutation,
  randg as coreRandg,
  randn as coreRandn,
  uppRegGamma,
} from '../../core/special.ts';
import type { JStatBuilderTarget, JStatInstance } from '../types.ts';
import { getActiveRandomFn, toPlainNumericData } from '../helpers.ts';

function createSpecialMapper(
  jStat: JStatBuilderTarget,
  fn: (value: number) => number
): (this: JStatInstance) => JStatInstance {
  return function mapSpecial(this: JStatInstance): JStatInstance {
    return jStat(coreMap(toPlainNumericData(this, jStat), (value) => fn(value), false));
  };
}

/**
 * Attaches all 22 special function statics (including dynamic-RNG `randn` and `randg`)
 * and all 5 special function prototype wrappers onto `jStat` and `jStat.prototype`.
 */
export function attachSpecialMethods(jStat: JStatBuilderTarget): void {
  jStat.gammaln = gammaln;
  jStat.loggam = loggam;
  jStat.gammafn = gammafn;
  jStat.gammap = gammap;
  jStat.lowRegGamma = lowRegGamma;
  jStat.uppRegGamma = uppRegGamma;
  jStat.gammapinv = gammapinv;
  jStat.factorial = factorial;
  jStat.factorialln = factorialln;
  jStat.combination = combination;
  jStat.combinationln = combinationln;
  jStat.permutation = permutation;
  jStat.betafn = betafn;
  jStat.betaln = betaln;
  jStat.betacf = betacf;
  jStat.ibeta = ibeta;
  jStat.ibetainv = ibetainv;
  jStat.erf = erf;
  jStat.erfc = erfc;
  jStat.erfcinv = erfcinv;

  function randnStatic(): number;
  function randnStatic(n: number, m?: number): Matrix;
  function randnStatic(n?: number, m?: number): number | Matrix {
    const rng = getActiveRandomFn(jStat);
    if (n === undefined) {
      return coreRandn(rng);
    }
    if (m === undefined) {
      return coreRandn(n, rng);
    }
    return coreRandn(n, m, rng);
  }
  jStat.randn = randnStatic;

  function randgStatic(shape?: number): number;
  function randgStatic(shape: number | undefined, n: number, m?: number): Matrix;
  function randgStatic(shape?: number, n?: number, m?: number): number | Matrix {
    const rng = getActiveRandomFn(jStat);
    if (n === undefined) {
      return coreRandg(shape, rng);
    }
    if (m === undefined) {
      return coreRandg(shape, n, rng);
    }
    return coreRandg(shape, n, m, rng);
  }
  jStat.randg = randgStatic;

  const proto = jStat.prototype;
  proto.gammaln = createSpecialMapper(jStat, gammaln);
  proto.gammafn = createSpecialMapper(jStat, gammafn);
  proto.factorial = createSpecialMapper(jStat, factorial);
  proto.factorialln = createSpecialMapper(jStat, factorialln);

  proto.randn = function randnProto(n?: number, m?: number): JStatInstance {
    return jStat(n === undefined ? randnStatic() : randnStatic(n, m));
  };
}
