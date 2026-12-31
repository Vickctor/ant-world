import type { GroundVeil } from '../gfx/GardenVeil';
import { PlumageMaterial } from '../gfx/materials/PlumageMaterial';
import { type Camera, Group, SkinnedMesh, Sphere, Vector3 } from '../gfx/three';
import { BeakMorsel } from './BeakMorsel';
import { BirdMesh } from './BirdMesh';
import type { BirdPose } from './BirdPose';
import { BirdRig } from './BirdRig';
import { BlobShadow } from './BlobShadow';
import { addBody } from './birdBody';
import { addFlightFeathers, addLegs } from './birdLimbs';

/** Round the bird with its wings spread (mm): it is drawn while this is in sight. */
const ROUND_MM = 150;
/** A click hits it within this of its middle (mm). */
const CLICK_MM = 34;

/** The robin as it is drawn (MV-01): one skinned mesh of feathers in one draw. */
export class BirdView {
  readonly object = new Group();
  readonly rig = new BirdRig();
  readonly #mesh: SkinnedMesh;
  readonly #shadow: BlobShadow | null;
  readonly #morsel = new BeakMorsel();
  readonly #middle = new Vector3();
  readonly #edge = new Vector3();

  /** `veil`: the shade of the crowns; `blob`: a soft patch under it, where nothing else casts. */
  constructor(veil: GroundVeil | null, blob: boolean) {
    const shape = new BirdMesh();
    addBody(shape);
    addFlightFeathers(shape);
    addLegs(shape);
    this.#mesh = new SkinnedMesh(shape.build(), new PlumageMaterial(veil));
    this.#mesh.name = 'Robin';
    this.#mesh.castShadow = true;
    this.#mesh.receiveShadow = true;
    this.#mesh.boundingSphere = new Sphere(new Vector3(), ROUND_MM);
    this.rig.object.add(this.#mesh);
    this.#mesh.bind(this.rig.skeleton, this.#mesh.matrixWorld);
    this.#shadow = blob ? new BlobShadow() : null;
    this.object.name = 'Bird';
    this.object.add(this.rig.object, this.#morsel.mesh);
    if (this.#shadow) this.object.add(this.#shadow.mesh);
    this.object.visible = false;
  }

  /** Draws it as `pose` holds it, over ground at `groundY`. */
  show(pose: BirdPose, groundY: number): void {
    this.object.visible = true;
    this.rig.lay(pose);
    this.#middle.set(pose.x, pose.y + pose.lift + 8, pose.z);
    this.#morsel.mesh.visible = false;
    this.#shadow?.lay(pose.x, groundY, pose.z, pose.y - groundY);
  }

  /** The ant it has just picked up is in its beak, `s` seconds into the visit. */
  holdAnt(yaw: number, s: number): void {
    this.#morsel.hold(this.rig.beakTip(this.#edge), yaw, s);
  }

  hide(): void {
    this.object.visible = false;
  }

  /** Whether it is under (ndcX, ndcY). */
  hit(camera: Camera, ndcX: number, ndcY: number): boolean {
    if (!this.object.visible) return false;
    const middle = this.#edge.copy(this.#middle).project(camera);
    if (middle.z > 1) return false;
    const [mx, my] = [middle.x, middle.y];
    // As wide as it is drawn: a point as far up as the camera's own up reaches.
    const up = middle.set(0, CLICK_MM, 0).applyQuaternion(camera.quaternion).add(this.#middle);
    up.project(camera);
    const high = Math.hypot(up.x - mx, up.y - my);
    const right = up.set(CLICK_MM, 0, 0).applyQuaternion(camera.quaternion).add(this.#middle);
    right.project(camera);
    const wide = Math.hypot(right.x - mx, right.y - my);
    return Math.hypot((ndcX - mx) / wide, (ndcY - my) / high) < 1;
  }

  dispose(): void {
    this.#mesh.geometry.dispose();
    (this.#mesh.material as PlumageMaterial).dispose();
    this.rig.skeleton.dispose();
    this.#shadow?.dispose();
    this.#morsel.dispose();
  }
}
