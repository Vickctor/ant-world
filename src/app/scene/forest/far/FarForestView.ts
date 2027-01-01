import type { FarSightInfo, SightInfo } from '@application/gardenInfo';
import { FOREST_DETAIL } from '@content/forestDetail';
import { SeededRng } from '@domain/core/SeededRng';
import type { BigForest } from '@domain/world/BigForest';
import type { ForestAreas } from '@domain/world/ForestAreas';
import type { ForestSpot } from '@domain/world/ForestLayout';
import { DETAIL_NOW, DETAIL_UNSEEN } from '@domain/world/ForestRegions';
import type { GrassField } from '@view3d/garden/GrassField';
import type { GrassLevel } from '@view3d/garden/grassLod';
import type { TerrainMesh } from '@view3d/garden/TerrainView';
import type { CanopyShade } from '@view3d/gfx/CanopyShade';
import { ForestVeil, type ForestVeilField } from '@view3d/gfx/ForestVeil';
import type { GrassParting } from '@view3d/gfx/GrassParting';
import type { SeasonLook } from '@view3d/gfx/SeasonLook';
import {
  type BufferGeometry,
  Group,
  type Material,
  Mesh,
  type PerspectiveCamera,
} from '@view3d/gfx/three';
import type { ViewFocus } from '@view3d/scene/ViewFocus';
import { buildFarGround, farPropGround } from '../farForestMesh';
import type { PropGround } from '../groundProps';
import type { ForestLife } from '../life/ForestLife';
import { type Homes, noHomes } from '../life/homes';
import { bakeModels } from '../models/bakeModels';
import { FarPlantsView } from '../models/FarPlantsView';
import { FarWoodView } from '../models/FarWoodView';
import type { ForestModels } from '../models/ForestModels';
import { PlantMesh } from '../undergrowth/PlantMesh';
import { addStone } from '../undergrowth/shapes';
import { FarGrass } from './FarGrass';
import { type InnerRegions, veilField } from './farVeil';
import { ForestPlots } from './forestPlots';
import { KnownRegions } from './KnownRegions';
import { buildUndergrowth, regionLitter, type UndergrowthPlan } from './undergrowth';

/** Regions along a side of a chunk, drawn (and built again) as one mesh. */
const CHUNK_REGIONS = 5;

/** A region's undergrowth, on its way up or down. */
interface Growth {
  readonly object: Group;
  /** The plants, and the litter among them. */
  readonly meshes: readonly Mesh[];
  /** Where its small animals live, when ants are there. */
  readonly homes: Homes;
  grown: number;
  leaving: boolean;
}

/** The models' materials: bark, moss and litter, and the leaves, seen from both sides. */
export interface ForestMaterials {
  readonly wood: Material;
  readonly leaves: Material;
  /** The undergrowth's: it bends in the wind and goes with the seasons (M7-04). */
  readonly floor: Material;
}

/** What the 20 m forest is drawn with. */
export interface FarForestLook {
  readonly grass: GrassLevel;
  readonly look: SeasonLook;
  readonly models: ForestModels;
  readonly canopy: CanopyShade | null;
  readonly parting: GrassParting;
  /** The forest's ferny, mossy and flowery parts (M7-04). */
  readonly areas: ForestAreas | null;
  /** The small animals, which come and go with the undergrowth (M7-04). */
  readonly life: ForestLife | null;
}

/**
 * The 20 m forest beyond the 2 m one, drawn by what the colony sees of it (M7-02c3, ADR-0090,
 * ADR-0103). Everywhere: the ground, the big trees and the logs, under `ForestVeil`. Where an
 * ant has been: saplings, bushes and stones too, merged by chunk, and near the place looked at
 * the undergrowth and patches of grass (M8-28). Where ants are now: the small animals. At most
 * one mesh is built per frame, so an exploring colony does not make the picture stutter.
 */
