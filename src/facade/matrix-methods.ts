import type { JStatBuilderTarget } from './types.ts';
import { attachMatrixCreateTransformStatics } from './matrix/create-transform-statics.ts';
import { attachMatrixAccessStatics } from './matrix/access-statics.ts';
import { attachMatrixPrototype } from './matrix/matrix-prototype.ts';
import { attachSpecialMethods } from './matrix/special-methods.ts';

/**
 * Attaches all 26 matrix/sequence statics, 15 matrix prototype methods, 21 special function
 * statics, and 5 special function prototype methods onto a `JStatBuilderTarget`.
 */
export function attachMatrixMethods(jStat: JStatBuilderTarget): void {
  attachMatrixCreateTransformStatics(jStat);
  attachMatrixAccessStatics(jStat);
  attachMatrixPrototype(jStat);
  attachSpecialMethods(jStat);
}
