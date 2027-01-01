import { MORTALITY_BALANCE } from '@content/balance/mortality';
import { NEW_LIFE } from '@domain/colony/AntLife';
import { CORPSE_POSE_FLOATS, UNPLACED } from '@domain/colony/Corpses';
import { OPEN_SEAL } from '@domain/entrance/EntranceSeal';
import { COLONY_NAME_MAX_LENGTH } from '@domain/sim/GameConfig';
import { hydrate } from '@domain/sim/hydrate';
import { parseSaveGame } from '@domain/sim/parseSaveGame';
import { SaveFormatError } from '@domain/sim/saveFields';
import { REGION_NEST } from '@domain/world/Region';
import { describe, expect, it } from 'vitest';
import { gameWithLosses, refusedField } from '../../support/mortalityFixtures';
import { runSteps, sampleSave, saveTestSimulation } from '../../support/saveFixtures';
import { outsideSplit } from '../../support/shares';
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
    ['time.worldMs', 'time.worldMs', () => -1],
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
          i === 1 ? { ...ant, caste: 'queen', chamber: 0, condition: 1 } : ant,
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
    expect(save.world.colony?.waste).toEqual({
      nestMg: 0.75,
      middenMg: 0.5,
      mouldMg: 0,
      apartMg: 0,
    });
    const restored = hydrate(parseSaveGame(save, MATERIALS)).colony;
    expect(restored?.waste.data()).toEqual({ nestMg: 0.75, middenMg: 0.5, mouldMg: 0, apartMg: 0 });
    const colony = save.world.colony;
    if (!colony) throw new Error('a colony expected');
    const old = { ...save, world: { ...save.world, colony: { ...colony, waste: null } } };
    const parsed = parseSaveGame(structuredClone(old), MATERIALS);
    expect(parsed.world.colony?.waste).toBeNull();
    expect(hydrate(parsed).colony?.waste.data()).toEqual({
      nestMg: 0,
      middenMg: 0,
      mouldMg: 0,
      apartMg: 0,
    });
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

  it('keeps the mass of a rare material lying in the forest', () => {
    const save = sampleSave();
    const [piece] = save.world.food?.items ?? [];
    if (!save.world.food || !piece) throw new Error('the sample has food');
    const resin = { ...piece, kind: 'resin' as const, materialMg: 12 };
    const world = { ...save.world, food: { ...save.world.food, items: [resin] } };
    expect(parseSaveGame({ ...save, world }, MATERIALS).world.food?.items).toEqual([resin]);
  });

  it('keeps the player’s split of the work and marks on the garden', () => {
    const save = sampleSave();
    expect(save.directives).toEqual({
      workShares: outsideSplit(60, 40, 0),
      crew: null,
      squads: [],
      hurt: [],
      trails: [],
      guard: { posts: [], called: [] },
      aphidEating: [],
      shift: null,
      alarm: null,
      seal: OPEN_SEAL,
      rescue: null,
      rules: [],
    });
    expect(save.world.marks).toEqual({
      nextId: 4,
      marks: [
        { id: 2, kind: 'gather', x: -80, z: 40, radiusMm: 35 },
        { id: 3, kind: 'avoid', x: 120, z: -60, radiusMm: 25 },
      ],
    });
    const state = hydrate(parseSaveGame(save, MATERIALS));
    expect(state.shares?.ratio()).toEqual(outsideSplit(60, 40, 0));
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
      prey: null,
      sight: null,
      aphids: null,
      marks: null,
      grounds: null,
      digging: null,
      mound: null,
      zones: null,
      chamberPlans: [],
      weather: null,
      story: null,
      webs: null,
      wilds: null,
      birds: null,
      ambushes: null,
      ladybirds: null,
      flight: null,
      works: null,
      moisture: null,
      day: null,
      season: null,
    };
    const save = { ...sampleSave(), world };
    expect(parseSaveGame(save, MATERIALS).world).toEqual(world);
  });
});

