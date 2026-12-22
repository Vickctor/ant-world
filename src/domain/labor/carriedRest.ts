import { type Mg, mg } from '../core/units';
import { CARRY_STRIDE, CARRY_WASTE, carriedMaterial } from './AntAgents';
import type { WorldOps } from './WorldOps';

/**
 * What ant `i` carried besides food reaches the nest: a squad's rare material goes into the
 * treasury (M5-05a), anything else (a husk, a cleaner's load) lies there as waste. The material
 * rides in the waste's place, so the ants' save needs nothing new.
 */
export function depositRest(
  ops: WorldOps,
  agents: { readonly carry: Float64Array; readonly carryKind: Uint8Array },
  i: number,
): Mg {
  const amount = mg(agents.carry[i * CARRY_STRIDE + CARRY_WASTE] ?? 0);
  const material = carriedMaterial(agents.carryKind[i] ?? 0);
  if (material) ops.depositMaterial(material, amount);
  else ops.depositWaste(amount);
  return amount;
}
