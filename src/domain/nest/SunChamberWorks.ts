import { UPGRADE_BALANCE } from '@content/balance/upgrades';
import type { ColonyProjects } from '../projects/ColonyProjects';
import type { SimSystem, SystemContext } from '../sim/SimSystem';
import { ECONOMY_PERIOD_MS } from '../sim/timing';
import type { DigPlan } from './DigPlan';
import type { DigMarkData, NestDigging } from './NestDigging';
import { isSunBox, SUN_BOX, sunZoneOf } from './SunChamber';

const { way } = UPGRADE_BALANCE.upgrades.sunChamber;
/** The last bit is the chamber becoming one of the nest's. */
const NEARLY = 0.99;

/**
 * The sun chamber's digging (M3-02b, ADR-0057): once the colony begins that upgrade, its place
 * is marked after the player's own marks, and the diggers dig it like any other. The upgrade's
 * progress is the soil they have carried out, the way there included; the dug chamber
 * finishes it. While the colony is away the diggers dig it as well (M3-03, ADR-0076).
 */
export class SunChamberWorks implements SimSystem {
  readonly id = 'sunChamber';
  readonly periodMs = ECONOMY_PERIOD_MS;
  readonly #plan: DigPlan;

  constructor(plan: DigPlan) {
    this.#plan = plan;
  }

  update(context: SystemContext): void {
    const { colony, digging, zones } = context.state;
    if (!colony || !digging || !zones) return;
    const projects = colony.projects;
    if (projects.building !== 'sunChamber') return;
    if (sunZoneOf(zones.list) >= 0) {
      if (projects.advance(1)) {
        context.events.emit({ type: 'UpgradeDone', upgrade: 'sunChamber' });
      }
      return;
    }
    this.#follow(projects, markIn(digging));
  }

  #follow(projects: ColonyProjects, mark: DigMarkData): void {
    const dug = Math.min(NEARLY, this.#dugShare(mark));
    const more = dug - projects.progressOf('sunChamber');
    if (more > 0) projects.advance(more);
  }

  /** The share of the soil carried out, of the chamber and the way to it. */
  #dugShare(mark: DigMarkData): number {
    const { left, total, gap } = this.#plan.standing(mark);
    const wayLeft = Math.min(1, Math.max(0, gap - 1) / (way.gapVoxels - 1)) * way.voxels;
    return 1 - (left + wayLeft) / (total + way.voxels);
  }
}

/** The sun chamber's mark; made when there is none. */
function markIn(digging: NestDigging): DigMarkData {
  for (const mark of digging.marks) if (isSunBox(mark)) return mark;
  return digging.add(SUN_BOX.x0, SUN_BOX.y0, SUN_BOX.x1, SUN_BOX.y1, 'brood');
}
