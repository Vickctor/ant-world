import type { SnapshotBuffer } from '@application/SnapshotBuffer';
import { NEST_SLICE } from '@content/blueprints/nestSlice';
import type { GardenGround } from '@domain/world/GardenGround';
import type { RegionCrowd } from '@view3d/crowd/RegionCrowd';
import {
  BackSide,
  type Group,
  Mesh,
  MeshStandardNodeMaterial,
  PlaneGeometry,
  Quaternion,
  Vector3,
} from '@view3d/gfx/three';
import { AntEyeRig } from '@view3d/scene/AntEyeRig';
import type { SceneRoot } from '@view3d/scene/SceneRoot';
import type { SceneView, ViewSwitcher } from '@view3d/scene/ViewSwitcher';
import { AntEyeBody } from './AntEyeBody';
import { type AntEyeSpot, antEyePlace } from './antEyeSpots';
import type { CrowdMaker } from './regionCrowds';

const RAD_PER_PX = 0.0022;
/** The other rigs' near plane (mm), put back when the eye closes. */
const SCENE_NEAR_MM = 5;
/** The camera flies into the ant in this long (s). */
const FLY_S = 1.1;
const FAR_AWAY = -1;

/** What the eye is built from. */
export interface AntEyeParts {
  readonly ground: GardenGround;
  readonly root: SceneRoot;
  readonly switcher: ViewSwitcher;
  readonly slice: Group;
  readonly crowd: CrowdMaker;
  /** The colony's crowds and poses: the ant one is in is drawn apart from them. */
  readonly crowds: readonly RegionCrowd[];
  readonly ants: SnapshotBuffer;
}

/**
 * The ant's-eye camera (M9-01, M9-02, ADR-0124): takes the mouse (pointer lock) while it is open,
 * flies into the ant, and gives everything back when it closes. `AntRide` moves it with the
 * player's ant; the debug panel puts it at its spots.
 */
export class AntEye {
  readonly rig: AntEyeRig;
  readonly #parts: AntEyeParts;
  /** Closes the slice's open front, seen from inside only. */
  readonly #wall = frontWall();
  /** The ant one is; made when the eye first opens. */
  #body: AntEyeBody | null = null;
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
    const { ground } = parts;
    this.rig = new AntEyeRig((x, z) => ground.heightAt(x, z));
    parts.slice.add(this.#wall);
  }

  get open(): boolean {
    return this.#open;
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
    const { switcher, root, crowd, crowds } = this.#parts;
    switcher.show(view);
    this.#wall.visible = view === 'slice';
    this.#body ??= new AntEyeBody(crowd);
    this.#body.id = id;
    if (!this.#body.object.parent) root.add(this.#body.object);
    for (const each of crowds) each.hidden = id;
    if (this.#open) return;
    this.#open = true;
    this.#flown = this.calm ? 1 : FAR_AWAY;
    window.addEventListener('mousemove', this.#onMove);
    window.addEventListener('keydown', this.#onKey);
    window.addEventListener('wheel', this.#onWheel, { capture: true, passive: false });
    document.documentElement.dataset.antEye = 'open';
    this.takeMouse();
  }

  /** Whether she has the mouse, or never could: then a right drag turns her head. */
  takeMouse(): void {
    void holdMouse();
  }

  /** After the view's own rig placed the camera. */
  apply(dt: number): void {
    const { switcher, root, ants } = this.#parts;
    const shown = this.#open && !switcher.switching;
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
    body.update(this.rig, ants.current, dt, camera, viewportHeight);
  }

  dispose(): void {
    this.close();
    this.#body?.dispose();
  }

  readonly close = (): void => {
    if (!this.#open) return;
    this.#open = false;
    this.#wall.visible = false;
    if (this.#body) this.#body.object.visible = false;
    const { root, crowds } = this.#parts;
    for (const crowd of crowds) crowd.hidden = -1;
    root.camera.near = SCENE_NEAR_MM;
    root.camera.updateProjectionMatrix();
    window.removeEventListener('mousemove', this.#onMove);
    window.removeEventListener('keydown', this.#onKey);
    window.removeEventListener('wheel', this.#onWheel, { capture: true });
    delete document.documentElement.dataset.antEye;
    if (document.pointerLockElement) document.exitPointerLock();
  };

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

/** Where the browser does not lend the mouse (an embedded one), a right drag still looks round. */
async function holdMouse(): Promise<void> {
  if (document.pointerLockElement) return;
  const canvas = document.querySelector<HTMLCanvasElement>('[data-testid=game-canvas]');
  try {
    await canvas?.requestPointerLock();
  } catch {
    // Not lent: the drag does.
  }
}

function frontWall(): Mesh {
  const { voxelMm, widthVoxels, depthVoxels, thicknessVoxels } = NEST_SLICE;
  const width = widthVoxels * voxelMm;
  const height = depthVoxels * voxelMm;
  const material = new MeshStandardNodeMaterial({ color: 0x4a3524, roughness: 1, side: BackSide });
  const wall = new Mesh(new PlaneGeometry(width, height), material);
  wall.position.set(width / 2, height / 2, thicknessVoxels * voxelMm - 0.05);
  wall.visible = false;
  return wall;
}
