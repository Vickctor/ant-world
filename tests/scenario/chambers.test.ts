import { GameContainer } from '@app/GameContainer';
import type { LocalSimulationPort } from '@application/LocalSimulationPort';
import { LABOR_BALANCE } from '@content/balance/labor';
import { NEST_SLICE } from '@content/blueprints/nestSlice';
import type { DomainEvent } from '@domain/core/DomainEvent';
import { STATE_RESTING, TASK_NEST } from '@domain/labor/AntAgents';
import type { SaveGame } from '@domain/sim/SaveGame';
import { AIR } from '@domain/soil/SoilMaterial';
import { REGION_NEST } from '@domain/world/Region';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';

/**
 * Chambers the player marks (M3-02, ADR-0055), end to end: the architect takes a deep chamber
 * in clay and refuses a wide one in sand; once the chamber's soil is gone, it becomes one of
 * the nest's zones, and the young's sites, the brood query and the ants' places know it.
 */
const FPS = 60;

/** Takes the soil of a chamber marked at (x, y) out at once, as the diggers would. */
function hollow(game: GameContainer, purpose: 'brood' | 'store', cx: number, cy: number): void {
  const grid = game.world.nest;
  const [rx, ry] = LABOR_BALANCE.dig.chambers.radii[purpose];
  for (let z = grid.sz - NEST_SLICE.chamberDepthVoxels; z < grid.sz; z++) {
    for (let y = cy - ry; y <= cy + ry; y++) {
      for (let x = cx - rx; x <= cx + rx; x++) {
        const dx = (x - cx) / (rx + 0.5);
        const dy = (y - cy) / (ry + 0.5);
        if (dx * dx + dy * dy <= 1) grid.set(grid.index(x, y, z), AIR);
      }
    }
  }
}

/** The way from the nest to the chamber, as the diggers would have left it. */
function passage(game: GameContainer, x0: number, y0: number, x1: number, y1: number): void {
  const grid = game.world.nest;
  for (let z = grid.sz - NEST_SLICE.chamberDepthVoxels; z < grid.sz; z++) {
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) grid.set(grid.index(x, y, z), AIR);
    }
  }
}

function boot(resume?: SaveGame, workers?: number) {
  const clock = new FakeClock();
  const frames = new ManualFrames(clock);
  const game = new GameContainer(
    {
      seed: 5,
      phase: 'established',
      debug: true,
      ...(workers === undefined ? {} : { workers }),
      resume: resume ? { game: resume, copy: 0, problems: [], loadMs: 0 } : null,
    },
    { wallClock: clock, frames, calendar: DAYTIME_CALENDAR },
  );
  game.start();
  frames.frame(0);
  frames.frames(2 * FPS);
  return { game, frames };
}

/** How many workers with nothing to do rest in the nest's zone `id`, and in the whole nest. */
function resting(game: GameContainer, id: number): { there: number; all: number } {
  const { agents, moves } = game.work.labor;
  const { sx, sy } = game.world.nest;
  const zone = game.world.zones[id];
  if (!zone) throw new Error(`No zone ${id}`);
  let [there, all] = [0, 0];
  for (let i = 0; i < agents.count; i++) {
    if (moves.region[i] !== REGION_NEST || agents.task[i] !== TASK_NEST) continue;
    if (agents.state[i] !== STATE_RESTING || agents.caste(i) === 'queen') continue;
    all++;
    const cell = moves.cell[i] ?? 0;
    const dx = ((cell % sx) - zone.x) / (zone.radiusX + 1);
    const dy = ((Math.floor(cell / sx) % sy) - zone.y) / (zone.radiusY + 1);
    if (dx * dx + dy * dy <= 1) there++;
  }
  return { there, all };
}

