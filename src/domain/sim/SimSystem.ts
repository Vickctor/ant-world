import type { EventSink } from '../core/DomainEvent';
import type { BioMs, EpochMs, SimMs } from '../core/units';
import type { SimState } from './SimState';

/**
 * What a system receives when it runs. The scheduler reuses one object for every call
 * (no allocation per tick), so a system must not keep a reference to it.
 */
export interface SystemContext {
  readonly state: SimState;
  readonly events: EventSink;
  readonly tick: number;
  readonly simMs: SimMs;
  readonly bioMs: BioMs;
  readonly wallMs: EpochMs;
  /** Motion time since this system last ran. */
  readonly dtSim: SimMs;
  /** Biological time since this system last ran; correct even if `bioScale` changed in between. */
  readonly dtBio: BioMs;
}

/** A periodic part of the simulation: NPC ants (100 ms), economy (1 s), later the player (20 ms). */
export interface SimSystem {
  readonly id: string;
  /** How often the system runs, in simulated milliseconds: a positive multiple of the base step. */
  readonly periodMs: number;
  update(context: SystemContext): void;
}
