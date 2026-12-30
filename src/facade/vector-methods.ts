import type { JStatBuilderTarget } from './types.ts';
import { attachVectorPrototype } from './vector/prototype.ts';
import { attachVectorStatics } from './vector/statics.ts';

export { attachVectorPrototype } from './vector/prototype.ts';
export { attachVectorStatics } from './vector/statics.ts';

/**
 * Attaches all 37 vector statics onto `jStat` and all 30 vector prototype wrappers onto
 * `jStat.prototype` (`REQ-012`, `REQ-028`, `REQ-038`, `ADR-003`), returning `jStat`.
 */
export function attachVectorMethods(jStat: JStatBuilderTarget): JStatBuilderTarget {
  attachVectorStatics(jStat);
  attachVectorPrototype(jStat.prototype);
  return jStat;
}
