/** What the player's machine is, for a report of a problem (ADR-0156). Nothing personal is in it. */
export interface MachineInfo {
  /** The browser's own description of itself. */
  readonly browser: string;
  /** The graphics card as the browser names it; null where it does not tell. */
  readonly graphics: string | null;
  /** The processor does the drawing. */
  readonly software: boolean;
  readonly cores: number | null;
  readonly memoryGb: number | null;
  readonly widthPx: number;
  readonly heightPx: number;
  readonly pixelRatio: number;
  /** The last errors of this visit, the oldest first. */
  readonly errors: readonly string[];
}

export interface Machine {
  read(): MachineInfo;
}
