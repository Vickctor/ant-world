import { NEEDS_BALANCE } from '@content/balance/needs';
import { MOISTURE_BALANCE, WATER_BALANCE, WEATHER_BALANCE } from '@content/balance/weather';
import { WorkShares } from '@domain/labor/WorkShares';
import { Hydration } from '@domain/rules/Hydration';
import { Metabolism } from '@domain/rules/Metabolism';
import { RuleSystem } from '@domain/rules/RuleSystem';
import { CommandProcessor } from '@domain/sim/CommandProcessor';
import { hydrate } from '@domain/sim/hydrate';
import type { SaveGame } from '@domain/sim/SaveGame';
import type { SimSystem } from '@domain/sim/SimSystem';
import { Simulation } from '@domain/sim/Simulation';
import { SystemScheduler } from '@domain/sim/SystemScheduler';
import { BASE_STEP_MS, NPC_PERIOD_MS } from '@domain/sim/timing';
import { AIR } from '@domain/soil/SoilMaterial';
import { FoodSpawner } from '@domain/world/FoodSpawner';
import { FoodSystem } from '@domain/world/FoodSystem';
import { MarkRegistry } from '@domain/world/MarkRegistry';
import { SurfaceFood } from '@domain/world/SurfaceFood';
import { climateSystem, gameMoistureRules, newWeather } from './climateFixtures';
import { testColony } from './colonyFixtures';
import { EVERY_SLOT, GROUND } from './foodFixtures';
import { POLICIES, SPECIES } from './ruleFixtures';
import { outsideSplit } from './shares';
import { starterNest } from './soilFixtures';
import { createState, RecordingSink, testCommandHandlers, wallAt } from './testSimulation';

/**
 * A system that draws from its own random stream and digs a voxel now and then: state that
 * a save has to keep (stream position, the soil, the scheduler's last run). Once in a while
 * it renames an ant, so the colony changes too.
 */
export function digger(): SimSystem {
  return {
    id: 'digger',
    periodMs: NPC_PERIOD_MS,
    update(context) {
      const nest = context.state.nest;
      const rng = context.state.rng.stream('digger');
      if (nest && rng.chance(0.3)) {
        nest.set(rng.int(nest.cellCount), AIR);
      }
      const ants = context.state.colony?.population.agents ?? [];
      if (ants.length > 0 && rng.chance(0.1)) {
        ants[rng.int(ants.length)]?.rename(`Ásó ${context.tick}`);
      }
    },
  };
}

/**
 * A headless game with the starter nest, the starting colony, the digger, the weather, the
 * colony's metabolism and drinking, and a garden with food in every slot, new or from a save.
 */
export function saveTestSimulation(options: { seed?: number; save?: SaveGame } = {}): Simulation {
  const seed = options.save?.config.seed ?? options.seed ?? 5;
  const rules = gameMoistureRules();
  const economy = new RuleSystem(
    [
      new Metabolism(['sugar', 'protein']),
      new Hydration({
        ...WATER_BALANCE,
        chambers: MOISTURE_BALANCE.chambers,
        fullBioDays: NEEDS_BALANCE.fullBioDays,
      }),
    ],
    SPECIES,
    POLICIES.normal,
    rules,
  );
  const food = new FoodSystem(
    new FoodSpawner(seed, GROUND, EVERY_SLOT, WATER_BALANCE),
    EVERY_SLOT,
    { ...WATER_BALANCE, weatherSlotMs: WEATHER_BALANCE.slotMs, afterRainHours: 3 },
  );
  const scheduler = new SystemScheduler(
    [digger(), climateSystem(seed, rules), economy, food],
    BASE_STEP_MS,
  );
  const state = options.save
    ? hydrate(options.save)
    : {
        ...createState(seed),
        nest: starterNest(),
        colony: dirtyColony(),
        food: new SurfaceFood(),
        shares: new WorkShares(outsideSplit(60, 40, 0)),
        marks: sampleMarks(),
        weather: newWeather(),
        moisture: rules.fresh(),
      };
  if (options.save) scheduler.restoreTimings(options.save.systems);
  return new Simulation({
    state,
    scheduler,
    commands: new CommandProcessor(testCommandHandlers()),
    events: new RecordingSink(),
  });
}

/** The starting colony with some waste in the nest and some on the midden (M1-10). */
function dirtyColony() {
  const colony = testColony();
  colony.waste.add(1.25);
  colony.waste.dump(colony.waste.take(0.5));
  return colony;
}

/** A gather and an avoid mark, the first one made since taken away. */
function sampleMarks(): MarkRegistry {
  const marks = new MarkRegistry(null);
  marks.add('avoid', 0, 0, 20);
  marks.add('gather', -80, 40, 35);
  marks.add('avoid', 120, -60, 25);
  marks.remove(1);
  return marks;
}

/** Steps on live, one base step per step of wall time. */
export function runSteps(simulation: Simulation, steps: number): void {
  for (let i = 0; i < steps; i++) {
    simulation.step(wallAt(simulation.clock.tick + 1));
  }
}

/**
 * A save from a game that has run a while, with the debug accelerators set: at ×600 the
 * garden's ten-minute slots pass in a second, so it has food.
 */
export function sampleSave(steps = 150): SaveGame {
  const simulation = saveTestSimulation({ seed: 42 });
  simulation.enqueue({ type: 'DebugSetBioScale', scale: 1_000 });
  simulation.enqueue({ type: 'DebugSetWorldScale', scale: 600 });
  runSteps(simulation, steps);
  return simulation.save();
}
