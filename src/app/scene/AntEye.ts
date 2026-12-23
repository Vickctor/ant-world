import { NEST_SLICE } from '@content/blueprints/nestSlice';
import type { GardenGround } from '@domain/world/GardenGround';
import {
  BackSide,
  type Group,
  Mesh,
  MeshStandardNodeMaterial,
  type PerspectiveCamera,
  PlaneGeometry,
} from '@view3d/gfx/three';
import { AntEyeRig } from '@view3d/scene/AntEyeRig';
import type { ViewSwitcher } from '@view3d/scene/ViewSwitcher';
import { type AntEyeSpot, antEyePlace } from './antEyeSpots';

const RAD_PER_PX = 0.0022;
/** The other rigs' near plane (mm), put back when the eye closes. */
const SCENE_NEAR_MM = 5;

/**
 * The ant's-eye camera of the debug panel (M9-01, ADR-0124): puts the camera at a spot, takes
 * the mouse (pointer lock), and gives everything back on Escape. The keys walk it through
 * `CameraKeys`, as they slide any rig.
 */
export class AntEye {
  readonly rig: AntEyeRig;
  readonly #ground: GardenGround;
  readonly #camera: PerspectiveCamera;
  readonly #switcher: ViewSwitcher;
  /** Closes the slice's open front, seen from inside only. */
  readonly #wall = frontWall();
  #open = false;

  constructor(
    ground: GardenGround,
    camera: PerspectiveCamera,
    switcher: ViewSwitcher,
    slice: Group,
  ) {
    this.#ground = ground;
    this.#camera = camera;
    this.#switcher = switcher;
    this.rig = new AntEyeRig((x, z) => ground.heightAt(x, z));
    slice.add(this.#wall);
  }

  get open(): boolean {
    return this.#open;
  }

  openAt(spot: AntEyeSpot): void {
    const { view, pose } = antEyePlace(spot, this.#ground);
    this.#switcher.show(view);
    this.rig.place(pose);
    this.#wall.visible = view === 'slice';
    if (this.#open) return;
    this.#open = true;
    window.addEventListener('mousemove', this.#onMove);
    window.addEventListener('keydown', this.#onKey);
    window.addEventListener('keyup', this.#onKey);
    window.addEventListener('wheel', this.#onWheel, { capture: true, passive: false });
    document.documentElement.dataset.antEye = 'open';
    void holdMouse();
  }

  /** After the view's own rig placed the camera. */
  apply(): void {
    if (this.#open && !this.#switcher.switching) this.rig.apply(this.#camera);
  }

  readonly close = (): void => {
    if (!this.#open) return;
    this.#open = false;
    this.#wall.visible = false;
    this.#camera.near = SCENE_NEAR_MM;
    this.#camera.updateProjectionMatrix();
    window.removeEventListener('mousemove', this.#onMove);
    window.removeEventListener('keydown', this.#onKey);
    window.removeEventListener('keyup', this.#onKey);
    window.removeEventListener('wheel', this.#onWheel, { capture: true });
    delete document.documentElement.dataset.antEye;
    if (document.pointerLockElement) document.exitPointerLock();
  };

  readonly #onMove = (event: MouseEvent): void => {
    if (!document.pointerLockElement) return;
    this.rig.orbit(-event.movementX * RAD_PER_PX, event.movementY * RAD_PER_PX);
  };

  readonly #onKey = (event: KeyboardEvent): void => {
    this.rig.running = event.shiftKey;
    if (event.type === 'keydown' && event.code === 'Escape') this.close();
  };

  /** Shift + wheel widens the view; the plain wheel lifts the eye (`AntEyeRig.zoom`). */
  readonly #onWheel = (event: WheelEvent): void => {
    if (!event.shiftKey) return;
    event.preventDefault();
    event.stopPropagation();
    this.rig.widen(-(event.deltaY || event.deltaX) / 100);
  };
}

/** Where the browser does not lend the mouse (an embedded one), a right drag still looks round. */
async function holdMouse(): Promise<void> {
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
