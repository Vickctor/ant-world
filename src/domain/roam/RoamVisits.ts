import { drawRng } from '../core/drawRng';
import { fnvWord, hashString } from '../core/hash';
import type { SeededRng } from '../core/SeededRng';
import type { GardenDays } from '../spider/SpiderSystem';
import type { GroundObstacle } from '../world/SurfaceNav';
import {
  ROAM_KINDS,
  type RoamAct,
  type RoamBalance,
  type RoamDeed,
  type RoamKind,
  type RoamVisit,
} from './RoamVisit';

const SALT = hashString('roam-visit');
const CALLED_SALT = hashString('called-roamer');
/** Tries to find a way in, on or out past the trunks. */
const WAY_TRIES = 24;
/** The slots kept drawn, over all kinds. */
const KEPT = 24;

interface Place {
  readonly x: number;
  readonly z: number;
}

export interface RoamParts {
  readonly seed: number;
  readonly days: GardenDays;
  /** The day of the garden's year (0 …). */
  readonly dayOfYear: (worldMs: number) => number;
  readonly entrance: Place;
  /** What it cannot step over: the trunks. */
  readonly trunks: readonly GroundObstacle[];
  readonly balance: Readonly<Record<RoamKind, RoamBalance>>;
}

/**
 * When a hedgehog or a squirrel passes through (MV-05, ADR-0176): as with the birds, every slot of
 * the garden's time may bring one, drawn from the seed and the slot alone with all it will do, so
 * there is nothing to save and the same ones come whether the player is there or not.
 */
export class RoamVisits {
  readonly #parts: RoamParts;
  readonly #drawn = new Map<string, RoamVisit | null>();
  /** The debug panel's; it goes with the page, no save keeps it. */
  #called: RoamVisit | null = null;
  #calls = 0;

  constructor(parts: RoamParts) {
    this.#parts = parts;
  }

  /** The one passing through at garden time `worldMs`, or null. */
  at(worldMs: number): RoamVisit | null {
    if (isOn(this.#called, worldMs)) return this.#called;
    for (const kind of ROAM_KINDS) {
      const visit = this.#ofSlot(kind, this.#slotOf(kind, worldMs));
      if (isOn(visit, worldMs)) return visit;
    }
    return null;
  }

  /** Calls `each` for every visit any of which falls between the times. */
  during(from: number, to: number, each: (visit: RoamVisit) => void): void {
    for (const kind of ROAM_KINDS) {
      const last = this.#slotOf(kind, to);
      for (let slot = this.#slotOf(kind, from); slot <= last; slot++) {
        const visit = this.#ofSlot(kind, slot);
        if (visit && overlaps(visit, from, to)) each(visit);
      }
    }
    if (this.#called && overlaps(this.#called, from, to)) each(this.#called);
  }

  /** Debug: one of `kind` comes right after `worldMs`, whatever the hour; false while one is here. */
  call(kind: RoamKind, worldMs: number): boolean {
    if (this.at(worldMs)) return false;
    this.#calls++;
    const rng = drawRng(CALLED_SALT, this.#parts.seed, this.#calls);
    this.#called = this.#write(rng, kind, -this.#calls, () => worldMs + 1);
    return this.#called !== null;
  }

  /** The one `slot` brings, or null: it comes and goes within the slot. */
  draw(kind: RoamKind, slot: number): RoamVisit | null {
    const { seed, days, dayOfYear, balance } = this.#parts;
    const { slotMs, chance, hoursMin, yearDays } = balance[kind];
    const rng = drawRng(SALT, fnvWord(seed, hashString(kind)), slot);
    if (!rng.chance(chance)) return null;
    const at = slot * slotMs;
    const minute = days.minuteOfDay(at);
    const [from, to] = hoursMin;
    if (from <= to ? minute < from || minute >= to : minute < from && minute >= to) return null;
    const day = dayOfYear(at);
    if (day < yearDays[0] || day > yearDays[1]) return null;
    const when = rng.float();
    const visit = this.#write(rng, kind, slot, (lengthMs) =>
      Math.floor(at + when * (slotMs - lengthMs)),
    );
    return visit && visit.lengthMs <= slotMs ? visit : null;
  }

  #write(
    rng: SeededRng,
    kind: RoamKind,
    id: number,
    arrivesAt: (lengthMs: number) => number,
  ): RoamVisit | null {
    const acts = this.#acts(rng, this.#parts.balance[kind]);
    if (!acts) return null;
    const lengthMs = acts.at(-1)?.endMs ?? 0;
    return { id, kind, arrivesAt: arrivesAt(lengthMs), lengthMs, seed: rng.nextUint32(), acts };
  }

  /** In from one side, from place to place past the entrance, and out on the other side. */
  #acts(rng: SeededRng, balance: RoamBalance): readonly RoamAct[] | null {
    const { places, fromMm, passMm, mmPerS } = balance;
    const count = places[0] + rng.int(places[1] - places[0] + 1);
    const turn = rng.chance(0.5) ? 1 : -1;
    let angle = rng.float() * 2 * Math.PI;
    let at = this.#round(angle, fromMm);
    const acts: RoamAct[] = [];
    let ms = 0;
    const add = (deed: RoamDeed, to: Place, lasts: number): void => {
      acts.push({
        ...{ deed, startMs: ms, endMs: ms + lasts, x: to.x, z: to.z },
        ...{ fromX: at.x, fromZ: at.z },
      });
      ms += lasts;
      at = to;
    };
    for (let stop = 0; stop <= count; stop++) {
      const leaves = stop === count;
      const next = this.#next(rng, at, leaves ? [fromMm, fromMm] : passMm, angle, turn, balance);
      if (!next) return null;
      angle = next.angle;
      const far = Math.hypot(next.x - at.x, next.z - at.z);
      add('go', { x: next.x, z: next.z }, Math.round((far / mmPerS) * 1_000));
      if (leaves) return acts;
      add('search', at, Math.round(within(balance.searchMs, rng.float())));
      if (rng.chance(0.6)) add('sit', at, Math.round(within(balance.sitMs, rng.float())));
    }
    return acts;
  }

  /** The next place on its way round the entrance, reached clear of the trunks; null for none. */
  #next(
    rng: SeededRng,
    at: Place,
    outMm: readonly [number, number],
    angle: number,
    turn: number,
    { clearMm, passMm }: RoamBalance,
  ): (Place & { readonly angle: number }) | null {
    const { trunks, entrance } = this.#parts;
    for (let k = 0; k < WAY_TRIES; k++) {
      const on = angle + turn * (0.5 + 1.1 * rng.float());
      const place = this.#round(on, within(outMm, rng.float()));
      if (gap(at, place, entrance) < passMm[0] * 0.8) continue;
      if (trunks.some((trunk) => gap(at, place, trunk) < trunk.radius + clearMm)) continue;
      return { ...place, angle: on };
    }
    return null;
  }

