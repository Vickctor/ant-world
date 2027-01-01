import type { AudioVolumes } from '../ports/AudioPort';
import type {
  CrewUnit,
  DeviceSettings,
  GuideProgress,
  QualityTier,
  SettingsStore,
  TextLevel,
  TextSize,
} from '../ports/SettingsStore';
import { DEFAULT_DEVICE_SETTINGS, QUALITY_TIERS } from '../ports/SettingsStore';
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
  /** The player asked for the machine to be measured again, at the next start. */
  #measureAgain = false;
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

  /** The letters' size, the texts' level and the sounds' captions (M11-03); on the device. */
  get textSize(): TextSize {
    return this.#settings.textSize;
  }

  get textLevel(): TextLevel {
    return this.#settings.textLevel;
  }

  get captions(): boolean {
    return this.#settings.captions;
  }

  setReading(change: Partial<Pick<DeviceSettings, 'textSize' | 'textLevel' | 'captions'>>): void {
    this.#settings = { ...this.#settings, ...change };
    this.#store?.save(this.#settings);
  }

  /** Whether things are told simply: the player's wish, or else the colony's kid mode. */
  get simpleWords(): boolean {
    const { textLevel } = this.#settings;
    if (textLevel !== 'auto') return textLevel === 'simple';
    return this.#port.query({ type: 'Game' }).difficulty === 'kid';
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

  /** Half the frames, evenly (ADR-0154); at once, kept on the device. */
  get halfRate(): boolean {
    return this.#settings.halfRate;
  }

  setHalfRate(halfRate: boolean): void {
    if (halfRate === this.#settings.halfRate) return;
    this.#settings = { ...this.#settings, halfRate };
    this.#store?.save(this.#settings);
  }

  /** A sign over every chamber, not only the picked one (ADR-0168); at once, kept on the device. */
  get chamberSigns(): boolean {
    return this.#settings.chamberSigns;
  }

  setChamberSigns(chamberSigns: boolean): void {
    if (chamberSigns === this.#settings.chamberSigns) return;
    this.#settings = { ...this.#settings, chamberSigns };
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

  /** The guided introduction's open note, and whether it was had (M11-01); on the device. */
  get guide(): GuideProgress | null {
    return this.#settings.guide;
  }

  get guideSeen(): boolean {
    return this.#settings.guideSeen;
  }

  setGuide(guide: GuideProgress | null, guideSeen: boolean): void {
    if (guide === this.#settings.guide && guideSeen === this.#settings.guideSeen) return;
    this.#settings = { ...this.#settings, guide, guideSeen };
    this.#store?.save(this.#settings);
  }

  setQuality(quality: QualityTier): void {
    this.#measureAgain = false;
    if (quality === this.#settings.quality && !this.automatic) return;
    this.#settings = { ...this.#settings, quality, qualityFrom: 'player' };
    this.#store?.save(this.#settings);
  }

  /** Whether the game picks the quality for this machine (ADR-0150). */
  get automatic(): boolean {
    return this.#settings.qualityFrom !== 'player';
  }

  /** Leaves the quality to the game again: the next start measures the machine. */
  setAutomatic(): void {
    if (this.automatic) return;
    this.#measureAgain = true;
    this.#settings = { ...this.#settings, qualityFrom: 'default' };
    this.#store?.save(this.#settings);
  }

  /** Whether what is set needs the page loaded again. */
  get needsReload(): boolean {
    return this.#measureAgain || this.quality !== this.applied;
  }

  /**
   * The simplest picture of this tier is still too slow here: unless the player chose the tier,
   * the next start draws a lower one.
   */
  tooSlow(): void {
    const lower = QUALITY_TIERS[QUALITY_TIERS.indexOf(this.applied) - 1];
    if (!lower || !this.automatic || this.needsReload) return;
    this.#settings = { ...this.#settings, quality: lower, qualityFrom: 'measured' };
    this.#store?.save(this.#settings);
  }

  /** Whether the ants' behaviour follows the time of day (the light always does). */
  setFollowDay(follow: boolean): void {
    this.#port.send({ type: 'SetFollowDay', follow });
  }
}
