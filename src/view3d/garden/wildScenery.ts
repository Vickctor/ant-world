import type { WildInfo } from '@application/wildsInfo';
import { copyHash } from '../assets/bakeCopies';
import {
  BoxGeometry,
  type BufferGeometry,
  CircleGeometry,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Mesh,
  MeshStandardNodeMaterial,
  SphereGeometry,
} from '../gfx/three';
import { log, slabs } from './rottenLog';
import { vetches } from './vetches';
import { type Copy, copies, type Ground, plugOf, soilDisc, soilMaterial } from './wildParts';

type Spot = Pick<WildInfo, 'x' | 'z' | 'radiusMm' | 'passage'>;

/** How an area looks: its soil's two colours, what stops its passage, and what lies on it. */
interface Look {
  readonly soil: readonly [number, number];
  readonly plug: { readonly piece: () => BufferGeometry; readonly color: number };
  readonly things: (place: WildInfo, heightAt: Ground) => readonly Mesh[];
}

const LOOKS: Readonly<Record<WildInfo['id'], Look>> = {
  rottenLog: {
    soil: [0x5a3a22, 0x7a5330],
    plug: { piece: () => new BoxGeometry(5, 1, 1.6), color: 0x9a7347 },
    things: (place, heightAt) => [log(place, heightAt), slabs(place, heightAt)],
  },
  sandSlope: {
    soil: [0xc3a677, 0xe2cd9f],
    plug: { piece: () => new IcosahedronGeometry(2, 0), color: 0x9c9283 },
    things: (place, heightAt) => [pebbles(place, heightAt), ...vetches(place, heightAt)],
  },
  mossHollow: {
    soil: [0x2f2a1d, 0x4a4a26],
    plug: { piece: () => new BoxGeometry(6, 0.5, 4), color: 0x6b4c2c },
    things: (place, heightAt) => [cushions(place, heightAt)],
  },
};

/** How far the rain stands in the hollow, a share of its radius, and over its bottom (mm). */
const POOL_SHARE = 0.42;
const POOL_DEEP_MM = 2.2;

/** One area: its soil, what lies on it, and the heap in its passage until it is opened. */
export class WildScenery {
  readonly object = new Group();
  readonly #plug: InstancedMesh;
  /** The rain standing in the hollow; shown while it does. */
  readonly #pool: Mesh | null;

  constructor(place: WildInfo, heightAt: Ground) {
    const look = LOOKS[place.id];
    this.#plug = plugOf(place, heightAt, look.plug.piece(), look.plug.color);
    this.#pool = place.id === 'mossHollow' ? pool(place, heightAt) : null;
    this.object.name = place.id;
    const soil = new Mesh(soilDisc(place, heightAt, look.soil), soilMaterial());
    soil.receiveShadow = true;
    this.object.add(soil, ...look.things(place, heightAt), this.#plug);
    if (this.#pool) this.object.add(this.#pool);
    this.sync(place);
  }

  sync({ open, danger }: WildInfo): void {
    this.#plug.visible = !open;
    if (this.#pool) this.#pool.visible = danger;
  }

  dispose(): void {
    for (const child of this.object.children) {
      const mesh = child as Mesh;
      mesh.geometry.dispose();
      (mesh.material as MeshStandardNodeMaterial).dispose();
      if (mesh instanceof InstancedMesh) mesh.dispose();
    }
  }
}

/** The k-th of things strewn over an area between two shares of its radius, off the way in. */
export function strewn(
  { x, z, radiusMm, passage }: Spot,
  heightAt: Ground,
  k: number,
  [from, to]: readonly [number, number],
): Copy {
  const out = Math.atan2(z - passage.z, x - passage.x);
  const angle = out + (copyHash(k, 47) - 0.5) * 5;
  const away = radiusMm * (from + (to - from) * Math.sqrt(copyHash(k, 53)));
  const px = x + Math.cos(angle) * away;
  const pz = z + Math.sin(angle) * away;
  const scale = 0.6 + 0.9 * copyHash(k, 59);
  return { x: px, y: heightAt(px, pz), z: pz, turn: copyHash(k, 61) * 6.3, scale };
}

function pebbles(place: Spot, heightAt: Ground): Mesh {
  return copies(new IcosahedronGeometry(2.4, 0), 0xa79c8b, 34, (k) =>
    strewn(place, heightAt, k, [0.3, 1]),
  );
}

/** Cushions of wet moss, thicker towards the edge. */
function cushions(place: Spot, heightAt: Ground): Mesh {
  const cushion = new SphereGeometry(8, 9, 5, 0, 2 * Math.PI, 0, Math.PI / 2);
  cushion.scale(1, 0.55, 1);
  return copies(cushion, 0x55752f, 40, (k) => {
    const spot = strewn(place, heightAt, k + 100, [0.45, 1]);
    const scale = 0.5 + 1.3 * copyHash(k, 79) ** 2;
    return { ...spot, y: spot.y - 0.8, scale };
  });
}

/** The rain runs to the lowest point of the area. */
function pool(place: Spot, heightAt: Ground): Mesh {
  const { radiusMm } = place;
  const { x, y, z } = lowest(place, heightAt);
  const water = new CircleGeometry(radiusMm * POOL_SHARE, 40);
  water.rotateX(-Math.PI / 2);
  const material = new MeshStandardNodeMaterial({ roughness: 0.08, metalness: 0 });
  material.color.setHex(0x55665c);
  material.transparent = true;
  material.opacity = 0.72;
  const mesh = new Mesh(water, material);
  mesh.position.set(x, y + POOL_DEEP_MM, z);
  mesh.receiveShadow = true;
  return mesh;
}

function lowest({ x, z, radiusMm }: Spot, heightAt: Ground) {
  let low = { x, y: heightAt(x, z), z };
  const step = radiusMm / 8;
  for (let i = -6; i <= 6; i++) {
    for (let j = -6; j <= 6; j++) {
      const spot = { x: x + i * step, y: 0, z: z + j * step };
      spot.y = heightAt(spot.x, spot.z);
      if (Math.hypot(i, j) <= 6 && spot.y < low.y) low = spot;
    }
  }
  return low;
}
