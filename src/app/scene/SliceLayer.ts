import type { ChambersInfo } from '@application/chamberInfo';
import type { DiggingInfo } from '@application/diggingInfo';
import type { FlightInfo } from '@application/flightInfo';
import type { BroodInfo, WasteInfo } from '@application/SimulationPort';
import { LABOR_BALANCE } from '@content/balance/labor';
import { NEST_SLICE } from '@content/blueprints/nestSlice';
import type { VoxelGridView } from '@domain/soil/VoxelGrid';
import { keepsBrood, livable, type Zone } from '@domain/world/Zone';
import type { AssetLoader } from '@view3d/assets/AssetLoader';
import { groundScan, type ScanHandle } from '@view3d/assets/scanMaps';
import type { RegionCrowd } from '@view3d/crowd/RegionCrowd';
import { type DecorPlacement, GardenDecorView } from '@view3d/garden/GardenDecorView';
import { SoilPlug } from '@view3d/garden/SoilPlug';
import { FILM } from '@view3d/gfx/filmLook';
import type { RenderQuality } from '@view3d/gfx/QualityTier';
import type { ScanMaps } from '@view3d/gfx/realistic/ScanMaps';
import { Group, type Mesh, type PerspectiveCamera } from '@view3d/gfx/three';
import { BroodView } from '@view3d/nest/BroodView';
import { DigMarkView, type DigRect } from '@view3d/nest/DigMarkView';
import { StoresView } from '@view3d/nest/StoresView';
import type { LightingAim } from '@view3d/scene/LightingRig';
import { SliceCameraRig } from '@view3d/scene/SliceCameraRig';
import { SliceViewPath } from '@view3d/scene/SliceViewPath';
import { type CutFace, NestDetails } from '@view3d/soil/NestDetails';
import { SlicePicker } from '@view3d/soil/SlicePicker';
import { type SoilChunkMesh, SoilView } from '@view3d/soil/SoilView';
import { skyAbove } from '@view3d/soil/skyAbove';
import { broodLayout, storeLayout } from './broodLayout';
import { NestAlates, withAlates } from './flight/NestAlates';
import type { SeasonMirror } from './SeasonMirror';
import { soilWetArea } from './wetAreas';

const SLICE_SUN: readonly [number, number, number] = [220, 300, 420];
/** The flat stone as wide as in the garden (`GARDEN_PATCH.stones`), a little sunk in. */
const SUN_STONE = { widthMm: 26, sinkMm: 2 } as const;
/** The front wall stands this far inside the cut face, over its edges (mm). */
const FRONT_IN_MM = 0.12;
/** The share of the slice's width the shadows cover. */
const SLICE_SHADOW_SHARE = 0.65;

/**
 * The nest slice (M1-01; M2-02b: apart from `GameScene`): x centred, from y = 0 at the bottom
 * to the ground at the top, the cut face at z = 0. Its soil chunks are in slice space (mm from
 * the slice's corner) inside the group, with the young and the ants in the nest, and the
 * player's dig marks on the cut face (M3-01).
 */
export class SliceLayer {
  readonly object = new Group();
  /** Its camera, the way the camera goes into it, and its light's aim. */
  readonly rig: SliceCameraRig;
  readonly path: SliceViewPath;
  readonly aim: LightingAim;
  readonly #scans: readonly ScanHandle[];
  readonly #soil: SoilView;
  /** Roots and pebbles in the cut face (MR-02); none on the low tier. */
  readonly #details: NestDetails | null;
  readonly #nest: VoxelGridView;
  readonly #zones: readonly Zone[] | null;
  #brood: BroodView;
  /** The winged ants waiting for their day (M6-01). */
  readonly #alates = new NestAlates();
  /** The food put by and the rare materials (MR-03). */
  #stores: StoresView;
  readonly #plug: SoilPlug;
  /** The second way out's (M8-04), once it is dug. */
  #secondPlug: SoilPlug | null = null;
  /** The brood chambers the piles are laid out for. */
  /** The chambers as they were when the piles were laid out; a changed one is a new object. */
  #laidOut: readonly Zone[];
  readonly #digMarks: DigMarkView;
  /** The garden's flat stone over the sun chamber (M3-02b). */
  readonly #stone: GardenDecorView;
  /** The strip of garden over the slice, in the film look (ADR-0173). */
  #above: ReturnType<typeof skyAbove> | null = null;
  /** The cut face as a wall; made when an ant's eye first looks in (M9-03). */
  #front: Mesh | null = null;
  readonly #picker = new SlicePicker();
  readonly #picked = new Float32Array(2);
  readonly #voxel = new Int32Array(2);

