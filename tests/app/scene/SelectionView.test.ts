import { SelectionView } from '@app/scene/SelectionView';
import { SelectionController } from '@application/controllers/SelectionController';
import type { Query, SimulationPort } from '@application/SimulationPort';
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

  /** The fake regions lie in the world as they are. */
  toWorld(x: number, y: number, z: number, position: Vector3): void {
    position.set(x, y, z);
  }
}

type Place = readonly [number, number, number];

/** Ant 1 and ant 2, in the regions given, at `places` (the origin without one). */
function publish(
  ants: SnapshotBuffer,
  regions: readonly number[],
  places: readonly Place[] = [],
): void {
  const s = ants.beginWrite();
  s.antCount = regions.length;
  regions.forEach((region, i) => {
    s.antId[i] = i + 1;
    s.antPose.set([...(places[i] ?? [0, 0, 0]), 0, 0, 0, 1], i * SNAPSHOT_POSE_FLOATS);
    s.antVisual[i * SNAPSHOT_VISUAL_BYTES] = region;
  });
  ants.endWrite();
}

function setup() {
  const sent: Command[] = [];
  /** What the colony knows of each ant: the living, and the remembered ones that are gone. */
  const known = new Map<number, { familiar: boolean; gone: object | null }>([
    [1, { familiar: false, gone: null }],
    [2, { familiar: false, gone: null }],
  ]);
  const port = {
    send: (command: Command) => sent.push(command),
    query: (query: Query) => (query.type === 'Ant' ? (known.get(query.id) ?? null) : null),
  } as unknown as SimulationPort;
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
  return { selection, ants, garden, slice, switcher, crowds, view, run, sent, known };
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

  it('goes after a followed ant the camera does not see, which is not drawn (M1-11)', () => {
    const { selection, ants, crowds, view, garden, slice, switcher, run } = setup();
    selection.select(1);
    run(2);
    // Culled: the crowd draws only what the camera sees. The snapshot still knows the place.
    crowds.garden.places.delete(1);
    publish(ants, [REGION_SURFACE, REGION_NEST], [[-150, 0, 80]]);
    run(2);
    expect(view.highlight.object.visible).toBe(false);
    expect(garden.pose.targetX).toBeCloseTo(-150, 0);
    expect(garden.pose.targetZ).toBeCloseTo(80, 0);
    // In sight again, it gets its ring back.
    crowds.garden.places.set(1, [-150, 0, 80]);
    run(0.1);
    expect(view.highlight.object.visible).toBe(true);

    // Through the entrance, where the slice's camera looks elsewhere: the same.
    crowds.slice.places.delete(1);
    publish(ants, [REGION_NEST, REGION_NEST], [[-100, 60, 0]]);
    run(6);
    expect(switcher.active).toBe('slice');
    expect(view.highlight.object.visible).toBe(false);
    expect(slice.pose.panX).toBeCloseTo(-100 - FRAME.centreX, 0);
    expect(slice.pose.panY).toBeCloseTo(60 - FRAME.centreY, 0);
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

  it('lets go of an ant that is gone and not remembered', () => {
    const { selection, ants, view, run, known } = setup();
    selection.select(1);
    run(0.1);
    publish(ants, []);
    known.delete(1);
    run(0.1);
    expect(selection.selected).toBeNull();
    expect(view.highlight.object.visible).toBe(false);
  });

  it('keeps the card of a remembered ant that is gone, and the camera lets go (M2-03)', () => {
    const { selection, ants, view, run, known } = setup();
    selection.select(1);
    run(0.1);
    publish(ants, []);
    known.set(1, { familiar: true, gone: { at: 0, cause: 'age' } });
    run(0.1);
    expect(selection.selected).toBe(1);
    expect(selection.following).toBe(false);
    expect(view.highlight.object.visible).toBe(false);
    // Nothing is there to follow.
    selection.follow();
    expect(selection.following).toBe(false);
  });

  it('opens the memorial of a remembered ant without following it', () => {
    const { selection, known } = setup();
    known.set(7, { familiar: true, gone: { at: 0, cause: 'farewell' } });
    selection.select(7);
    expect(selection.selected).toBe(7);
    expect(selection.following).toBe(false);
  });

  it('does not pick a body nobody remembers (M2-03)', () => {
    const { selection, sent } = setup();
    selection.select(9);
    expect(selection.selected).toBeNull();
    expect(sent).toEqual([]);
  });

  it('tells the colony about an ant the player picked, once (M2-03)', () => {
    const { selection, sent, known } = setup();
    const met = () => sent.filter((command) => command.type === 'MeetAnt');
    selection.select(1);
    expect(met()).toEqual([{ type: 'MeetAnt', antId: 1 }]);
    known.set(1, { familiar: true, gone: null });
    selection.stopFollowing();
    selection.follow();
    selection.select(1);
    expect(met()).toHaveLength(1);
  });

  it("tries the journal's observations with every click on a living ant (M2-07b)", () => {
    const { selection, sent, known } = setup();
    const recorded = () => sent.filter((command) => command.type === 'RecordObservation');
    selection.select(1);
    selection.select(1);
    expect(recorded()).toEqual([
      { type: 'RecordObservation', antId: 1 },
      { type: 'RecordObservation', antId: 1 },
    ]);
    known.set(7, { familiar: true, gone: { at: 0, cause: 'farewell' } });
    selection.select(7);
    expect(recorded()).toHaveLength(2);
  });

  it('renames the picked ant through a command, trimmed', () => {
    const { selection, sent } = setup();
    selection.rename('Bors');
    expect(sent).toEqual([]); // nothing picked
    selection.select(2);
    selection.rename('  Kis Bors ');
    expect(sent.at(-1)).toEqual({ type: 'RenameAnt', antId: 2, name: 'Kis Bors' });
  });
});
