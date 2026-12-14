import { hydrate } from '@domain/sim/hydrate';
import { parseSaveGame } from '@domain/sim/parseSaveGame';
import { SaveFormatError } from '@domain/sim/saveFields';
import { describe, expect, it } from 'vitest';
import { runSteps, sampleSave, saveTestSimulation } from '../../support/saveFixtures';
import { MATERIALS } from '../../support/soilFixtures';

describe('serialize and hydrate', () => {
  it('continue a game exactly like the run that never stopped', () => {
    const unbroken = saveTestSimulation({ seed: 9 });
    unbroken.enqueue({ type: 'DebugSetPhase', phase: 'founding' });
    unbroken.enqueue({ type: 'DebugSetWorldScale', scale: 600 });
    runSteps(unbroken, 120);
    const save = unbroken.save();
    const hashAtSave = unbroken.stateHash();
    runSteps(unbroken, 300);

    const resumed = saveTestSimulation({ save });
    expect(resumed.stateHash()).toBe(hashAtSave);
    expect(resumed.clock.tick).toBe(120);
    expect(resumed.time.phase).toBe('founding');
    runSteps(resumed, 300);
    expect(resumed.stateHash()).toBe(unbroken.stateHash());
    // The garden had food at the save, and more came after.
    expect(save.world.food?.items.length).toBeGreaterThan(0);
    expect(resumed.food?.items.length).toBeGreaterThan(save.world.food?.items.length ?? 0);
  });

  it('take a copy that the running game does not change', () => {
    const simulation = saveTestSimulation();
    runSteps(simulation, 50);
    const save = simulation.save();
    const before = save.world.nest?.materials.slice();
    runSteps(simulation, 500); // digs
    expect(save.world.nest?.materials).toEqual(before);
    expect(simulation.save().world.nest?.materials).not.toEqual(before);
  });

  it('give independent games when one save is loaded twice', () => {
    const save = sampleSave();
    const first = saveTestSimulation({ save });
    const second = saveTestSimulation({ save });
    runSteps(first, 400);
    expect(second.stateHash()).toBe(saveTestSimulation({ save }).stateHash());
  });

  it('write what the schema check accepts unchanged', () => {
    const save = sampleSave();
    expect(parseSaveGame(save, MATERIALS)).toEqual(save);
  });
});

