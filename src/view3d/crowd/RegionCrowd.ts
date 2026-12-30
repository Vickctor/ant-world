import type { RenderSnapshot } from '@domain/sim/RenderSnapshot';
import type { AssetHandle, AssetId, AssetLoader } from '../assets/AssetLoader';
import { type Camera, type DataTexture, Group, Matrix4, Quaternion, Vector3 } from '../gfx/three';
import { type InstanceLayout, type PickTarget, pickInstance } from '../picking/pickInstance';
import { AntCrowdView, CROWD_FLOATS_PER_ANT } from './AntCrowdView';
import { CrowdLod, type CrowdLodOptions } from './CrowdLod';
import { CrowdMaterials } from './CrowdMaterials';
import { type CrowdTarget, MAX_CROWD_LEVELS, SnapshotCrowdWriter } from './SnapshotCrowdWriter';

/** Position first, then the scale (AntCrowdView's instance layout). */
const INSTANCE_LAYOUT: InstanceLayout = { stride: CROWD_FLOATS_PER_ANT, scaleAt: 3 };

/** The levels near enough for the shell's finest detail. */
const NEAR_LEVELS = 2;

/** Takes the drawn ants a caller asked for (`posesOf`); what it is given is reused. */
export interface CrowdPoseSink {
  pose(tag: number, position: Vector3, quaternion: Quaternion, scale: number): void;
}

/** Which ants a crowd draws and how. */
export interface RegionCrowdOptions {
  /** The region byte of the snapshot (Region.ts) whose ants this crowd draws. */
  readonly region: number;
  /** Most ants at once: the snapshot's capacity. */
  readonly capacity: number;
  /** Size per caste byte (the queen larger). */
  readonly casteScales: readonly number[];
  /** The colour table's row (antColors.ts); the ants' when left out. */
  readonly lookRow?: number;
  /** They carry bites in their mandibles (the ants). */
  readonly carries?: boolean;
  /** Their bodies are this many times as long as the pick's (the queen's model): 1 if left out. */
  readonly bodyScale?: number;
  /** Its antennae and jaws can be moved by themselves (`gesture`): the player's own ant. */
  readonly gestures?: boolean;
  /** When the levels of detail hand over (M1-11). */
  readonly lod: CrowdLodOptions;
}

/**
 * The ants of one region (garden or nest slice) (M1-02): the creature asset from the loader,
 * fed from the render snapshots each frame. Nothing is drawn until the model has loaded; where
 * it cannot be loaded, the loader's placeholder stands in.
 *
 * Since M1-11 (ADR-0029) one draw call per level of detail the model has: each ant is drawn
 * with the one its size on screen asks for (`CrowdLod`, with hysteresis), and the ants out of
 * the camera's view are not drawn at all. The simplest level casts no shadow.
 */
