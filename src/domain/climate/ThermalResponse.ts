/**
 * How warmth speeds the colony's biology (docs/ARCHITECTURE.md "Évszak, időjárás és a véletlen
 * világ"): a development or laying rate relative to the one at the reference temperature.
 * Nothing below `minC`; rising evenly to the optimum; falling evenly to nothing at `maxC`.
 */
export interface ThermalCurve {
  readonly minC: number;
  /** The rate is 1 here: the stage durations are measured at this temperature. */
  readonly referenceC: number;
  readonly optimumC: number;
  readonly maxC: number;
}

/** The rate at `tempC`, relative to the reference (1); 0 outside `minC` … `maxC`. */
export function thermalRate(tempC: number, curve: ThermalCurve): number {
  const { minC, referenceC, optimumC, maxC } = curve;
  if (!(tempC > minC) || !(tempC < maxC)) return 0;
  const span = referenceC - minC;
  if (tempC <= optimumC) return (tempC - minC) / span;
  return (((optimumC - minC) / span) * (maxC - tempC)) / (maxC - optimumC);
}
