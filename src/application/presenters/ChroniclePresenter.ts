import {
  CHRONICLE_CATEGORIES,
  type ChronicleCategory,
  type ChronicleEntry,
} from '@domain/journal/ChronicleEntry';
import type { ChronicleInfo } from '../queries/chronicleAnswers';
import type { SimulationPort } from '../SimulationPort';
import { Presenter } from './Presenter';

/** One line of the chronicle page, with a key for the list. */
export interface ChronicleLine extends ChronicleEntry {
  readonly key: number;
}

/** One garden day of the chronicle page. */
export interface ChronicleDay {
  readonly day: number;
  /** The garden's time of its first line, for its date. */
  readonly worldMs: number;
  /** In the order they happened. */
  readonly lines: readonly ChronicleLine[];
  /** Lines that gave way to more important ones ("és még 3 esemény"). */
  readonly hidden: number;
}

export interface ChronicleViewModel {
  /** Newest day first. */
  readonly days: readonly ChronicleDay[];
}

const NONE: ChronicleViewModel = { days: [] };

/** The page's filters: everything, then each category. */
export const CHRONICLE_FILTERS: readonly (ChronicleCategory | 'all')[] = [
  'all',
  ...CHRONICLE_CATEGORIES,
];

/**
 * The field journal's chronicle page (M2-07c, ADR-0043): the colony's story, grouped by
 * garden day, newest first. The page filters it by category itself.
 */
export class ChroniclePresenter extends Presenter<ChronicleViewModel> {
  readonly #port: SimulationPort;
  #info: ChronicleInfo | null = null;

  constructor(port: SimulationPort) {
    super(NONE);
    this.#port = port;
  }

  protected compute(previous: ChronicleViewModel): ChronicleViewModel {
    const info = this.#port.query({ type: 'Chronicle' });
    if (info === this.#info) return previous;
    this.#info = info;
    return { days: chronicleDays(info) };
  }
}

/** The chronicle's lines grouped by garden day, newest day first. */
export function chronicleDays(info: ChronicleInfo): ChronicleDay[] {
  const hidden = new Map<number, number>();
  for (const day of info.hidden) hidden.set(day.day, day.count);
  const days: ChronicleDay[] = [];
  let current: { day: number; worldMs: number; lines: ChronicleLine[] } | null = null;
  info.entries.forEach((entry, key) => {
    if (current?.day !== entry.day) {
      current = { day: entry.day, worldMs: entry.worldMs, lines: [] };
      days.push({ ...current, hidden: 0 });
    }
    current.lines.push({ ...entry, key });
  });
  return days.map((day) => ({ ...day, hidden: hidden.get(day.day) ?? 0 })).reverse();
}