export class FarForestView {
  readonly object = new Group();
  readonly floor: TerrainMesh;
  readonly veil: ForestVeil;
  readonly #plots: ForestPlots;
  readonly #ground: PropGround;
  readonly #wood: FarWoodView;
  readonly #plants: FarPlantsView;
  readonly #models: ForestModels;
  readonly #life: ForestLife | null;
  readonly #plan: UndergrowthPlan;
  readonly #chunks = new Map<number, Mesh>();
  readonly #staleChunks = new Set<number>();
  readonly #levels: Uint8Array;
  readonly #known: KnownRegions;
  /** The regions whose floor is drawn, or soon will be. */
  readonly #floors = new Set<number>();
  readonly #toGrow = new Set<number>();
  readonly #growths = new Map<number, Growth>();
  readonly #grass: FarGrass | null;
  readonly #field: ForestVeilField;
  readonly #inner: InnerRegions;
  #version = -1;
  #sightVersion = -1;

  constructor(forest: BigForest, parts: FarForestLook) {
    const { grass, look, models, canopy, areas, parting } = parts;
    this.object.name = 'FarForest';
    this.#plots = new ForestPlots(forest);
    this.#ground = farPropGround(forest);
    this.#life = parts.life;
    const { layoutSeed } = forest.blueprint;
    this.#plan = { plots: this.#plots, ground: this.#ground, layoutSeed, areas };
    this.#levels = new Uint8Array(this.#plots.side ** 2);
    this.#known = new KnownRegions(
      this.#plots,
      FOREST_DETAIL.floors[grass === 'low' ? 'few' : 'most'],
    );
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
    this.floor = buildFarGround(forest, () => 1, areas);
    this.#models = models;
    this.#wood = new FarWoodView(forest, models);
    this.#plants = new FarPlantsView(this.#plots, models, this.#ground.heightAt);
    this.object.add(this.#wood.object, this.#plants.object);
    const veil = canopy?.under(this.veil) ?? this.veil;
    this.#grass =
      grass === 'off' ? null : new FarGrass(this.#plots, this.#ground, grass, veil, look, parting);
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
    for (let region = 0; region < this.#levels.length; region++) {
      const level = far.levels[region] ?? DETAIL_UNSEEN;
      const was = this.#levels[region];
      if (level === was || this.#isInner(region)) continue;
      this.#levels[region] = level;
      if (was === DETAIL_UNSEEN) {
        this.#staleChunks.add(this.#chunkOf(region));
        this.#plants.reveal(region);
        this.#known.add(region);
      }
      if (level === DETAIL_NOW) this.#animate(region);
      else this.#life?.leave(region);
    }
  }

  /** Once per frame while the garden is in sight; `materials`: the models', once they have come. */
  update(
    dt: number,
    camera: PerspectiveCamera,
    windSeconds: number,
    materials: ForestMaterials | null,
    focus: Pick<ViewFocus, 'x' | 'z'> = camera.position,
  ): void {
    this.#spread(focus);
    this.veil.update(dt);
    this.#wood.update(dt, camera, materials?.wood ?? null);
    this.#plants.update(dt, camera, materials?.leaves ?? null);
    this.#buildOne(materials);
    this.#grow(dt);
    this.#grass?.field.setTime(windSeconds);
    this.#grass?.field.update(camera);
  }

  dispose(): void {
    this.#wood.dispose();
    this.#plants.dispose();
    for (const stones of this.#chunks.values()) stones.geometry.dispose();
    for (const growth of this.#growths.values()) this.#wither(growth);
    this.#grass?.field.dispose();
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

  /** The floor near the place looked at grows, and what lies too far sinks away. */
  #spread({ x, z }: Pick<ViewFocus, 'x' | 'z'>): void {
    const nearest = this.#known.nearest(x, z);
    if (!nearest) return;
    const wanted = new Set(nearest);
    for (const region of this.#floors) if (!wanted.has(region)) this.#leave(region);
    for (const region of nearest) if (!this.#floors.has(region)) this.#enter(region);
    // Those still to be built: the nearest first.
    for (const region of nearest) if (this.#toGrow.delete(region)) this.#toGrow.add(region);
    this.#grass?.show(nearest.slice(0, FOREST_DETAIL.grass.regions));
  }

  #enter(region: number): void {
    this.#floors.add(region);
    const growth = this.#growths.get(region);
    if (!growth) {
      this.#toGrow.add(region);
      return;
    }
    growth.leaving = false;
    if (this.#levels[region] === DETAIL_NOW) this.#animate(region);
  }

  #leave(region: number): void {
    this.#floors.delete(region);
    this.#toGrow.delete(region);
    const growth = this.#growths.get(region);
    if (growth) growth.leaving = true;
    this.#life?.leave(region);
  }

  /** Ants have come to `region`: its small animals show, once its floor is there. */
  #animate(region: number): void {
    const growth = this.#growths.get(region);
    if (growth && !growth.leaving) this.#life?.settle(region, growth.homes);
  }

  /** Builds one waiting mesh: a chunk first, it is the larger change. */
  #buildOne(materials: ForestMaterials | null): void {
    if (!materials) return;
    for (const chunk of this.#staleChunks) {
      this.#staleChunks.delete(chunk);
      this.#buildChunk(chunk, materials.floor);
      return;
    }
    if (!this.#models.ready) return;
    for (const region of this.#toGrow) {
      this.#toGrow.delete(region);
      this.#sprout(region, materials);
      return;
    }
  }

  #buildChunk(chunk: number, material: Material): void {
    const { side } = this.#plots;
    const across = Math.ceil(side / CHUNK_REGIONS);
    const col = (chunk % across) * CHUNK_REGIONS;
    const row = Math.floor(chunk / across) * CHUNK_REGIONS;
    const stones: ForestSpot[] = [];
    for (let j = row; j < Math.min(side, row + CHUNK_REGIONS); j++) {
      for (let i = col; i < Math.min(side, col + CHUNK_REGIONS); i++) {
        const region = j * side + i;
        if (this.#levels[region] === DETAIL_UNSEEN) continue;
        stones.push(...this.#plots.at(region).stones);
      }
    }
    if (stones.length === 0) return;
    const mesh = new PlantMesh();
    for (const { x, z, radiusMm, seed } of stones) {
      addStone({ mesh, ground: this.#ground, x, z, seed, rng: new SeededRng(seed) }, radiusMm, 2);
    }
    const shape = mesh.build();
    if (!shape) return;
    const old = this.#chunks.get(chunk);
    if (old) {
      this.object.remove(old);
      old.geometry.dispose();
    }
    const view = lying(shape, material);
    this.#chunks.set(chunk, view);
    this.object.add(view);
  }

  #sprout(region: number, { wood, floor }: ForestMaterials): void {
    const homes = noHomes();
    const plants = buildUndergrowth(this.#plan, region, homes);
    const copies = regionLitter(this.#plots, region, this.#plan.layoutSeed);
    const litter = bakeModels(copies, 1, this.#models, this.#ground.heightAt);
    const meshes = [plants && lying(plants, floor), litter && lying(litter, wood)].filter(
      (mesh) => mesh !== null,
    );
    const object = new Group();
    object.add(...meshes);
    this.#growths.set(region, { object, meshes, homes, grown: 0, leaving: false });
    if (this.#levels[region] === DETAIL_NOW) this.#animate(region);
    this.#place(region, object, 0);
    this.object.add(object);
  }

  /** The undergrowth comes up out of the ground, and sinks back into it. */
  #grow(dt: number): void {
    const step = dt / FOREST_DETAIL.growS;
    for (const [region, growth] of this.#growths) {
      const to = growth.leaving ? 0 : 1;
      if (growth.grown === to) {
        if (!growth.leaving) continue;
        this.#growths.delete(region);
        this.#wither(growth);
        continue;
      }
      const next = growth.grown + (growth.leaving ? -step : step);
      growth.grown = Math.min(1, Math.max(0, next));
      this.#place(region, growth.object, growth.grown);
    }
  }

  /** Squeezes a region's undergrowth to `grown` of its height, at the region's ground. */
  #place(region: number, object: Group, grown: number): void {
    const [x, z] = this.#plots.corner(region);
    const middle = this.#plots.regionMm / 2;
    const ground = this.#ground.heightAt(x + middle, z + middle);
    const scale = Math.max(0.01, grown);
    object.scale.y = scale;
    object.position.y = ground * (1 - scale);
  }

  #wither({ object, meshes }: Growth): void {
    this.object.remove(object);
    for (const mesh of meshes) mesh.geometry.dispose();
  }
}

/** Casts no shadow: the shadow map only covers the clearing, far from here. */
function lying(shape: BufferGeometry, material: Material): Mesh {
  const mesh = new Mesh(shape, material);
  mesh.receiveShadow = true;
  return mesh;
}
