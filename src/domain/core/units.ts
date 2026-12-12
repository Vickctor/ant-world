/**
 * Branded number types for time and physical quantities.
 *
 * They are plain numbers at runtime, but the compiler refuses to mix them up:
 * a `SimMs` (motion time) cannot be passed where a `BioMs` (biological time) is expected.
 * See docs/ARCHITECTURE.md ("Alaptípusok") and ADR-0002.
 */

declare const unitBrand: unique symbol;

export type Brand<T, Unit extends string> = T & { readonly [unitBrand]: Unit };

/** Simulation (motion) time in milliseconds; 1:1 with real time while playing live. */
export type SimMs = Brand<number, 'SimMs'>;
/** Biological time in milliseconds; scaled by the time policy's `bioScale`. */
export type BioMs = Brand<number, 'BioMs'>;
/** Wall-clock time: milliseconds since the Unix epoch. */
export type EpochMs = Brand<number, 'EpochMs'>;
/** Mass in milligrams. */
export type Mg = Brand<number, 'Mg'>;
/** Length in millimetres. */
export type Mm = Brand<number, 'Mm'>;

export const simMs = (value: number): SimMs => value as SimMs;
export const bioMs = (value: number): BioMs => value as BioMs;
export const epochMs = (value: number): EpochMs => value as EpochMs;
export const mg = (value: number): Mg => value as Mg;
export const mm = (value: number): Mm => value as Mm;

export const MS_PER_SECOND = 1_000;
export const MS_PER_MINUTE = 60 * MS_PER_SECOND;
export const MS_PER_HOUR = 60 * MS_PER_MINUTE;
export const MS_PER_DAY = 24 * MS_PER_HOUR;
