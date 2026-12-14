import { SelectionView } from '@app/scene/SelectionView';
import { SelectionController } from '@application/controllers/SelectionController';
import type { SimulationPort } from '@application/SimulationPort';
import { SnapshotBuffer } from '@application/SnapshotBuffer';
import type { Command } from '@domain/sim/Command';
import { SNAPSHOT_POSE_FLOATS, SNAPSHOT_VISUAL_BYTES } from '@domain/sim/RenderSnapshot';
import { REGION_NEST, REGION_SURFACE } from '@domain/world/Region';
import type { RegionCrowd } from '@view3d/crowd/RegionCrowd';
import { CameraDirector } from '@view3d/scene/CameraDirector';
import { GardenCameraRig } from '@view3d/scene/GardenCameraRig';
import { GardenViewPath } from '@view3d/scene/GardenViewPath';
import { SliceCameraRig } from '@view3d/scene/SliceCameraRig';
import { SliceViewPath } from '@view3d/scene/SliceViewPath';
import { ViewSwitcher } from '@view3d/scene/ViewSwitcher';
import { Object3D, PerspectiveCamera, type Quaternion, type Vector3 } from 'three';
import { describe, expect, it } from 'vitest';

const LIMITS = {
  halfMm: 250,
  minDistanceMm: 40,
  maxDistanceMm: 1_100,
  minPitch: 0.2,
  maxPitch: 1.45,
};
const ENTRANCE = { x: 0, z: 0 };
const FRAME = { centreX: 0, centreY: 100, widthMm: 300, heightMm: 200, faceZ: 0 };
const FRAME_S = 1 / 60;

/** A crowd that draws the ants it is told about at fixed world places. */
class FakeCrowd {
  readonly places = new Map<number, readonly [number, number, number]>();
  picks = 0;
  /** How far from the pointer its ant is drawn. */
  pickedPx = 4;

  pick(): number {
    this.picks++;
    return this.places.keys().next().value ?? -1;
  }

  poseOf(id: number, position: Vector3, quaternion: Quaternion): number {
    const place = this.places.get(id);
    if (!place) return -1;
    position.set(...place);
    quaternion.identity();
    return 1;
  }
}

/** Ant 1 and ant 2, in the regions given. */
function publish(ants: SnapshotBuffer, regions: readonly number[]): void {
  const s = ants.beginWrite();
  s.antCount = regions.length;
  regions.forEach((region, i) => {
    s.antId[i] = i + 1;
    s.antPose.set([0, 0, 0, 0, 0, 0, 1], i * SNAPSHOT_POSE_FLOATS);
    s.antVisual[i * SNAPSHOT_VISUAL_BYTES] = region;
  });
  ants.endWrite();
}

function setup() {
  const sent: Command[] = [];
  const port = { send: (command: Command) => sent.push(command) } as unknown as SimulationPort;
  const selection = new SelectionController(port);
  const ants = new SnapshotBuffer(2);
  publish(ants, [REGION_SURFACE, REGION_NEST]);
  const camera = new PerspectiveCamera(35, 1.5, 5, 8_000);
  const garden = new GardenCameraRig(LIMITS, () => 0, {
    targetX: 0,
    targetZ: 0,
    yaw: 0.3,
    pitch: 0.7,
    distance: 600,
  });
  const slice = new SliceCameraRig(FRAME);
  const switcher = new ViewSwitcher(
    camera,
    {
      garden: {
        object: new Object3D(),
        rig: garden,
        path: new GardenViewPath(garden, ENTRANCE.x, ENTRANCE.z),
        enter: () => {},
      },
      slice: {
        object: new Object3D(),
        rig: slice,
        path: new SliceViewPath(slice, 0, FRAME.heightMm / 2),
        enter: () => {},
      },
    },
    'garden',
  );
  const director = new CameraDirector(switcher, garden, slice, ENTRANCE);
  const crowds = { garden: new FakeCrowd(), slice: new FakeCrowd(), queen: new FakeCrowd() };
  crowds.garden.places.set(1, [100, 0, 50]);
  crowds.slice.places.set(2, [40, 120, 0]);
  const view = new SelectionView({
    selection,
    ants,
    crowds: {
      garden: [crowds.garden],
      slice: [crowds.slice, crowds.queen],
    } as unknown as Record<'garden' | 'slice', readonly RegionCrowd[]>,
    switcher,
    director,
    garden,
    slice,
    camera,
    viewportHeight: () => 600,
  });
  const run = (seconds: number) => {
    for (let t = 0; t < seconds; t += FRAME_S) {
      switcher.update(FRAME_S);
      view.update(FRAME_S);
    }
  };
  return { selection, ants, garden, slice, switcher, crowds, view, run, sent };
}

