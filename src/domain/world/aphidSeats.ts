/** Spacing of the aphids' seats along the stalk, and how far their order is shuffled. */
const SEAT_STEP_MM = 2.3;
const SEAT_SHUFFLE_MM = 4;

/** The aphids' seats on a stalk, in the order the colony fills them (M1-07). */
export interface AphidSeatLayout {
  /** Along the way (mm), around the stalk (radians from the leaf's side), head up (1) or down. */
  readonly s: Float64Array;
  readonly angle: Float64Array;
  readonly headUp: Uint8Array;
}

/**
 * Lays the aphids' seats between `fromMm` and `toMm` along a plant's way (M1-07; apart from
 * `PlantStem` since M2-02b): rows up the stalk, four around between the ants' lanes; the colony
 * fills them from below the flower head downwards, a little unevenly.
 */
export function layAphidSeats(fromMm: number, toMm: number): AphidSeatLayout {
  const rows = Math.max(1, Math.floor((toMm - fromMm) / SEAT_STEP_MM));
  const seats: { s: number; angle: number; headUp: number; order: number }[] = [];
  for (let row = 0; row <= rows; row++) {
    for (let k = 0; k < 4; k++) {
      const id = row * 4 + k;
      const s = toMm - row * SEAT_STEP_MM + (unit(id, 1) - 0.5) * 0.8;
      seats.push({
        s: Math.max(fromMm, Math.min(toMm, s)),
        angle: (k * Math.PI) / 2 + (unit(id, 2) - 0.5) * 0.5,
        headUp: unit(id, 3) < 0.35 ? 1 : 0,
        order: row * SEAT_STEP_MM + unit(id, 4) * SEAT_SHUFFLE_MM,
      });
    }
  }
  seats.sort((a, b) => a.order - b.order);
  return {
    s: Float64Array.from(seats, (seat) => seat.s),
    angle: Float64Array.from(seats, (seat) => seat.angle),
    headUp: Uint8Array.from(seats, (seat) => seat.headUp),
  };
}

/** A stable pseudo-random number in [0, 1) from an integer and a salt. */
function unit(id: number, salt: number): number {
  let h = Math.imul(id ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(salt, 0xc2b2ae35);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  h = Math.imul(h, 0x297a2d39);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}
