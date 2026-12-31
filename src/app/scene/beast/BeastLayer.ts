import type { AmbushInfo, BeastsInfo } from '@application/beastInfo';
import type { ThingKind } from '@application/controllers/ThingController';
import type { AphidsInfo } from '@application/SimulationPort';
import { ANTLION_BALANCE, ANTLION_PIT } from '@content/balance/ambush';
import { TOAD_BALANCE } from '@content/balance/bigAnimals';
import type { GardenGround } from '@domain/world/GardenGround';
import { LIZARD_MOVES } from '@view3d/animal/lizardMoves';
import { TOAD_MOVES } from '@view3d/animal/toadMoves';
import { PitView } from '@view3d/beast/PitView';
import type { GroundVeil } from '@view3d/gfx/GardenVeil';
import type { GrassParting } from '@view3d/gfx/GrassParting';
import { type Camera, Group, Vector3 } from '@view3d/gfx/three';
import type { GuestSight } from '../animal/GuestMark';
import { SitterGuest } from '../animal/SitterGuest';
import { lizardSeat, toadSeat } from '../animal/seats';
import type { Glimpses } from '../watch/Glimpses';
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

/** Those that sit by the ants (MV-05), and how long each is marked at the screen's edge (ms). */
const SITTERS = ['toad', 'lizard'] as const;
const MARKED_MS = TOAD_BALANCE.graceMs;
/** They tread the grass so much wider than a small bird. */
const WIDE = 1.5;

/** What lies in the pit and on its rim goes: so many times its radius. */
const CLEARED = 1.25;

interface Pit {
  readonly view: PitView;
  /** The one it shows, and how many came to it so far. */
  id: number;
  tries: number;
  caught: number;
}

/**
 * The beasts that have to do with the ants (MV-04, ADR-0175): the antlions' pits, the toad
 * and the lizard (MV-05), the ladybird.
 */
export class BeastLayer {
  readonly object = new Group();
  readonly #pits: readonly Pit[];
  readonly #ladybird = new LadybirdGuest();
  readonly #sitters: readonly SitterGuest[];
  readonly #parting: Pick<GrassParting, 'dig' | 'stir'>;
  #sight: GuestSight | null = null;
  readonly #heightAt: (x: number, z: number) => number;
  readonly #at = new Vector3();
  #s = 0;

  /**
   * `veil`: what pales and shades the ground; `parting`: clears the pits of what lies there;
   * `blob`: the animals' shadows are mere spots.
   */
  constructor(
    ground: GardenGround,
    veil: GroundVeil,
    parting: Pick<GrassParting, 'dig' | 'stir'>,
    blob: boolean,
  ) {
    this.#parting = parting;
    const heightAt = (x: number, z: number) => ground.heightAt(x, z);
    this.#heightAt = heightAt;
    this.#sitters = [
      new SitterGuest({
        ...{ kind: 'toad', moves: TOAD_MOVES, seatAt: toadSeat(ground), mouthMm: 0 },
        ...{ heightAt, veil, blob },
      }),
      new SitterGuest({
        ...{ kind: 'lizard', moves: LIZARD_MOVES, seatAt: lizardSeat(ground), mouthMm: 66 },
        ...{ heightAt, veil, blob },
      }),
    ];
    this.#pits = Array.from({ length: ANTLION_BALANCE.most }, () => ({
      view: new PitView(heightAt, ANTLION_PIT, antlionShape(), veil),
      ...{ id: 0, tries: 0, caught: 0 },
    }));
    this.object.name = 'BeastLayer';
    this.object.add(...this.#pits.map(({ view }) => view.object), this.#ladybird.object);
    this.object.add(...this.#sitters.map(({ object }) => object));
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
    this.#sight = null;
    for (const [k, kind] of SITTERS.entries()) {
      const one = info?.ambushes.find((ambush) => ambush.kind === kind) ?? null;
      this.#sitters[k]?.sync(one);
      if (one && one.hereMs < MARKED_MS) this.#sight ??= this.#sightOf(kind, one);
    }
  }

  /** The toad or the lizard that has just come, for its mark; null with none. */
  get sight(): GuestSight | null {
    return this.#sight;
  }

  /** The one what hides it opens for, or null with none in sight. */
  get seen(): Vector3 | null {
    return this.#sitters.find(({ shown }) => shown)?.shown ?? this.#ladybird.shown;
  }

  /** Where the toad sits, or null (MV-06). */
  get toad(): Vector3 | null {
    return this.#sitters[0]?.seated ?? null;
  }

  /** Who is there, and what they do, for the journal (MV-06). */
  glimpse(into: Glimpses): void {
    for (const sitter of this.#sitters) sitter.glimpse(into);
    for (const { view } of this.#pits) {
      const { x, y, z } = view.object.position;
      if (view.object.visible) into.add('antlion', x, y, z);
      if (view.strikesAt(this.#s)) into.add('antlionStrike', x, y, z);
    }
    const { shown } = this.#ladybird;
    if (!shown) return;
    into.add('ladybird', shown.x, shown.y, shown.z);
    if (!this.#ladybird.flies) into.add('ladybirdHunt', shown.x, shown.y, shown.z);
  }

  /** Once per frame while the garden is in sight; `treads`: the grass is theirs to bend. */
  update(dt: number, treads: boolean): void {
    this.#s += dt;
    for (const { view } of this.#pits) view.update(this.#s);
    this.#ladybird.update(this.#s);
    for (const sitter of this.#sitters) {
      sitter.update(this.#s);
      const { shown } = sitter;
      if (shown && treads) this.#parting.stir(shown.x, shown.z, 1, 0, this.#s, WIDE);
    }
  }

  /** The beast under (ndcX, ndcY), or null. */
  hit(camera: Camera, ndcX: number, ndcY: number): ThingKind | null {
    for (const [k, kind] of SITTERS.entries()) {
      if (this.#sitters[k]?.hit(camera, ndcX, ndcY)) return kind;
    }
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
    for (const sitter of this.#sitters) sitter.dispose();
  }

  #sightOf(kind: (typeof SITTERS)[number], { x, z }: AmbushInfo): GuestSight {
    return { kind, danger: true, at: { x, y: this.#heightAt(x, z), z }, goes: { x, z } };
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