describe('SelectionView', () => {
  it('picks in the visible view only, and not while the camera moves between views', () => {
    const { view, crowds, switcher } = setup();
    expect(view.pick(0, 0)).toBe(1);
    expect(crowds.slice.picks).toBe(0);
    switcher.show('slice');
    expect(view.pick(0, 0)).toBe(-1);
  });

  it('picks the nearest ant of the view’s crowds: the queen has her own (M2-01)', () => {
    const { view, crowds, switcher, run } = setup();
    switcher.show('slice');
    run(3);
    crowds.queen.places.set(3, [40, 110, 0]);
    crowds.queen.pickedPx = 2;
    expect(view.pick(0, 0)).toBe(3);
    crowds.queen.pickedPx = 9;
    expect(view.pick(0, 0)).toBe(2);
  });

  it('rings the picked ant and moves the camera in on it', () => {
    const { selection, view, garden, run } = setup();
    selection.select(1);
    run(3);
    expect(view.highlight.object.visible).toBe(true);
    expect(view.highlight.object.position.x).toBeCloseTo(100, 3);
    expect(garden.pose.targetX).toBeCloseTo(100, 0);
    expect(garden.pose.targetZ).toBeCloseTo(50, 0);
    expect(garden.pose.distance).toBeLessThan(200);
  });

  it('follows the ant through the entrance into the nest, and moves in on it there', () => {
    const { selection, switcher, slice, run } = setup();
    selection.select(2); // in the nest, while the garden is shown
    run(0.1);
    expect(switcher.active).toBe('slice');
    run(4);
    expect(switcher.switching).toBe(false);
    expect(slice.zoomFactor).toBeGreaterThan(2.5);
  });

  it('does not switch for an ant it does not follow, and hides its ring meanwhile', () => {
    const { selection, switcher, view, run } = setup();
    selection.select(2);
    selection.stopFollowing();
    run(1);
    expect(switcher.active).toBe('garden');
    expect(view.highlight.object.visible).toBe(false);
  });

  it('a drag lets go of the ant; zooming and turning keep following it', () => {
    const { selection, view } = setup();
    selection.select(1);
    view.cameraRig.zoom(1);
    view.cameraRig.orbit(0.1, 0);
    expect(selection.following).toBe(true);
    view.cameraRig.pan(20, 0, 600);
    expect(selection.following).toBe(false);
    expect(selection.selected).toBe(1);
  });

  it('lets go of an ant that is gone', () => {
    const { selection, ants, view, run } = setup();
    selection.select(1);
    run(0.1);
    publish(ants, []);
    run(0.1);
    expect(selection.selected).toBeNull();
    expect(view.highlight.object.visible).toBe(false);
  });

  it('renames the picked ant through a command, trimmed', () => {
    const { selection, sent } = setup();
    selection.rename('Bors');
    expect(sent).toEqual([]); // nothing picked
    selection.select(2);
    selection.rename('  Kis Bors ');
    expect(sent).toEqual([{ type: 'RenameAnt', antId: 2, name: 'Kis Bors' }]);
  });
});