  #round(angle: number, outMm: number): Place {
    const { entrance } = this.#parts;
    return { x: entrance.x + Math.cos(angle) * outMm, z: entrance.z + Math.sin(angle) * outMm };
  }

  #slotOf(kind: RoamKind, worldMs: number): number {
    return Math.floor(worldMs / this.#parts.balance[kind].slotMs);
  }

  #ofSlot(kind: RoamKind, slot: number): RoamVisit | null {
    const key = `${kind}${slot}`;
    const known = this.#drawn.get(key);
    if (known !== undefined) return known;
    if (this.#drawn.size >= KEPT) {
      for (const oldest of this.#drawn.keys()) {
        this.#drawn.delete(oldest);
        break;
      }
    }
    const visit = this.draw(kind, slot);
    this.#drawn.set(key, visit);
    return visit;
  }
}

/** Where it is `ms` into its visit, into `out`; false before and after. */
export function roamerAt(
  { acts, lengthMs }: RoamVisit,
  ms: number,
  out: { x: number; z: number },
): boolean {
  if (ms < 0 || ms >= lengthMs) return false;
  for (const { startMs, endMs, x, z, fromX, fromZ } of acts) {
    if (ms >= endMs) continue;
    const share = (ms - startMs) / Math.max(1, endMs - startMs);
    out.x = fromX + (x - fromX) * share;
    out.z = fromZ + (z - fromZ) * share;
    return true;
  }
  return false;
}

function within([from, to]: readonly [number, number], share: number): number {
  return from + (to - from) * share;
}

/** How near the straight way from `a` to `b` comes to `p` (mm). */
function gap(a: Place, b: Place, p: Place): number {
  const [dx, dz] = [b.x - a.x, b.z - a.z];
  const long = dx * dx + dz * dz;
  const t = long > 0 ? ((p.x - a.x) * dx + (p.z - a.z) * dz) / long : 0;
  const share = Math.min(1, Math.max(0, t));
  return Math.hypot(a.x + dx * share - p.x, a.z + dz * share - p.z);
}

function isOn(visit: RoamVisit | null, worldMs: number): boolean {
  return visit !== null && worldMs >= visit.arrivesAt && worldMs < visit.arrivesAt + visit.lengthMs;
}

function overlaps({ arrivesAt, lengthMs }: RoamVisit, from: number, to: number): boolean {
  return arrivesAt <= to && arrivesAt + lengthMs > from;
}