describe('the game’s difficulty and the colony’s name in the save (schema 14)', () => {
  it('saves what the game was started with', () => {
    expect(sampleSave().config).toEqual({
      seed: 42,
      difficulty: 'normal',
      colonyName: '',
      nest: 'ready',
      calendar: { mode: 'real', originMs: 0 },
    });
  });

  it.each(['kid', 'normal', 'realistic'] as const)('keeps a %s game’s mode', (difficulty) => {
    const sample = sampleSave();
    const config = { ...sample.config, difficulty, colonyName: 'Napsugár-domb' };
    const parsed = parseSaveGame(structuredClone({ ...sample, config }), MATERIALS);
    expect(parsed.config).toEqual(config);
    expect(hydrate(parsed).config).toEqual(config);
    // The loaded game keeps it for its whole life, and writes it again.
    const resumed = saveTestSimulation({ save: parsed });
    runSteps(resumed, 10);
    expect(resumed.config).toEqual(config);
    expect(resumed.save().config).toEqual(config);
  });

  /** [the field the error names, the field to change, its new value] */
  const refused: [string, string, () => unknown][] = [
    ['config.difficulty', 'config.difficulty', () => 'hard'],
    ['config.difficulty', 'config.difficulty', () => 'Normal'],
    ['config.difficulty', 'config.difficulty', () => 1],
    ['config.difficulty', 'config.difficulty', () => undefined],
    ['config.colonyName', 'config.colonyName', () => 'x'.repeat(COLONY_NAME_MAX_LENGTH + 1)],
    ['config.colonyName', 'config.colonyName', () => ' Hangyavár'],
    ['config.colonyName', 'config.colonyName', () => 'Hangyavár '],
    ['config.colonyName', 'config.colonyName', () => '   '],
    ['config.colonyName', 'config.colonyName', () => 7],
    ['config.colonyName', 'config.colonyName', () => null],
    ['config.colonyName', 'config.colonyName', () => undefined],
    ['config', 'config', () => 14],
  ];

  it.each(refused)('refuses a bad %s (%s)', (expected, field, change) => {
    expect(refusedField(sampleSave(), field, change)).toBe(expected);
  });

  it('takes a colony without a name, and the longest name', () => {
    const save = sampleSave();
    const longest = 'ő'.repeat(COLONY_NAME_MAX_LENGTH);
    expect(refusedField(save, 'config.colonyName', () => '')).toBeNull();
    expect(refusedField(save, 'config.colonyName', () => longest)).toBeNull();
    expect(refusedField(save, 'config.colonyName', () => 'Kis Hangyavár')).toBeNull();
  });
});

