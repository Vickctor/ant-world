import { BROOD_BALANCE } from '@content/balance/brood';
import { COLD_BALANCE } from '@content/balance/cold';
import { ENTRANCE_BALANCE } from '@content/balance/entrance';
import { LABOR_BALANCE } from '@content/balance/labor';
import { MORTALITY_BALANCE } from '@content/balance/mortality';
import { MOULD_BALANCE } from '@content/balance/mould';
import { NEEDS_BALANCE, STORE_CLEARING } from '@content/balance/needs';
import { NOTES_BALANCE } from '@content/balance/notes';
import { PLENTY_BALANCE } from '@content/balance/plenty';
import { QUEEN_BALANCE } from '@content/balance/queen';
import { UPGRADE_BALANCE } from '@content/balance/upgrades';
import { WASTE_BALANCE } from '@content/balance/waste';
import { MOISTURE_BALANCE, WATER_BALANCE } from '@content/balance/weather';
import { ANT_NAMES_HU } from '@content/names/antNames';
import { ColonyHatchery } from '@domain/colony/Hatchery';
import { NameGenerator } from '@domain/colony/NameGenerator';
import type { NestRoom } from '@domain/colony/NestRoom';
import { ReserveCount } from '@domain/labor/ReserveCount';
import { WorkShares } from '@domain/labor/WorkShares';
import { SunChamber } from '@domain/nest/SunChamber';
import { DirectiveLens } from '@domain/notes/DirectiveLens';
import { ProjectWork } from '@domain/projects/ProjectWork';
import { SurplusLedger } from '@domain/projects/SurplusLedger';
import { Aging } from '@domain/rules/Aging';
import { BroodChill } from '@domain/rules/BroodChill';
import { BroodDevelopment } from '@domain/rules/BroodDevelopment';
import { BroodSiting } from '@domain/rules/BroodSiting';
import { ChamberTurning } from '@domain/rules/ChamberTurning';
import { CorpseDecay } from '@domain/rules/CorpseDecay';
import { Hydration } from '@domain/rules/Hydration';
import { Metabolism } from '@domain/rules/Metabolism';
import { Mould } from '@domain/rules/Mould';
import { Privation } from '@domain/rules/Privation';
import { QueenLaying } from '@domain/rules/QueenLaying';
import { QueenRoaming } from '@domain/rules/QueenRoaming';
import { ResinWear } from '@domain/rules/ResinWear';
import type { Rule } from '@domain/rules/Rule';
import { RuleSystem } from '@domain/rules/RuleSystem';
import type { SoldierRearing } from '@domain/rules/SoldierRearing';
import { Spoilage } from '@domain/rules/Spoilage';
import { StoreClearing } from '@domain/rules/StoreClearing';
import { SuccessionRule } from '@domain/rules/Succession';
import { SugarPlenty } from '@domain/rules/SugarPlenty';
import { WasteSorting } from '@domain/rules/WasteSorting';
import { Waterlogging } from '@domain/rules/Waterlogging';
import type { SimState } from '@domain/sim/SimState';
import { growthLevels } from './growthLevels';
import type { RestoredWorld } from './restoreWorld';
import { liveBroodZones } from './zoneFollowers';

/**
 * How the young grow and hatch: faster in the sun chamber (M3-02b), not at all in a
 * waterlogged one (MS-07).
 */
export function broodDevelopment(
  world: RestoredWorld,
  state: SimState,
  soldiers: SoldierRearing,
): BroodDevelopment {
  const names = new NameGenerator(ANT_NAMES_HU, state.rng.stream('names'));
  const hatchery = new ColonyHatchery(names, world.capacity);
  const soakedFrom = ENTRANCE_BALANCE.soaked.from;
  return new BroodDevelopment(hatchery, new SunChamber(world.zones), soakedFrom, soldiers);
}

function successionRule({ state, capacity }: RestoredWorld): SuccessionRule {
  const names = new NameGenerator(ANT_NAMES_HU, state.rng.stream('names'));
  return new SuccessionRule(names, capacity, MORTALITY_BALANCE.succession);
}

