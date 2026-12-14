import type { SettingsController } from '../controllers/SettingsController';
import type { QualityTier } from '../ports/SettingsStore';
import type { SimulationPort } from '../SimulationPort';
import { Presenter } from './Presenter';

export interface SettingsViewModel {
  /** Whether the ants follow the time of day; null where there is no garden. */
  readonly followDay: boolean | null;
  /** The quality chosen, and the one the 3D view runs with until the page is loaded again. */
  readonly quality: QualityTier;
  readonly applied: QualityTier;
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
    return {
      followDay: day?.follow ?? null,
      quality: controller.quality,
      applied: controller.applied,
    };
  }
}