describe('parseSaveGame', () => {
  /** [the field the error names, the field to change, its new value from the old one] */
  const cases: [string, string, (old: unknown) => unknown][] = [
    ['config.seed', 'config.seed', () => -1],
    ['time.tick', 'time.tick', () => 1.5],
    ['time.simMs', 'time.simMs', () => Number.NaN],
    ['time.phase', 'time.phase', () => 'winter'],
    ['time.bioScaleOverride', 'time.bioScaleOverride', () => 0],
    ['time.worldScaleOverride', 'time.worldScaleOverride', () => 0.5],
    ['time.worldMs', 'time.worldMs', () => 0],
    ['time.worldMs', 'time.worldMs', () => '1'],
    ['time.pendingMs', 'time.pendingMs', () => -1],
    ['time.pendingMs', 'time.pendingMs', () => 20],
    ['time.pendingMs', 'time.pendingMs', () => undefined],
    ['rng.digger.words', 'rng.digger.words', () => [0, 0, 0, 0]],
    ['rng.digger.words', 'rng.digger.words', () => [1, 2, 3]],
    ['rng.digger.words.0', 'rng.digger.words.0', () => 2 ** 32],
    ['systems.digger.simMs', 'systems.digger.simMs', () => -20],
    ['world.nest.materials', 'world.nest.materials', (old) => (old as Uint8Array).slice(1)],
    ['world.nest.materials', 'world.nest.materials', (old) => [...(old as Uint8Array)]],
    ['world.nest.materials.7', 'world.nest.materials.7', () => 200],
    ['world.nest.outside', 'world.nest.outside', () => 0],
    ['world.nest.sx', 'world.nest.sx', () => 0],
    ['world', 'world', () => null],
    ['world.colony', 'world.colony', () => []],
    ['world.colony.nextAntId', 'world.colony.nextAntId', () => 0],
    ['world.colony.ants', 'world.colony.ants', () => ({})],
    ['world.colony.ants.2.id', 'world.colony.ants.2.id', () => 1],
    ['world.colony.ants.2.id', 'world.colony.ants.2.id', () => 999],
    ['world.colony.ants.2.caste', 'world.colony.ants.2.caste', () => 'drone'],
    ['world.colony.ants.2.name', 'world.colony.ants.2.name', () => ' '],
    ['world.colony.ants.2.name', 'world.colony.ants.2.name', () => 7],
    ['world.colony.ants.2.bornAt', 'world.colony.ants.2.bornAt', () => Number.POSITIVE_INFINITY],
    ['world.colony.ants.2.chamber', 'world.colony.ants.2.chamber', () => 1],
    ['world.colony.ants.0.chamber', 'world.colony.ants.0.chamber', () => null],
    ['world.colony.stores', 'world.colony.stores', () => 5],
    ['world.colony.stores.sugar', 'world.colony.stores.sugar', () => -1],
    ['world.colony.stores.protein', 'world.colony.stores.protein', () => '3'],
    ['world.colony.waste', 'world.colony.waste', () => 2],
    ['world.colony.waste.nestMg', 'world.colony.waste.nestMg', () => -1],
    ['world.colony.waste.middenMg', 'world.colony.waste.middenMg', () => 'x'],
    ['world.food', 'world.food', () => 3],
    ['world.food.lastSlot', 'world.food.lastSlot', () => 1.5],
    ['world.food.items', 'world.food.items', () => ({})],
    ['world.food.items.1.id', 'world.food.items.1.id', (old) => (old as number) - 8_000],
    ['world.food.items.0.kind', 'world.food.items.0.kind', () => 'cake'],
    ['world.food.items.0.scale', 'world.food.items.0.scale', () => 0],
    ['world.food.items.0.x', 'world.food.items.0.x', () => Number.NaN],
    ['world.food.items.0.goneAt', 'world.food.items.0.goneAt', () => 0],
    ['world.food.items.0.spoiled', 'world.food.items.0.spoiled', () => 'no'],
    ['world.food.items.0.sugarMg', 'world.food.items.0.sugarMg', () => -1],
    ['directives', 'directives', () => 5],
    ['directives.workShares', 'directives.workShares', () => ({ forage: 60, tend: 60 })],
    ['directives.workShares', 'directives.workShares.tend', () => undefined],
    ['world.marks', 'world.marks', () => []],
    ['world.marks.nextId', 'world.marks.nextId', () => 0],
    ['world.marks.marks', 'world.marks.marks', () => ({})],
    ['world.marks.marks.0.id', 'world.marks.marks.0.id', () => 99],
    ['world.marks.marks.0.kind', 'world.marks.marks.0.kind', () => 'dig'],
    ['world.marks.marks.0.radiusMm', 'world.marks.marks.0.radiusMm', () => 0],
    ['world.marks.marks.1.x', 'world.marks.marks.1.x', () => Number.NaN],
    ['world.marks', 'world.marks.marks', (old) => [(old as unknown[])[0], (old as unknown[])[0]]],
    [
      'world.colony.ants',
      'world.colony.ants',
      (old) =>
        (old as Record<string, unknown>[]).map((ant, i) =>
          i === 1 ? { ...ant, caste: 'queen', chamber: 0 } : ant,
        ),
    ],
  ];

  it.each(cases)('refuses a bad %s (%s)', (expected, field, change) => {
    const save: unknown = structuredClone(sampleSave());
    update(save, field, change);
    let error: unknown = null;
    try {
      parseSaveGame(save, MATERIALS);
    } catch (thrown) {
      error = thrown;
    }
    expect(error).toBeInstanceOf(SaveFormatError);
    expect((error as SaveFormatError).path).toBe(expected);
  });

  it('keeps the colony’s stores, and takes a colony saved before them', () => {
    const save = sampleSave();
    const stores = save.world.colony?.stores;
    expect(stores?.sugar).toBeGreaterThan(0);
    const restored = hydrate(parseSaveGame(save, MATERIALS)).colony;
    expect(restored?.stores.amount('sugar')).toBe(stores?.sugar);
    expect(restored?.stores.amount('protein')).toBe(stores?.protein);

    const colony = save.world.colony;
    if (!colony) throw new Error('a colony expected');
    const old = { ...save, world: { ...save.world, colony: { ...colony, stores: null } } };
    const parsed = parseSaveGame(structuredClone(old), MATERIALS);
    expect(parsed.world.colony?.stores).toBeNull();
    expect(hydrate(parsed).colony?.stores.amount('sugar')).toBe(0);
  });

  it('keeps the colony’s waste, and takes a colony saved before it as clean', () => {
    const save = sampleSave();
    expect(save.world.colony?.waste).toEqual({ nestMg: 0.75, middenMg: 0.5 });
    const restored = hydrate(parseSaveGame(save, MATERIALS)).colony;
    expect(restored?.waste.data()).toEqual({ nestMg: 0.75, middenMg: 0.5 });
    const colony = save.world.colony;
    if (!colony) throw new Error('a colony expected');
    const old = { ...save, world: { ...save.world, colony: { ...colony, waste: null } } };
    const parsed = parseSaveGame(structuredClone(old), MATERIALS);
    expect(parsed.world.colony?.waste).toBeNull();
    expect(hydrate(parsed).colony?.waste.data()).toEqual({ nestMg: 0, middenMg: 0 });
  });

  it('keeps the garden’s food and time', () => {
    const save = sampleSave();
    const food = save.world.food;
    expect(food?.items.length).toBeGreaterThanOrEqual(2);
    expect(save.time.worldScaleOverride).toBe(600);
    expect(save.time.worldMs).toBeGreaterThan(save.time.wallMs);
    const state = hydrate(parseSaveGame(save, MATERIALS));
    expect(state.food?.lastSlot).toBe(food?.lastSlot);
    expect(state.food?.items.map((item) => item.data())).toEqual(food?.items);
    expect(state.clock.worldMs).toBe(save.time.worldMs);
    expect(state.time.worldScaleOverride).toBe(600);
  });

  it('keeps the player’s split of the work and marks on the garden', () => {
    const save = sampleSave();
    expect(save.directives).toEqual({ workShares: { forage: 60, tend: 40, clean: 0 } });
    expect(save.world.marks).toEqual({
      nextId: 4,
      marks: [
        { id: 2, kind: 'gather', x: -80, z: 40, radiusMm: 35 },
        { id: 3, kind: 'avoid', x: 120, z: -60, radiusMm: 25 },
      ],
    });
    const state = hydrate(parseSaveGame(save, MATERIALS));
    expect(state.shares?.data()).toEqual({ forage: 60, tend: 40, clean: 0 });
    expect(state.marks?.save()).toEqual(save.world.marks);
    // A game without a colony has no split.
    expect(parseSaveGame({ ...save, directives: null }, MATERIALS).directives).toBeNull();
  });

  it('accepts a game without a nest, a colony, a garden or work', () => {
    const world = {
      nest: null,
      colony: null,
      food: null,
      labor: null,
      aphids: null,
      marks: null,
      weather: null,
      moisture: null,
      day: null,
    };
    const save = { ...sampleSave(), world };
    expect(parseSaveGame(save, MATERIALS).world).toEqual(world);
  });
});

/** Replaces the value at a dotted path (array indices included) inside plain data. */
function update(data: unknown, path: string, change: (old: unknown) => unknown): void {
  const keys = path.split('.');
  const last = keys.pop() ?? '';
  let node = data as Record<string, unknown>;
  for (const key of keys) {
    node = node[key] as Record<string, unknown>;
  }
  node[last] = change(node[last]);
}
