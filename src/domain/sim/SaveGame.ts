import type { RngState } from '../core/Rng';
import type { SoilMaterialId } from '../soil/SoilMaterial';
import type { GamePhase } from '../time/GamePhase';
import type { GameConfig } from './GameConfig';
import type { SystemTiming } from './SystemScheduler';

/**
 * The schema version this build writes. Older saves are migrated up to it, newer ones are
 * refused (ADR-0018). Raising it needs a migration and a golden save of the old version
 * (`tests/golden-saves`).
 */
export const SAVE_SCHEMA_VERSION = 1;

/**
 * The whole model as plain data: what `serialize` writes and `hydrate` reads. Typed arrays
 * stay typed arrays, so IndexedDB stores them raw. The envelope (format, version, checksum)
 * belongs to the codec, not to the model.
 */
export interface SaveGame {
  readonly config: GameConfig;
  readonly time: SavedTime;
  /** Every random stream that has been used, by name. */
  readonly rng: Readonly<Record<string, RngState>>;
  /** When each system last ran, by system id. */
  readonly systems: Readonly<Record<string, SystemTiming>>;
  readonly world: SavedWorld;
}

export interface SavedTime {
  readonly tick: number;
  readonly simMs: number;
  readonly bioMs: number;
  /** The game's wall time at the last step; the absence is measured from here. */
  readonly wallMs: number;
  readonly phase: GamePhase;
  readonly bioScaleOverride: number | null;
}

export interface SavedWorld {
  /** The nest slice's soil; the measurement scene has one, the game from M1-01. */
  readonly nest: SavedVoxelGrid | null;
}

export interface SavedVoxelGrid {
  readonly sx: number;
  readonly sy: number;
  readonly sz: number;
  readonly voxelMm: number;
  readonly outside: SoilMaterialId;
  /** One material id per cell, x fastest. Material ids are part of the save format. */
  readonly materials: Uint8Array;
}
