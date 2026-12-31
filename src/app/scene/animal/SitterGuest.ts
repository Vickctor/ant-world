import type { AmbushInfo } from '@application/beastInfo';
import { AnimalView } from '@view3d/animal/AnimalView';
import type { SitterMoves, SitterPose } from '@view3d/animal/moves';
import type { GroundVeil } from '@view3d/gfx/GardenVeil';
import type { Camera, Vector3 } from '@view3d/gfx/three';
import { Group } from '@view3d/gfx/three';
import { smoothstep } from '@view3d/shapes/noise';
import type { Glimpses } from '../watch/Glimpses';

/** One that has been here longer than this is found sitting, not coming (garden ms). */
const COMES_MS = 20_000;
/** It turns to the ant before it strikes, and out of its way in and out (s). */
const TURNS_S = 0.16;
/** A strike and what follows is worth a look for so long (s). */
const STRIKES_S = 1.6;
/** At the far end of its way it slips under the leaves: over this share, so deep (mm). */
const UNDER = { share: 0.12, mm: 60 } as const;
/** Without a word of where the ant was: so far before it (mm). */
const AHEAD_MM = 80;

/** Where it sits: its feet, the way it faces, and how steep its seat is. */
export interface Seat {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
  readonly slope: number;
}

export interface SitterGuestParts {
  readonly kind: AmbushInfo['kind'];
  readonly moves: SitterMoves;
  /** Its place, as the rules say it, made a seat. */
  readonly seatAt: (x: number, z: number, id: number) => Seat;
  readonly heightAt: (x: number, z: number) => number;
  /** How far before its feet its mouth is as it goes at an ant with its whole body (mm). */
  readonly mouthMm: number;
  readonly veil: GroundVeil;
  readonly blob: boolean;
}

type Way = 'in' | 'sits' | 'out';

