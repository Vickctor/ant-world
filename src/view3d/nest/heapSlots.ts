import { copyHash } from '../assets/bakeCopies';
import type { FloorPile } from './Heap';

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

/** Numbers per slot: from the pile's middle along the floor, into the slice, and up (mm). */
export const SLOT_STRIDE = 3;
/** How far a piece lies from its even place: shares of its spacing and of a layer (±). */
const UNEVEN = { side: 0.3, up: 0.35 } as const;

/**
 * The places of a full pile's pieces, filled through layer by layer up to `highMm`, in the order
 * they are taken: the first n of them make a smaller mound of the same shape. So a growing heap
 * only gets pieces added, and none of those that lie there moves.
 */
export function heapSlots(pile: FloorPile, highMm: number): Float32Array {
  const { spreadX, spreadZ, spacing, layer } = pile;
  const perLayer = Math.max(1, (Math.PI * spreadX * spreadZ) / (spacing * spacing));
  const slots: { readonly at: readonly [number, number, number]; readonly from: number }[] = [];
  for (let level = 0; level * layer < highMm; level++) {
    const h = (level * layer) / highMm;
    const count = Math.max(1, Math.round(perLayer * (1 - h * h)));
    for (let k = 0; k < count; k++) {
      const r = Math.sqrt(((k + 0.5) / count) * (1 - h * h));
      // Every layer is turned a little, so its pieces lie over the gaps of the one below.
      const angle = k * GOLDEN_ANGLE + level;
      const off = (salt: number) => 2 * copyHash(slots.length, salt) - 1;
      slots.push({
        at: [
          r * spreadX * Math.cos(angle) + off(6) * UNEVEN.side * spacing,
          r * spreadZ * Math.sin(angle) + off(7) * UNEVEN.side * spacing,
          level === 0 ? 0 : (level + off(8) * UNEVEN.up) * layer,
        ],
        // The size (share of the full mound, a dome) at which the mound first reaches this place.
        from: Math.hypot(h, r),
      });
    }
  }
  slots.sort((a, b) => a.from - b.from);
  return Float32Array.from(slots.flatMap(({ at }) => at));
}
