import type { MoistureRules } from '@domain/climate/MoistureRules';
import { broodDryingFactor } from '@domain/projects/upgradeEffects';
import type { Simulation } from '@domain/sim/Simulation';
import type { MoistureInfo } from './MoistureInfo';

/** The moisture's rules, for the chambers' soil and the fields' layout (M1-09). */
export interface MoistureParts {
  readonly rules: MoistureRules;
  readonly surfaceCellMm: number;
  readonly nestCellVoxels: number;
}

/** The soil's moisture as plain data: the fields, the young's chambers, any zone (M1-09, M2-02). */
export class MoistureAnswers {
  readonly #simulation: Simulation;
  readonly #parts: MoistureParts | null;
  #info: MoistureInfo | null = null;

  constructor(simulation: Simulation, parts: MoistureParts | null) {
    this.#simulation = simulation;
    this.#parts = parts;
  }

  /** The soil moisture the young feel (M2-02: their chambers'), or null without a garden. */
  brood(): number | null {
    const moisture = this.#simulation.moisture;
    const parts = this.#parts;
    const colony = this.#simulation.colony;
    if (!moisture || !parts) return null;
    return colony
      ? parts.rules.nursery(
          moisture,
          colony.brood,
          colony.queen?.chamber ?? 0,
          broodDryingFactor(colony.projects),
        )
      : parts.rules.chamber(moisture, 'brood');
  }

  /** A zone's soil moisture, or null without a garden. */
  readonly zone = (zone: number): number | null => {
    const moisture = this.#simulation.moisture;
    const parts = this.#parts;
    return moisture && parts ? parts.rules.zone(moisture, zone) : null;
  };

  /** The fields as copies, the same ones while the moisture's version stays. */
  info(): MoistureInfo | null {
    const moisture = this.#simulation.moisture;
    const parts = this.#parts;
    if (!moisture || !parts) return null;
    if (this.#info?.version !== moisture.version) {
      this.#info = {
        version: moisture.version,
        surface: Float32Array.from(moisture.surface.values),
        surfaceCols: moisture.surface.cols,
        surfaceRows: moisture.surface.rows,
        surfaceCellMm: parts.surfaceCellMm,
        nest: Float32Array.from(moisture.nest.values),
        nestCols: moisture.nest.cols,
        nestRows: moisture.nest.rows,
        nestCellVoxels: parts.nestCellVoxels,
        snowMm: moisture.snowMm,
        brood: this.brood() ?? parts.rules.chamber(moisture, 'brood'),
        store: parts.rules.chamber(moisture, 'store'),
      };
    }
    return this.#info;
  }
}