  /** `zones`: the nest's zones, as chambers are dug (M3-02); without them the starting ones. */
  constructor(
    nest: VoxelGridView,
    loader: AssetLoader,
    ants: readonly RegionCrowd[],
    zones: readonly Zone[] | null = null,
    soil: RenderQuality['soil'] = 'near',
  ) {
    const close = soil === 'near';
    this.#scans = [groundScan(loader, 'wall'), groundScan(loader, 'forest')];
    const [scan, stone] = this.#scans.map(({ maps }) => maps) as [ScanMaps, ScanMaps];
    this.#soil = new SoilView(soilWetArea(), { scan, close });
    this.#details = close ? new NestDetails(cutFace(nest), stone) : null;
    if (this.#details) this.object.add(this.#details.object);
    this.#nest = nest;
    this.#zones = zones;
    const voxel = NEST_SLICE.voxelMm;
    const width = NEST_SLICE.widthVoxels * voxel;
    const depth = NEST_SLICE.depthVoxels * voxel;
    this.object.name = 'NestSlice';
    this.object.position.set(-width / 2, 0, -NEST_SLICE.thicknessVoxels * voxel);
    const layout = zones ? broodLayout(nest, zones) : broodLayout(nest);
    this.#brood = new BroodView(layout);
    this.#stores = new StoresView(zones ? storeLayout(nest, zones) : storeLayout(nest));
    this.#laidOut = [...(zones ?? [])];
    this.#digMarks = new DigMarkView(
      voxel,
      NEST_SLICE.thicknessVoxels * voxel,
      LABOR_BALANCE.dig.marks.maxMarks,
    );
    this.#stone = new GardenDecorView(loader, [sunStone()]);
    this.#plug = shaftPlug(NEST_SLICE.entranceXVoxel);
    this.object.add(
      this.#soil.object,
      this.#brood.object,
      this.#alates.object,
      this.#stores.object,
      this.#digMarks.object,
      this.#stone.object,
      this.#plug.object,
    );
    if (FILM) this.#surround(width, depth, NEST_SLICE.thicknessVoxels * voxel);
    for (const crowd of ants) this.object.add(crowd.object);
    this.rig = new SliceCameraRig({
      centreX: 0,
      centreY: depth / 2,
      widthMm: width,
      heightMm: depth,
      faceZ: 0,
    });
    this.aim = {
      target: [0, depth / 2, 0],
      sunOffset: SLICE_SUN,
      shadowHalfExtentMm: width * SLICE_SHADOW_SHARE,
    };
    const shaftX = (NEST_SLICE.entranceXVoxel + 0.5) * voxel - width / 2;
    this.path = new SliceViewPath(this.rig, shaftX, depth / 2);
  }

