import { CritterCrowd } from '@view3d/garden/CritterCrowd';
import { Group } from '@view3d/gfx/three';
import type { Crawlers } from './Crawlers';
import type { LooseKind, LooseThing, LooseThings } from './LooseThings';
import {
  chipShape,
  clodShape,
  dropShape,
  flakeShape,
  grainShape,
  miteShape,
  springtailShape,
  woodlouseBallShape,
  woodlouseShape,
} from './smallShapes';

type Rgb = readonly [number, number, number];
type Form = 'grain' | 'clod' | 'chip' | 'flake' | 'drop';

/** What each kind is drawn as, and its darkest and lightest colour (linear). */
const LOOKS: Readonly<Record<LooseKind, readonly [form: Form, dark: Rgb, light: Rgb]>> = {
  pebble: ['grain', [0.13, 0.12, 0.11], [0.52, 0.48, 0.42]],
  crumb: ['clod', [0.16, 0.105, 0.06], [0.36, 0.25, 0.15]],
  husk: ['chip', [0.42, 0.27, 0.1], [0.75, 0.58, 0.3]],
  chip: ['chip', [0.16, 0.08, 0.035], [0.5, 0.31, 0.15]],
  petal: ['flake', [0.75, 0.55, 0.68], [0.85, 0.83, 0.75]],
  flake: ['flake', [0.07, 0.2, 0.025], [0.24, 0.4, 0.07]],
  drop: ['drop', [0.55, 0.75, 0.85], [0.8, 0.93, 1]],
};
const LOOSE_ROOM = 90;
const CRAWLER_ROOM = 10;

/** Draws the small things and animals about the player's ant (M9-08): a draw a shape. */
export class SmallThingsView {
  readonly object = new Group();
  readonly #forms: Readonly<Record<Form, CritterCrowd>>;
  readonly #springtails = new CritterCrowd(springtailShape(), CRAWLER_ROOM, null, 0.45);
  readonly #mites = new CritterCrowd(miteShape(), CRAWLER_ROOM, null, 1);
  readonly #woodlice = new CritterCrowd(woodlouseShape(), CRAWLER_ROOM, null, 0.4);
  readonly #balls = new CritterCrowd(woodlouseBallShape(), CRAWLER_ROOM, null, 0.35);
  readonly #all: readonly CritterCrowd[];
  readonly #tint: [number, number, number] = [0, 0, 0];

  constructor() {
    this.object.name = 'SmallThings';
    this.#forms = {
      grain: new CritterCrowd(grainShape(), LOOSE_ROOM, null, 0.85),
      clod: new CritterCrowd(clodShape(), LOOSE_ROOM, null, 1),
      chip: new CritterCrowd(chipShape(), LOOSE_ROOM, null, 0.75),
      flake: new CritterCrowd(flakeShape(), LOOSE_ROOM, null, 0.6),
      drop: new CritterCrowd(dropShape(), LOOSE_ROOM, null, 0.04, 0.42),
    };
    this.#all = [
      ...Object.values(this.#forms),
      ...[this.#springtails, this.#mites, this.#woodlice, this.#balls],
    ];
    for (const crowd of this.#all) this.object.add(crowd.mesh);
  }

  update(loose: LooseThings, crawlers: Crawlers): void {
    for (const crowd of this.#all) crowd.clear();
    for (const each of loose.list) if (each.here > 0) this.#draw(each);
    for (const { kind, x, y, z, yaw, ballS, here, gait } of crawlers.list) {
      if (here === 0) continue;
      let crowd = this.#springtails;
      if (kind === 'mite') crowd = this.#mites;
      else if (kind === 'woodlouse') crowd = ballS > 0 ? this.#balls : this.#woodlice;
      crowd.add(x, y, z, yaw, here, gait);
    }
    for (const crowd of this.#all) crowd.flush();
  }

  dispose(): void {
    for (const crowd of this.#all) crowd.dispose();
  }

  #draw({ kind, x, y, z, yaw, mm, here, tone }: LooseThing): void {
    const [form, dark, light] = LOOKS[kind];
    const crowd = this.#forms[form];
    const at = crowd.add(x, y, z, yaw, mm * here, 0);
    if (at < 0) return;
    for (let k = 0; k < 3; k++) {
      const from = dark[k] ?? 0;
      this.#tint[k] = from + ((light[k] ?? 0) - from) * tone;
    }
    crowd.tint(at, this.#tint);
  }
}
