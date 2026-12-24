import { ruleSlots } from '@domain/colonyRules/colonyRuleCommandHandlers';
import { helpOf } from '@domain/labor/helpOf';
import type { SavedShift } from '@domain/notes/TemporaryDirectives';
import type { Simulation } from '@domain/sim/Simulation';
import type { DirectivesInfo, MarksInfo } from '../gardenInfo';

/** The player's split and marks as plain data, kept while nothing they are made of changes. */
export class DirectivesAnswers {
  readonly #simulation: Simulation;
  #directives: DirectivesInfo | null = null;
  /** The shift `#directives` was made with (M2-06b). */
  #shift: SavedShift | null = null;
  #workers = -1;
  #ruleVersion: number | undefined;
  #marks: MarksInfo | null = null;

  constructor(simulation: Simulation) {
    this.#simulation = simulation;
  }

  directives(): DirectivesInfo | null {
    const shares = this.#simulation.shares;
    if (!shares) return null;
    const shift = this.#simulation.temporary?.shift ?? null;
    const help = helpOf(this.#simulation.chronicle.gauges);
    const workers = this.#simulation.colony?.population.countBy('worker') ?? 0;
    const old = this.#directives;
    const rules = this.#simulation.temporary?.rules;
    const ruleSlotCount = ruleSlots(this.#simulation);
    const inSquads = this.#simulation.squads?.size ?? 0;
    const ration = this.#simulation.colony?.rationing.level ?? 'full';
    const quarantine = this.#simulation.colony?.quarantine ?? false;
    const same =
      old?.version === shares.version &&
      old.inSquads === inSquads &&
      this.#workers === workers &&
      old.ration === ration &&
      old.quarantine === quarantine &&
      this.#ruleVersion === rules?.version &&
      old.ruleSlots === ruleSlotCount;
    if (!same || this.#shift !== shift || old.help !== help) {
      this.#directives = {
        version: shares.version,
        shares: shares.crewOf(workers),
        inSquads,
        shift,
        help,
        ration,
        quarantine,
        rules: rules?.list ?? [],
        ruleSlots: ruleSlotCount,
      };
      this.#ruleVersion = rules?.version;
      this.#workers = workers;
      this.#shift = shift;
    }
    return this.#directives;
  }

  marks(): MarksInfo | null {
    const marks = this.#simulation.marks;
    if (!marks) return null;
    if (this.#marks?.version !== marks.version) {
      this.#marks = {
        version: marks.version,
        marks: marks.marks.map((mark) => ({ ...mark })),
      };
    }
    return this.#marks;
  }
}
