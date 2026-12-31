import type { BufferGeometry } from '@view3d/gfx/three';
import { springtailShape, woodlouseShape } from '../../../touch/smallShapes';
import type { CritterKind } from './critterKinds';
import { butterflyShape, ladybirdShape, snailShape } from './critterShapes';
import { beeShape, bumblebeeShape, dragonflyShape, fireflyShape, midgeShape } from './flyerShapes';
import { bushCricketShape, earthwormShape, millipedeShape } from './groundShapes';

/** What each of the small animals looks like. */
export const SHAPE_OF: Readonly<Record<CritterKind, () => BufferGeometry>> = {
  butterfly: butterflyShape,
  ladybird: ladybirdShape,
  snail: snailShape,
  bumblebee: bumblebeeShape,
  bee: beeShape,
  dragonfly: dragonflyShape,
  midges: midgeShape,
  firefly: fireflyShape,
  earthworm: earthwormShape,
  // Seen from above, many at once.
  woodlice: () => woodlouseShape(4),
  millipede: millipedeShape,
  springtails: springtailShape,
  bushCricket: bushCricketShape,
};
