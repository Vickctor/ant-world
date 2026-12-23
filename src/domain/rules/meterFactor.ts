/** A factor that is 1 from `fullAt` up and falls evenly to `floor` at an empty meter. */
export interface MeterFactor {
  readonly floor: number;
  readonly fullAt: number;
}

/** A meter (0 … 100) as a factor. */
export function meterFactor(level: number, factor: MeterFactor): number {
  return factor.floor + (1 - factor.floor) * Math.min(1, Math.max(0, level) / factor.fullAt);
}