/** The rules of the colony's ledger, in their order (docs/ARCHITECTURE.md "Szabályok"). */
export function economy(
  world: RestoredWorld,
  [laying, development]: readonly [QueenLaying, BroodDevelopment],
): RuleSystem {
  return new RuleSystem(
    [
      // Where the queen is, before anything wears her down there (M8-21).
      new QueenRoaming(
        QUEEN_BALANCE,
        world.zones,
        ENTRANCE_BALANCE.soaked.from,
        world.state.config.seed,
      ),
      new Metabolism(['sugar', 'protein']),
      new Hydration({
        ...WATER_BALANCE,
        chambers: MOISTURE_BALANCE.chambers,
        fullBioDays: NEEDS_BALANCE.fullBioDays,
      }),
      // What the colony went without (M2-03): the young are eaten, then the oldest die.
      new Privation(MORTALITY_BALANCE, ENTRANCE_BALANCE.soaked.from),
      // After the colony has eaten: what is left above a full meter spoils (M1-10).
      new Spoilage({ ...WASTE_BALANCE.spoilage, fullBioDays: NEEDS_BALANCE.fullBioDays }),
      ...chamberRules(world),
      // A wet chamber or piled up waste breeds mould (M10-03).
      new Mould(MOULD_BALANCE),
      // The treasury's resin is spent keeping the nest clean (M5-05a).
      new ResinWear(UPGRADE_BALANCE.upgrades.treasury.resin.halfLifeBioDays),
      ...surplusRules(world),
      // The young (M2-01): the queen lays, then the brood grows on what is left. Where each
      // stage belongs is chosen first (M2-02); the nurses carry the young there.
      new BroodSiting(
        BROOD_BALANCE.siting,
        liveBroodZones(world.nestZones),
        new SunChamber(world.zones),
      ),
      laying,
      development,
      // Old age, and what becomes of the dead (M2-03).
      new Aging(world.state.config.seed, MORTALITY_BALANCE),
      // The colony raises its new queen (M10-08).
      successionRule(world),
      new CorpseDecay(MORTALITY_BALANCE),
      // Rain that ran in at the open entrance drowns the young of a waterlogged chamber (MS-07).
      new Waterlogging(ENTRANCE_BALANCE.soaked),
      // The cold kills eggs and pupae where the mode lets it (M4-02).
      new BroodChill(COLD_BALANCE.brood),
    ],
    world.species,
    world.difficulty,
    world.moistureRules,
    // The resting reserve eats less (M2-07g): counted from the split the colony works to.
    new ReserveCount(new DirectiveLens(NOTES_BALANCE.shift), new WorkShares(LABOR_BALANCE.crew)),
    // In the cold the colony burns less, by its warmest chamber (M4-02).
    // …and winters in its warmest chamber, sparing less where crowded (M4-02b).
    { chambers: world.warmth, cold: COLD_BALANCE, winter: world.winter },
  );
}

/** The queen's laying, by the nest's room, the growth levels and the plenty of sugar. */
export function queenLaying(world: RestoredWorld, room: NestRoom): QueenLaying {
  const { needs, rooms } = world;
  return new QueenLaying(
    BROOD_BALANCE,
    room,
    needs,
    rooms.brood,
    growthLevels(world),
    sugarPlenty(world),
  );
}

/**
 * The upgrade under way takes its material from what is left above the colony's need, and the
 * queen her extra ration (M2-08); then of the sugar still left the colony eats more (M8-25).
 */
function surplusRules(world: RestoredWorld): readonly Rule[] {
  const plenty = sugarPlenty(world);
  return [new ProjectWork(surplusLedger(world), plenty), plenty];
}

/**
 * What a chamber keeps no more is carried to the others (M8-25b), the waste to its own (M8-24);
 * one emptied turns (M8-23).
 */
function chamberRules({ nestZones, rooms }: RestoredWorld): readonly Rule[] {
  return [
    new StoreClearing(nestZones, rooms.store, STORE_CLEARING),
    new WasteSorting(nestZones.list, WASTE_BALANCE.sorting),
    new ChamberTurning(nestZones),
  ];
}

/** What a plenty of sugar is good for (M8-25). */
export function sugarPlenty(world: RestoredWorld): SugarPlenty {
  return new SugarPlenty(surplusLedger(world), PLENTY_BALANCE, UPGRADE_BALANCE.keepBioDays);
}

/** What the colony has above its need, for the upgrades (M2-08). */
export function surplusLedger(world: RestoredWorld): SurplusLedger {
  return new SurplusLedger(
    world.species,
    UPGRADE_BALANCE.keepBioDays,
    world.difficulty.consumptionScale,
    COLD_BALANCE.stores.keepFactor,
  );
}