describe('chambers', () => {
  it('marks a chamber in the sand and below it, refuses one too near, and the dug one becomes a zone', () => {
    const { game, frames } = boot();
    const refused: DomainEvent[] = [];
    game.port.on('CommandRejected', (event) => refused.push(event));
    game.port.send({ type: 'MarkChamber', purpose: 'brood', x: 120, y: 39 });
    game.port.send({ type: 'MarkChamber', purpose: 'brood', x: 120, y: 11 });
    frames.frames(2);
    // Both the damp sand and the clay under it carry a chamber (ADR-0161).
    expect(refused).toEqual([]);
    const sandy = game.port.query({ type: 'Digging' })?.marks[0];
    expect(sandy).toMatchObject({ purpose: 'brood', x0: 114, y0: 36, x1: 126, y1: 42 });
    game.port.send({ type: 'MarkChamber', purpose: 'brood', x: 120, y: 15 });
    game.port.send({ type: 'ClearDigMark', markId: sandy?.id ?? -1 });
    frames.frames(2);
    expect(refused).toMatchObject([{ type: 'CommandRejected', reason: 'too-close' }]);
    const info = game.port.query({ type: 'Digging' });
    expect(info?.marks).toMatchObject([{ purpose: 'brood', x0: 114, y0: 8, x1: 126, y1: 14 }]);
    const zonesBefore = game.world.zones.length;

    // Dig it out at once: the chamber's ellipse, back to the chambers' depth.
    const [rx, ry] = LABOR_BALANCE.dig.chambers.radii.brood;
    hollow(game, 'brood', 120, 11);
    frames.frames(3 * FPS);
    expect(game.port.query({ type: 'Digging' })?.marks).toEqual([]);
    expect(game.world.zones).toHaveLength(zonesBefore + 1);
    const zone = game.world.zones.at(-1);
    expect(zone).toMatchObject({ purpose: 'brood', x: 120, y: 11, radiusX: rx, radiusY: ry });
    const brood = game.port.query({ type: 'Brood' });
    expect(brood?.chambers?.some((chamber) => chamber.zone === zone?.id)).toBe(true);
    // The save keeps it, and a new start from the save knows the zone.
    const save = (game.port as LocalSimulationPort).save(0);
    expect(save.world.zones).toEqual([
      { purpose: 'brood', x: 120, y: 11, radiusX: rx, radiusY: ry },
    ]);
  }, 120_000);

  it('a dug brood chamber gives the laying back, and the nurses carry the young too many there', () => {
    const { game, frames } = boot();
    const chambers = () => game.port.query({ type: 'Chambers' });
    const crowding = () => game.port.query({ type: 'Brood' })?.laying.crowding ?? 0;
    const room = chambers()?.youngRoom ?? 0;
    const young = chambers()?.young ?? 0;
    const addEggs = (count: number) => {
      for (let eggs = 0; eggs < count; eggs += 10) {
        game.port.send({ type: 'DebugAddBrood', stage: 'egg', count: 10 });
      }
    };
    addEggs(room * 0.92 - young);
    frames.frames(3 * FPS);
    const crowded = crowding();
    expect(chambers()?.crowded).toBe(true);
    expect(crowded).toBeLessThan(0.4);
    const suggested = () => game.journal.chamberSuggestion.getSnapshot().suggestion?.reason ?? null;
    expect(suggested()).toBe('brood');
    // In the clay under the deep brood chamber, with a shaft to it.
    game.port.send({ type: 'MarkChamber', purpose: 'brood', x: 50, y: 12 });
    frames.frames(FPS);
    // Once marked, it is not suggested, nor when it is dug (M3-02d).
    expect(suggested()).toBeNull();
    passage(game, 49, 14, 51, 45);
    hollow(game, 'brood', 50, 12);
    frames.frames(3 * FPS);
    expect(chambers()?.youngRoom).toBeGreaterThan(room);
    expect(crowding()).toBeGreaterThan(crowded + 0.2);
    expect(suggested()).toBeNull();
    const dug = game.world.zones.length - 1;
    expect(game.world.zones[dug]).toMatchObject({ purpose: 'brood', x: 50, y: 12 });
    const there = () => {
      const lying = chambers()?.chambers.find((chamber) => chamber.id === dug)?.young;
      return lying ? lying.egg + lying.larva + lying.pupa : 0;
    };
    // More than the two old chambers hold: the last ones go to the new one.
    addEggs(50);
    for (let minute = 0; minute < 20 && there() === 0; minute++) frames.frames(60 * FPS);
    expect(there()).toBeGreaterThan(0);
  }, 300_000);

  it('never keeps more food than the store chambers hold, live or away, until one is dug', () => {
    const first = boot();
    const save = (first.game.port as LocalSimulationPort).save(0);
    const colony = save.world.colony;
    if (!colony) throw new Error('No colony in the save');
    const sugar = first.game.port.query({ type: 'Chambers' })?.chambers.find((c) => c.food)?.food;
    const room = sugar?.sugar.roomMg ?? 0;
    const stores = { sugar: room, protein: 1, water: 20 };
    const full: SaveGame = { ...save, world: { ...save.world, colony: { ...colony, stores } } };
    const { game, frames } = boot(full);
    const stored = () =>
      (game.port as LocalSimulationPort).save(0).world.colony?.stores?.sugar ??
      Number.POSITIVE_INFINITY;
    const closed = () => game.port.query({ type: 'Chambers' })?.full.sugar;
    expect(closed()).toBe(true);
    frames.frames(FPS);
    // A few ants thrive on so much sugar (M8-25): no new chamber is asked for.
    expect(game.port.query({ type: 'Chambers' })?.plenty).toBe(true);
    expect(game.journal.chamberSuggestion.getSnapshot().suggestion).toBeNull();
    for (let minute = 0; minute < 3; minute++) {
      frames.frames(60 * FPS);
      expect(stored()).toBeLessThanOrEqual(room + 1e-6);
    }
    for (let hour = 0; hour < 6; hour++) {
      game.debug?.away.controller.jump(60);
      frames.frame();
      expect(stored()).toBeLessThanOrEqual(room + 1e-6);
    }
    // Beside the store chamber, open to it: there is room again.
    game.port.send({ type: 'MarkChamber', purpose: 'store', x: 114, y: 68 });
    frames.frames(2);
    passage(game, 102, 66, 110, 68);
    hollow(game, 'store', 114, 68);
    frames.frames(3 * FPS);
    expect(closed()).toBe(false);
  }, 300_000);

  it('the idle workers rest in a dug chamber too, once the game is loaded again', () => {
    const first = boot(undefined, 300);
    first.game.port.send({ type: 'MarkChamber', purpose: 'brood', x: 50, y: 12 });
    first.frames.frames(FPS);
    passage(first.game, 49, 14, 51, 45);
    hollow(first.game, 'brood', 50, 12);
    first.frames.frames(3 * FPS);
    const dug = first.game.world.zones.length - 1;
    expect(first.game.world.zones[dug]).toMatchObject({ x: 50, y: 12 });
    const save = (first.game.port as LocalSimulationPort).save(0);

    const { game, frames } = boot(save);
    frames.frames(2 * 60 * FPS);
    const { there, all } = resting(game, dug);
    expect(all).toBeGreaterThan(50);
    // An even share of the chambers' floors would be one in as many as there are chambers.
    expect(there / all).toBeGreaterThan(0.5 / (dug + 1));
  }, 300_000);

  /** Zone 2 is the starting nest's shallow brood chamber, zone 1 the deep one. */
  const lying = (game: GameContainer, zone: number) => {
    const young = game.port.query({ type: 'Chambers' })?.chambers.find(({ id }) => id === zone);
    return young?.turning?.young ?? (young?.young ? sum(young.young) : 0);
  };
  const sum = ({ egg, larva, pupa }: Record<'egg' | 'larva' | 'pupa', number>) =>
    egg + larva + pupa;

  it('turns a brood chamber into a rest chamber once the nurses emptied it (M8-23)', () => {
    const { game, frames } = boot(undefined, 60);
    game.port.send({ type: 'DebugAddBrood', stage: 'larva', count: 10 });
    frames.frames(2 * FPS);
    const at = game.world.zones.findIndex((zone) => lying(game, zone.id) > 0);
    expect(game.world.zones[at]?.purpose).toBe('brood');
    const young = game.port.query({ type: 'Chambers' })?.young ?? 0;
    const room = game.port.query({ type: 'Brood' })?.room ?? 0;
    game.port.send({ type: 'TurnChamber', zone: at, purpose: 'rest' });
    frames.frames(2);
    expect(lying(game, at)).toBeGreaterThan(0);
    expect(game.world.zones[at]?.turning).toBe('rest');
    // Half done, it is saved and goes on.
    const again = boot((game.port as LocalSimulationPort).save());
    expect(again.game.world.zones[at]?.turning).toBe('rest');
    for (let s = 0; s < 400 && again.game.world.zones[at]?.turning; s++) again.frames.frames(FPS);
    expect(again.game.world.zones[at]?.purpose).toBe('rest');
    expect(lying(again.game, at)).toBe(0);
    // None was lost: only hatching and laying change their number.
    expect(again.game.port.query({ type: 'Chambers' })?.young).toBeGreaterThanOrEqual(young - 5);
    expect(again.game.port.query({ type: 'Brood' })?.room).toBeGreaterThan(room + 100);
    // Most of those with nothing to do go there.
    again.frames.frames(60 * FPS);
    const { there, all } = resting(again.game, at);
    expect(there / Math.max(1, all)).toBeGreaterThan(0.3);
  });

  it('gives a starting chamber without a purpose one (M8-23)', () => {
    const { game, frames } = boot();
    const chambers = () => game.port.query({ type: 'Chambers' })?.chambers ?? [];
    const hollowOne = chambers().find(({ use }) => use === 'hollow');
    const before = chambers().length;
    const sugarRoom = () => chambers().reduce((mg, { food }) => mg + (food?.sugar.roomMg ?? 0), 0);
    const capacity = sugarRoom();
    game.port.send({ type: 'TurnChamber', zone: hollowOne?.id ?? 0, purpose: 'store' });
    frames.frames(2 * FPS);
    expect(chambers()).toHaveLength(before);
    const store = chambers().find(({ x, y }) => x === hollowOne?.x && y === hollowOne?.y);
    expect(store?.use).toBe('store');
    expect(sugarRoom()).toBeGreaterThan(capacity);
    const again = boot((game.port as LocalSimulationPort).save());
    expect(again.game.world.zones).toEqual(game.world.zones);
  });

  it('keeps the queen in her own chamber, and the waste in its own (M8-24)', () => {
    const { game, frames } = boot(undefined, 60);
    const chambers = () => game.port.query({ type: 'Chambers' })?.chambers ?? [];
    const turn = (purpose: 'queen' | 'waste') => {
      const hollow = chambers().find(({ use }) => use === 'hollow');
      game.port.send({ type: 'TurnChamber', zone: hollow?.id ?? 0, purpose });
      frames.frames(2);
      return chambers().find(({ use }) => use === purpose);
    };
    expect(turn('queen')).toBeDefined();
    frames.frames(2 * FPS);
    expect(chambers().find(({ queen }) => queen)?.use).toBe('queen');
    // The waste's waits for its upgrade.
    expect(turn('waste')).toBeUndefined();
    const save = structuredClone((game.port as LocalSimulationPort).save());
    const colony = save.world.colony;
    if (!colony) throw new Error('a colony expected');
    Object.assign(colony.projects.levels, { wasteChamber: 1 });
    Object.assign(colony, { waste: { nestMg: 6, middenMg: 0, mouldMg: 0, apartMg: 0 } });

    const again = boot(save);
    const port = again.game.port;
    const all = () => port.query({ type: 'Chambers' })?.chambers ?? [];
    expect(all().find(({ queen }) => queen)?.use).toBe('queen');
    const last = all().find(({ use }) => use === 'hollow');
    port.send({ type: 'TurnChamber', zone: last?.id ?? 0, purpose: 'waste' });
    again.frames.frames(5 * FPS);
    const waste = () => all().find(({ use }) => use === 'waste')?.wasteMg ?? 0;
    const first = waste();
    expect(first).toBeGreaterThan(0);
    again.frames.frames(60 * FPS);
    expect(waste()).toBeGreaterThan(first);
    // The cleaners still take it out to the midden.
    for (let s = 0; s < 600 && !port.query({ type: 'Waste' })?.middenMg; s++)
      again.frames.frames(FPS);
    expect(port.query({ type: 'Waste' })?.middenMg).toBeGreaterThan(0);
  });
});
