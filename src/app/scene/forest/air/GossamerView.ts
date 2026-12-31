import { GossamerMaterial } from '@view3d/gfx/materials/GossamerMaterial';
import { BufferAttribute, BufferGeometry, LineSegments } from '@view3d/gfx/three';
import type { Home } from '../life/homes';
import { noise } from '../life/noise';

/** Threads between plants this far apart (mm), and at most so many. */
const APART_MM = { from: 45, to: 260 } as const;
const THREADS = 70;
/** Pieces of a thread, and how far its middle hangs (a share of its length). */
const PIECES = 12;
const SAG = 0.13;
const RENDER_ORDER = 6;
/** Days of the year: they come from then to then, and are gone from then to then. */
const YEAR = { from: 222, all: 247, thins: 300, gone: 322 } as const;

/** Gossamer between the forest's plants (MV-03): the young spiders' threads of late summer. */
export class GossamerView {
  readonly object: LineSegments<BufferGeometry, GossamerMaterial>;

  constructor(plants: readonly Home[]) {
    this.object = new LineSegments(threads(plants), new GossamerMaterial());
    this.object.name = 'Gossamer';
    this.object.frustumCulled = false;
    this.object.renderOrder = RENDER_ORDER;
    this.object.visible = false;
  }

  /** The wind's clock (s) and strength; `strength` 0 … 1: how well they are seen. */
  update(seconds: number, wind: number, strength: number): void {
    this.object.visible = strength > 0.02;
    const { material } = this.object;
    material.time.value = seconds;
    material.wind.value = wind;
    material.strength.value = strength;
  }

  dispose(): void {
    this.object.geometry.dispose();
    this.object.material.dispose();
  }
}

/** From late summer to the first frosts; a dewy morning shows them best, rain tears them. */
export function gossamerShown(yearDay: number, dew: number, sun: number, pours: boolean): number {
  if (pours) return 0;
  const { from, all, thins, gone } = YEAR;
  const come = Math.min(1, Math.max(0, (yearDay - from) / (all - from)));
  const left = Math.min(1, Math.max(0, (gone - yearDay) / (gone - thins)));
  return come * left * Math.min(1, 0.25 + 0.55 * sun + 0.5 * dew);
}

function threads(plants: readonly Home[]): BufferGeometry {
  const position: number[] = [];
  const thread: number[] = [];
  let made = 0;
  for (const [k, a] of plants.entries()) {
    for (const b of plants.slice(k + 1)) {
      const apart = Math.hypot(a.x - b.x, a.z - b.z);
      if (apart < APART_MM.from || apart > APART_MM.to || made >= THREADS) continue;
      made++;
      const own = noise(a.seed, b.seed % 997);
      const at = (t: number): void => {
        const free = 4 * t * (1 - t);
        const y = a.y - 2 + (b.y - a.y) * t - free * apart * SAG;
        position.push(a.x + (b.x - a.x) * t, y, a.z + (b.z - a.z) * t);
        thread.push(free, own, t);
      };
      for (let n = 0; n < PIECES; n++) {
        at(n / PIECES);
        at((n + 1) / PIECES);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  geometry.setAttribute('thread', new BufferAttribute(new Float32Array(thread), 3));
  return geometry;
}
