import { BirdMesh } from '../bird/BirdMesh';
import { BlobShadow } from '../bird/BlobShadow';
import type { GroundVeil } from '../gfx/GardenVeil';
import { PlumageMaterial } from '../gfx/materials/PlumageMaterial';
import { type Camera, Group, SkinnedMesh, Sphere, Vector3 } from '../gfx/three';
import { AnimalRig, type BoneAt } from './AnimalRig';
import { isUnder } from './isUnder';

/** How an animal is built: its bones at rest, and its skin round them. */
export interface AnimalShape {
  readonly name: string;
  readonly bones: readonly BoneAt[];
  readonly draw: (mesh: BirdMesh) => void;
  /** It is drawn while this round its feet is in sight; a click hits it this near its middle (mm). */
  readonly roundMm: number;
  readonly clickMm: number;
  /** Its middle over the ground (mm), and how wide its blob of shadow is, times the robin's. */
  readonly middleMm: number;
  readonly shadow: number;
}

/** One of the big animals as it is drawn (MV-05): one skinned mesh in one draw. */
export class AnimalView {
  readonly object = new Group();
  readonly rig: AnimalRig;
  readonly #shape: AnimalShape;
  readonly #mesh: SkinnedMesh;
  readonly #shadow: BlobShadow | null;
  readonly #middle = new Vector3();

  /** `veil`: the shade of the crowns; `blob`: a soft patch under it, where nothing else casts. */
  constructor(shape: AnimalShape, veil: GroundVeil | null, blob: boolean) {
    this.#shape = shape;
    this.rig = new AnimalRig(shape.bones);
    const mesh = new BirdMesh();
    shape.draw(mesh);
    this.#mesh = new SkinnedMesh(mesh.build(), new PlumageMaterial(veil));
    this.#mesh.name = shape.name;
    this.#mesh.castShadow = true;
    this.#mesh.receiveShadow = true;
    this.#mesh.boundingSphere = new Sphere(new Vector3(), shape.roundMm);
    this.rig.object.add(this.#mesh);
    this.#mesh.bind(this.rig.skeleton, this.#mesh.matrixWorld);
    this.#shadow = blob ? new BlobShadow() : null;
    this.object.name = `Animal:${shape.name}`;
    this.object.add(this.rig.object);
    if (this.#shadow) this.object.add(this.#shadow.mesh);
    this.object.visible = false;
  }

  /** Stands it at (x, y, z), facing `yaw`, its nose `down` a slope, over ground at `groundY`. */
  stand(x: number, y: number, z: number, yaw: number, groundY: number, down = 0): void {
    this.object.visible = true;
    this.rig.object.position.set(x, y, z);
    this.rig.object.rotation.set(down, yaw, 0, 'YXZ');
    this.#middle.set(x, y + this.#shape.middleMm, z);
    if (!this.#shadow) return;
    this.#shadow.lay(x, groundY, z, y - groundY);
    this.#shadow.mesh.scale.multiplyScalar(this.#shape.shadow);
  }

  hide(): void {
    this.object.visible = false;
  }

  /** Where it is, or null with none in sight. */
  get shown(): Vector3 | null {
    return this.object.visible ? this.#middle : null;
  }

  /** Whether it is under (ndcX, ndcY). */
  hit(camera: Camera, ndcX: number, ndcY: number): boolean {
    const { visible } = this.object;
    return visible && isUnder(camera, this.#middle, this.#shape.clickMm, ndcX, ndcY);
  }

  dispose(): void {
    this.#mesh.geometry.dispose();
    (this.#mesh.material as PlumageMaterial).dispose();
    this.rig.skeleton.dispose();
    this.#shadow?.dispose();
  }
}
