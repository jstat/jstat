import type { JStatBuilderTarget } from './types.ts';
import { attachHypothesisStatics } from './inference/hypothesis-statics.ts';
import { attachHypothesisPrototypeMethods } from './inference/hypothesis-prototype.ts';
import { attachModelsAndRegression } from './inference/models-regression.ts';

/**
 * Attaches all 13 hypothesis-test statics, 11 prototype wrappers (including v2 enumerable
 * `anovaftest` alias), `jStat.models = { ols }`, and all 16 regression statics onto a `jStat`
 * facade builder target (`REQ-016`, `REQ-017`, `REQ-031`, `AC-05`).
 */
export function attachInferenceMethods(jStat: JStatBuilderTarget): void {
  attachHypothesisStatics(jStat);
  attachHypothesisPrototypeMethods(jStat);
  attachModelsAndRegression(jStat);
}
