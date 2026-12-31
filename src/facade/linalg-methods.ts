import type { JStatBuilderTarget } from './types.ts';
import { attachLinalgArithmeticStatics } from './linalg/arithmetic.ts';
import { attachLinalgDecompositionStatics } from './linalg/decomposition.ts';
import { attachLinalgNumericalStatics } from './linalg/numerical.ts';
import { attachLinalgPrototypeMethods } from './linalg/prototype.ts';

/**
 * Attaches all 37 linear-algebra/numerical statics and 11 prototype arithmetic methods
 * onto a `jStat` facade builder target (`REQ-015`, `ADR-006`, `AC-02`, `AC-04`).
 */
export function attachLinalgMethods(jStat: JStatBuilderTarget): void {
  attachLinalgArithmeticStatics(jStat);
  attachLinalgDecompositionStatics(jStat);
  attachLinalgNumericalStatics(jStat);
  attachLinalgPrototypeMethods(jStat);
}
