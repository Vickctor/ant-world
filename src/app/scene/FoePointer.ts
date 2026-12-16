import type { FoeController } from '@application/controllers/FoeController';
import type { SquadController } from '@application/controllers/SquadController';
import type { GameScene } from './GameScene';

/** The insects walk under a resting pointer too: it looks again this often (s). */
const LOOK_AGAIN_S = 0.2;

/** Tells which insect the selected squad is being pointed at, for its chances (ADR-0072). */
export class FoePointer {
  readonly #foes: FoeController | undefined;
  readonly #squads: SquadController;
  readonly #scene: () => Pick<GameScene, 'pickPrey'> | null;
  #over = false;
  #x = 0;
  #y = 0;
  #waitS = 0;

  constructor(
    foes: FoeController | undefined,
    squads: SquadController,
    scene: () => Pick<GameScene, 'pickPrey'> | null,
  ) {
    this.#foes = foes;
    this.#squads = squads;
    this.#scene = scene;
  }

  hover(ndcX: number, ndcY: number): void {
    this.#over = true;
    this.#x = ndcX;
    this.#y = ndcY;
    this.#look();
  }

  leave(): void {
    this.#over = false;
    this.#foes?.point(null);
  }

  frame(dtS: number): void {
    this.#waitS += dtS;
    if (this.#over && this.#waitS >= LOOK_AGAIN_S) this.#look();
  }

  #look(): void {
    this.#waitS = 0;
    const commanding = this.#squads.selected !== null;
    const id = commanding ? (this.#scene()?.pickPrey(this.#x, this.#y, true) ?? -1) : -1;
    this.#foes?.point(id < 0 ? null : id);
  }
}
