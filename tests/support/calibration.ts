import { GameContainer as Game, type GameContainer } from '@app/GameContainer';
import type { LocalSimulationPort } from '@application/LocalSimulationPort';
import { NEST_SLICE } from '@content/blueprints/nestSlice';
import { PREY_MEAT } from '@domain/hunt/preyMeat';
import { FOOD_KINDS, type FoodKind } from '@domain/world/FoodItem';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from './fakePlatform';
import { resumeAt } from './resumeGame';

/**
 * Left out of the calibration's garden: the food a squad's kill leaves (MS-09), and a puddle
 * (M5-02d), which holds five hundred crops, more than ten workers drink in half an hour.
 */
const LEFT_OUT: ReadonlySet<FoodKind> = new Set([...Object.values(PREY_MEAT), 'puddle']);

/** What the colony's work did in a span (M2-05): brought in, carried out, the deeds told. */
export interface WorkSample {
  readonly sugarMg: number;
  readonly proteinMg: number;
  readonly waterMg: number;
  readonly dumpedMg: number;
  /** Soil carried out to the mound (mm³, M3-03). */
  readonly soilMm3: number;
  readonly loads: number;
  readonly milkings: number;
  readonly cleanings: number;
  readonly feedings: number;
  /** With the part of the next egg already owed: whole ones alone would tell of rounding. */
  readonly eggs: number;
  readonly larvae: number;
  readonly pupae: number;
  readonly sugarStore: number;
  readonly proteinStore: number;
  readonly waterStore: number;
}

const FPS = 60;
/** The first chamber of the slice, and a place right of it, touching its side (voxels). */
const [CHAMBER] = NEST_SLICE.chambers;
if (!CHAMBER) throw new Error('a chamber expected');
const DIG_X = CHAMBER.centre[0] + CHAMBER.radii[0];
const DIG_Y = NEST_SLICE.depthVoxels - 1 - CHAMBER.centre[1];
const DIG_MARK = {
  type: 'MarkDig',
  x0: DIG_X - 1,
  y0: DIG_Y - 2,
  x1: DIG_X + 6,
  y1: DIG_Y + 2,
} as const;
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
  const saved = (game.port as LocalSimulationPort).save(0).world.colony;
  return {
    sugarMg: tally.sugarMg,
    proteinMg: tally.proteinMg,
    waterMg: tally.waterMg,
    dumpedMg: tally.dumpedMg,
    soilMm3: tally.soilMm3,
    loads: now.loads - since.loads,
    milkings: now.milkings - since.milkings,
    cleanings: now.cleanings - since.cleanings,
    feedings: now.feedings - since.feedings,
    eggs: (brood?.eggs ?? 0) + (saved?.brood?.layCredit ?? 0),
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
 * samples should tell the same story. With `dig`, a place is marked to dig (M3-03): kept apart
 * from the food's runs, as one more job changes which food the walking scouts come upon first.
 */
export function calibrationRun(
  workers: number,
  seed: number,
  warmMinutes: number,
  minutes: number,
  dig = false,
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
  // Not a hunted insect: it is its squad's to haul (MS-09), and since M5-02e (ADR-0091) it holds
  // sixty trips and more, beyond what ten workers do in half an hour, so the ratio would tell
  // which food they choose first rather than how much they bring. Nor a puddle, for the same
  // reason (M5-02d, ADR-0092).
  warm.port.send({ type: 'DebugEmptyStores' });
  for (const kind of FOOD_KINDS) {
    if (!LEFT_OUT.has(kind)) warm.port.send({ type: 'DebugDropFood', kind });
  }
  warm.port.send({ type: 'DebugAddWaste', mg: WASTE_MG });
  // A place to dig (M3-03), for the digging's own runs: the diggers carry its soil out.
  if (dig) warm.port.send(DIG_MARK);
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
