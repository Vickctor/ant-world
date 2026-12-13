import type { RenderSnapshot } from '@domain/sim/RenderSnapshot';
import type { AssetHandle, AssetId, AssetLoader } from '../assets/AssetLoader';
import {
  type Camera,
  type DataTexture,
  Group,
  Matrix4,
  type Quaternion,
  type Vector3,
} from '../gfx/three';
import { type InstanceLayout, type PickTarget, pickInstance } from '../picking/pickInstance';
import { AntCrowdView, CROWD_FLOATS_PER_ANT } from './AntCrowdView';
import { SnapshotCrowdWriter } from './SnapshotCrowdWriter';

/** Position first, then the scale (AntCrowdView's instance layout). */
const INSTANCE_LAYOUT: InstanceLayout = { stride: CROWD_FLOATS_PER_ANT, scaleAt: 3 };

/** Which ants a crowd draws and how. */
export interface RegionCrowdOptions {
  /** The region byte of the snapshot (Region.ts) whose ants this crowd draws. */
  readonly region: number;
  /** Most ants at once: the snapshot's capacity. */
  readonly capacity: number;
  /** Size per caste byte (the queen larger). */
  readonly casteScales: readonly number[];
  /** Level of detail of the creature to draw. */
  readonly lod: number;
}

/**
 * The ants of one region (garden or nest slice) in one draw call (M1-02): the creature asset
 * from the loader, fed from the render snapshots each frame. Until the model has loaded, the
 * loader's placeholder stands in; when it arrives, the crowd is rebuilt with it.
 */
export class RegionCrowd {
  readonly object = new Group();
  readonly #loader: AssetLoader;
  readonly #id: AssetId<'creature'>;
  readonly #options: RegionCrowdOptions;
  readonly #colorTable: DataTexture;
  readonly #unsubscribe: () => void;
  readonly #toClip = new Matrix4();
  #view: AntCrowdView | null = null;
  #writer: SnapshotCrowdWriter | null = null;
  #shown = 0;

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
    return this.#view?.triangleCount ?? 0;
  }

  /**
   * The id of the ant drawn nearest `target` in the last frame (as seen by `camera`), or −1.
   */
  pick(camera: Camera, target: PickTarget): number {
    const view = this.#view;
    const writer = this.#writer;
    if (!view || !writer || writer.written === 0) return -1;
    const toClip = this.#toClip
      .multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      .multiply(this.object.matrixWorld);
    const n = pickInstance(
      view.instances,
      writer.written,
      INSTANCE_LAYOUT,
      toClip,
      camera.projectionMatrix.elements[5] ?? 1,
      target,
    );
    return n < 0 ? -1 : writer.idAt(n);
  }

  /**
   * Where ant `id` was drawn in the last frame: its world position and turn into `position`
   * and `quaternion`; returns its drawn scale, or −1 when it was not drawn here.
   */
  poseOf(id: number, position: Vector3, quaternion: Quaternion): number {
    const view = this.#view;
    const n = this.#writer?.instanceOf(id) ?? -1;
    if (!view || n < 0) return -1;
    const o = n * CROWD_FLOATS_PER_ANT;
    const f = view.instances;
    position.set(f[o] ?? 0, f[o + 1] ?? 0, f[o + 2] ?? 0).applyMatrix4(this.object.matrixWorld);
    quaternion.set(f[o + 4] ?? 0, f[o + 5] ?? 0, f[o + 6] ?? 0, f[o + 7] ?? 1);
    return f[o + 3] ?? 1;
  }

  /** Writes this region's ants, `alpha` of the way from `previous` to `current`. */
  update(previous: RenderSnapshot, current: RenderSnapshot, alpha: number, dt: number): void {
    const view = this.#view;
    const writer = this.#writer;
    if (!view || !writer) return;
    this.#shown = writer.write(
      previous,
      current,
      alpha,
      this.#options.region,
      dt,
      view.instances,
      view.looks,
    );
    view.commit(this.#shown);
    view.commitLooks();
  }

  dispose(): void {
    this.#unsubscribe();
    this.#loader.release(this.#id);
    this.#disposeView();
  }

  #build(handle: AssetHandle<'creature'>): void {
    this.#disposeView();
    const { lods, boneTable, animation } = handle.data;
    const mesh = lods[Math.min(this.#options.lod, lods.length - 1)];
    if (!mesh) return;
    const { capacity, casteScales } = this.#options;
    this.#view = new AntCrowdView(mesh, boneTable, this.#colorTable, capacity);
    this.#writer = new SnapshotCrowdWriter(animation, 1, capacity, 0, casteScales);
    this.object.add(this.#view.object, this.#view.carried);
  }

  #disposeView(): void {
    if (this.#view) {
      this.object.remove(this.#view.object, this.#view.carried);
      this.#view.dispose();
    }
    this.#view = null;
    this.#writer = null;
  }
}
