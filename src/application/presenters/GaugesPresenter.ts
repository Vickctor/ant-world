import { GAUGE_BALANCE } from '@content/balance/gauges';
import type { NeedKind } from '@domain/colony/needKinds';
import { MS_PER_HOUR } from '@domain/core/units';
import type { ShareKind } from '@domain/labor/WorkKind';
import type { GaugeInfo, GaugeLevel } from '../queries/gaugeAnswers';
import type { SimulationPort } from '../SimulationPort';
import {
  adviceFor,
  type CauseFacts,
  CERTAIN_CAUSES,
  causeMask,
  causesOf,
  type GaugeAdvice,
  type GaugeCause,
} from './gaugeCauses';
import { Presenter } from './Presenter';
import type { Words } from './Words';

export type { GaugeAdvice, GaugeCause, GaugeLevel };

/** One gauge explained (M2-07e, ADR-0045): its level, since when, why, and what to do. */
export interface GaugeNote {
  readonly kind: NeedKind;
  readonly level: GaugeLevel;
  /** The garden's time the level began. */
  readonly since: number;
  /** It began before today's last 20 hours: the bubble gives its date, not its hour. */
  readonly longAgo: boolean;
  /** A new, worse level the player has not opened yet. */
  readonly dot: boolean;
  /** The causes that hold now; `certain` where the model itself makes them. */
  readonly causes: readonly { readonly cause: GaugeCause; readonly certain: boolean }[];
  /** What the player can do about it; a fine gauge has it too (MS-01d). */
  readonly advice: readonly GaugeAdvice[];
}

/** The newest worse level not yet opened, for the colony card's news. */
export interface GaugeNews {
  readonly kind: NeedKind;
  readonly level: GaugeLevel;
}

export interface GaugesViewModel {
  /** Sugar, protein, water, humidity and cleanliness; empty before the gauges were read. */
  readonly notes: readonly GaugeNote[];
  readonly news: GaugeNews | null;
  /** Which texts tell what a lack brings: kid mode's own (nobody dies there), simple ones, or all. */
  readonly risks: 'risks' | 'risksSimple' | 'risksKid';
}

const NONE: GaugesViewModel = { notes: [], news: null, risks: 'risks' };
const NOT_FULL = { sugar: false, protein: false } as const;
const LONG_AGO_MS = 20 * MS_PER_HOUR;

/**
 * The colony card's gauges explained (M2-07e, ADR-0045). A worse level gets a dot and a news
 * line once; opening its bubble, or a new level, puts them out.
 */
export class GaugesPresenter extends Presenter<GaugesViewModel> {
  readonly #port: SimulationPort;
  readonly #words: Words;
  /** Per gauge, the level's beginning the player has opened. */
  readonly #opened = new Map<NeedKind, number>();
  #key = '';

  constructor(port: SimulationPort, words: Words) {
    super(NONE);
    this.#port = port;
    this.#words = words;
  }

  /** The player opened gauge `kind`'s bubble: its dot and news go out. */
  open(kind: NeedKind): void {
    const gauge = this.#port.query({ type: 'Gauges' })?.gauges.find((g) => g.kind === kind);
    if (gauge) this.#opened.set(kind, gauge.since);
    this.refresh();
  }

  protected compute(previous: GaugesViewModel): GaugesViewModel {
    const port = this.#port;
    const info = port.query({ type: 'Gauges' });
    if (!info) return NONE;
    const facts = this.#facts();
    const now = port.query({ type: 'Time' }).worldMs;
    const risks = this.#risks();
    const masks = info.gauges.map((g) => causeMask(g.kind, facts, GAUGE_BALANCE.causes));
    const dots = info.gauges.map((g) => this.#dot(g));
    const ago = info.gauges.map((g) => now - g.since > LONG_AGO_MS);
    const key = `${info.version}|${masks.join()}|${dots.join()}|${ago.join()}|${risks}|${facts.dryNow}`;
    if (key === this.#key) return previous;
    this.#key = key;
    const notes = info.gauges.map((g, k) => {
      const mask = masks[k] ?? 0;
      const advice = adviceFor(g.kind, mask, facts.dryNow, g.level === 'urgent');
      return note(g, mask, advice, dots[k] ?? false, ago[k]);
    });
    return { notes, news: newsOf(notes), risks };
  }

  #risks(): GaugesViewModel['risks'] {
    if (this.#port.query({ type: 'Game' }).difficulty === 'kid') return 'risksKid';
    return this.#words.simpleWords ? 'risksSimple' : 'risks';
  }

  #dot(gauge: GaugeInfo): boolean {
    return gauge.level !== 'fine' && gauge.worse && this.#opened.get(gauge.kind) !== gauge.since;
  }

  /** What the causes are read from. */
  #facts(): CauseFacts {
    const port = this.#port;
    const weather = port.query({ type: 'Weather' });
    const day = port.query({ type: 'Day' });
    const brood = port.query({ type: 'Brood' });
    const { series, today } = port.query({ type: 'Chronicle' });
    const last = series.at(-1) ?? null;
    const shares = outsideShares(port.query({ type: 'Directives' })?.shares ?? null);
    const kind = weather?.kind;
    return {
      full: port.query({ type: 'Chambers' })?.full ?? NOT_FULL,
      sheltering: weather?.sheltering ?? false,
      middayRest: day?.middayRest ?? false,
      nightness: day?.nightness ?? 0,
      foodsToday: today?.foods ?? 0,
      foodsYesterday: last ? last.foods : null,
      shares,
      workers: brood?.ants ?? 0,
      larvae: brood?.larvae ?? 0,
      rainLately: kind === 'rain' || (today?.rainMinutes ?? 0) > 0 || (last?.rainMinutes ?? 0) > 0,
      dryNow: kind === 'drought' || kind === 'heat',
    };
  }
}

function note(
  gauge: GaugeInfo,
  mask: number,
  advice: readonly GaugeAdvice[],
  dot: boolean,
  longAgo = false,
): GaugeNote {
  const causes = gauge.level === 'fine' ? [] : causesOf(mask);
  return {
    kind: gauge.kind,
    level: gauge.level,
    since: gauge.since,
    longAgo,
    dot,
    causes: causes.map((cause) => ({ cause, certain: CERTAIN_CAUSES.has(cause) })),
    advice,
  };
}

/** The newest gauge with a dot. */
function newsOf(notes: readonly GaugeNote[]): GaugeNews | null {
  let newest: GaugeNote | null = null;
  for (const n of notes) if (n.dot && (!newest || n.since > newest.since)) newest = n;
  return newest ? { kind: newest.kind, level: newest.level } : null;
}

/**
 * The works' shares of those who go out, in percent (M2-07f): the player splits the whole
 * colony, and a cause such as few gatherers is about the workers outside.
 */
function outsideShares(shares: Readonly<Record<ShareKind, number>> | null): CauseFacts['shares'] {
  if (!shares) return { forage: 0, tend: 0, clean: 0 };
  const outside = shares.forage + shares.tend + shares.clean + shares.scout;
  if (outside <= 0) return { forage: 0, tend: 0, clean: 0 };
  const of = (share: number) => (share * 100) / outside;
  return { forage: of(shares.forage), tend: of(shares.tend), clean: of(shares.clean) };
}
