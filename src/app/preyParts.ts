import { SnapshotBuffer } from '@application/SnapshotBuffer';
import { HUNT_BALANCE } from '@content/balance/hunt';
import { PREY_BALANCE } from '@content/balance/prey';
import type { HuntSystem } from '@domain/hunt/HuntSystem';
import type { NavGraph } from '@domain/nav/NavGraph';
import { ColonyAntsNear } from '@domain/prey/AntsNear';
import { AphidHunt } from '@domain/prey/AphidHunt';
import type { Prey } from '@domain/prey/Prey';
import type { PreyKind } from '@domain/prey/PreyBalance';
import { PreyHerd } from '@domain/prey/PreyHerd';
import { PreyMotion, type PreyPlaces } from '@domain/prey/PreyMotion';
import { PreyArrivals, PreySystem } from '@domain/prey/PreySystems';
import { PreyVisits } from '@domain/prey/PreyVisits';
import { preyCommandHandlers } from '@domain/prey/preyCommandHandlers';
import { writePreySnapshot } from '@domain/prey/preySnapshot';
import type { SaveGame } from '@domain/sim/SaveGame';
import type { GardenDays, SpiderSystem } from '@domain/spider/SpiderSystem';
import { isShown } from '@domain/world/GardenSight';
import { REGION_PLANT, REGION_SURFACE } from '@domain/world/Region';
import type { SurfaceNav } from '@domain/world/SurfaceNav';
import type { ColonyWork } from './colonyLabor';
import { huntSystem } from './huntParts';
import type { RestoredWorld } from './restoreWorld';
import { spiderSystem } from './spiderParts';

/** The garden's living prey (MS-08), put together on the ants' own ground. */
export interface PreyParts {
  readonly herd: PreyHerd;
  readonly arrivals: PreyArrivals;
  /** The squads' hunt for them (MS-09). */
  readonly hunting: HuntSystem;
  /** The spider that hunts the ants (MS-11). */
  readonly spider: SpiderSystem;
  /** How the insects walk: whether the spider has gone, for the self-closing entrance. */
  readonly motion: PreyMotion;
  readonly system: PreySystem;
  /** What the ladybird larvae take of the aphids. */
  readonly hunt: AphidHunt;
  readonly commands: ReturnType<typeof preyCommandHandlers>;
  /** The insects' poses for the 3D view, written as often as the ants'. */
  readonly snapshots: SnapshotBuffer;
}

export function preyParts(
  world: RestoredWorld,
  work: ColonyWork,
  saved: SaveGame | null,
  days: GardenDays,
): PreyParts {
  const { paths } = work;
  const { seed } = world.state.config;
  const surface = work.surface;
  const graphs: NavGraph[] = [];
  for (let region = 0; region < REGION_PLANT + work.plants.length; region++) {
    graphs.push(paths.graph(region));
  }
  const places = preyPlaces(world, work, surface);
  const herd = new PreyHerd(
    { graphs, paths, feet: places.plants.map(({ footCell }) => surface.centreOf(footCell)) },
    PREY_BALANCE.capacity,
    saved?.world.prey ?? null,
  );
  const ants = new ColonyAntsNear(work.labor);
  const motion = new PreyMotion(seed, herd, places, PREY_BALANCE, ants, tireMs());
  const visits = new PreyVisits(seed, surface, world.ground.halfMm, PREY_BALANCE);
  const snapshots = new SnapshotBuffer(PREY_BALANCE.capacity);
  const { sight, clock } = world.state;
  const shows = (prey: Prey) => isShown(sight, prey, clock.worldMs);
  // Both of the view's snapshots, so the first frame shows the insects where they stand.
  for (let k = 0; k < 2; k++) writePreySnapshot(snapshots, herd, 0, 0, shows);
  return {
    herd,
    hunting: huntSystem(world, motion),
    spider: spiderSystem(world, work, { motion, visits, days }),
    motion,
    arrivals: new PreyArrivals(visits, motion, PREY_BALANCE),
    system: new PreySystem(motion, PREY_BALANCE, () =>
      writePreySnapshot(snapshots, herd, clock.tick, clock.simMs, shows),
    ),
    hunt: new AphidHunt(PREY_BALANCE),
    commands: preyCommandHandlers(visits),
    snapshots,
  };
}

/** How long each insect can run before it is worn out (MS-09). */
function tireMs(): Record<PreyKind, number> {
  const { beetle, nymph, larva, caterpillar, spider } = HUNT_BALANCE.kinds;
  return {
    beetle: beetle.tireMs,
    nymph: nymph.tireMs,
    larva: larva.tireMs,
    caterpillar: caterpillar.tireMs,
    spider: spider.tireMs,
  };
}

function preyPlaces(world: RestoredWorld, work: ColonyWork, surface: SurfaceNav): PreyPlaces {
  return {
    surface,
    halfMm: world.ground.halfMm,
    entrance: world.ground.blueprint.entrance,
    plants: work.plants.map((nav, k) => {
      const foot = work.paths.portalBetween(REGION_PLANT + k, REGION_SURFACE);
      if (!foot) throw new Error(`No way to plant ${k}`);
      return { footCell: foot.there.cell, aphidCells: nav.aphidCells };
    }),
  };
}
