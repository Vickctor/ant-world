import type { StoreRoom } from '../../colony/StoreRoom';
import type { Stores } from '../../colony/Stores';

/** Where the food goes (M3-02c): the floor of the nearest store chamber that has room. */
export class Pantry {
  readonly #room: StoreRoom;
  readonly #stores: Stores;
  readonly #floors: readonly (readonly number[] | null)[];

  /** `floors`: the store chambers' floor cells by Zone.id, the same array as they are dug. */
  constructor(room: StoreRoom, stores: Stores, floors: readonly (readonly number[] | null)[]) {
    this.#room = room;
    this.#stores = stores;
    this.#floors = floors;
  }

  /** Its cells; null when every chamber is full, or its floor cannot be walked to yet. */
  floor(): readonly number[] | null {
    const cells = this.#floors[this.#room.filling(this.#stores)];
    return cells && cells.length > 0 ? cells : null;
  }
}