export class RegionCrowd {
  readonly object = new Group();
  readonly #loader: AssetLoader;
  readonly #id: AssetId<'creature'>;
  readonly #options: RegionCrowdOptions;
  readonly #colorTable: DataTexture;
  readonly #unsubscribe: () => void;
  readonly #toClip = new Matrix4();
  readonly #hit = { px: 0 };
  readonly #at = new Vector3();
  readonly #turn = new Quaternion();
  #views: AntCrowdView[] = [];
  #materials: CrowdMaterials | null = null;
  #targets: CrowdTarget[] = [];
  #writer: SnapshotCrowdWriter | null = null;
  #lod: CrowdLod | null = null;
  #shown = 0;
  #pickedPx = Number.POSITIVE_INFINITY;
  /** The last pick's target with this crowd's body size. */
  readonly #pickTarget: { -readonly [K in keyof PickTarget]: PickTarget[K] } = {
    ...{ ndcX: 0, ndcY: 0, widthPx: 1, heightPx: 1, minRadiusPx: 0, bodyRadiusMm: 0 },
  };
  /** The ant left out (M9-02): the one the player is in; −1: none. */
  hidden = -1;

  /** `colorTable`: shared by the crowds (antColors.ts); the owner disposes it. */
  constructor(
    loader: AssetLoader,
    id: AssetId<'creature'>,
    colorTable: DataTexture,
    options: RegionCrowdOptions,
  ) {
    this.#loader = loader;
    this.#id = id;
    this.#options = options;
    this.#colorTable = colorTable;
    this.object.name = `Ants${options.region}`;
    loader.retain(id);
    this.#unsubscribe = loader.onChange(id, (handle) => this.#build(handle));
    this.#build(loader.get(id));
  }

  /** Ants drawn in the last frame. */
  get shown(): number {
    return this.#shown;
  }

  get triangleCount(): number {
    let triangles = 0;
    for (const view of this.#views) triangles += view.triangleCount;
    return triangles;
  }

  /** Ants drawn at `level` in the last frame. */
  shownAt(level: number): number {
    return this.#writer?.writtenAt(level) ?? 0;
  }

  /** Levels of detail of the model drawn now. */
  get levels(): number {
    return this.#views.length;
  }

  /**
   * How far (px) from the pointer the last `pick` found its ant, for its body's size: of two
   * as far, the larger is nearer (M8-21); ∞ when it found none.
   */
  get pickedPx(): number {
    return this.#pickedPx;
  }

  /**
   * The id of the ant drawn nearest `target` in the last frame (as seen by `camera`), or −1.
   */
  pick(camera: Camera, target: PickTarget): number {
    this.#pickedPx = Number.POSITIVE_INFINITY;
    const { bodyScale = 1 } = this.#options;
    const own = this.#pickTarget;
    Object.assign(own, target);
    own.bodyRadiusMm = target.bodyRadiusMm * bodyScale;
    const writer = this.#writer;
    if (!writer || writer.written === 0) return -1;
    const toClip = this.#toClip
      .multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      .multiply(this.object.matrixWorld);
    let best = -1;
    let bestPx = Number.POSITIVE_INFINITY;
    for (let level = 0; level < this.#views.length; level++) {
      const view = this.#views[level];
      if (!view) continue;
      const n = pickInstance(
        view.instances,
        writer.writtenAt(level),
        INSTANCE_LAYOUT,
        toClip,
        camera.projectionMatrix.elements[5] ?? 1,
        own,
        this.#hit,
      );
      if (n >= 0 && this.#hit.px < bestPx) {
        best = writer.idAt(n, level);
        bestPx = this.#hit.px;
      }
    }
    this.#pickedPx = bestPx / bodyScale;
    return best;
  }

  /**
   * Where ant `id` was drawn in the last frame: its world position and turn into `position`
   * and `quaternion`; returns its drawn scale, or −1 when it was not drawn here.
   */
  poseOf(id: number, position: Vector3, quaternion: Quaternion): number {
    const writer = this.#writer;
    const at = writer?.instanceOf(id) ?? -1;
    if (!writer || at < 0) return -1;
    const view = this.#views[Math.floor(at / writer.capacity)];
    if (!view) return -1;
    return this.#poseAt(view, at % writer.capacity, position, quaternion);
  }

  /** Tells `sink` where each ant of `tagOf` (by id) was drawn in the last frame, with its tag. */
  posesOf(tagOf: ReadonlyMap<number, number>, sink: CrowdPoseSink): void {
    const writer = this.#writer;
    if (!writer) return;
    for (let level = 0; level < this.#views.length; level++) {
      const view = this.#views[level];
      if (!view) continue;
      const written = writer.writtenAt(level);
      for (let n = 0; n < written; n++) {
        const tag = tagOf.get(writer.idAt(n, level));
        if (tag === undefined) continue;
        const scale = this.#poseAt(view, n, this.#at, this.#turn);
        sink.pose(tag, this.#at, this.#turn, scale);
      }
    }
  }

  #poseAt(view: AntCrowdView, n: number, position: Vector3, quaternion: Quaternion): number {
    const o = n * CROWD_FLOATS_PER_ANT;
    const f = view.instances;
    position.set(f[o] ?? 0, f[o + 1] ?? 0, f[o + 2] ?? 0).applyMatrix4(this.object.matrixWorld);
    quaternion.set(f[o + 4] ?? 0, f[o + 5] ?? 0, f[o + 6] ?? 0, f[o + 7] ?? 1);
    return f[o + 3] ?? 1;
  }

  /** The world place of the region's point (x, y, z), a snapshot pose's, into `position`. */
  toWorld(x: number, y: number, z: number, position: Vector3): void {
    position.set(x, y, z).applyMatrix4(this.object.matrixWorld);
  }

  /**
   * Writes this region's ants, `alpha` of the way from `previous` to `current`, as `camera`
   * sees them in a viewport `heightPx` high.
   */
  update(
    previous: RenderSnapshot,
    current: RenderSnapshot,
    alpha: number,
    dt: number,
    camera: Camera,
    heightPx: number,
  ): void {
    const writer = this.#writer;
    const lod = this.#lod;
    if (!writer || !lod) return;
    camera.updateMatrixWorld();
    const toClip = this.#toClip
      .multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      .multiply(this.object.matrixWorld);
    writer.hidden = this.hidden;
    lod.begin(toClip, camera, heightPx);
    this.#shown = writer.writeLevels(
      previous,
      current,
      alpha,
      this.#options.region,
      dt,
      this.#targets,
      lod,
    );
    for (let level = 0; level < this.#views.length; level++) {
      const view = this.#views[level];
      if (!view) continue;
      view.commit(writer.writtenAt(level));
      view.commitLooks();
    }
  }

  /** Each antenna down by so much, the jaws open by `jaws` (radians). */
  gesture(left: number, right: number, jaws: number): void {
    this.#materials?.setGesture(left, right, jaws);
  }

  dispose(): void {
    this.#unsubscribe();
    this.#loader.release(this.#id);
    this.#disposeView();
  }

  #build(handle: AssetHandle<'creature'>): void {
    this.#disposeView();
    if (handle.status === 'placeholder') return;
    const { lods, boneTable, animation } = handle.data;
    const { capacity, casteScales, lookRow = 0, lod, carries, gestures } = this.#options;
    const materials = new CrowdMaterials(boneTable, this.#colorTable, gestures);
    this.#materials = materials;
    const levels = Math.min(lods.length, MAX_CROWD_LEVELS);
    for (let level = 0; level < levels; level++) {
      const mesh = lods[level];
      if (!mesh) continue;
      const near = level < NEAR_LEVELS;
      const view = new AntCrowdView(mesh, materials, capacity, { near, carries });
      view.object.name = `AntCrowd${level}`;
      // The simplest level is a few pixels long: its shadow would be less.
      if (level > 0 && level === levels - 1) {
        view.object.castShadow = false;
        if (view.carried) view.carried.castShadow = false;
      }
      this.#views.push(view);
      this.object.add(view.object);
      if (view.carried) this.object.add(view.carried);
    }
    if (this.#views.length === 0) return;
    this.#targets = this.#views.map((view) => ({ instances: view.instances, looks: view.looks }));
    this.#writer = new SnapshotCrowdWriter(animation, 1, capacity, lookRow, casteScales);
    this.#lod = new CrowdLod(lod, this.#views.length, capacity);
  }

  #disposeView(): void {
    for (const view of this.#views) {
      view.dispose();
    }
    this.object.clear();
    this.#materials?.dispose();
    this.#materials = null;
    this.#views = [];
    this.#targets = [];
    this.#writer = null;
    this.#lod = null;
  }
}
