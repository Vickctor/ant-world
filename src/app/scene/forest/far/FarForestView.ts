import type { FarSightInfo, SightInfo } from '@application/gardenInfo';
import { FOREST_DETAIL } from '@content/forestDetail';
import type { BigForest } from '@domain/world/BigForest';
import { DETAIL_NOW, DETAIL_UNSEEN } from '@domain/world/ForestRegions';
import { GardenPropsView, type PropMesh } from '@view3d/garden/GardenPropsView';
import type { GrassField } from '@view3d/garden/GrassField';
import type { GrassLevel } from '@view3d/garden/grassLod';
import type { TerrainMesh } from '@view3d/garden/TerrainView';
import { ForestVeil, type ForestVeilField } from '@view3d/gfx/ForestVeil';
import { createPropMaterial } from '@view3d/gfx/materials/PropMaterial';
import type { SeasonLook } from '@view3d/gfx/SeasonLook';
import { Group, type PerspectiveCamera } from '@view3d/gfx/three';
import { buildFarGround, buildLandmarks, drawUnderstorey, farPropGround } from '../farForestMesh';
import type { PropGround } from '../groundProps';
import { PropMeshBuilder } from '../propMesh';
import { FarGrass } from './FarGrass';
import { type InnerRegions, veilField } from './farVeil';
import { ForestPlots } from './forestPlots';
import { buildUndergrowth } from './undergrowth';

/** Regions along a side of a chunk, drawn (and built again) as one mesh. */
const CHUNK_REGIONS = 5;

/** A region's undergrowth, on its way up or down. */
interface Growth {
  readonly view: GardenPropsView;
  grown: number;
  leaving: boolean;
}

/**
 * The 20 m forest beyond the 2 m one, drawn by what the colony sees of it (M7-02c3, ADR-0090,
 * ADR-0103). Everywhere: the ground, the big trees and the logs, under `ForestVeil`. Where an
 * ant has been: saplings, bushes and stones too, merged by chunk. Where ants are now: the
 * undergrowth and patches of grass, which go again with them. At most one mesh is built per
 * frame, so an exploring colony does not make the picture stutter.
 */
export class FarForestView {
  readonly object = new Group();
  readonly floor: TerrainMesh;
  readonly veil: ForestVeil;
  readonly #forest: BigForest;
  readonly #plots: ForestPlots;
  readonly #ground: PropGround;
  readonly #material: ReturnType<typeof createPropMaterial>;
  readonly #landmarks: GardenPropsView;
  readonly #chunks = new Map<number, GardenPropsView>();
  readonly #staleChunks = new Set<number>();
  readonly #levels: Uint8Array;
  readonly #now = new Set<number>();
  readonly #toGrow = new Set<number>();
  readonly #growths = new Map<number, Growth>();
  readonly #grass: FarGrass | null;
  readonly #field: ForestVeilField;
  readonly #inner: InnerRegions;
  #version = -1;
  #sightVersion = -1;

