import type { ViewModelSource } from '../presenters/ViewModelSource';

/** What the published game says of itself (`version.json`, M11-02). */
export interface Release {
  /** The version and the commit it was built from, as `BUILD`. */
  readonly build: string;
  /** The schema of the saves it writes. */
  readonly saveSchema: number;
}

export interface UpdateViewModel {
  /** Another version is out than the one running; not while the player put the news away. */
  readonly ready: boolean;
  /**
   * It writes saves this version cannot read: a colony played on with it, on another device too,
   * opens here only after the update.
   */
  readonly newSaves: boolean;
}

/** The news that a newer version of the game is out. */
export interface Updates extends ViewModelSource<UpdateViewModel> {
  /** Puts the news away until yet another version comes. */
  dismiss(): void;
}

/**
 * Putting the game on the device (M11-02): `offer` where the browser can do it at a click,
 * `byHand` where only its own menu can (Safari), `none` once installed or where it cannot be.
 */
export interface InstallViewModel {
  readonly way: 'offer' | 'byHand' | 'none';
}

export interface Installer extends ViewModelSource<InstallViewModel> {
  install(): Promise<void>;
}
