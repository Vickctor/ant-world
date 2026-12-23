import { ANT_CLIPS } from '@application/SnapshotBuffer';
import type { AntClip } from '@domain/sim/RenderSnapshot';
import { AntCrowdView } from '../crowd/AntCrowdView';
import { createAntColorTable, lookRowOf } from '../crowd/antColors';
import { CrowdMaterials } from '../crowd/CrowdMaterials';
import { isStepping } from '../crowd/crowdClips';
import { Group } from '../gfx/three';
import type { AssetHandle, AssetId, AssetLoader, CreatureData } from './AssetLoader';
import type { ShowcaseSlotState } from './AssetShowcase';

/**
 * What the creatures do: any of the game's clips. The walking ones (`walk`, `carry_walk`)
 * circle their spot; the others play on the spot.
 */
export type ShowcaseClip = AntClip;

const CIRCLE_RADIUS_MM = 3.5;
/** A calm walk; real Lasius workers run up to about 20 mm/s. */
const WALK_SPEED_MM_S = 6;
const GAP_MM = 3;
/** Standing ants turn their left side a little towards the viewer (three-quarter view). */
const STANDING_YAW = -0.9;
/** Brightness variation byte: the middle, so every level shows the same colour. */
const MID_BRIGHTNESS = 128;

/**
 * The asset viewer's rigged model (`/?viewer=ant_worker`): its levels of detail side by
 * side, each one ant drawn by the game's crowd renderer from the baked bone table. Standing,
 * they play `idle`, `feed` or `tend`; walking, they circle their spot, and the walk cycle
 * advances with the distance covered (stride length), as in the game, so the feet should not
 * slide.
 */
export class CreatureShowcase {
  readonly object = new Group();
  readonly #loader: AssetLoader;
  readonly #id: AssetId<'creature'>;
  readonly #placeholder: () => CreatureData;
  readonly #colorTable = createAntColorTable();
  readonly #unsubscribe: () => void;
  #handle: AssetHandle<'creature'>;
  #views: AntCrowdView[] = [];
  #materials: CrowdMaterials | null = null;
  #clip: ShowcaseClip = 'idle';
  #showPlaceholders = false;
  #angle = 0;
  #walkPhase = 0;
  #idlePhase = 0;

  constructor(loader: AssetLoader, id: AssetId<'creature'>, placeholder: () => CreatureData) {
    this.#loader = loader;
    this.#id = id;
    this.#placeholder = placeholder;
    this.object.name = 'CreatureShowcase';
    loader.retain(id);
    this.#handle = loader.get(id);
    this.#unsubscribe = loader.onChange(id, (next) => {
      this.#handle = next;
      this.#rebuild();
    });
    this.#rebuild();
  }

  /** Width of the row (mm): the camera frames it. */
  get width(): number {
    return this.#levels() * this.#spacing() - GAP_MM;
  }

  get clip(): ShowcaseClip {
    return this.#clip;
  }

  /** Where level `index` stands (x, z in mm): the middle of its circle. */
  slotCenter(index: number): readonly [number, number] {
    return [(index - (this.#levels() - 1) / 2) * this.#spacing(), 0];
  }

  setClip(clip: ShowcaseClip): void {
    this.#clip = clip;
  }

  setShowPlaceholders(show: boolean): void {
    this.#showPlaceholders = show;
    this.#rebuild();
  }

  states(): ShowcaseSlotState[] {
    const data = this.#data();
    return this.#views.map((_, lod) => ({
      id: this.#id,
      lod,
      status: this.#handle.status,
      triangles: data.lods[lod]?.triangleCount ?? 0,
      size: data.size,
    }));
  }

  /** Advances the clip and writes every ant's instance data; no allocation. */
  update(dtSeconds: number): void {
    const { clips, strideMm, fps } = this.#data().animation;
    const code = ANT_CLIPS.indexOf(this.#clip);
    const clip = clips[code] ?? clips[0];
    if (!clip) return;
    const walking = isStepping(code);
    if (walking) {
      const distance = WALK_SPEED_MM_S * dtSeconds;
      this.#angle = (this.#angle + distance / CIRCLE_RADIUS_MM) % (2 * Math.PI);
      this.#walkPhase = (this.#walkPhase + distance / strideMm) % 1;
    }
    this.#idlePhase = (this.#idlePhase + (dtSeconds * fps) / clip.frames) % 1;
    const phase = walking ? this.#walkPhase : this.#idlePhase;
    const frame = clip.start + Math.min(clip.frames - 1, Math.floor(phase * clip.frames));
    const spacing = this.#spacing();
    // Heading along the circle: forward (+z) turned about y by angle + 90°.
    const yaw = walking ? this.#angle + Math.PI / 2 : STANDING_YAW;
    for (let lod = 0; lod < this.#views.length; lod++) {
      const view = this.#views[lod] as AntCrowdView;
      const out = view.instances;
      const centre = (lod - (this.#levels() - 1) / 2) * spacing;
      out[0] = centre + (walking ? CIRCLE_RADIUS_MM * Math.sin(this.#angle) : 0);
      out[1] = 0;
      out[2] = walking ? CIRCLE_RADIUS_MM * Math.cos(this.#angle) : 0;
      out[3] = 1;
      out[4] = 0;
      out[5] = Math.sin(yaw / 2);
      out[6] = 0;
      out[7] = Math.cos(yaw / 2);
      out[8] = frame;
      out[9] = frame;
      out[10] = 0;
      out[11] = 0;
      view.commit(1);
    }
  }

  dispose(): void {
    this.#unsubscribe();
    this.#loader.release(this.#id);
    this.#disposeViews();
    this.#colorTable.dispose();
  }

  #data(): CreatureData {
    return this.#showPlaceholders ? this.#placeholder() : this.#handle.data;
  }

  #levels(): number {
    return this.#data().lods.length;
  }

  #spacing(): number {
    const [width, , depth] = this.#data().size;
    return 2 * CIRCLE_RADIUS_MM + Math.max(width, depth) + GAP_MM;
  }

  #rebuild(): void {
    this.#disposeViews();
    const data = this.#data();
    const materials = new CrowdMaterials(data.boneTable, this.#colorTable);
    this.#materials = materials;
    for (let lod = 0; lod < data.lods.length; lod++) {
      const mesh = data.lods[lod];
      if (!mesh) continue;
      const view = new AntCrowdView(mesh, materials, 1, { near: lod < 2 });
      view.object.name = `${this.#id}_LOD${lod}`;
      view.looks.set([lookRowOf(this.#id), MID_BRIGHTNESS, 0, 0]);
      view.commitLooks();
      this.#views.push(view);
      this.object.add(view.object);
    }
    this.update(0);
  }

  #disposeViews(): void {
    for (const view of this.#views) {
      this.object.remove(view.object);
      view.dispose();
    }
    this.#views = [];
    this.#materials?.dispose();
    this.#materials = null;
  }
}
