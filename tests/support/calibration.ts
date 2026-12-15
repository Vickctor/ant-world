import { GameContainer as Game, type GameContainer } from '@app/GameContainer';
import type { LocalSimulationPort } from '@application/LocalSimulationPort';
import { FOOD_KINDS } from '@domain/world/FoodItem';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from './fakePlatform';
import { resumeAt } from './resumeGame';

/** What the colony's work did in a span (M2-05): brought in, carried out, the deeds told. */
export interface WorkSample {
  readonly sugarMg: number;
  readonly proteinMg: number;
  readonly waterMg: number;
  readonly dumpedMg: number;
  readonly loads: number;
  readonly milkings: number;
  readonly cleanings: number;
  readonly feedings: number;
  readonly eggs: number;
  readonly larvae: number;
  readonly pupae: number;
  readonly sugarStore: number;
  readonly proteinStore: number;
  readonly waterStore: number;
}

const FPS = 60;
/** The waste put in the nest for the cleaners (mg). */
const WASTE_MG = 20;

function deeds(game: GameContainer) {
  let loads = 0;
  let milkings = 0;
  let cleanings = 0;
  let feedings = 0;
  for (const ant of game.work.labor.agents.ants) {
    if (!ant) continue;
    loads += ant.life.loads;
    milkings += ant.life.milkings;
    cleanings += ant.life.cleanings;
    feedings += ant.life.feedings;
  }
  return { loads, milkings, cleanings, feedings };
}

/** The work's counters now; `since` the counters at the span's start. */
function sample(game: GameContainer, since: ReturnType<typeof deeds>): WorkSample {
  const { tally } = game.work;
  const now = deeds(game);
  const brood = game.port.query({ type: 'Brood' });
  const needs = game.port.query({ type: 'Needs' });
  return {
    sugarMg: tally.sugarMg,
    proteinMg: tally.proteinMg,
    waterMg: tally.waterMg,
    dumpedMg: tally.dumpedMg,
    loads: now.loads - since.loads,
    milkings: now.milkings - since.milkings,
    cleanings: now.cleanings - since.cleanings,
    feedings: now.feedings - since.feedings,
    eggs: brood?.eggs ?? 0,
    larvae: brood?.larvae ?? 0,
    pupae: brood?.pupae ?? 0,
    sugarStore: needs?.sugar.storeMg ?? 0,
    proteinStore: needs?.protein.storeMg ?? 0,
    waterStore: needs?.water.storeMg ?? 0,
  };
}

/**
 * The calibration (M2-05, ADR-0037): a colony of `workers` plays `warmMinutes` live, is saved,
 * and from that save plays `minutes` more twice: live, and as an absence caught up. The two
 * samples should tell the same story.
 */
export function calibrationRun(
  workers: number,
  seed: number,
  warmMinutes: number,
  minutes: number,
): { readonly live: WorkSample; readonly away: WorkSample } {
  const clock = new FakeClock();
  const frames = new ManualFrames(clock);
  const warm = new Game(
    { seed, phase: 'established', debug: true, workers },
    { wallClock: clock, frames, calendar: DAYTIME_CALENDAR },
  );
  warm.start();
  frames.frame(0);
  frames.frames(warmMinutes * 60 * FPS);
  // Work to do: the stores empty, a piece of each food somewhere in the garden, waste in the nest.
  warm.port.send({ type: 'DebugEmptyStores' });
  for (const kind of FOOD_KINDS) warm.port.send({ type: 'DebugDropFood', kind });
  warm.port.send({ type: 'DebugAddWaste', mg: WASTE_MG });
  frames.frames(FPS);
  const save = (warm.port as LocalSimulationPort).save(warm.loop.pendingMs);
  warm.dispose();

  const live = resumeAt(save, clock);
  const liveStart = deeds(live.game);
  live.frames.frames(minutes * 60 * FPS);

  const away = resumeAt(save, clock);
  const awayStart = deeds(away.game);
  away.game.debug?.away.controller.jump(minutes);
  away.frames.frame();
  return { live: sample(live.game, liveStart), away: sample(away.game, awayStart) };
}
