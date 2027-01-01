import { DIFFICULTIES } from '@content/balance/difficulty';
import { DIRECTIVES_BALANCE } from '@content/balance/directives';
import { NEST_SLICE } from '@content/blueprints/nestSlice';
import { BASE_STEP_MS } from '@domain/sim/timing';
import type { RenderBackend } from '@view3d/gfx/RendererFactory';
import type { GameContainer } from './GameContainer';
import type { AntRideSources } from './scene/AntRide';
import type { RoamerSources } from './scene/animal/RoamerLayer';
import type { BeastSources } from './scene/beast/BeastLayer';
import type { BirdSources } from './scene/bird/BirdLayer';
import type { PaceSources } from './scene/DrawPace';
import { FeedbackFeed } from './scene/FeedbackFeed';
import type { FlightSources } from './scene/flight/SwarmView';
import { GameView } from './scene/GameView';
import type { GameViewInput } from './scene/GameViewInput';
import type { Surfaces } from './scene/surfacesInTime';

export { loadSurfaces } from './scene/surfacesInTime';

/** Asked a few times a second by the 3D view: one object, so the frame path allocates nothing. */
const FOOD_QUERY = { type: 'Food' } as const;
const ENTRANCE_QUERY = { type: 'Entrance' } as const;
const SIGHT_QUERY = { type: 'Sight' } as const;
const APHIDS_QUERY = { type: 'Aphids' } as const;
const SQUADS_QUERY = { type: 'Squads' } as const;
const TRAILS_QUERY = { type: 'Trails' } as const;
const MARKS_QUERY = { type: 'Marks' } as const;
const WEATHER_QUERY = { type: 'Weather' } as const;
const MOISTURE_QUERY = { type: 'Moisture' } as const;
const SEASON_QUERY = { type: 'Season' } as const;
const WEB_QUERY = { type: 'Web' } as const;
const FEATHER_QUERY = { type: 'Feather' } as const;
const BIRD_QUERY = { type: 'Bird' } as const;
const BEASTS_QUERY = { type: 'Beasts' } as const;
const ROAMER_QUERY = { type: 'Roamer' } as const;
const FLIGHT_QUERY = { type: 'Flight' } as const;
const WILDS_QUERY = { type: 'Wilds' } as const;
const WORKS_QUERY = { type: 'Works' } as const;
const WASTE_QUERY = { type: 'Waste' } as const;
const BROOD_QUERY = { type: 'Brood' } as const;
const CHAMBERS_QUERY = { type: 'Chambers' } as const;
const DAY_QUERY = { type: 'Day' } as const;
const DIGGING_QUERY = { type: 'Digging' } as const;
const MOUND_QUERY = { type: 'Mound' } as const;

/** The 3D view of `game`: it sees the port's answers and the snapshots, never the model. */
export function gameView(
  game: GameContainer,
  surfaces: Promise<Surfaces>,
  backend: RenderBackend,
  repeat = 1,
): GameView {
  return new GameView({
    surfaces,
    ground: game.world.sceneGround,
    nest: game.world.nest,
    ants: game.snapshots,
    antBlend: game.snapshotBlend,
    prey: {
      snapshots: game.prey.snapshots,
      picked: game.prey.controller,
      foes: game.foes.controller,
    },
    food: () => game.port.query(FOOD_QUERY),
    ...{ sight: () => game.port.query(SIGHT_QUERY), aphids: () => game.port.query(APHIDS_QUERY) },
    marks: () => game.port.query(MARKS_QUERY),
    weather: () => game.port.query(WEATHER_QUERY),
    moisture: () => game.port.query(MOISTURE_QUERY),
    ...{ season: () => game.port.query(SEASON_QUERY), flight: flightOf(game) },
    ...{ bird: birdOf(game), beasts: beastsOf(game), roamer: roamerOf(game) },
    ...{ web: () => game.port.query(WEB_QUERY), wilds: () => game.port.query(WILDS_QUERY) },
    works: { controller: game.works.controller, info: () => game.port.query(WORKS_QUERY) },
    ...{ sightings: game.journal.sightings, waste: () => game.port.query(WASTE_QUERY) },
    brood: () => game.port.query(BROOD_QUERY),
    stores: () => game.port.query(CHAMBERS_QUERY),
    day: () => game.port.query(DAY_QUERY),
    quality: game.settings.applied,
    pace: paceOf(game, repeat),
    ...slownessOf(game),
    directives: game.directives,
    squads: game.squads.controller,
    guards: game.guards.controller,
    posts: () => game.port.query(SQUADS_QUERY)?.posts ?? [],
    ...{ drawing: game.trails.controller, trails: () => game.port.query(TRAILS_QUERY) },
    dig: game.digging.controller,
    digging: () => game.port.query(DIGGING_QUERY),
    mound: () => game.port.query(MOUND_QUERY),
    entrance: () => game.port.query(ENTRANCE_QUERY),
    zones: game.world.zones,
    feedback: feedbackOf(game),
    chambers: game.chamber.controller,
    cards: {
      food: game.ground.food.controller,
      plants: game.ground.plant.controller,
      things: game.ground.thing.controller,
    },
    markRadiusMm: DIRECTIVES_BALANCE.marks.defaultRadiusMm,
    selection: game.selection,
    views: game.views,
    camera: game.minimap.camera,
    onViewChange: () => game.viewPresenter.refresh(),
    ride: rideOf(game),
    backend,
    repeat,
  });
}

