import type { GardenCameraRig } from '@view3d/scene/GardenCameraRig';
import { GardenViewPath } from '@view3d/scene/GardenViewPath';
import type { SceneRoot } from '@view3d/scene/SceneRoot';
import { ViewSwitcher } from '@view3d/scene/ViewSwitcher';
import type { GardenLayer } from './GardenLayer';
import type { SceneLight } from './SceneLight';
import type { SliceLayer } from './SliceLayer';

/** The two views the switch moves between, each with its light. */
export interface SceneViewParts {
  readonly root: SceneRoot;
  readonly garden: GardenLayer;
  readonly gardenRig: GardenCameraRig;
  readonly slice: SliceLayer;
  readonly light: SceneLight;
  readonly entrance: { readonly x: number; readonly z: number };
}

/** The garden ↔ nest switch of the game's scene (M1-01). */
export function sceneViews(parts: SceneViewParts): ViewSwitcher {
  const { root, garden, gardenRig, slice, light, entrance } = parts;
  return new ViewSwitcher(
    root.camera,
    {
      garden: {
        object: garden.object,
        rig: gardenRig,
        path: new GardenViewPath(gardenRig, entrance.x, entrance.z),
        enter: () => light.enterGarden(root),
      },
      slice: {
        object: slice.object,
        rig: slice.rig,
        path: slice.path,
        enter: () => light.enterSlice(root),
      },
    },
    'garden',
  );
}
