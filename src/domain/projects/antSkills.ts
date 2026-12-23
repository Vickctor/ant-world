import { ANT_UPGRADES } from '@content/balance/antUpgrades';
import { atLevel, type UpgradeId } from './Upgrade';

/**
 * What the ants are good at by their own upgrades (M5-04b, ADR-0128), each as the one number its
 * rule reads. 1 (a factor) while the upgrade is not made; `saved` is a chance, `farPost` a factor.
 */
export interface AntSkills {
  // Every ant's body.
  /** Cutting off a bite takes this share of the time. */
  readonly biteTime: number;
  /** How many times as fast they walk; and loaded, on top of it. */
  readonly walk: number;
  readonly loaded: number;
  /** The share of the slowing by ferns and moss, and by snow and cold air, that they still feel. */
  readonly rough: number;
  readonly cold: number;
  /** From how many times as far they notice food and aphids. */
  readonly sight: number;
  readonly water: number;
  /** The share of the wear of the time outside that still ages them. */
  readonly wear: number;
  // Working together.
  readonly unloadTime: number;
  readonly patience: number;
  readonly sugar: number;
  /** The share of the waste, and of the dead besides, that still fouls the nest. */
  readonly fouling: number;
  readonly corpses: number;
  readonly trailPull: number;
  readonly squadLoad: number;
  /** The share of those staying in at night that still do. */
  readonly nightRest: number;
  // The gatherers and the scouts.
  readonly drinkTime: number;
  readonly waterLoad: number;
  readonly roundTime: number;
  readonly husk: number;
  readonly farOut: number;
  // The nurses.
  readonly eggs: number;
  readonly pupae: number;
  readonly broodLoad: number;
  readonly larvaFood: number;
  readonly queenHolds: number;
  // The diggers and the cleaners.
  readonly digTime: number;
  readonly drowning: number;
  readonly cleanLoad: number;
  readonly keeps: number;
  // The guards and the hunters.
  readonly slip: number;
  readonly watch: number;
  readonly caught: number;
  readonly saved: number;
  readonly might: number;
}

const A = ANT_UPGRADES;

/** The skills of a colony whose upgrades are at `level`. */
export function antSkills(level: (id: UpgradeId) => number): AntSkills {
  const less = (id: UpgradeId, cuts: readonly number[]) => 1 - atLevel(cuts, level(id), 0);
  const more = (id: UpgradeId, gains: readonly number[]) => 1 + atLevel(gains, level(id), 0);
  const times = (id: UpgradeId, values: readonly number[]) => atLevel(values, level(id), 1);
  return {
    biteTime: less('strongJaws', A.strongJaws.biteCut),
    walk: more('swiftLegs', A.swiftLegs.walkGain),
    loaded: more('strongNeck', A.strongNeck.loadedGain),
    rough: less('clawGrip', A.clawGrip.roughCut),
    cold: less('warmMuscles', A.warmMuscles.coldCut),
    sight: more('sharpEyes', A.sharpEyes.sightGain),
    water: less('waxCoat', A.waxCoat.waterCut),
    wear: less('toughShell', A.toughShell.wearCut),
    unloadTime: less('mouthToMouth', A.mouthToMouth.unloadCut),
    patience: times('sharedStomach', A.sharedStomach.patience),
    sugar: less('thriftyRest', A.thriftyRest.sugarCut),
    fouling: less('mutualGrooming', A.mutualGrooming.foulCut),
    corpses: times('undertakers', A.undertakers.corpsesFoul),
    trailPull: more('callingScent', A.callingScent.pullGain),
    squadLoad: more('jointHaul', A.jointHaul.squadLoadGain),
    nightRest: less('moonShift', A.moonShift.nightGain),
    drinkTime: less('quickTongue', A.quickTongue.drinkCut),
    waterLoad: more('dewBearers', A.dewBearers.waterGain),
    roundTime: less('drummingFeelers', A.drummingFeelers.roundCut),
    husk: less('cleanCut', A.cleanCut.huskCut),
    farOut: more('skyCompass', A.skyCompass.farGain),
    eggs: more('lickedEggs', A.lickedEggs.eggGain),
    pupae: more('cocoonHelpers', A.cocoonHelpers.pupaGain),
    broodLoad: times('fullArms', A.fullArms.carryTimes),
    larvaFood: less('measuredBites', A.measuredBites.larvaCut),
    queenHolds: times('queenFirst', A.queenFirst.queenHolds),
    digTime: less('shovelJaws', A.shovelJaws.digCut),
    drowning: less('drainWays', A.drainWays.drownCut),
    cleanLoad: more('bigCleaners', A.bigCleaners.loadGain),
    keeps: times('moldWatch', A.moldWatch.keepsLonger),
    slip: less('lockedGrip', A.lockedGrip.slipCut),
    watch: more('farPost', A.farPost.watchGain),
    caught: less('spiderSense', A.spiderSense.caughtCut),
    saved: atLevel(A.carryWounded.saved, level('carryWounded'), 0),
    might: more('soldierMight', A.soldierMight.mightGain),
  };
}

/** Ants with no upgrade of their own. */
export const UNSKILLED: AntSkills = antSkills(() => 0);

/** What is left of a slowdown (`pace` 0 … 1) for ants that feel only `share` of it. */
export function eased(pace: number, share: number): number {
  return 1 - (1 - pace) * share;
}
