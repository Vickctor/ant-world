import { GameContainer } from '@app/GameContainer';
import type { LocalSimulationPort } from '@application/LocalSimulationPort';
import { ANT_UPGRADES } from '@content/balance/antUpgrades';
import { SOIL_MATERIALS } from '@content/soil/soilMaterials';
import type { DomainEvent } from '@domain/core/DomainEvent';
import { parseSaveGame } from '@domain/sim/parseSaveGame';
import type { SaveGame } from '@domain/sim/SaveGame';
import { SoilMaterialTable } from '@domain/soil/SoilMaterial';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';
import { resumeAt } from '../support/resumeGame';

/** A whole game whose ants have every upgrade of their own (M5-04b, ADR-0128), headless. */
const FPS = 60;
const SLOW_MS = 120_000;
type Levels = Record<string, number>;

function start() {
  const clock = new FakeClock();
  const frames = new ManualFrames(clock);
  const game = new GameContainer(
    { seed: 7, phase: 'established', debug: true, workers: 100, difficulty: 'normal' },
    { wallClock: clock, frames, calendar: DAYTIME_CALENDAR },
  );
  game.start();
  frames.frame(0);
  frames.frames(FPS);
  const save = saveOf(game);
  game.dispose();
  return { save, clock };
}

const saveOf = (game: GameContainer) => (game.port as LocalSimulationPort).save();

/** `save` with every upgrade of the ants made; `made` false: a save from before them. */
function skilled(save: SaveGame, made: boolean): SaveGame {
  const copy = structuredClone(save) as unknown as {
    world: { colony: { projects: { levels: Levels; progress: Levels } } };
  };
  const { levels, progress } = copy.world.colony.projects;
  for (const [id, { levels: most }] of Object.entries(ANT_UPGRADES)) {
    if (made) levels[id] = most;
    else {
      delete levels[id];
      delete progress[id];
    }
  }
  return parseSaveGame(copy, new SoilMaterialTable(SOIL_MATERIALS));
}

describe('the ants’ own upgrades in a whole game', () => {
  it(
    'an older save goes on without them; made, the colony works, fights and is saved',
    () => {
      const { save, clock } = start();
      const old = resumeAt(skilled(save, false), clock);
      old.frames.frames(5 * FPS);
      const items = old.game.port.query({ type: 'Upgrades' })?.items ?? [];
      expect(items.filter(({ id }) => id in ANT_UPGRADES).every(({ level }) => level === 0)).toBe(
        true,
      );
      old.game.dispose();

      const { game, frames } = resumeAt(skilled(save, true), clock);
      const events: DomainEvent[] = [];
      game.port.on('HuntEnded', (event) => events.push(event));
      game.port.send({ type: 'DebugSetWeather', kind: 'clear' });
      frames.frames(2 * FPS);
      game.port.send({ type: 'DebugCallPrey', kind: 'caterpillar' });
      frames.frames(40 * FPS);
      const preyId = saveOf(game).world.prey?.items.find((p) => p.kind === 'caterpillar')?.id;
      expect(preyId).toBeDefined();
      if (preyId === undefined) return;
      game.port.send({ type: 'FormSquad', x: 0, z: 0, foodId: null, preyId, count: 14 });
      for (let s = 0; s < 300 && events.length === 0; s++) frames.frames(FPS);
      expect(events[0]).toMatchObject({ type: 'HuntEnded', outcome: 'killed' });
      const { levels } = saveOf(game).world.colony?.projects ?? { levels: {} as Levels };
      expect((levels as Levels).strongJaws).toBe(3);
      game.dispose();
    },
    SLOW_MS,
  );
});
