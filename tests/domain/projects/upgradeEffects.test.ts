import { UPGRADE_BALANCE } from '@content/balance/upgrades';
import { ColonyProjects, NO_PROJECTS } from '@domain/projects/ColonyProjects';
import type { UpgradeId } from '@domain/projects/Upgrade';
import {
  broodDryingFactor,
  broodGrowthFactor,
  careFactor,
  coldSaving,
  deepChamberC,
  famineSpared,
  fightLossFactor,
  gatherFactor,
  guardsToScare,
  killFactor,
  roomFactor,
  searchMm,
  trailKnowledge,
  trailLifeFactor,
  wasteFouling,
} from '@domain/projects/upgradeEffects';
import { milkingFactor, springHatchFactor, unguardedShare } from '@domain/world/aphidUpgrades';
import { describe, expect, it } from 'vitest';

/** A colony with upgrade `id` made to `level`. */
const at = (id: UpgradeId, level: number) =>
  new ColonyProjects({ ...NO_PROJECTS, levels: { ...NO_PROJECTS.levels, [id]: level } });

/** What `effect` reads at levels 0, 1 and 2 of `id`. */
const byLevel = (id: UpgradeId, effect: (projects: ColonyProjects) => number) =>
  [0, 1, 2].map((level) => effect(at(id, level)));

describe('the upgrade tree’s effects by level (M5-04, ADR-0094)', () => {
  it('the workers’ branch: route knowledge, a lasting trail, wider scouting', () => {
    expect(byLevel('routeKnowledge', trailKnowledge)).toEqual([0, 0.1, 0.2]);
    expect(byLevel('lastingTrail', trailLifeFactor)).toEqual([1, 1.5, 2]);
    expect(byLevel('widerScouting', (p) => searchMm(p, 100))).toEqual([100, 150, 200]);
  });

  it('the brood’s branch: carrying, trophic eggs, careful nurses, winter fat', () => {
    expect(byLevel('broodCarrying', broodGrowthFactor)).toEqual([1, 1.1, 1.2]);
    expect(byLevel('trophicEggs', famineSpared)).toEqual([0, 0.3, 0.6]);
    expect(byLevel('carefulNurses', careFactor)).toEqual([1, 1.2, 1.4]);
    expect(byLevel('winterFat', coldSaving)).toEqual([0, 0.15, 0.3]);
  });

  it('the aphids’ branch: milking, guards and their eggs in the nest', () => {
    expect(byLevel('frequentMilking', milkingFactor)).toEqual([1, 1.15, 1.25]);
    expect(byLevel('aphidGuard', unguardedShare)).toEqual([1, 0.7, 0.5]);
    expect(byLevel('aphidEggs', springHatchFactor)).toEqual([1, 1.5, 1.5]);
  });

  it('the nest’s branch: the deep, waste, humid and roomier chambers', () => {
    expect(byLevel('deepChamber', deepChamberC)).toEqual([0, 2, 2]);
    expect(byLevel('wasteChamber', wasteFouling)).toEqual([1, 0.5, 0.25]);
    expect(byLevel('humidChamber', broodDryingFactor)).toEqual([1, 0.75, 0.5]);
    expect(byLevel('roomierChambers', roomFactor)).toEqual([1, 1.15, 1.3]);
  });

  it('the surface’s branch: formic acid, alarm scent, brave guards, the leg hold', () => {
    const lossCut = UPGRADE_BALANCE.upgrades.formicAcid.lossCut;
    expect(byLevel('formicAcid', fightLossFactor)).toEqual([1, 1 - lossCut[0], 1 - lossCut[1]]);
    expect(byLevel('alarmScent', gatherFactor)).toEqual([1, 1.25, 1.5]);
    expect(byLevel('braveGuards', (p) => guardsToScare(p, 8))).toEqual([8, 7, 6]);
    expect(byLevel('legHold', killFactor)).toEqual([1, 1.2, 1.4]);
  });

  it('reads nothing made without a colony', () => {
    expect([trailKnowledge(null), searchMm(undefined, 100), roomFactor(null)]).toEqual([0, 100, 1]);
  });
});