  constructor(forest: BigForest, grass: GrassLevel, look: SeasonLook) {
    this.object.name = 'FarForest';
    this.#forest = forest;
    this.#plots = new ForestPlots(forest);
    this.#ground = farPropGround(forest);
    this.#levels = new Uint8Array(this.#plots.side ** 2);
    this.veil = new ForestVeil(forest.halfMm, this.#plots.side);
    this.#field = {
      lit: new Float32Array(this.#levels.length),
      faint: new Float32Array(this.#levels.length),
    };
    const { regionMm } = this.#plots;
    this.#inner = {
      first: Math.round((forest.halfMm - forest.innerHalfMm) / regionMm),
      last: Math.round((forest.halfMm + forest.innerHalfMm) / regionMm) - 1,
    };
    this.#material = createPropMaterial(this.veil);
    this.floor = buildFarGround(forest, () => 1);
    this.#landmarks = new GardenPropsView(buildLandmarks(forest), this.#material);
    this.object.add(this.#landmarks.object);
    this.#grass =
      grass === 'off' ? null : new FarGrass(this.#plots, this.#ground, grass, this.veil, look);
    if (this.#grass) this.object.add(this.#grass.field.object);
  }

  /** The grass, for the wind and the dew; null without any. */
  get grass(): GrassField | null {
    return this.#grass?.field ?? null;
  }

  /** What the colony sees of the regions, a few times a second. */
  sync(sight: SightInfo | null): void {
    const far = sight?.far;
    if (!far || sight.version === this.#sightVersion) return;
    if (far.levels.length !== this.#levels.length) return;
    this.#sightVersion = sight.version;
    veilField(sight, this.#inner, this.#field);
    this.veil.set(this.#field);
    if (far.version !== this.#version) this.#syncLevels(far);
  }

  #syncLevels(far: FarSightInfo): void {
    this.#version = far.version;
    let moved = false;
    for (let region = 0; region < this.#levels.length; region++) {
      const level = far.levels[region] ?? DETAIL_UNSEEN;
      const was = this.#levels[region];
      if (level === was || this.#isInner(region)) continue;
      this.#levels[region] = level;
      if (was === DETAIL_UNSEEN) this.#staleChunks.add(this.#chunkOf(region));
      if (level === DETAIL_NOW) this.#enter(region);
      else this.#leave(region);
      moved = moved || level === DETAIL_NOW || was === DETAIL_NOW;
    }
    if (moved) this.#grass?.show(this.#now);
  }

  /** Once per frame while the garden is in sight. */
  update(dt: number, camera: PerspectiveCamera, windSeconds: number): void {
    this.veil.update(dt);
    this.#buildOne();
    this.#grow(dt);
    this.#grass?.field.setTime(windSeconds);
    this.#grass?.field.update(camera);
  }

  dispose(): void {
    this.#landmarks.dispose();
    for (const view of this.#chunks.values()) view.dispose();
    for (const { view } of this.#growths.values()) view.dispose();
    this.#grass?.field.dispose();
    this.#material.dispose();
    this.veil.dispose();
  }

  #isInner(region: number): boolean {
    const { first, last } = this.#inner;
    const col = region % this.#plots.side;
    const row = Math.floor(region / this.#plots.side);
    return col >= first && col <= last && row >= first && row <= last;
  }

  #chunkOf(region: number): number {
    const { side } = this.#plots;
    const col = Math.floor((region % side) / CHUNK_REGIONS);
    const row = Math.floor(Math.floor(region / side) / CHUNK_REGIONS);
    return row * Math.ceil(side / CHUNK_REGIONS) + col;
  }

  #enter(region: number): void {
    this.#now.add(region);
    const growth = this.#growths.get(region);
    if (growth) growth.leaving = false;
    else this.#toGrow.add(region);
  }

  #leave(region: number): void {
    this.#now.delete(region);
    this.#toGrow.delete(region);
    const growth = this.#growths.get(region);
    if (growth) growth.leaving = true;
  }

  /** Builds one waiting mesh: a chunk first, it is the larger change. */
  #buildOne(): void {
    for (const chunk of this.#staleChunks) {
      this.#staleChunks.delete(chunk);
      this.#buildChunk(chunk);
      return;
    }
    for (const region of this.#toGrow) {
      this.#toGrow.delete(region);
      this.#sprout(region);
      return;
    }
  }

  #buildChunk(chunk: number): void {
    const { side } = this.#plots;
    const across = Math.ceil(side / CHUNK_REGIONS);
    const col = (chunk % across) * CHUNK_REGIONS;
    const row = Math.floor(chunk / across) * CHUNK_REGIONS;
    const mesh = new PropMeshBuilder();
    for (let j = row; j < Math.min(side, row + CHUNK_REGIONS); j++) {
      for (let i = col; i < Math.min(side, col + CHUNK_REGIONS); i++) {
        const region = j * side + i;
        if (this.#levels[region] === DETAIL_UNSEEN) continue;
        drawUnderstorey(mesh, this.#ground, this.#plots.at(region));
      }
    }
    const old = this.#chunks.get(chunk);
    if (old) this.#drop(old);
    const view = this.#flat(mesh.build());
    this.#chunks.set(chunk, view);
    this.object.add(view.object);
  }

  #sprout(region: number): void {
    const { layoutSeed } = this.#forest.blueprint;
    const mesh = buildUndergrowth(this.#plots, this.#ground, region, layoutSeed);
    const view = this.#flat(mesh);
    this.#growths.set(region, { view, grown: 0, leaving: false });
    this.#place(region, view, 0);
    this.object.add(view.object);
  }

  /** Casts no shadow: the shadow map only covers the clearing, far from here. */
  #flat(mesh: PropMesh): GardenPropsView {
    const view = new GardenPropsView(mesh, this.#material);
    view.object.castShadow = false;
    return view;
  }

  /** The undergrowth comes up out of the ground, and sinks back into it. */
  #grow(dt: number): void {
    const step = dt / FOREST_DETAIL.growS;
    for (const [region, growth] of this.#growths) {
      const to = growth.leaving ? 0 : 1;
      if (growth.grown === to) {
        if (!growth.leaving) continue;
        this.#growths.delete(region);
        this.#drop(growth.view);
        continue;
      }
      const next = growth.grown + (growth.leaving ? -step : step);
      growth.grown = Math.min(1, Math.max(0, next));
      this.#place(region, growth.view, growth.grown);
    }
  }

  /** Squeezes a region's undergrowth to `grown` of its height, at the region's ground. */
  #place(region: number, view: GardenPropsView, grown: number): void {
    const [x, z] = this.#plots.corner(region);
    const middle = this.#plots.regionMm / 2;
    const ground = this.#ground.heightAt(x + middle, z + middle);
    const scale = Math.max(0.01, grown);
    view.object.scale.y = scale;
    view.object.position.y = ground * (1 - scale);
  }

  #drop(view: GardenPropsView): void {
    this.object.remove(view.object);
    view.dispose();
  }
}