  /** The film look goes on past the slice: earth to the picture's edges, and garden over it. */
  #surround(width: number, depth: number, thick: number): void {
    const soilAt = (x: number, y: number) => frontSoil(this.#nest, x, y);
    this.#above = skyAbove(width, depth, thick);
    this.object.add(this.#soil.surroundings(width, depth, thick, soilAt), this.#above);
  }

  /** Closes the cut face for the ant inside (M9-03), or opens it to the player again. */
  closeFront(closed: boolean): void {
    if (!closed && !this.#front) return;
    this.#front ??= this.#makeFront();
    this.#front.visible = closed;
  }

  #makeFront(): Mesh {
    const nest = this.#nest;
    const { sx, sy, sz, voxelMm } = nest;
    const size = [sx * voxelMm, sy * voxelMm, sz * voxelMm - FRONT_IN_MM] as const;
    const front = this.#soil.frontWall(size, (x, y) => frontSoil(nest, x, y));
    this.object.add(front);
    return front;
  }

  /** A meshed soil chunk from the meshing service (positions in slice mm). */
  setChunk(key: number, mesh: SoilChunkMesh): void {
    this.#soil.setChunk(key, mesh);
    this.#details?.follow();
  }

  /** The nest's wet soil (M1-09). */
  setMoisture(values: Float32Array, version: number): void {
    this.#soil.setMoisture(values, version);
  }

  /**
   * The garden's season (M4-01b): its snow is a white band along the slice's top, and the film
   * look's garden over it turns with it, and with the day's `brightness`.
   */
  setSeason({ key, snow }: Pick<SeasonMirror, 'key' | 'snow'>, brightness: number): void {
    this.#soil.setSnow(snow);
    this.#above?.material.setSeason(key, snow, brightness);
  }

  /** The colony's young (M2-01): the brood chambers' piles follow them, and the stores' heaps. */
  syncBrood(
    brood: BroodInfo | null,
    chambers: ChambersInfo | null,
    waste: WasteInfo | null,
    flight: Pick<FlightInfo, 'alates'> | null = null,
  ): void {
    const alates = flight?.alates ?? null;
    this.#followChambers();
    const zones = this.#laidOut.filter(keepsBrood).map(({ id }) => id);
    this.#brood.sync(withAlates(brood, alates, zones));
    const rooms = this.#laidOut
      .filter((zone) => livable(zone) && zone.purpose !== 'store')
      .map(({ id }) => id);
    this.#alates.sync(alates, this.#brood.layout, rooms);
    this.#stores.sync(chambers, waste);
  }

  /** A chamber dug (M3-02) or given another use (M8-25b): the piles are laid out again. */
  #followChambers(): void {
    const zones = this.#zones;
    if (!zones) return;
    // Every chamber has its piles (MS-07b): the young may be rescued into any.
    const laid = this.#laidOut;
    if (laid.length === zones.length && laid.every((zone, k) => zone === zones[k])) return;
    this.object.remove(this.#brood.object, this.#stores.object);
    this.#brood.dispose();
    this.#stores.dispose();
    this.#brood = new BroodView(broodLayout(this.#nest, zones));
    this.#stores = new StoresView(storeLayout(this.#nest, zones));
    this.#laidOut = [...zones];
    this.object.add(this.#brood.object, this.#stores.object);
  }

  /**
   * How far the entrance shaft is filled with soil (MS-07), and the second one at column
   * `second` (M8-04); null: there is none.
   */
  setPlug(filled: number, second: number | null): void {
    this.#plug.set(filled);
    if (second === null) return;
    if (!this.#secondPlug) {
      this.#secondPlug = shaftPlug(second);
      this.object.add(this.#secondPlug.object);
    }
    this.#secondPlug.set(filled);
  }

  /** The player's dig marks (M3-01): their outlines follow them. */
  syncDigging(digging: DiggingInfo | null): void {
    this.#digMarks.sync(digging);
  }

  /** The outline of the dig mark being drawn; null hides it. */
  aimDig(rect: DigRect | null): void {
    this.#digMarks.aim(rect);
  }

  /**
   * The voxel of the cut face under (ndcX, ndcY), as [x, y] grid voxels (x across, y up) in a
   * reused array; null off the slice.
   */
  pickVoxel(camera: PerspectiveCamera, ndcX: number, ndcY: number): Int32Array | null {
    const point = this.#picked;
    if (!this.#picker.pick(camera, ndcX, ndcY, 0, point)) return null;
    const voxel = NEST_SLICE.voxelMm;
    const x = Math.floor(((point[0] ?? 0) + (NEST_SLICE.widthVoxels * voxel) / 2) / voxel);
    const y = Math.floor((point[1] ?? 0) / voxel);
    if (x < 0 || x >= NEST_SLICE.widthVoxels || y < 0 || y >= NEST_SLICE.depthVoxels) return null;
    this.#voxel[0] = x;
    this.#voxel[1] = y;
    return this.#voxel;
  }

  dispose(): void {
    this.#digMarks.dispose();
    this.#stone.dispose();
    this.#plug.dispose();
    this.#secondPlug?.dispose();
    this.#brood.dispose();
    this.#alates.dispose();
    this.#stores.dispose();
    this.#soil.dispose();
    this.#details?.dispose();
    for (const scan of this.#scans) scan.release();
  }
}

/** The nest's cut face, as the roots and pebbles in it see the soil (slice mm). */
function cutFace(nest: VoxelGridView): CutFace {
  const { voxelMm, widthVoxels, depthVoxels, thicknessVoxels } = NEST_SLICE;
  const front = thicknessVoxels - 1;
  return {
    widthMm: widthVoxels * voxelMm,
    heightMm: depthVoxels * voxelMm,
    z: thicknessVoxels * voxelMm,
    solidAt: (x, y) => {
      const [i, j] = [Math.floor(x / voxelMm), Math.floor(y / voxelMm)];
      if (i < 0 || i >= widthVoxels || j < 0 || j >= depthVoxels) return false;
      return nest.isSolid(nest.index(i, j, front));
    },
  };
}

/** The flat stone on the slice's top, over the sun chamber's place, in slice mm. */
function sunStone(): DecorPlacement {
  const { voxelMm, depthVoxels, thicknessVoxels, sunChamber } = NEST_SLICE;
  return {
    id: 'stone_flat',
    x: (sunChamber.centre[0] + 0.5) * voxelMm,
    y: depthVoxels * voxelMm - SUN_STONE.sinkMm,
    z: (thicknessVoxels * voxelMm) / 2,
    yaw: 0.2,
    widthMm: SUN_STONE.widthMm,
    scale: 1,
  };
}

/** The soil in the top of the shaft at column `xVoxel` (MS-07), in the slice's own frame (mm). */
function shaftPlug(xVoxel: number): SoilPlug {
  const voxel = NEST_SLICE.voxelMm;
  const x = (xVoxel + 0.5) * voxel;
  const y = NEST_SLICE.depthVoxels * voxel - 6;
  const z = (NEST_SLICE.thicknessVoxels - NEST_SLICE.tunnelDepthVoxels / 2) * voxel;
  return new SoilPlug({ x, y, z, radiusMm: 3.2, heightMm: 6 });
}

/** The soil at the cut face by (x, y) mm; before a cavity, what lies next to it. */
function frontSoil(nest: VoxelGridView, x: number, y: number): number {
  const at = (mm: number, most: number) => Math.min(most - 1, Math.floor(mm / nest.voxelMm));
  const [ix, iy, iz] = [at(x, nest.sx), at(y, nest.sy), nest.sz - 1];
  for (let up = 0; up < nest.sy; up++) {
    const id = nest.materialAt(ix, iy + up, iz) || nest.materialAt(ix, iy - up, iz);
    if (id !== 0) return id;
  }
  return nest.materialAt(0, 0, iz);
}
