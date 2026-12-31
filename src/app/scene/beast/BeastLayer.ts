import type { AmbushInfo, BeastsInfo } from '@application/beastInfo';
import type { AphidsInfo } from '@application/SimulationPort';
import { ANTLION_BALANCE, ANTLION_PIT } from '@content/balance/ambush';
import { PitView } from '@view3d/beast/PitView';
import type { GroundVeil } from '@view3d/gfx/GardenVeil';
import type { GrassParting } from '@view3d/gfx/GrassParting';
import { type Camera, Group, Vector3 } from '@view3d/gfx/three';
import { antlionShape } from './antlionShape';
import { LadybirdGuest } from './LadybirdGuest';

/** A pointer this near a beast's middle on the screen (its share of the height) means it. */
const POINT_NEAR = 0.05;

/** What the scene knows of the forest's beasts (MV-04). */
export interface BeastSources {
  readonly info: () => BeastsInfo | null;
  /** Whether those caught die: only then is the ant seen to go under. */
  readonly deadly: boolean;
}

/** What lies in the pit and on its rim goes: so many times its radius. */
const CLEARED = 1.25;

interface Pit {
  readonly view: PitView;
  /** The one it shows, and how many came to it so far. */
  id: number;
  tries: number;
  caught: number;
}

/** The beasts that have to do with the ants (MV-04, ADR-0175): the antlions' pits, the ladybird. */
export class BeastLayer {
  readonly object = new Group();
  readonly #pits: readonly Pit[];
  readonly #ladybird = new LadybirdGuest();
  readonly #parting: Pick<GrassParting, 'dig'>;
  readonly #at = new Vector3();
  #s = 0;

  /** `veil`: what pales and shades the ground; `parting`: clears the pits of what lies there. */
  constructor(
    heightAt: (x: number, z: number) => number,
    veil: GroundVeil,
    parting: Pick<GrassParting, 'dig'>,
  ) {
    this.#parting = parting;
    this.#pits = Array.from({ length: ANTLION_BALANCE.most }, () => ({
      view: new PitView(heightAt, ANTLION_PIT, antlionShape(), veil),
      ...{ id: 0, tries: 0, caught: 0 },
    }));
    this.object.name = 'BeastLayer';
    this.object.add(...this.#pits.map(({ view }) => view.object), this.#ladybird.object);
  }

  /** A few times a second: who is there now. */
  sync(sources: BeastSources | null, aphids: AphidsInfo | null): void {
    const info = sources?.info() ?? null;
    const known = info?.ambushes.filter((one) => one.known && one.kind === 'antlion') ?? [];
    for (const [k, pit] of this.#pits.entries()) {
      this.#show(pit, known[k] ?? null, sources?.deadly ?? false);
      const { x, y, z } = pit.view.object.position;
      this.#parting.dig(k, x, y, z, known[k] ? ANTLION_PIT.radiusMm * CLEARED : 0);
    }
    this.#ladybird.sync(info?.ladybird ?? null, aphids);
  }

  /** Where the ladybird is, or null with none in sight. */
  get ladybird(): Vector3 | null {
    return this.#ladybird.shown;
  }

  /** Once per frame while the garden is in sight. */
  update(dt: number): void {
    this.#s += dt;
    for (const { view } of this.#pits) view.update(this.#s);
    this.#ladybird.update(this.#s);
  }

  /** The beast under (ndcX, ndcY), or null. */
  hit(camera: Camera, ndcX: number, ndcY: number): 'antlion' | 'ladybird' | null {
    const near = (place: Vector3) => {
      const { x, y, z } = this.#at.copy(place).project(camera);
      return z < 1 && Math.hypot(x - ndcX, y - ndcY) < POINT_NEAR;
    };
    const { shown } = this.#ladybird;
    if (shown && near(shown)) return 'ladybird';
    const pit = this.#pits.some(({ view }) => view.object.visible && near(view.object.position));
    return pit ? 'antlion' : null;
  }

  dispose(): void {
    for (const { view } of this.#pits) view.dispose();
    this.#ladybird.dispose();
  }

  #show(pit: Pit, ambush: AmbushInfo | null, deadly: boolean): void {
    const same = ambush?.id === pit.id;
    pit.view.sync(ambush);
    if (ambush && same && ambush.tries > pit.tries) {
      const caught = ambush.caught > pit.caught && deadly;
      pit.view.strike(this.#s, ambush.id * 1.9 + ambush.tries * 2.4, caught);
    }
    pit.id = ambush?.id ?? 0;
    pit.tries = ambush?.tries ?? 0;
    pit.caught = ambush?.caught ?? 0;
  }
}
