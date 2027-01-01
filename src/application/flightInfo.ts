import type { FlightDay } from '@domain/flight/flightDay';
import type { FlightNeeds } from '@domain/flight/flightNeeds';
import type { FlightResult } from '@domain/flight/NuptialFlight';

/** The winged ants in the nest: how many, and how far from their wings (0 … 1). */
export interface AlatesInfo {
  readonly queens: number;
  readonly males: number;
  readonly grown: number;
}

/** The flight under way: how long it has gone, and the shares on the ground, away and caught. */
export interface SwarmInfo {
  readonly passedMs: number;
  readonly wholeMs: number;
  readonly ground: number;
  readonly away: number;
  readonly lost: number;
  /** How well they are guarded now (0 … 1). */
  readonly guarded: number;
}

/** The nuptial flight (M6), for the queen's panel, its page and the garden. */
export interface FlightInfo {
  readonly wanted: boolean;
  readonly needs: FlightNeeds;
  /** The garden's day lets raising begin now; the colony has flown this year. */
  readonly rearingTime: boolean;
  readonly flownThisYear: boolean;
  readonly alates: AlatesInfo | null;
  readonly swarm: SwarmInfo | null;
  readonly day: FlightDay;
  /** The colony's years that went by without a flight, oldest first: hard ones. */
  readonly hardYears: readonly number[];
  /** How many ants guard them fully. */
  readonly guardSize: number;
  /** By the way out, where a squad guards them best (mm). */
  readonly post: { readonly x: number; readonly z: number };
  /** Oldest first. */
  readonly results: readonly FlightResult[];
  /** The latest one's page has not been read. */
  readonly unseen: boolean;
}
