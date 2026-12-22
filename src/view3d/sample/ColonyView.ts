import type { AntPart } from '../crowd/antParts';
import { ChitinMaterial } from '../gfx/realistic/ChitinMaterial';
import { Group, type Matrix4, Vector3 } from '../gfx/three';
import { AntPath, type PathPlace, pathPlace } from './AntPath';
import { AntPoser } from './AntPoser';
import { BroodHeaps } from './BroodHeaps';
import { Crowd } from './Crowd';
import { QUEEN, RESIDENTS, type Resident, WALKWAYS } from './colonyPlan';
import { dropOnto, groundNormal } from './stage';

const WORKER_SCALE = 0.95;
const QUEEN_SCALE = 1.75;
const SPEED_MM_S = 9;
const NEAR_MM = 52;
const NEAR_ANTS = 10;
const FAR_DETAIL = 0.38;

interface Walker {
  readonly path: AntPath;
  readonly start: number;
  readonly back: boolean;
  readonly speed: number;
  readonly phase: number;
}

/** The sample's ants and brood. Every body part is one instanced mesh for all the ants. */
export class ColonyView {
  readonly object = new Group();
  readonly shell = new ChitinMaterial({ down: 0.28, glow: 0.5 });
  readonly #near: Crowd;
  readonly #far: Crowd;
  #crowd: Crowd;
  readonly #poser = new AntPoser();
  readonly #walkers: Walker[] = [];
  readonly #residents: PathPlace[] = [];
  readonly #place = pathPlace();
  readonly #brood = new BroodHeaps();

  constructor() {
    for (const way of WALKWAYS) {
      const path = new AntPath(way.points, way.lane);
      for (let i = 0; i < way.ants; i++) {
        const phase = (i * 0.618 + way.lane) % 1;
        const start = ((i + 0.4 * Math.abs(phase)) / way.ants) * path.length;
        const speed = SPEED_MM_S * (0.9 + 0.12 * ((i * 0.37) % 1));
        this.#walkers.push({ path, start, back: way.back, speed, phase: Math.abs(phase) });
      }
    }
    for (const resident of [QUEEN, ...RESIDENTS]) this.#residents.push(settle(resident));
    const ants = this.#walkers.length + this.#residents.length;
    this.#near = new Crowd(this.shell, NEAR_ANTS, 1);
    this.#far = new Crowd(this.shell, ants, FAR_DETAIL);
    this.#crowd = this.#far;
    this.object.add(this.#near.object, this.#far.object, this.#brood.object);
  }

  get ants(): number {
    return this.#walkers.length + this.#residents.length;
  }

  /** The place of one walker, for the macro camera to follow. */
  walkerAt(index: number, timeS: number, out: PathPlace): PathPlace {
    const walker = this.#walkers[index];
    return walker ? locate(walker, timeS, out) : out;
  }

  /** Ants near the `eye` are drawn hair by hair, the others simply. */
  update(timeS: number, eye: Vector3): void {
    this.#near.begin();
    this.#far.begin();
    for (const walker of this.#walkers) {
      this.#poser.pose(
        {
          place: this.#pick(locate(walker, timeS, this.#place), eye),
          walked: walker.start + timeS * walker.speed,
          walking: true,
          time: timeS,
          phase: walker.phase,
          scale: WORKER_SCALE,
          queen: false,
        },
        this.#sink,
      );
    }
    this.#residents.forEach((place, i) => {
      const queen = i === 0;
      const scale = queen ? QUEEN_SCALE : WORKER_SCALE;
      const phase = (i * 0.618) % 1;
      this.#poser.pose(
        {
          place: this.#pick(place, eye),
          walked: 0,
          walking: false,
          time: timeS,
          phase,
          scale,
          queen,
        },
        this.#sink,
      );
    });
    this.#near.end();
    this.#far.end();
  }

  /** Every object that casts light through itself follows the sun. */
  setSun(sunView: Vector3): void {
    this.shell.sunView.value.copy(sunView);
    this.#brood.material.sunView.value.copy(sunView);
  }

  dispose(): void {
    this.#near.dispose();
    this.#far.dispose();
    this.shell.dispose();
    this.#brood.dispose();
  }

  /** Chooses the crowd the next posed ant is drawn with. */
  #pick(place: PathPlace, eye: Vector3): PathPlace {
    const near = place.position.distanceToSquared(eye) < NEAR_MM * NEAR_MM;
    this.#crowd = near && this.#near.ants < NEAR_ANTS ? this.#near : this.#far;
    this.#crowd.ants++;
    return place;
  }

  readonly #sink = (part: AntPart, matrix: Matrix4): void => this.#crowd.add(part, matrix);
}

function locate(walker: Walker, timeS: number, out: PathPlace): PathPlace {
  const { path } = walker;
  const along = (walker.start + timeS * walker.speed) % path.length;
  return path.at(walker.back ? path.length - along : along, walker.back, out);
}

function settle(resident: Resident): PathPlace {
  const place = pathPlace();
  place.side = 'nest';
  place.position.set(resident.at[0], resident.at[1], 0);
  dropOnto('nest', place.position);
  groundNormal('nest', place.position, place.normal);
  // The hollow's wall, evened out: a body does not lean with every crumb.
  place.normal.lerp(new Vector3(0, 0, 1), 0.35).normalize();
  place.forward.set(Math.cos(resident.facing), Math.sin(resident.facing), 0);
  place.forward.addScaledVector(place.normal, -place.forward.dot(place.normal)).normalize();
  return place;
}
