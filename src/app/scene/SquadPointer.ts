import type { SelectionController } from '@application/controllers/SelectionController';
import type { SquadController } from '@application/controllers/SquadController';
import { squadKind } from '@view3d/garden/MarkerView';
import type { GameScene } from './GameScene';

/** What the scene tells about a point of it. */
export type SquadScene = Pick<
  GameScene,
  'pick' | 'pickFlag' | 'pickPrey' | 'pickGround' | 'aimMark'
>;

type SquadCursor = 'pointer' | 'crosshair' | 'not-allowed';

/**
 * Clicks on the scene for the player's squads (MS-05b, ADR-0064). A squad's flag or one of its
 * ants takes command of it; the next clicks on the garden are its target, until the selection
 * is let go. One of its own ants clicked again opens that ant's card. With none selected, a
 * piece of food plans a new squad; an insect opens its card, where a hunt can be planned (MS-09).
 */
export class SquadPointer {
  readonly #squads: SquadController;
  readonly #selection: SelectionController;

  constructor(squads: SquadController, selection: SelectionController) {
    this.#squads = squads;
    this.#selection = selection;
  }

  /** Handles the click at (ndcX, ndcY); false when it is not for the squads. */
  tap(scene: SquadScene, ndcX: number, ndcY: number): boolean {
    const squads = this.#squads;
    const insect = scene.pickPrey(ndcX, ndcY);
    if (squads.armed) return this.#plan(scene, ndcX, ndcY, insect);
    // The selected squad hunts the insect clicked (MS-09), also with ants all over it.
    if (insect >= 0 && squads.sendToPrey(insect)) return true;
    const ant = scene.pick(ndcX, ndcY);
    const antSquad = ant < 0 ? null : squads.squadOf(ant);
    const slot = antSquad ?? scene.pickFlag(ndcX, ndcY);
    if (slot !== null && slot !== squads.selected) {
      this.#command(slot, antSquad === null ? null : ant);
      return true;
    }
    // Its own ant again: the ant's card, as with any other.
    if (antSquad !== null) {
      squads.select(null);
      return false;
    }
    // Near an insect is meant for it: it is small, and walks (ADR-0072).
    if (squads.selected !== null && squads.sendToPrey(scene.pickPrey(ndcX, ndcY, true)))
      return true;
    // An insect opens its own card (MS-08), even beside a piece of food.
    return this.#aim(scene, ndcX, ndcY, ant >= 0 || insect >= 0);
  }

  /** The armed tool's click: the new squad's insect, food or place. */
  #plan(scene: SquadScene, ndcX: number, ndcY: number, insect: number): boolean {
    if (insect >= 0 && this.#squads.aimAtPrey(insect)) return true;
    const point = scene.pickGround(ndcX, ndcY);
    if (point) this.#squads.aimAt(point[0] ?? 0, point[1] ?? 0);
    return true;
  }

  /** A click on the garden: the selected squad's target, or food for a new one (not `onCreature`). */
  #aim(scene: SquadScene, ndcX: number, ndcY: number, onCreature: boolean): boolean {
    const point = scene.pickGround(ndcX, ndcY);
    if (point === null) return false;
    const [x = 0, z = 0] = point;
    return this.#squads.sendTo(x, z) || (!onCreature && this.#squads.aimAtFood(x, z));
  }

  /** The tool's ring under the pointer, and whether one is up; its colour says whose. */
  hover(scene: SquadScene, ndcX: number, ndcY: number): SquadCursor | null {
    const { armed, selected, radiusMm } = this.#squads;
    if (!armed && selected === null) return null;
    if (!armed && this.#over(scene, ndcX, ndcY)) {
      scene.aimMark(null);
      return null;
    }
    // An insect to hunt: its own sign says so, not the ring.
    if (!armed && scene.pickPrey(ndcX, ndcY, true) >= 0) {
      scene.aimMark(null);
      return 'pointer';
    }
    scene.aimMark(selected === null ? 'plan' : squadKind(selected), ndcX, ndcY, radiusMm);
    if (scene.pickGround(ndcX, ndcY)) return 'crosshair';
    return armed ? 'not-allowed' : null;
  }

  /** Whether a click at (ndcX, ndcY) would mean a squad's flag. */
  overFlag(scene: SquadScene, ndcX: number, ndcY: number): boolean {
    return scene.pickFlag(ndcX, ndcY) !== null;
  }

  /** Whether the pointer is on a flag or on an ant of a squad. */
  #over(scene: SquadScene, ndcX: number, ndcY: number): boolean {
    if (this.overFlag(scene, ndcX, ndcY)) return true;
    const ant = scene.pick(ndcX, ndcY);
    return ant >= 0 && this.#squads.squadOf(ant) !== null;
  }

  /** Takes command of squad `slot`, picked by its flag or by its `ant`. */
  #command(slot: number, ant: number | null): void {
    this.#selection.clear();
    if (ant !== null) this.#selection.look(ant);
    this.#squads.select(slot);
  }
}
