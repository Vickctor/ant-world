import type { SnapshotBuffer } from '@application/SnapshotBuffer';
import { SoilSurface } from '@domain/player/SoilSurface';
import type { VoxelGridView } from '@domain/soil/VoxelGrid';
import type { GardenGround } from '@domain/world/GardenGround';
import type { RegionCrowd } from '@view3d/crowd/RegionCrowd';
import { Quaternion, Vector3 } from '@view3d/gfx/three';
import { AntEyeRig } from '@view3d/scene/AntEyeRig';
import type { SceneRoot } from '@view3d/scene/SceneRoot';
import type { SceneView, ViewSwitcher } from '@view3d/scene/ViewSwitcher';
import { AntTouch, type AntTouchParts, type AntTouchState } from '../touch/AntTouch';
import { AntEyeBody } from './AntEyeBody';
import { AntNose } from './AntNose';
import { type AntEyeSpot, antEyePlace } from './antEyeSpots';
import { drawnFloorAt } from './forest/farForestMesh';
import type { CrowdMaker } from './regionCrowds';
import type { SliceLayer } from './SliceLayer';

const RAD_PER_PX = 0.0022;
/** The other rigs' near plane (mm), put back when the eye closes. */
const SCENE_NEAR_MM = 5;
/** The camera flies into the ant in this long (s). */
const FLY_S = 1.1;
const FAR_AWAY = -1;
/** Through the entrance the picture comes up from black in this long (ms). */
const DARK_MS = 450;

/** What the eye is built from. */
export interface AntEyeParts {
  readonly ground: GardenGround;
  readonly root: SceneRoot;
  readonly switcher: ViewSwitcher;
  readonly slice: SliceLayer;
  readonly nest: VoxelGridView;
  readonly crowd: CrowdMaker;
  /** The colony's crowds and poses: the ant one is in is drawn apart from them. */
  readonly crowds: readonly RegionCrowd[];
  readonly ants: SnapshotBuffer;
  /** What she can feel and bite (M9-08). */
  readonly touch: AntTouchParts;
  readonly showScent: (points: readonly number[] | null) => void;
}

/**
 * The ant's-eye camera (M9-01, M9-02, ADR-0124): takes the mouse (pointer lock) while it is open,
 * flies into the ant, and gives everything back when it closes. `AntRide` moves it with the
 * player's ant; the debug panel puts it at its spots.
 */
export class AntEye {
  readonly rig: AntEyeRig;
  readonly nose: AntNose;
  readonly #parts: AntEyeParts;
  /** The ground's height as it is drawn, in both forests. */
  readonly #drawn: (x: number, z: number) => number;
  /** The ant one is; made when the eye first opens. */
  #body: AntEyeBody | null = null;
  #touch: AntTouch | null = null;
  #open = false;
  /** How far the camera has flown in, 0 … 1; `FAR_AWAY`: it has not set out yet. */
  #flown = 1;
  readonly #fromAt = new Vector3();
  readonly #fromTurn = new Quaternion();
  /** No head movement and no flight: the player's setting (M5-02). */
  calm = false;
  /** Escape, or the browser's own way out of the mouse's lock. */
  onEscape: () => void = () => this.close();

