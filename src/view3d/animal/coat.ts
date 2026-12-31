import type { BirdMesh } from '../bird/BirdMesh';
import { type Colour, varied } from '../bird/plumage';
import { Vector3 } from '../gfx/three';
import { randomStream } from '../shapes/noise';
import { addBristle, onTube, type TubeShape } from './tube';

/** The hairs or spines that stand on a tube. */
export interface Coat {
  readonly count: number;
  readonly seed: number;
  readonly mm: readonly [number, number];
  /** Which way they lie: this much along the tube's own way rather than straight out. */
  readonly swept: (along: number) => Vector3;
  readonly lies: number;
  readonly colours: (along: number, up: number) => readonly [Colour, Colour, Colour];
  /** Whether one grows at `along` (0 … 1) and `up` (1 the back … −1 the belly). */
  readonly grows: (along: number, up: number) => boolean;
  /** Lit as the body under it, by this share. */
  readonly soft: number;
  /** Round and stiff rather than flat. */
  readonly spines?: boolean;
  /** No two stand quite alike, by so much. */
  readonly wild: number;
}

/** Sets `coat` on the skin of `tube`, evenly over its length and round it. */
export function addCoat(mesh: BirdMesh, tube: TubeShape, coat: Coat): void {
  const random = randomStream(coat.seed);
  const golden = 2.399963;
  for (let k = 0; k < coat.count; k++) {
    const along = (k + random()) / coat.count;
    const turn = k * golden;
    const up = Math.sin(turn);
    if (!coat.grows(along, up)) continue;
    const { at, normal, skin } = onTube(tube, along, turn);
    const way = normal.clone().lerp(coat.swept(along), coat.lies);
    way.x += (random() - 0.5) * coat.wild;
    way.y += (random() - 0.5) * coat.wild;
    way.z += (random() - 0.5) * coat.wild;
    const [root, middle, tip] = coat.colours(along, up);
    const own = (colour: Colour) => varied(colour, k, 0.5);
    addBristle(
      mesh,
      {
        ...{ at: at.addScaledVector(normal, -0.6), way: way.normalize(), skin, normal },
        mm: [coat.mm[0] * (0.8 + 0.4 * random()), coat.mm[1]],
        colours: [own(root), own(middle), own(tip)],
        soft: coat.soft,
      },
      coat.spines,
    );
  }
}

/** A constant way for `swept`. */
export function towards(x: number, y: number, z: number): () => Vector3 {
  const way = new Vector3(x, y, z).normalize();
  return () => way;
}
