import { UPGRADE_BALANCE } from '@content/balance/upgrades';
import { eased } from './antSkills';
import type { ColonyProjects } from './ColonyProjects';
import { atLevel, type UpgradeId } from './Upgrade';

/**
 * What the upgrade tree's levels do (M5-04, ADR-0094), each as the one number its rule reads:
 * a factor of 1, a gain or a cut of 0 while the upgrade is not made. The rules ask these, live
 * and away alike, so each effect has one place. The aphids' are in `world/aphidUpgrades.ts`.
 */
const U = UPGRADE_BALANCE.upgrades;

type Levels = Pick<ColonyProjects, 'level'> | null | undefined;
type Skilled = Pick<ColonyProjects, 'skills'>;

const levelOf = (projects: Levels, id: UpgradeId): number => projects?.level(id) ?? 0;

/** Route knowledge: what the ants that know the way add to a trail's speed gain. */
export function trailKnowledge(projects: Levels): number {
  return atLevel(U.routeKnowledge.trailSpeed, levelOf(projects, 'routeKnowledge'), 0);
}

/** A lasting trail: how many times longer a trail keeps in dry weather. */
export function trailLifeFactor(projects: Levels): number {
  return atLevel(U.lastingTrail.trailLasts, levelOf(projects, 'lastingTrail'), 1);
}

/** Wider scouting: how far the idle gatherers search from the entrance (mm). */
export function searchMm(projects: Levels, baseMm: number): number {
  return atLevel(U.widerScouting.searchMm, levelOf(projects, 'widerScouting'), baseMm);
}

/** Wider scouting: how much farther the scouts go into the 20 m forest (mm, M7-02c2). */
export function scoutReachGainMm(projects: Levels): number {
  return atLevel(U.widerScouting.reachGainMm, levelOf(projects, 'widerScouting'), 0);
}

/** Brood carrying: how many times faster the young grow, kept where it is warmest. */
export function broodGrowthFactor(projects: Levels): number {
  return 1 + atLevel(U.broodCarrying.growthGain, levelOf(projects, 'broodCarrying'), 0);
}

/** Trophic eggs: the share of the young a famine would eat that it spares. */
export function famineSpared(projects: Levels): number {
  return atLevel(U.trophicEggs.spared, levelOf(projects, 'trophicEggs'), 0);
}

/** Careful nurses: how many times as many young one nurse keeps up with. */
export function careFactor(projects: Levels): number {
  return 1 + atLevel(U.carefulNurses.careGain, levelOf(projects, 'carefulNurses'), 0);
}

/** Soldier rearing (M8-01b): the most of the larvae that may grow into soldiers. */
export function mostSoldiers(projects: Levels): number {
  return atLevel(U.soldierRearing.mostShare, levelOf(projects, 'soldierRearing'), 0);
}

/** Winter fat: the share of the food burnt in the cold that the fat body saves. */
export function coldSaving(projects: Levels): number {
  return atLevel(U.winterFat.coldSaving, levelOf(projects, 'winterFat'), 0);
}

/** The deep chamber: how much warmer (°C) the warmest chamber is in the cold. */
export function deepChamberC(projects: Levels): number {
  return atLevel(U.deepChamber.warmerC, levelOf(projects, 'deepChamber'), 0);
}

/** The cold the deep chamber helps in: its warmest chamber below this (°C). */
export const DEEP_CHAMBER_BELOW_C: number = U.deepChamber.coldBelowC;

/** The waste chamber: the share of the nest's waste that still fouls it. */
export function wasteFouling(projects: Levels): number {
  return atLevel(U.wasteChamber.fouls, levelOf(projects, 'wasteChamber'), 1);
}

/**
 * Resin in the treasury (M5-05a): the share of the nest's waste that still fouls it, by `resinMg`
 * stored; 1 without a treasury upgrade or resin.
 */
export function resinFouling(projects: Levels, resinMg: number): number {
  if (levelOf(projects, 'treasury') < 1) return 1;
  const { foulCut, fullMg } = U.treasury.resin;
  return 1 - foulCut * Math.min(1, Math.max(0, resinMg) / fullMg);
}

/** The humid chamber: how many times as fast the brood chambers' soil dries. */
export function broodDryingFactor(projects: Levels): number {
  return 1 - atLevel(U.humidChamber.dryingCut, levelOf(projects, 'humidChamber'), 0);
}

/** Roomier chambers: how many times as much room a chamber gives. */
export function roomFactor(projects: Levels): number {
  return 1 + atLevel(U.roomierChambers.roomGain, levelOf(projects, 'roomierChambers'), 0);
}

/** Formic acid: how many times the ants lost in a fight (a hunt, the spider) are lost. */
export function fightLossFactor(projects: Levels): number {
  return 1 - atLevel(U.formicAcid.lossCut, levelOf(projects, 'formicAcid'), 0);
}

/** The alarm scent: how many times faster a squad's ants and those called home gather. */
export function gatherFactor(projects: Levels): number {
  return 1 + atLevel(U.alarmScent.gatherGain, levelOf(projects, 'alarmScent'), 0);
}

/** Brave guards: how many guards frighten the spider off. */
export function guardsToScare(projects: Levels, base: number): number {
  return atLevel(U.braveGuards.scareAt, levelOf(projects, 'braveGuards'), base);
}

/** The leg hold: how many times faster a squad overcomes its prey. */
export function killFactor(projects: Levels): number {
  return 1 + atLevel(U.legHold.killGain, levelOf(projects, 'legHold'), 0);
}

/** The moonlit shift (M5-04b): the share of the outside workers that go out, more at night. */
export function outsideShareOf({ skills }: Skilled, share: number): number {
  return eased(share, skills.nightRest);
}
