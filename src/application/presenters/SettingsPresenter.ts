import type { DifficultyId } from '@domain/difficulty/DifficultyPolicy';
import type { SettingsController } from '../controllers/SettingsController';
import type { CrewUnit, QualityTier, TextLevel, TextSize } from '../ports/SettingsStore';
import type { SimulationPort } from '../SimulationPort';
import { Presenter } from './Presenter';

export interface SettingsViewModel {
  /** Whether the ants follow the time of day; null where there is no garden. */
  readonly followDay: boolean | null;
  /** The quality chosen, and the one the 3D view runs with until the page is loaded again. */
  readonly quality: QualityTier;
  readonly applied: QualityTier;
  /** The game picks the quality for this machine (ADR-0150). */
  readonly automatic: boolean;
  /** What is set takes effect when the page is loaded again. */
  readonly needsReload: boolean;
  /** The machine is slow: the picture is simpler than chosen for now (MR-07). */
  readonly eased: boolean;
  /** Whether the journal offers decision notes (M2-06b). */
  readonly notes: boolean;
  /** How the work split is written (MS-01b). */
  readonly crewUnit: CrewUnit;
  /** The sound's volumes, 0 … 1, and the mute (M5-01). */
  readonly music: number;
  readonly effects: number;
  readonly muted: boolean;
  /** Fewer moving things (M5-02). */
  readonly calmMotion: boolean;
  /** The letters' size, the texts' level, and captions for the sounds (M11-03). */
  readonly textSize: TextSize;
  readonly textLevel: TextLevel;
  readonly captions: boolean;
  /** At most 60 frames a second, fewer in a pause (ADR-0120). */
  readonly sparing: boolean;
  /** About 30 frames a second (ADR-0154). */
  readonly halfRate: boolean;
  /** The colony's name (empty: it has none) and its mode, set for its whole life (M2-03). */
  readonly colonyName: string;
  readonly difficulty: DifficultyId;
}

/** The settings panel (M1-12). */
export class SettingsPresenter extends Presenter<SettingsViewModel> {
  readonly #port: SimulationPort;
  readonly #controller: SettingsController;

  constructor(port: SimulationPort, controller: SettingsController) {
    super(SettingsPresenter.#build(port, controller));
    this.#port = port;
    this.#controller = controller;
  }

  protected compute(): SettingsViewModel {
    return SettingsPresenter.#build(this.#port, this.#controller);
  }

  static #build(port: SimulationPort, controller: SettingsController): SettingsViewModel {
    const day = port.query({ type: 'Day' });
    const game = port.query({ type: 'Game' });
    return {
      followDay: day?.follow ?? null,
      quality: controller.quality,
      applied: controller.applied,
      automatic: controller.automatic,
      needsReload: controller.needsReload,
      eased: controller.eased,
      notes: controller.notesOn,
      crewUnit: controller.crewUnit,
      ...controller.volumes,
      calmMotion: controller.calmMotion,
      textSize: controller.textSize,
      textLevel: controller.textLevel,
      captions: controller.captions,
      sparing: controller.sparing,
      halfRate: controller.halfRate,
      colonyName: game.colonyName,
      difficulty: game.difficulty,
    };
  }
}