/** The bird on the clearing (MV-01), by the clock the ants are drawn at. */
function birdOf({ port, snapshots, loop, sighting }: GameContainer): BirdSources {
  return {
    info: () => port.query(BIRD_QUERY),
    aim: (act) => port.query({ type: 'BirdAim', act }),
    feather: () => port.query(FEATHER_QUERY),
    simMs: () => snapshots.clockMs + loop.alpha * BASE_STEP_MS,
    sighting,
  };
}

/** The hedgehog or the squirrel passing through (MV-05), by the same clock. */
function roamerOf({ port, snapshots, loop, sighting }: GameContainer): RoamerSources {
  return {
    info: () => port.query(ROAMER_QUERY),
    simMs: () => snapshots.clockMs + loop.alpha * BASE_STEP_MS,
    sighting,
  };
}

/** The nuptial flight (M6), by the clock the ants are drawn at. */
function flightOf({ port, snapshots, loop }: GameContainer): FlightSources {
  return {
    info: () => port.query(FLIGHT_QUERY),
    simMs: () => snapshots.clockMs + loop.alpha * BASE_STEP_MS,
  };
}

/** Those that lie in wait and the ladybird (MV-04); where nobody dies, no ant is seen to. */
function beastsOf({ port }: GameContainer): BeastSources {
  const { difficulty } = port.query({ type: 'Game' });
  return { info: () => port.query(BEASTS_QUERY), deadly: DIFFICULTIES[difficulty].huntKills };
}

/** The shaft's mouth as the slice is drawn: its middle at x = 0, its front at z = 0. */
function shaftTop(): readonly [number, number, number] {
  const { entranceXVoxel, widthVoxels, depthVoxels, tunnelDepthVoxels, voxelMm } = NEST_SLICE;
  const x = (entranceXVoxel + 0.5 - widthVoxels / 2) * voxelMm;
  return [x, depthVoxels * voxelMm, (-tunnelDepthVoxels / 2) * voxelMm];
}

/** The player in an ant (M9-02): she moves every base step, so she is drawn between two of them. */
function rideOf({ antMode, loop, settings, world }: GameContainer): AntRideSources {
  const { entrance } = world.ground.blueprint;
  return {
    controller: antMode.controller,
    blend: () => loop.alpha,
    calm: () => settings.calmMotion,
    entrance: {
      garden: [entrance.x, world.ground.heightAt(entrance.x, entrance.z), entrance.z],
      slice: shaftTop(),
    },
  };
}

/** What the settings learn of a machine that draws slowly (MR-07, ADR-0150). */
function slownessOf({ settings }: GameContainer): Pick<GameViewInput, 'onEase' | 'onStuck'> {
  return {
    onEase: (eased) => settings.setEased(eased),
    onStuck: () => settings.tooSlow(),
  };
}

/** How often the picture is drawn; measuring draws as often as it can. */
function paceOf(game: GameContainer, repeat: number): PaceSources {
  return {
    sparing: () => repeat === 1 && game.settings.sparing,
    halved: () => repeat === 1 && game.settings.halfRate,
    paused: () => game.loop.paused,
  };
}

/** The events that get a small light (M5-02). */
function feedbackOf(game: GameContainer): FeedbackFeed {
  return new FeedbackFeed({
    on: (type, handler) => game.port.on(type, handler),
    food: () => game.port.query(FOOD_QUERY),
    trails: () => game.port.query(TRAILS_QUERY),
    calm: () => game.settings.calmMotion,
  });
}
