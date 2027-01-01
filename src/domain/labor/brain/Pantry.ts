import type { StoreRoom } from '../../colony/StoreRoom';
import type { Stores } from '../../colony/Stores';
import type { StoredFood } from '../../world/Zone';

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

  /**
   * Its cells, for a load of `food` (null: of neither, as waste); null when every chamber is
   * full, or its floor cannot be walked to yet.
   */
  floor(food: StoredFood | null): readonly number[] | null {
    const cells = this.#floors[this.#room.filling(this.#stores, food)];
    return cells && cells.length > 0 ? cells : null;
  }
}
