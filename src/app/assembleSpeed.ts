import type { GameLoop } from '@application/loop/GameLoop';
import { SpeedPresenter } from '@application/presenters/SpeedPresenter';
import type { SimulationPort } from '@application/SimulationPort';
import { HUD_BALANCE } from '@content/balance/hud';
import type { Presenters } from './assemblePresenters';

/** The HUD's pause and speeds (MS-01); it looks at the others' news, so it refreshes last. */
export function assembleSpeed(
  port: SimulationPort,
  loop: GameLoop,
  presenters: Presenters,
): SpeedPresenter {
  const { gauges, notes, chamberSuggestion } = presenters.journal;
  const sources = { gauges, notes, suggestion: chamberSuggestion };
  const speed = new SpeedPresenter(port, loop, sources, HUD_BALANCE.slowDown);
  presenters.scheduler.add(speed);
  return speed;
}
