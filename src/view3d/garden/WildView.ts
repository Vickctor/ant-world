import type { WildInfo } from '@application/wildsInfo';
import { copyHash } from '../assets/bakeCopies';
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  InstancedMesh,
  Mesh,
  MeshStandardNodeMaterial,
  Object3D,
} from '../gfx/three';

type Ground = (x: number, z: number) => number;

const RINGS = 16;
const SPOKES = 48;
const LIFT_MM = 0.35;

/** Wood mould, bark and the splinters in the passage of the rotting log. */
const MOULD = [0x5a3a22, 0x7a5330] as const;
const BARK = 0x4b3423;
const CHIP = 0x9a7347;
const CHIPS = 46;
const SLABS = 9;

/** The forest's special areas (M7-07, ADR-0131), each built when its passage is found. */
export class WildView {
  readonly object = new Group();
  readonly #heightAt: Ground;
  readonly #places = new Map<string, WildScenery>();

  constructor(heightAt: Ground) {
    this.#heightAt = heightAt;
    this.object.name = 'SpecialAreas';
  }

  sync(places: readonly WildInfo[]): void {
    for (const place of places) {
      if (!place.found) continue;
      let scenery = this.#places.get(place.id);
      if (!scenery) {
        scenery = new WildScenery(place, this.#heightAt);
        this.#places.set(place.id, scenery);
        this.object.add(scenery.object);
      }
      scenery.open = place.open;
    }
  }

  dispose(): void {
    for (const scenery of this.#places.values()) scenery.dispose();
  }
}

/** One area: its soil, what lies on it, and the heap in its passage until it is opened. */
class WildScenery {
  readonly object = new Group();
  readonly #plug: InstancedMesh;

  constructor(place: WildInfo, heightAt: Ground) {
    this.#plug = chips(place, heightAt);
    this.object.name = place.id;
    this.object.add(new Mesh(soilDisc(place, heightAt, MOULD), soilMaterial()));
    this.object.add(log(place, heightAt), slabs(place, heightAt), this.#plug);
  }

  set open(open: boolean) {
    this.#plug.visible = !open;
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

function soilMaterial(): MeshStandardNodeMaterial {
  const material = new MeshStandardNodeMaterial({ roughness: 1, metalness: 0 });
  material.vertexColors = true;
  material.transparent = true;
  material.depthWrite = false;
  material.polygonOffset = true;
  material.polygonOffsetFactor = -2;
  material.polygonOffsetUnits = -2;
  return material;
}

/** The area's own soil, draped on the ground: two blotchy colours, fading out at a ragged edge. */
export function soilDisc(
  { x, z, radiusMm }: Pick<WildInfo, 'x' | 'z' | 'radiusMm'>,
  heightAt: Ground,
  [dark, light]: readonly [number, number],
): BufferGeometry {
  const count = 1 + RINGS * SPOKES;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 4);
  const a = new Color(dark);
  const b = new Color(light);
  const mixed = new Color();
  const put = (v: number, px: number, pz: number, alpha: number) => {
    positions.set([px, heightAt(px, pz) + LIFT_MM, pz], v * 3);
    const blotch = Math.sin(px * 0.23 + pz * 0.11) * Math.sin(pz * 0.19 - px * 0.07);
    mixed.lerpColors(a, b, 0.35 + 0.35 * blotch + 0.3 * copyHash(v, 3));
    colors.set([mixed.r, mixed.g, mixed.b, alpha], v * 4);
  };
  put(0, x, z, 0.92);
  const index: number[] = [];
  for (let ring = 1; ring <= RINGS; ring++) {
    for (let spoke = 0; spoke < SPOKES; spoke++) {
      const angle = (spoke / SPOKES) * 2 * Math.PI;
      const ragged = 1 + 0.1 * Math.sin(angle * 3 + x) + 0.06 * Math.sin(angle * 7 + z);
      const away = (ring / RINGS) * radiusMm * ragged;
      const alpha = 0.92 * Math.min(1, (RINGS - ring) / 5);
      const at = 1 + (ring - 1) * SPOKES + spoke;
      put(at, x + Math.cos(angle) * away, z + Math.sin(angle) * away, alpha);
      const next = 1 + (ring - 1) * SPOKES + ((spoke + 1) % SPOKES);
      if (ring === 1) index.push(0, next, at);
      else index.push(at - SPOKES, next, at, at - SPOKES, next - SPOKES, next);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('color', new BufferAttribute(colors, 4));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** The log itself, sunk to half in the ground at the far edge, away from the passage. */
function log({ x, z, radiusMm, passage }: WildInfo, heightAt: Ground): Mesh {
  const out = Math.atan2(z - passage.z, x - passage.x);
  const thick = 20;
  const at = radiusMm + thick * 0.6;
  const geometry = new CylinderGeometry(thick * 0.85, thick, radiusMm * 1.7, 9, 6);
  const spots = geometry.getAttribute('position');
  // Rotten: its round is eaten in here and there.
  for (let v = 0; v < spots.count; v++) {
    const eaten = 0.82 + 0.26 * copyHash(Math.round(spots.getX(v) * 7 + spots.getY(v) * 3), 5);
    spots.setX(v, spots.getX(v) * eaten);
    spots.setZ(v, spots.getZ(v) * eaten);
  }
  geometry.computeVertexNormals();
  const mesh = new Mesh(geometry, solid(BARK));
  const lx = x + Math.cos(out) * at;
  const lz = z + Math.sin(out) * at;
  mesh.position.set(lx, heightAt(lx, lz) + thick * 0.25, lz);
  mesh.rotation.set(Math.PI / 2, 0, out, 'YXZ');
  mesh.rotation.y = -out;
  mesh.rotation.z = 0;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** Curved plates of bark round the edge, off the way in. */
function slabs({ x, z, radiusMm, passage }: WildInfo, heightAt: Ground): InstancedMesh {
  const geometry = new CylinderGeometry(9, 9, 24, 6, 1, true, 0, 1.7);
  const mesh = new InstancedMesh(geometry, solid(BARK), SLABS);
  const put = new Object3D();
  const out = Math.atan2(z - passage.z, x - passage.x);
  for (let k = 0; k < SLABS; k++) {
    const angle = out + (k / (SLABS - 1) - 0.5) * 4;
    const away = radiusMm * (0.86 + 0.16 * copyHash(k, 11));
    const px = x + Math.cos(angle) * away;
    const pz = z + Math.sin(angle) * away;
    put.position.set(px, heightAt(px, pz) - 5.5, pz);
    put.rotation.set(Math.PI / 2, copyHash(k, 13) * 6.3, Math.PI, 'YXZ');
    put.scale.setScalar(0.7 + 0.6 * copyHash(k, 17));
    put.updateMatrix();
    mesh.setMatrixAt(k, put.matrix);
  }
  mesh.castShadow = true;
  return mesh;
}

/** The heap of splinters that stops the passage until the ants clear it away. */
function chips({ passage }: WildInfo, heightAt: Ground): InstancedMesh {
  const mesh = new InstancedMesh(new BoxGeometry(5, 1, 1.6), solid(CHIP), CHIPS);
  const put = new Object3D();
  for (let k = 0; k < CHIPS; k++) {
    const away = Math.sqrt(copyHash(k, 19)) * 13;
    const angle = copyHash(k, 23) * 2 * Math.PI;
    const px = passage.x + Math.cos(angle) * away;
    const pz = passage.z + Math.sin(angle) * away;
    const heap = 6 * (1 - away / 13) * copyHash(k, 29);
    put.position.set(px, heightAt(px, pz) + 0.6 + heap, pz);
    put.rotation.set(copyHash(k, 31) - 0.5, copyHash(k, 37) * 6.3, copyHash(k, 41) - 0.5);
    put.scale.setScalar(0.7 + 0.7 * copyHash(k, 43));
    put.updateMatrix();
    mesh.setMatrixAt(k, put.matrix);
  }
  mesh.castShadow = true;
  return mesh;
}

function solid(color: number): MeshStandardNodeMaterial {
  const material = new MeshStandardNodeMaterial({ roughness: 0.95, metalness: 0 });
  material.color = new Color(color);
  material.side = DoubleSide;
  return material;
}