/** A toad or a lizard by the ants (MV-05): it comes, sits, strikes at them, and goes. */
export class SitterGuest {
  readonly object = new Group();
  readonly #parts: SitterGuestParts;
  /** Made when the first one comes. */
  #view: AnimalView | null = null;
  readonly #pose: SitterPose = {
    ...{ s: 0, strikeS: Number.POSITIVE_INFINITY, reachMm: 0, goneMm: 0, goes: false, slope: 0 },
  };
  #id = 0;
  #tries = 0;
  #way: Way = 'out';
  #waySince = 0;
  #seat: Seat = { x: 0, y: 0, z: 0, yaw: 0, slope: 0 };
  #struckAt = Number.NEGATIVE_INFINITY;
  #aimYaw = 0;
  #yawBefore = 0;
  #yaw = 0;
  #s = 0;

  constructor(parts: SitterGuestParts) {
    this.#parts = parts;
    this.object.name = `SitterGuest:${parts.kind}`;
  }

  /** A few times a second: the one that is there now, or null. */
  sync(ambush: AmbushInfo | null): void {
    if (ambush && ambush.id !== this.#id) this.#come(ambush);
    else if (ambush && ambush.tries > this.#tries) this.#strike(ambush);
    else if (!ambush && this.#id > 0) this.#go('out');
    this.#id = ambush?.id ?? 0;
    this.#tries = ambush?.tries ?? 0;
  }

  /** Where it is, or null with none in sight. */
  get shown(): Vector3 | null {
    return this.#view?.shown ?? null;
  }

  /** Once per frame while the garden is in sight; `s` runs on. */
  update(s: number): void {
    this.#s = s;
    const view = this.#view;
    if (!view?.object.visible) return;
    const { travel } = this.#parts.moves;
    const on = (s - this.#waySince) / travel.s;
    if (this.#way === 'in' && on >= 1) this.#way = 'sits';
    if (this.#way === 'out' && on >= 1) {
      view.hide();
      return;
    }
    if (this.#way === 'sits') this.#sit(view);
    else this.#travel(view, this.#way === 'in' ? 1 - on : on);
    this.#pose.s = s;
    this.#parts.moves.lay(view.rig, this.#pose);
  }

  /** Where it sits; null while it comes, goes, or is not there (MV-06). */
  get seated(): Vector3 | null {
    return this.#way === 'sits' ? this.shown : null;
  }

  /** It and its strike, for the journal (MV-06). */
  glimpse(into: Glimpses): void {
    const { shown } = this;
    if (!shown) return;
    const { kind } = this.#parts;
    if (kind === 'antlion') return;
    into.add(kind, shown.x, shown.y, shown.z);
    const strikes = this.#s - this.#struckAt < STRIKES_S;
    if (strikes) into.add(`${kind}Strike`, shown.x, shown.y, shown.z);
  }

  /** Whether it is under (ndcX, ndcY). */
  hit(camera: Camera, ndcX: number, ndcY: number): boolean {
    return this.#view?.hit(camera, ndcX, ndcY) ?? false;
  }

  dispose(): void {
    this.#view?.dispose();
  }

  #come({ id, x, z, hereMs }: AmbushInfo): void {
    const { moves, veil, blob, seatAt } = this.#parts;
    if (!this.#view) {
      this.#view = new AnimalView(moves.shape, veil, blob);
      this.object.add(this.#view.object);
    }
    this.#seat = seatAt(x, z, id);
    this.#yaw = this.#seat.yaw;
    this.#yawBefore = this.#seat.yaw;
    this.#aimYaw = this.#seat.yaw;
    this.#struckAt = Number.NEGATIVE_INFINITY;
    this.#go(hereMs < COMES_MS ? 'in' : 'sits');
    this.#view.object.visible = true;
  }

  #go(way: Way): void {
    this.#way = way;
    this.#waySince = this.#s;
  }

  #strike({ aim }: AmbushInfo): void {
    const { x, z } = this.#seat;
    this.#yawBefore = this.#yaw;
    this.#struckAt = this.#s;
    this.#pose.reachMm = aim ? Math.hypot(aim.x - x, aim.z - z) : AHEAD_MM;
    if (aim) this.#aimYaw = Math.atan2(aim.x - x, aim.z - z);
  }

  #sit(view: AnimalView): void {
    const { moves, mouthMm, heightAt } = this.#parts;
    const seat = this.#seat;
    const since = this.#s - this.#struckAt;
    const strikeS = since - TURNS_S;
    const share = moves.dartAt(strikeS);
    // It sits on as it struck; the lizard back on its stone lies as before.
    const back = seat.slope > 0 ? smoothstep(0.5, 1.2, strikeS) : 0;
    const turned = turnTo(this.#yawBefore, this.#aimYaw, smoothstep(0, TURNS_S, since));
    this.#yaw = turnTo(turned, seat.yaw, back);
    const mm = share * Math.max(0, this.#pose.reachMm - mouthMm);
    const [x, z] = [seat.x + Math.sin(this.#yaw) * mm, seat.z + Math.cos(this.#yaw) * mm];
    const ground = heightAt(x, z);
    this.#lay(strikeS, 0, false, seat.slope * (1 - share));
    view.stand(x, ground + (seat.y - heightAt(seat.x, seat.z)) * (1 - share), z, this.#yaw, ground);
  }

  /** `out`: 0 at its seat … 1 at the far end of its way. */
  #travel(view: AnimalView, out: number): void {
    const { moves, heightAt } = this.#parts;
    const seat = this.#seat;
    const comes = this.#way === 'in';
    // Its own way each time: backwards from where it faces, a little aside.
    const away = seat.yaw + Math.PI + 0.7 * Math.sin(this.#id * 2.3 + seat.x);
    const mm = moves.travel.mm * out;
    const [x, z] = [seat.x + Math.sin(away) * mm, seat.z + Math.cos(away) * mm];
    const ground = heightAt(x, z);
    const near = smoothstep(0.12, 0, out);
    const under = UNDER.mm * smoothstep(1 - UNDER.share, 1, out);
    const goneMm = comes ? moves.travel.mm - mm : mm;
    const from = comes ? seat.yaw : this.#yaw;
    const yaw = turnTo(from, comes ? away + Math.PI : away, 1 - near);
    this.#lay(Number.POSITIVE_INFINITY, goneMm, true, seat.slope * near);
    const high = (seat.y - heightAt(seat.x, seat.z)) * near + moves.liftAt(goneMm);
    view.stand(x, ground + high - under, z, yaw, ground);
  }

  #lay(strikeS: number, goneMm: number, goes: boolean, slope: number): void {
    const pose = this.#pose;
    pose.strikeS = strikeS >= 0 ? strikeS : Number.POSITIVE_INFINITY;
    pose.goneMm = goneMm;
    pose.goes = goes;
    pose.slope = slope;
  }
}

/** From one way to another, the shorter way round. */
export function turnTo(from: number, to: number, share: number): number {
  const way = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + way * share;
}
