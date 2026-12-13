import { WorkShares } from '@domain/labor/WorkShares';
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
import { MarkRegistry } from '@domain/world/MarkRegistry';
import { SurfaceFood } from '@domain/world/SurfaceFood';
import { testColony } from './colonyFixtures';
import { EVERY_SLOT, foodSystem } from './foodFixtures';
import { SPECIES } from './ruleFixtures';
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
 * A headless game with the starter nest, the starting colony, the digger, the colony's
 * metabolism and a garden with food in every slot, new or from a save.
 */
export function saveTestSimulation(options: { seed?: number; save?: SaveGame } = {}): Simulation {
  const seed = options.save?.config.seed ?? options.seed ?? 5;
  const economy = new RuleSystem([new Metabolism()], SPECIES);
  const scheduler = new SystemScheduler(
    [digger(), economy, foodSystem(seed, EVERY_SLOT)],
    BASE_STEP_MS,
  );
  const state = options.save
    ? hydrate(options.save)
    : {
        ...createState(seed),
        nest: starterNest(),
        colony: testColony(),
        food: new SurfaceFood(),
        shares: new WorkShares({ forage: 60, tend: 40 }),
        marks: sampleMarks(),
      };
  if (options.save) scheduler.restoreTimings(options.save.systems);
  return new Simulation({
    state,
    scheduler,
    commands: new CommandProcessor(testCommandHandlers()),
    events: new RecordingSink(),
  });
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
