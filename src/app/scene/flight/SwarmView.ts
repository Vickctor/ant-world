import type { FlightInfo } from '@application/flightInfo';
import { FLIGHT_BALANCE } from '@content/balance/flight';
import { copyHash } from '@view3d/assets/bakeCopies';
import type { GroundVeil } from '@view3d/gfx/GardenVeil';
import { AlateCrowd } from './AlateCrowd';
import { AIR_MS, type AlatePlace, inAir, NEIGHBOURS, neighbour, onGround } from './swarmWays';

/** What the garden knows of the flight (M6-02). */
export interface FlightSources {
  readonly info: () => FlightInfo | null;
  /** The simulated clock now, between two steps (ms): it stands while the game does. */
  readonly simMs: () => number;
}

const WING = { beat: 0.055, up: 0.35, swing: 0.95 } as const;
const NOWHERE = Number.NEGATIVE_INFINITY;
/** The picture's clock may be so far off the model's (ms). */
const DRIFT_MS = 4_000;
/** Those let go at once take off within so long (ms). */
const COMES_ONE_BY_ONE_MS = 2_500;

/**
 * The nuptial flight as the garden shows it (M6-02): the winged ants come out of the doorway,
 * walk about on the mound, and one after the other take off, as do those of the nests around.
 * How many of the colony's are where is the model's; the ways are the picture's own.
 */
export class SwarmView {
  readonly #crowd: AlateCrowd;
  readonly #door: { readonly x: number; readonly z: number };
  readonly #heightAt: (x: number, z: number) => number;
  /** When each took off (simulated ms); `NOWHERE`: it has not. */
  readonly #left = new Float64Array(FLIGHT_BALANCE.brood.most).fill(NOWHERE);
  readonly #at: AlatePlace = { x: 0, y: 0, z: 0, yaw: 0, pace: 0 };
  readonly #from: AlatePlace = { x: 0, y: 0, z: 0, yaw: 0, pace: 0 };
  #sources: FlightSources | null = null;
  #info: FlightInfo | null = null;
  #beganAt = NOWHERE;
  /** Still in sight after the model's flight is over. */
  #lastAt = NOWHERE;
  /** How many took off in the flight that is over. */
  #shown = 0;

  constructor(
    door: { readonly x: number; readonly z: number },
    heightAt: (x: number, z: number) => number,
    veil: GroundVeil | null,
  ) {
    this.#door = door;
    this.#heightAt = heightAt;
    this.#crowd = new AlateCrowd(FLIGHT_BALANCE.brood.most + NEIGHBOURS, veil);
  }

  get object(): AlateCrowd['object'] {
    return this.#crowd.object;
  }

  /** A few times a second: how many are on the ground and in the air. */
  sync(sources: FlightSources | null): void {
    this.#sources = sources;
    const info = sources?.info() ?? null;
    const now = sources?.simMs() ?? 0;
    if (!info?.swarm) {
      if (this.#info?.swarm && this.#beganAt !== NOWHERE) this.#take(this.#info, now, true);
      if (this.#lastAt !== NOWHERE && now - this.#lastAt > AIR_MS) this.#clear();
      return;
    }
    const { passedMs } = info.swarm;
    if (this.#beganAt === NOWHERE || passedMs < (this.#info?.swarm?.passedMs ?? 0)) this.#clear();
    // The model's minutes are the garden's: after a jump or a slow stretch the picture follows.
    const beganAt = now - passedMs;
    if (Math.abs(beganAt - this.#beganAt) > DRIFT_MS) this.#beganAt = beganAt;
    this.#info = info;
    this.#take(info, now, false);
  }

  /** Those the model has let go since take off now, in turn; `all`: it is over. */
  #take({ alates, swarm }: FlightInfo, now: number, all: boolean): void {
    if (!alates || !swarm) return;
    const count = Math.min(this.#left.length, alates.queens + alates.males);
    const gone = all ? count - Math.round(count * swarm.lost) : Math.round(count * swarm.away);
    for (let k = 0; k < gone; k++) {
      if (this.#left[k] === NOWHERE) this.#left[k] = now + copyHash(k, 7) * COMES_ONE_BY_ONE_MS;
    }
    if (!all) return;
    this.#lastAt = now + 2_000;
    this.#info = null;
    this.#shown = gone;
  }

  #clear(): void {
    this.#left.fill(NOWHERE);
    this.#beganAt = NOWHERE;
    this.#lastAt = NOWHERE;
    this.#info = null;
    this.#shown = 0;
  }

  /** Once per frame while the garden is in sight. */
  update(): void {
    const sources = this.#sources;
    this.#crowd.clear();
    if (sources && this.#beganAt !== NOWHERE) {
      this.#draw(sources.simMs());
      if (this.#info) this.#drawAround(sources.simMs());
    }
    this.#crowd.flush();
  }

  dispose(): void {
    this.#crowd.dispose();
  }

  #draw(now: number): void {
    const { alates, swarm } = this.#info ?? {};
    const all = alates ? Math.min(this.#left.length, alates.queens + alates.males) : this.#shown;
    // The caught are the last ones: they are gone from the ground.
    const there = swarm ? all - Math.round(all * swarm.lost) : all;
    const queens = alates ? alates.queens / (alates.queens + alates.males) : 0.4;
    for (let k = 0; k < there; k++) {
      // Queens and males mixed, as many of each as there are.
      const sex = Math.floor((k + 1) * queens) > Math.floor(k * queens) ? 'queen' : 'male';
      const left = this.#left[k] ?? NOWHERE;
      if (left !== NOWHERE && now >= left) {
        onGround(k, left - this.#beganAt, this.#at);
        this.#fly(k, sex, now - left);
      } else this.#walk(k, sex, now - this.#beganAt);
    }
  }

  /** Every nest of the forest flies on the same day: theirs go up all round. */
  #drawAround(now: number): void {
    for (let n = 0; n < NEIGHBOURS; n++) {
      const ms = neighbour(n, now - this.#beganAt, this.#at);
      if (ms >= 0) this.#fly(n, n % 2 === 0 ? 'queen' : 'male', ms);
    }
  }

  #walk(k: number, sex: 'queen' | 'male', ms: number): void {
    if (!onGround(k, ms, this.#at)) return;
    const { x, z, yaw, pace } = this.#at;
    const [gx, gz] = [this.#door.x + x, this.#door.z + z];
    this.#crowd.stand(sex, gx, this.#heightAt(gx, gz), gz, yaw, (ms / 90) * pace + k);
  }

  #fly(k: number, sex: 'queen' | 'male', ms: number): void {
    if (ms > AIR_MS) return;
    const from = this.#from;
    Object.assign(from, this.#at);
    from.y = this.#heightAt(this.#door.x + from.x, this.#door.z + from.z);
    inAir(k, ms, from, this.#at);
    const { x, y, z, yaw } = this.#at;
    const wings = WING.up + WING.swing * Math.sin(ms * WING.beat + k);
    this.#crowd.fly(sex, this.#door.x + x, y, this.#door.z + z, yaw, wings);
  }
}
