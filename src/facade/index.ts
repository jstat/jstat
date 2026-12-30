import type { JStatStatic } from './types.ts';
import { createBaseJStat } from './jstat.ts';
import { attachMatrixMethods } from './matrix-methods.ts';
import { attachVectorMethods } from './vector-methods.ts';
import { attachDistributions } from './distributions.ts';
import { attachLinalgMethods } from './linalg-methods.ts';
import { attachInferenceMethods } from './inference-methods.ts';

/**
 * Constructs a fresh, isolated v2 `jStat` facade with all 181 static keys, all 104 v2
 * enumerable prototype keys (including `anovaftest`), `utils` (5), `models` (1), and all
 * 23 distributions (`REQ-009`, `REQ-010`, `REQ-018`, `REQ-038`, `REQ-039`, `AC-07`, `AC-08`).
 */
export function createJStatFacade(): JStatStatic {
  const base = createBaseJStat();
  attachMatrixMethods(base);
  attachVectorMethods(base);
  attachDistributions(base);
  attachLinalgMethods(base);
  attachInferenceMethods(base);
  return base as JStatStatic;
}

export const jStat: JStatStatic = /*#__PURE__*/ createJStatFacade();

export default jStat;
