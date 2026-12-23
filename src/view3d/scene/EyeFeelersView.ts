import { SoftMaterial } from '../gfx/realistic/SoftMaterial';
import { Group, Mesh, type PerspectiveCamera } from '../gfx/three';
import type { EyeGesture } from './EyeGesture';
import { buildFeelers, SCAPE_MM } from './eyeFeelers';

type Side = 1 | -1;

/** One antenna: it turns at the head and again at its elbow. */
interface Antenna {
  readonly side: Side;
  readonly root: Group;
  readonly elbow: Group;
}

/** Where they grow, in the camera's space (mm; it looks along −z): just below the picture. */
const ANTENNA_AT = [0.44, -0.86, -1] as const;
const JAW_AT = [0.2, -0.93, -0.98] as const;
/** The picture's lower edge they are placed for (radians below its middle). */
const EDGE = (35 * Math.PI) / 180;
/** At rest: outwards and up at the head; in and down at the elbow (radians). */
const REST = { out: 0.92, up: 0.5, elbowIn: 0.78, elbowDown: 0.74 } as const;
/** How far they swing, standing and walking (radians), and how fast (radians a second). */
const SWING = { still: 0.05, walking: 0.12 } as const;
const PACE = { still: 1.7, walking: 7.5 } as const;
/** Seconds the change between standing and walking takes. */
const EASE_S = 0.25;
/** At work her antennae reach down to it, and her jaws open this far (radians). */
const DIP = 0.3;
const BITE = 0.42;
/** Feeling (M9-08) they reach in before her and tap; a snap opens her jaws this far (radians). */
const FEEL = { in: 0.3, down: 0.02, tap: 0.26, elbowOut: 0.3 } as const;
const SNAP = 0.95;
/** …and her head lunges at it (mm). */
const LUNGE_MM = 0.12;
/** They come after a turn of the head by this share of it, and catch up in this time (s). */
const LAG = 0.5;
const LAG_S = 0.11;
const MOST_LAG = 0.16;

/**
 * What an ant sees of herself (M9-01, ADR-0124): slender antennae at the picture's sides that
 * feel the way, and the tips of her jaws at its lower edge. Made for this view alone and carried
 * by the camera; nothing of it ends within the picture.
 */
export class EyeFeelersView {
  readonly object = new Group();
  readonly #material = new SoftMaterial();
  readonly #shapes = buildFeelers();
  readonly #antennae: readonly Antenna[];
  readonly #jaws: readonly { readonly side: Side; readonly mesh: Mesh }[];
  #phase = 0;
  #walking = 0;
  #busy = 0;
  #yaw = 0;
  #pitch = 0;
  #lagYaw = 0;
  #lagPitch = 0;

  constructor() {
    this.#material.clearcoat = 0.5;
    this.#material.clearcoatRoughness = 0.28;
    this.object.name = 'EyeFeelers';
    this.#antennae = [this.#antenna(1), this.#antenna(-1)];
    this.#jaws = [this.#jaw(1), this.#jaw(-1)];
  }

