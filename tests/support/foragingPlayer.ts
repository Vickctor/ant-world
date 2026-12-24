import type { SimulationPort } from '@application/SimulationPort';

/** How far out an area is worth half as much to the player (mm). */
const HALF_WORTH_MM = 3_000;

/** Sends the gatherers to the richest known area, nearer ones first, as a player would (MJ-01). */
export function chooseGrounds(port: SimulationPort): void {
  const grounds = port.query({ type: 'Grounds' });
  if (!grounds) return;
  let best = grounds.home;
  let most = 0;
  for (const { area, x, z, known, richness } of grounds.areas) {
    const worth = known ? richness / (1 + Math.hypot(x, z) / HALF_WORTH_MM) : 0;
    if (worth <= most) continue;
    most = worth;
    best = area;
  }
  port.send({ type: 'ChooseGrounds', area: best === grounds.home ? null : best });
}