  constructor(parts: AntEyeParts) {
    this.#parts = parts;
    const { ground, nest, slice } = parts;
    const soil = new SoilSurface(nest);
    const { outer } = ground;
    this.#drawn = (x, z) =>
      outer?.isOuter(x, z) ? drawnFloorAt(outer, x, z) : ground.heightAt(x, z);
    const { x: ox, y: oy, z: oz } = slice.object.position;
    this.rig = new AntEyeRig(this.#drawn, (x, y, z) => soil.density(x - ox, y - oy, z - oz) > 0.5);
    this.nose = new AntNose(parts.root, {
      heightAt: (x, z) => ground.heightAt(x, z),
      origin: this.rig.origin,
    });
  }

  get open(): boolean {
    return this.#open;
  }

  /** The drops of the trail she lays (M9-05); null: none. */
  showScent(points: readonly number[] | null): void {
    this.#parts.showScent(points);
  }

  /** On the ground at (x, z) she stands on what is drawn there, not on the model's ground. */
  standOn(x: number, z: number): void {
    this.rig.origin.y = this.#drawn(x, z) - this.#parts.ground.heightAt(x, z);
  }

  /** The debug panel's places. */
  openAt(spot: AntEyeSpot): void {
    const { view, pose } = antEyePlace(spot, this.#parts.ground);
    this.enter(view, -1);
    this.rig.place(pose);
    this.#flown = 1;
  }

  /** Into ant `id` (−1: none of the colony's) in `view`; the camera flies there. */
  enter(view: SceneView, id: number): void {
    const { switcher, root, crowd, crowds, slice } = this.#parts;
    const elsewhere = switcher.visible !== view || switcher.switching;
    if (elsewhere) this.#goTo(view);
    slice.closeFront(view === 'slice');
    this.#body ??= new AntEyeBody(crowd);
    this.#body.id = id;
    if (!this.#body.object.parent) root.add(this.#body.object);
    for (const each of crowds) each.hidden = id;
    if (this.#open) return;
    this.#open = true;
    this.#flown = this.calm || elsewhere ? 1 : FAR_AWAY;
    window.addEventListener('mousemove', this.#onMove);
    window.addEventListener('keydown', this.#onKey);
    window.addEventListener('wheel', this.#onWheel, { capture: true, passive: false });
    document.documentElement.dataset.antEye = 'open';
    this.takeMouse();
  }

  /** She bends to her work (M9-04), or drums the aphids. */
  set busy(clip: number | null) {
    if (this.#body) this.#body.busy = clip;
  }

  /** A colony's load is in her jaws (M9-08). */
  loaded = false;
  told: AntTouchState['told'] = () => {};

  /** Snaps at what is before her. */
  bite(): void {
    this.#body?.gesture.bite();
  }

  /** Whether her antennae are out to feel. */
  set feeling(feeling: boolean) {
    if (this.#body) this.#body.gesture.feeling = feeling;
  }

  /** Whether she has the mouse, or never could: then a right drag turns her head. */
  takeMouse(): void {
    void holdMouse();
  }

  /** After the view's own rig placed the camera. */
  apply(dt: number): void {
    const { root, ants } = this.#parts;
    const shown = this.#open;
    const body = this.#body;
    if (body) body.object.visible = shown;
    if (!shown || !body) return;
    const { camera, viewportHeight } = root;
    if (this.#flown === FAR_AWAY) {
      this.#fromAt.copy(camera.position);
      this.#fromTurn.copy(camera.quaternion);
      this.#flown = 0;
    }
    this.rig.advance(dt);
    this.rig.apply(camera);
    this.#fly(dt);
    body.calm = this.calm;
    body.arriving = this.#flown < 1;
    this.#feel(dt, body);
    body.update(this.rig, ants.current, dt, camera, viewportHeight);
  }

  dispose(): void {
    this.close();
    this.#body?.dispose();
    this.nose.dispose();
    this.#touch?.dispose();
  }

  /** Made at the first ride. */
  #feel(dt: number, body: AntEyeBody): void {
    const { root, ants, touch, switcher } = this.#parts;
    if (!this.#touch) {
      this.#touch = new AntTouch(touch);
      root.add(this.#touch.object);
    }
    const inNest = switcher.visible === 'slice';
    const { calm, loaded, told, rig } = this;
    const { gesture, id } = body;
    this.#touch.update(dt, { rig, gesture, ants: ants.current, id, inNest, loaded, calm, told });
  }

  readonly close = (): void => {
    if (!this.#open) return;
    this.#open = false;
    this.#parts.slice.closeFront(false);
    this.nose.close();
    this.#touch?.close();
    this.feeling = false;
    if (this.#body) this.#body.object.visible = false;
    const { root, crowds } = this.#parts;
    for (const crowd of crowds) crowd.hidden = -1;
    root.camera.near = SCENE_NEAR_MM;
    root.camera.updateProjectionMatrix();
    window.removeEventListener('mousemove', this.#onMove);
    window.removeEventListener('keydown', this.#onKey);
    window.removeEventListener('wheel', this.#onWheel, { capture: true });
    this.rig.origin.set(0, 0, 0);
    delete document.documentElement.dataset.antEye;
    if (document.pointerLockElement) document.exitPointerLock();
  };

  /** Through the entrance: the other view comes up out of the dark of the shaft. */
  #goTo(view: SceneView): void {
    const { slice, switcher } = this.#parts;
    const { origin } = this.rig;
    switcher.cut(view);
    if (view === 'slice') origin.copy(slice.object.position);
    else origin.set(0, 0, 0);
    canvasOf()?.animate([{ filter: 'brightness(0)' }, { filter: 'none' }], DARK_MS);
  }

  /** From where the camera was, down to her eye. */
  #fly(dt: number): void {
    if (this.#flown >= 1) return;
    this.#flown = Math.min(1, this.#flown + dt / FLY_S);
    const { camera } = this.#parts.root;
    const t = this.#flown;
    const gone = t * t * t * (t * (t * 6 - 15) + 10);
    camera.position.lerpVectors(this.#fromAt, camera.position, gone);
    camera.quaternion.slerp(this.#fromTurn, 1 - gone);
    camera.updateMatrixWorld();
  }

  readonly #onMove = (event: MouseEvent): void => {
    if (!document.pointerLockElement) return;
    this.rig.orbit(-event.movementX * RAD_PER_PX, event.movementY * RAD_PER_PX);
  };

  readonly #onKey = (event: KeyboardEvent): void => {
    if (event.code === 'Escape') this.onEscape();
  };

  /** Shift + wheel widens the view; the plain wheel draws back behind the ant (`AntEyeRig.zoom`). */
  readonly #onWheel = (event: WheelEvent): void => {
    if (!event.shiftKey) return;
    event.preventDefault();
    event.stopPropagation();
    this.rig.widen(-(event.deltaY || event.deltaX) / 100);
  };
}

function canvasOf(): HTMLCanvasElement | null {
  return document.querySelector<HTMLCanvasElement>('[data-testid=game-canvas]');
}

/** Where the browser does not lend the mouse (an embedded one), a right drag still looks round. */
async function holdMouse(): Promise<void> {
  if (document.pointerLockElement) return;
  try {
    await canvasOf()?.requestPointerLock();
  } catch {
    // Not lent: the drag does.
  }
}