  /** Before a frame seen by `camera`, which looks along `yaw` and `pitch`. */
  update(
    camera: PerspectiveCamera,
    look: { readonly yaw: number; readonly pitch: number },
    walking: boolean,
    busy: boolean,
    gesture: EyeGesture,
    dt: number,
  ): void {
    this.#walking += ((walking ? 1 : 0) - this.#walking) * Math.min(1, dt / EASE_S);
    this.#busy += ((busy ? 1 : 0) - this.#busy) * Math.min(1, dt / EASE_S);
    this.#phase += dt * mix(PACE.still, PACE.walking, Math.max(this.#walking, this.#busy));
    this.#follow(look.yaw, look.pitch, dt);
    this.object.position.copy(camera.position);
    this.object.quaternion.copy(camera.quaternion);
    // Down to the picture's lower edge, whatever the lens.
    const e = camera.projectionMatrix.elements;
    const edge = Math.atan((1 - (e[9] ?? 0)) / (e[5] ?? 1));
    this.object.rotateY(this.#lagYaw);
    this.object.rotateX(EDGE - edge + this.#lagPitch);
    this.object.translateZ(-gesture.lunge * LUNGE_MM);
    this.#swing(gesture);
  }

  dispose(): void {
    this.#material.dispose();
    for (const shape of Object.values(this.#shapes)) shape.dispose();
  }

  /** A turn leaves them a little behind. */
  #follow(yaw: number, pitch: number, dt: number): void {
    const keep = Math.exp(-dt / LAG_S);
    this.#lagYaw = limit(this.#lagYaw * keep - (yaw - this.#yaw) * LAG);
    this.#lagPitch = limit(this.#lagPitch * keep - (pitch - this.#pitch) * LAG);
    this.#yaw = yaw;
    this.#pitch = pitch;
  }

  /** Each antenna on its own time: slow sweeps, with quicker taps of the outer part. */
  #swing(gesture: EyeGesture): void {
    const far = mix(SWING.still, SWING.walking, Math.max(this.#walking, this.#busy));
    const down = this.#busy * DIP;
    const feel = gesture.reach;
    for (const { side, root, elbow } of this.#antennae) {
      const t = this.#phase + (side > 0 ? 0 : 2.4);
      const sweep = Math.sin(t) + 0.5 * Math.sin(t * 0.43 + side);
      const lift = Math.sin(t * 0.71 + 1.3) + 0.4 * Math.sin(t * 1.9);
      const tap = Math.sin(t * 1.27 + 0.6) + 0.45 * Math.sin(t * 2.3 + side);
      root.rotation.set(
        REST.up - down + lift * far * 0.7 - feel * FEEL.down - gesture.tap(side) * FEEL.tap,
        side * -(REST.out + sweep * far * 0.8 - feel * FEEL.in),
        0,
      );
      elbow.rotation.set(
        -REST.elbowDown + tap * far,
        side * (REST.elbowIn + sweep * far * 0.5 - feel * FEEL.elbowOut),
        0,
      );
    }
    const rest = 0.1 + 0.05 * Math.sin(this.#phase * 0.37) ** 4;
    // At work they bite: open wide, and shut.
    const work = mix(rest, 0.1 + BITE * Math.sin(this.#phase * 0.9) ** 2, this.#busy);
    const open = gesture.biting ? gesture.jaws * SNAP : work;
    for (const { side, mesh } of this.#jaws) mesh.rotation.y = Math.PI - side * open;
  }

  #antenna(side: Side): Antenna {
    const root = new Group();
    root.rotation.order = 'YXZ';
    root.position.set(side * ANTENNA_AT[0], ANTENNA_AT[1], ANTENNA_AT[2]);
    const elbow = new Group();
    elbow.rotation.order = 'YXZ';
    elbow.position.z = -SCAPE_MM;
    root.add(this.#part(this.#shapes.scape), elbow);
    elbow.add(this.#part(this.#shapes.funiculus));
    this.object.add(root);
    return { side, root, elbow };
  }

  #jaw(side: Side): { side: Side; mesh: Mesh } {
    const mesh = this.#part(this.#shapes.jaw);
    mesh.rotation.order = 'YXZ';
    mesh.position.set(side * JAW_AT[0], JAW_AT[1], JAW_AT[2]);
    // The blade is the left jaw's; turned over, it is the right one's.
    mesh.rotation.set(-0.3, Math.PI, side > 0 ? Math.PI : 0);
    this.object.add(mesh);
    return { side, mesh };
  }

  /** The shapes run along +z, the camera looks along −z. */
  #part(shape: BufferShape): Mesh {
    const mesh = new Mesh(shape, this.#material);
    mesh.rotation.y = Math.PI;
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    return mesh;
  }
}

type BufferShape = ReturnType<typeof buildFeelers>['jaw'];

function limit(angle: number): number {
  return Math.min(MOST_LAG, Math.max(-MOST_LAG, angle));
}

function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}
