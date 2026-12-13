import type { RenderSnapshot } from '@domain/sim/RenderSnapshot';
import type { AssetHandle, AssetId, AssetLoader } from '../assets/AssetLoader';
import { type DataTexture, Group } from '../gfx/three';
import { AntCrowdView } from './AntCrowdView';
import { SnapshotCrowdWriter } from './SnapshotCrowdWriter';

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
    this.object.add(this.#view.object);
  }

  #disposeView(): void {
    if (this.#view) {
      this.object.remove(this.#view.object);
      this.#view.dispose();
    }
    this.#view = null;
    this.#writer = null;
  }
}
