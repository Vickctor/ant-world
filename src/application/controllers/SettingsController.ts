import type { AudioVolumes } from '../ports/AudioPort';
import type { CrewUnit, DeviceSettings, QualityTier, SettingsStore } from '../ports/SettingsStore';
import { DEFAULT_DEVICE_SETTINGS } from '../ports/SettingsStore';
import type { SimulationPort } from '../SimulationPort';

/**
 * The settings panel's actions (M1-12): the colony's setting goes to the simulation as a
 * command (it is saved with the game); the device's quality goes to its store and takes effect
 * when the page is loaded again.
 */
export class SettingsController {
  readonly #port: SimulationPort;
  readonly #store: SettingsStore | null;
  /** The quality the 3D view was built with. */
  readonly applied: QualityTier;
  #eased = false;
  #settings: DeviceSettings;

  constructor(port: SimulationPort, store: SettingsStore | null) {
    this.#port = port;
    this.#store = store;
    this.#settings = store?.load() ?? DEFAULT_DEVICE_SETTINGS;
    this.applied = this.#settings.quality;
  }

  /** The quality chosen: the applied one, or one that waits for a reload. */
  get quality(): QualityTier {
    return this.#settings.quality;
  }

  /** Whether the machine is slow, so the picture is drawn simpler than chosen (MR-07). */
  get eased(): boolean {
    return this.#eased;
  }

  setEased(eased: boolean): void {
    this.#eased = eased;
  }

  /** Whether the journal offers decision notes (M2-06b); at once, kept on the device. */
  get notesOn(): boolean {
    return this.#settings.notes;
  }

  setNotes(on: boolean): void {
    if (on === this.#settings.notes) return;
    this.#settings = { ...this.#settings, notes: on };
    this.#store?.save(this.#settings);
  }

  /** How the colony's page writes the work split (MS-01b); at once, kept on the device. */
  get crewUnit(): CrewUnit {
    return this.#settings.crewUnit;
  }

  setCrewUnit(crewUnit: CrewUnit): void {
    if (crewUnit === this.#settings.crewUnit) return;
    this.#settings = { ...this.#settings, crewUnit };
    this.#store?.save(this.#settings);
  }

  /** The sound's volumes and mute (M5-01); at once, kept on the device. */
  get volumes(): AudioVolumes {
    const { music, effects, muted } = this.#settings;
    return { music, effects, muted };
  }

  setVolume(kind: 'music' | 'effects', level: number): void {
    const clamped = Math.min(1, Math.max(0, level));
    if (clamped === this.#settings[kind]) return;
    this.#settings = { ...this.#settings, [kind]: clamped };
    this.#store?.save(this.#settings);
  }

  setMuted(muted: boolean): void {
    if (muted === this.#settings.muted) return;
    this.#settings = { ...this.#settings, muted };
    this.#store?.save(this.#settings);
  }

  /** Fewer moving things (M5-02); at once, kept on the device. */
  get calmMotion(): boolean {
    return this.#settings.calmMotion;
  }

  setCalmMotion(calmMotion: boolean): void {
    if (calmMotion === this.#settings.calmMotion) return;
    this.#settings = { ...this.#settings, calmMotion };
    this.#store?.save(this.#settings);
  }

  /** The picture spares the machine (ADR-0120); at once, kept on the device. */
  get sparing(): boolean {
    return this.#settings.sparing;
  }

  setSparing(sparing: boolean): void {
    if (sparing === this.#settings.sparing) return;
    this.#settings = { ...this.#settings, sparing };
    this.#store?.save(this.#settings);
  }

  /** Whether the player read that the garden is a forest now (M7-02c3); kept on the device. */
  get forestNewsRead(): boolean {
    return this.#settings.forestNewsRead;
  }

  readForestNews(): void {
    if (this.#settings.forestNewsRead) return;
    this.#settings = { ...this.#settings, forestNewsRead: true };
    this.#store?.save(this.#settings);
  }

  /** Whether the minimap is open (M7-02d); kept on the device. */
  get minimapOpen(): boolean {
    return this.#settings.minimapOpen;
  }

  setMinimapOpen(open: boolean): void {
    if (open === this.#settings.minimapOpen) return;
    this.#settings = { ...this.#settings, minimapOpen: open };
    this.#store?.save(this.#settings);
  }

  setQuality(quality: QualityTier): void {
    if (quality === this.#settings.quality) return;
    this.#settings = { ...this.#settings, quality };
    this.#store?.save(this.#settings);
  }

  /** Whether the ants' behaviour follows the time of day (the light always does). */
  setFollowDay(follow: boolean): void {
    this.#port.send({ type: 'SetFollowDay', follow });
  }
}
