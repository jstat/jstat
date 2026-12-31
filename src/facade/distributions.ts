import type { JStatBuilderTarget } from './types.ts';
import { attachContinuousBoundedDistributions } from './distributions/continuous-bounded.ts';
import { attachContinuousGammaDistributions } from './distributions/continuous-gamma.ts';
import { attachContinuousLocationDistributions } from './distributions/continuous-location.ts';
import { attachDiscreteDistributions } from './distributions/discrete.ts';

/**
 * Attaches all 23 distribution constructors, exact 145 static methods (with dynamic `_random_fn`
 * binding across all 18 samplers), exact 8 prototype methods per distribution, and `jStat.fn`
 * data-binding factories onto `jStat` (`REQ-014`, `REQ-038`, `ADR-001`, `ADR-006`, `ADR-009`, `ADR-011`).
 */
export function attachDistributions(jStat: JStatBuilderTarget): void {
  attachContinuousLocationDistributions(jStat);
  attachContinuousGammaDistributions(jStat);
  attachContinuousBoundedDistributions(jStat);
  attachDiscreteDistributions(jStat);
}
