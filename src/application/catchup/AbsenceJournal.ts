import type { WeatherKind } from '@domain/climate/Weather';
import { DEPARTURE_CAUSES, type DepartureCause } from '@domain/colony/Departed';
import type { DomainEvent, DomainEventType } from '@domain/core/DomainEvent';
import type {
  AbsenceLedger,
  AbsenceRecord,
  FiredRule,
  QueenFate,
} from '@domain/journal/AbsenceRecord';
import type { WorkTally } from '@domain/labor/WorldOps';
import type { StampId } from '@domain/progress/Stamp';
import type { ChamberPurpose } from '@domain/world/Zone';
import type { SimulationPort } from '../SimulationPort';
import { ledgerNow, weatherHoursNow, weatherHoursSince } from './AbsenceLedgers';
import type { AwayJournal } from './AwayJournal';
import type { CatchUpPlan } from './CatchUpPlan';

/** When an absence is worth a summary (content/balance/journal.ts). */
export interface SummaryRules {
  readonly summaryAfterMs: number;
  readonly queenWeakenedBy: number;
}

export interface AbsenceJournalParts {
  readonly port: SimulationPort;
  /** What the colony's work has done so far; null where the ants do not work. */
  readonly tally: Readonly<WorkTally> | null;
  /** Keeps a summary in the model, until the next one (the save carries it). */
  readonly keep: (record: AbsenceRecord) => void;
  readonly rules: SummaryRules;
}

const NO_TALLY: Readonly<WorkTally> = {
  sugarMg: 0,
  proteinMg: 0,
  waterMg: 0,
  honeydewMg: 0,
  dumpedMg: 0,
  bodies: 0,
  soilMm3: 0,
};

/**
 * Writes what happened while the player was away (M2-06, ADR-0038): the long absence's events,
 * the work's tally and the colony before and after. An absence long enough, or one with
 * important news, leaves its summary in the model; a short quiet one leaves the last summary
 * as it was. It also counts the events by kind, for the debug panel.
 */
export class AbsenceJournal implements AwayJournal {
  readonly #parts: AbsenceJournalParts;
  readonly #counts = new Map<DomainEventType, number>();
  readonly #found = new Set<number>();
  readonly #used = new Set<number>();
  readonly #familiar: number[] = [];
  /** A new queen came out meanwhile (M10-08). */
  #raised = false;
  readonly #stamps: StampId[] = [];
  readonly #dug: (ChamberPurpose | null)[] = [];
  /** The rules that came on, each once, by condition and action. */
  readonly #rules = new Map<string, FiredRule>();
  #departed = noDepartures();
  #before: AbsenceLedger | null = null;
  #weather: Record<WeatherKind, number> | null = null;
  #tally: WorkTally = { ...NO_TALLY };
  #aphidsFound = 0;
  #hatched = 0;
  #ended = false;

  constructor(parts: AbsenceJournalParts) {
    this.#parts = parts;
  }

  /** How many events of `type` the last long absence had. */
  count(type: DomainEventType): number {
    return this.#counts.get(type) ?? 0;
  }

  open(_plan: CatchUpPlan): void {
    const { port, tally } = this.#parts;
    this.#counts.clear();
    this.#found.clear();
    this.#used.clear();
    this.#familiar.length = 0;
    this.#raised = false;
    this.#stamps.length = 0;
    this.#dug.length = 0;
    this.#rules.clear();
    this.#departed = noDepartures();
    this.#aphidsFound = 0;
    this.#hatched = 0;
    this.#ended = false;
    this.#before = ledgerNow(port);
    this.#weather = weatherHoursNow(port);
    this.#tally = { ...(tally ?? NO_TALLY) };
  }

  emit(event: DomainEvent): void {
    this.#counts.set(event.type, (this.#counts.get(event.type) ?? 0) + 1);
    switch (event.type) {
      case 'FoodFound':
        // Only what the colony knows of (MS-04): not the food nobody came upon.
        this.#found.add(event.id);
        this.#used.add(event.id);
        return;
      case 'FoodEaten':
        this.#used.add(event.id);
        return;
      case 'AphidsFound':
        this.#aphidsFound++;
        return;
      case 'QueenRaised':
        this.#raised = true;
        break;
      case 'AntHatched':
        this.#hatched++;
        return;
      case 'AntDeparted':
        this.#departed[event.cause]++;
        if (event.familiar) this.#familiar.push(event.antId);
        return;
      case 'ColonyEnded':
        this.#ended = true;
        return;
      case 'StampEarned':
        this.#stamps.push(event.id);
        return;
      case 'RuleFired':
        this.#rules.set(`${event.when}|${event.act}`, { when: event.when, act: event.act });
        return;
      case 'DigMarkDone':
        this.#dug.push(event.purpose);
        return;
      default:
        return;
    }
  }

  close(plan: CatchUpPlan): void {
    const before = this.#before;
    const weather = this.#weather;
    if (!before || !weather) return;
    this.#before = null;
    const record = this.#record(plan, before, weather);
    if (this.#worthKeeping(record)) this.#parts.keep(record);
  }

  #record(
    plan: CatchUpPlan,
    before: AbsenceLedger,
    weather: Record<WeatherKind, number>,
  ): AbsenceRecord {
    const { port } = this.#parts;
    const tally = this.#parts.tally ?? NO_TALLY;
    const then = this.#tally;
    const after = ledgerNow(port);
    return {
      fromWall: plan.fromWall,
      toWall: plan.toWall,
      restedMs: plan.liveFrom - plan.fromWall,
      weatherHours: weatherHoursSince(weather, weatherHoursNow(port)),
      foodAppeared: this.#found.size,
      foodUsed: this.#used.size,
      sugarMg: tally.sugarMg - then.sugarMg,
      proteinMg: tally.proteinMg - then.proteinMg,
      waterMg: tally.waterMg - then.waterMg,
      honeydewMg: tally.honeydewMg - then.honeydewMg,
      aphidsFound: this.#aphidsFound,
      hatched: this.#hatched,
      departed: { ...this.#departed },
      familiar: [...this.#familiar],
      stamps: [...this.#stamps],
      queen: this.#queenFate(before, after),
      ended: this.#ended,
      carriedOutMg: tally.dumpedMg - then.dumpedMg,
      bodiesCarried: tally.bodies - then.bodies,
      dug: [...this.#dug],
      soilMm3: tally.soilMm3 - then.soilMm3,
      rules: [...this.#rules.values()],
      before,
      after,
      seen: false,
    };
  }

  #queenFate(before: AbsenceLedger, after: AbsenceLedger): QueenFate {
    if (this.#raised && after.queenCondition !== null) return 'replaced';
    if (before.queenCondition === null) return 'well';
    if (after.queenCondition === null) return 'died';
    const drop = before.queenCondition - after.queenCondition;
    return drop >= this.#parts.rules.queenWeakenedBy ? 'weakened' : 'well';
  }

  /** Long enough, or with news the player should hear (the owner's choice, 2026-12-15). */
  #worthKeeping(record: AbsenceRecord): boolean {
    if (record.toWall - record.fromWall >= this.#parts.rules.summaryAfterMs) return true;
    return record.familiar.length > 0 || record.queen !== 'well' || record.ended;
  }
}

function noDepartures(): Record<DepartureCause, number> {
  const counts = {} as Record<DepartureCause, number>;
  for (const cause of DEPARTURE_CAUSES) counts[cause] = 0;
  return counts;
}