describe('the colony’s losses in the save (schema 14)', () => {
  it('writes the bodies, the remembered ant, the hardship and every ant’s story', () => {
    const { simulation, knownDeadId, unknownDeadId, busyId, leavingId } = gameWithLosses();
    const now = simulation.clock.bioMs;
    const colony = simulation.save().world.colony;
    if (!colony) throw new Error('a colony expected');
    const mass = MORTALITY_BALANCE.corpses.massMg.worker;
    expect(colony.corpses).toEqual([
      {
        id: knownDeadId,
        caste: 'worker',
        massMg: mass,
        diedAt: now,
        region: REGION_NEST,
        cell: 12,
        pose: [4, -30, 6, 0, 0.6, 0, 0.8],
      },
      {
        id: unknownDeadId,
        caste: 'worker',
        massMg: mass,
        diedAt: now,
        region: UNPLACED,
        cell: UNPLACED,
        pose: new Array<number>(CORPSE_POSE_FLOATS).fill(0),
      },
    ]);
    expect(colony.departed).toEqual([
      expect.objectContaining({
        id: knownDeadId,
        caste: 'worker',
        leftAt: now,
        cause: 'hunger',
        life: { ...NEW_LIFE, feedings: 1 },
      }),
    ]);
    expect(colony.hardship).toEqual({
      hungerDays: 3.5,
      thirstDays: 1.25,
      proteinDays: 0.5,
      hungerDeaths: 0.25,
      thirstDeaths: 0.75,
      broodMeals: 0.625,
      drowned: 0,
      chilled: 0,
    });
    const ant = (id: number) => colony.ants.find((saved) => saved.id === id);
    expect(ant(knownDeadId)).toBeUndefined();
    expect(ant(unknownDeadId)).toBeUndefined();
    expect(ant(busyId)).toMatchObject({
      leaving: false,
      condition: null,
      life: {
        loads: 2,
        milkings: 1,
        feedings: 0,
        cleanings: 1,
        outsideMs: 90_000,
        firstOutAt: now / 4,
        firstLoadAt: now / 3,
        firstMilkingAt: now / 2,
      },
    });
    expect(ant(leavingId)).toMatchObject({ leaving: true, familiar: false, life: NEW_LIFE });
    expect(colony.ants[0]).toMatchObject({ caste: 'queen', condition: 0.625, leaving: false });
    // Ids are never given out again: the dead ants' are still behind the next one.
    expect(colony.nextAntId).toBeGreaterThan(Math.max(knownDeadId, unknownDeadId));
  });

  it('passes the schema check unchanged, also as the plain copy a store hands back', () => {
    const save = gameWithLosses().simulation.save();
    expect(parseSaveGame(save, MATERIALS)).toEqual(save);
    expect(parseSaveGame(structuredClone(save), MATERIALS)).toEqual(save);
  });

  it('comes back as it was: the same bodies, memories, clocks, stories and queen', () => {
    const { simulation, busyId, leavingId, knownDeadId } = gameWithLosses();
    const save = simulation.save();
    const saved = save.world.colony;
    const colony = hydrate(parseSaveGame(structuredClone(save), MATERIALS)).colony;
    if (!colony || !saved) throw new Error('a colony expected');
    expect(colony.corpses.data()).toEqual(saved.corpses);
    expect(colony.corpses.inNest).toBe(1);
    expect(colony.departed.data()).toEqual(saved.departed);
    expect(colony.departed.byId(knownDeadId)?.cause).toBe('hunger');
    expect(colony.hardship.data()).toEqual(saved.hardship);
    expect(colony.queen?.condition).toBe(0.625);
    const busy = colony.population.byId(busyId);
    expect(busy?.life.data()).toEqual(simulation.colony?.population.byId(busyId)?.life.data());
    expect(busy?.life.loads).toBe(2);
    expect(colony.population.byId(leavingId)?.leaving).toBe(true);
    expect(colony.population.byId(busyId)?.leaving).toBe(false);
    expect(colony.population.agents.map((ant) => ant.familiar)).toEqual(
      saved.ants.map((ant) => ant.familiar),
    );
    expect(colony.population.byId(knownDeadId)).toBeNull();
    expect(colony.population.nextId).toBe(saved.nextAntId);
  });

  it('continues exactly like the game that never stopped', () => {
    const { simulation: unbroken } = gameWithLosses();
    const save = unbroken.save();
    const hashAtSave = unbroken.stateHash();
    const resumed = saveTestSimulation({ save: parseSaveGame(structuredClone(save), MATERIALS) });
    expect(resumed.stateHash()).toBe(hashAtSave);
    expect(resumed.save()).toEqual(save);
    runSteps(unbroken, 300);
    runSteps(resumed, 300);
    expect(resumed.stateHash()).toBe(unbroken.stateHash());
    expect(resumed.stateHash()).not.toBe(hashAtSave);
  });

  it('tells the losses apart in the state hash', () => {
    const plain = saveTestSimulation({ seed: 11 });
    runSteps(plain, 60);
    expect(gameWithLosses().simulation.stateHash()).not.toBe(plain.stateHash());
    expect(gameWithLosses().simulation.stateHash()).toBe(gameWithLosses().simulation.stateHash());
  });

  it('gives independent games when one save is loaded twice', () => {
    const save = gameWithLosses().simulation.save();
    const first = hydrate(save).colony;
    const second = hydrate(save).colony;
    const body = first?.corpses.items[0];
    first?.corpses.remove(body?.id ?? 0);
    first?.queen?.strain(-1);
    const story = first?.population.agents[1]?.life;
    story?.did('loads', 1);
    expect(second?.corpses.data()).toEqual(save.world.colony?.corpses);
    expect(second?.queen?.condition).toBe(0.625);
    expect(second?.population.agents[1]?.life.data()).toEqual(save.world.colony?.ants[1]?.life);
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
