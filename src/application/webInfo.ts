import type { Simulation } from '@domain/sim/Simulation';

/** The web across the ants' way (M7-06). */
export interface WebInfo {
  readonly id: number;
  /** Its middle and its reach (mm). */
  readonly x: number;
  readonly z: number;
  readonly radiusMm: number;
  /** How much of it the ants have torn down, 0 … 1. */
  readonly torn: number;
  readonly caught: number;
  /** An avoid mark leads the ants round it. */
  readonly avoided: boolean;
}

export function webInfo({ webs, marks }: Simulation): WebInfo | null {
  const web = webs?.web;
  if (!web) return null;
  const { id, x, z, radiusMm, torn, caught } = web;
  return { id, x, z, radiusMm, torn, caught, avoided: marks?.covers('avoid', x, z) ?? false };
}
