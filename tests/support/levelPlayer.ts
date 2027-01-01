import type { SimulationPort } from '@application/SimulationPort';
import { NEST_SLICE } from '@content/blueprints/nestSlice';
import type { ChamberPurpose } from '@domain/world/Zone';

/** Sees to what the colony's next growth level needs, and reaches it, as a player would (MJ-02). */
export function playLevels(port: SimulationPort, step: () => void): void {
  const growth = port.query({ type: 'Growth' });
  if (!growth?.told) return;
  for (const { need, have } of growth.needs) {
    if (have >= need.count) continue;
    if (need.kind === 'guards') {
      port.send({ type: 'AssignWorkers', kind: 'guard', count: need.count });
    } else if (need.kind === 'chamber') {
      markChamber(port, need.purpose, step);
    }
  }
  port.send({ type: 'GrowUp' });
  step();
}

/** Marks a chamber at the first place on a coarse grid that will do, unless one is being dug. */
export function markChamber(port: SimulationPort, purpose: ChamberPurpose, step: () => void) {
  const marked = () => port.query({ type: 'Digging' })?.marks.length ?? 0;
  if (marked() > 0) return;
  const { widthVoxels } = NEST_SLICE;
  for (let y = 60; y >= 10; y -= 5) {
    for (let x = 15; x < widthVoxels - 10; x += 10) {
      port.send({ type: 'MarkChamber', purpose, x, y });
      step();
      if (marked() > 0) return;
    }
  }
}
