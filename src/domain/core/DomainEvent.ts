import type { AmbushKind } from '../ambush/Ambush';
import type { WeatherKind } from '../climate/Weather';
import type { Caste } from '../colony/Ant';
import type { DepartureCause } from '../colony/Departed';
import type { RuleAction, RuleCondition } from '../colonyRules/ColonyRules';
import type { HuntOutcome } from '../hunt/HuntBalance';
import type { PreyKind } from '../prey/PreyBalance';
import type { ObservationId } from '../progress/Observation';
import type { StampId } from '../progress/Stamp';
import type { UpgradeId } from '../projects/Upgrade';
import type { RoamKind } from '../roam/RoamVisit';
import type { RejectionCode } from '../sim/Command';
import type { SquadEndReason } from '../squad/Squads';
import type { SpellKind } from '../story/WinterSpell';
import type { GamePhase } from '../time/GamePhase';
import type { TrailEndReason } from '../trail/Trails';
import type { WildId } from '../wilds/Wilds';
import type { FoodKind } from '../world/FoodItem';
import type { ChamberPurpose } from '../world/Zone';

/**
 * Discrete facts the model reports (hatched, died, new chamber…). They carry codes and
 * parameters, never display text: the UI turns them into Hungarian sentences.
 * Continuous values (meters, counts) are queried, not streamed as events.
 */
export type DomainEvent =
  | {
      readonly type: 'CommandRejected';
      /** The rejected command's `type`; a string because unknown commands are reported too. */
      readonly command: string;
      readonly reason: RejectionCode;
    }
  | { readonly type: 'PhaseChanged'; readonly from: GamePhase; readonly to: GamePhase }
  /** Food turned up in the garden (M1-05). */
  | { readonly type: 'FoodAppeared'; readonly id: number; readonly kind: FoodKind }
  | { readonly type: 'FoodSpoiled'; readonly id: number; readonly kind: FoodKind }
  /** It dried up, rotted away or was taken by other animals; `spoiled` if it had spoiled. */
  | {
      readonly type: 'FoodGone';
      readonly id: number;
      readonly kind: FoodKind;
      readonly spoiled: boolean;
    }
  /** A scout brought news of it home: the colony goes for it (M1-06). */
  | { readonly type: 'FoodFound'; readonly id: number; readonly kind: FoodKind }
  /** The colony began making an upgrade (M2-08). */
  | { readonly type: 'UpgradeStarted'; readonly upgrade: UpgradeId }
  /** The colony finished an upgrade (M2-08). */
  | { readonly type: 'UpgradeDone'; readonly upgrade: UpgradeId }
  /** The ants carried all of it home. */
  | { readonly type: 'FoodEaten'; readonly id: number; readonly kind: FoodKind }
  /** One of the player's squads is no more (MS-05b), its ants having taken `loads` bites. */
  | {
      readonly type: 'SquadEnded';
      readonly slot: number;
      readonly reason: SquadEndReason;
      readonly loads: number;
    }
  /** An ant of one of the player's squads took a bite or a crop (M5-02g): missions count it. */
  | { readonly type: 'SquadTook'; readonly slot: number }
  /** The free ants laid a trail the player drew, and the others follow it (MS-06). */
  | { readonly type: 'TrailLaid'; readonly slot: number }
  /** A trail is no more (MS-06). */
  | { readonly type: 'TrailEnded'; readonly slot: number; readonly reason: TrailEndReason }
  /** The roof of soil over a trail stands from end to end (M8-02). */
  | { readonly type: 'TrailCovered'; readonly slot: number }
  /** The rampart is whole, a depot stands; robbers took `mg` from one (M8-03). */
  | { readonly type: 'RampartBuilt' }
  | { readonly type: 'DepotBuilt'; readonly slot: number }
  | { readonly type: 'DepotRobbed'; readonly slot: number; readonly mg: number }
  /** A squad has gathered round the insect it hunts, and sets on it (MS-09). */
  | { readonly type: 'HuntBegan'; readonly slot: number; readonly prey: PreyKind }
  /** A squad's hunt is over, `lost` of its ants later (MS-09); `prey` is null when it had left. */
  | {
      readonly type: 'HuntEnded';
      readonly slot: number;
      readonly prey: PreyKind | null;
      readonly outcome: HuntOutcome;
      readonly lost: number;
    }
  /**
   * The ants had hold of an insect, and it was killed or got away: told once for each fight,
   * whoever fought it (squads, guards, the player's ant), `lost` of theirs in all.
   */
  | {
      readonly type: 'InsectFought';
      readonly prey: PreyKind;
      readonly outcome: HuntOutcome;
      readonly lost: number;
    }
  /**
   * Guard post `slot` (0: the entrance's) saw the spider near and sends word home: its `guards`
   * are too few to drive it off (MS-10).
   */
  | { readonly type: 'GuardsWarned'; readonly slot: number; readonly guards: number }
  /** The guards of post `slot` fought the spider, and `lost` so many (MS-10). */
  | {
      readonly type: 'GuardsFought';
      readonly slot: number;
      readonly outcome: HuntOutcome;
      readonly lost: number;
    }
  /** The day's wolf spider has come into the garden (MS-11). */
  | { readonly type: 'SpiderCame'; readonly id: number }
  /** It reached ant `antId`: ate it, or, where nobody dies, frightened it home. */
  | { readonly type: 'SpiderStruck'; readonly antId: number; readonly killed: boolean }
  /** It left the garden, `caught` ants later; `driven`: a squad drove it off. */
  | {
      readonly type: 'SpiderLeft';
      readonly caught: number;
      readonly killed: boolean;
      readonly driven: boolean;
    }
  /** A hungry bird flies over the clearing: it lands in a moment (MV-02). */
  | { readonly type: 'BirdComing'; readonly id: number }
  /** It picked up ant `antId`, or, where nobody dies, frightened it home. */
  | { readonly type: 'BirdStruck'; readonly antId: number; readonly killed: boolean }
  /** The hungry bird flew off, `caught` ants later. */
  | { readonly type: 'BirdLeft'; readonly id: number; readonly caught: number }
  /** The ants came upon one that lies in wait for them (MV-04). */
  | {
      readonly type: 'AmbushFound';
      readonly id: number;
      readonly kind: AmbushKind;
      readonly x: number;
      readonly z: number;
    }
  /** Ant `antId` came within its reach: it got away, or was `caught`, and `killed` where ants die. */
  | {
      readonly type: 'AmbushStruck';
      readonly id: number;
      readonly kind: AmbushKind;
      readonly x: number;
      readonly z: number;
      readonly antId: number;
      readonly caught: boolean;
      readonly killed: boolean;
    }
  /** It went away, `caught` ants later; `known`: the colony knew of it. */
  | {
      readonly type: 'AmbushGone';
      readonly id: number;
      readonly kind: AmbushKind;
      readonly caught: number;
      readonly known: boolean;
      readonly killed: boolean;
    }
  /** A hedgehog or a squirrel came through the forest (MV-05); only told while the player is there. */
  | { readonly type: 'RoamerCame'; readonly id: number; readonly kind: RoamKind }
  /** A grown ladybird flew to plant `plant`'s aphids (MV-04). */
  | { readonly type: 'LadybirdCame'; readonly id: number; readonly plant: number }
  /** It flew off, having eaten so many; `driven`: the ants drove it off. */
  | {
      readonly type: 'LadybirdLeft';
      readonly id: number;
      readonly plant: number;
      readonly eaten: number;
      readonly driven: boolean;
    }
  /** The player's alarm ran out by itself: the ants go out again (MS-11). */
  | { readonly type: 'AlarmOver' }
  /** The entrance is filled with soil: nothing gets in (MS-07). */
  | { readonly type: 'EntranceSealed' }
  /** The entrance is dug open again (MS-07). */
  | { readonly type: 'EntranceOpened' }
  /** A feast of the season fell near the nest (M5-03b). */
  | { readonly type: 'FeastFallen'; readonly foodId: number; readonly kind: FoodKind }
  /** The feast is over: `eaten` up, or the rest spoiled; the ants took `takenMg` of it. */
  | {
      readonly type: 'FeastOver';
      readonly foodId: number;
      readonly kind: FoodKind;
      readonly eaten: boolean;
      readonly takenMg: number;
    }
  /** The web spider spun its web at (x, z), across the ants' way (M7-06). */
  | { readonly type: 'WebSpun'; readonly id: number; readonly x: number; readonly z: number }
  /** The web is gone, `caught` ants later: `torn` down by the ants, or its spider moved on. */
  | {
      readonly type: 'WebGone';
      readonly torn: boolean;
      readonly caught: number;
      readonly killed: boolean;
    }
  /** The ants came upon the passage of special area `place`, or opened it (M7-07). */
  | { readonly type: 'WildFound'; readonly place: WildId }
  | { readonly type: 'WildOpened'; readonly place: WildId }
  /** An ant was lost in special area `place`, or, where nobody dies, frightened home. */
  | {
      readonly type: 'WildStruck';
      readonly place: WildId;
      readonly antId: number;
      readonly killed: boolean;
    }
  /** A ladybird larva left plant `plant`'s known aphids, having eaten about `count` (M5-03b). */
  | { readonly type: 'AphidsEaten'; readonly plant: number; readonly count: number }
  /** A cloudburst is coming (M5-03a): it pours from garden time `startsAt` on. */
  | { readonly type: 'CloudburstComing'; readonly startsAt: number }
  /**
   * The cloudburst has passed; `flooded`: it ran in at the open entrance, `ants` workers
   * drowned, and so much food was spoilt.
   */
  | {
      readonly type: 'CloudburstOver';
      readonly flooded: boolean;
      readonly ants: number;
      readonly sugarMg: number;
      readonly proteinMg: number;
    }
  /** The colony closes the entrance by itself against rain or the spider (MS-07b). */
  | { readonly type: 'EntranceClosingByItself'; readonly reason: 'rain' | 'spider' }
  /** The young are carried down to chamber `to` (MS-07b); `byColony`: by the upgrade. */
  | { readonly type: 'BroodRescueBegan'; readonly to: number; readonly byColony: boolean }
  /** The rescue is over: the young go back where they belong (MS-07b). */
  | { readonly type: 'BroodRescueEnded' }
  /** Young ants drowned in a waterlogged chamber (MS-07). */
  | { readonly type: 'BroodDrowned'; readonly count: number }
  /** Eggs and pupae died in a chamber too cold for them (M4-02, realistic mode). */
  | { readonly type: 'BroodChilled'; readonly count: number }
  /**
   * The colony gathered in `zone` to winter (M4-02b), or `moved` there from another chamber
   * that is no longer the warmest.
   */
  | { readonly type: 'WinterBegan'; readonly zone: number; readonly moved: boolean }
  /** The colony's winter is over: it spreads out in the nest again (M4-02b). */
  | { readonly type: 'WinterEnded' }
  /** The nest's second entrance is dug through (M8-04): its shaft's middle, as `DigMarkDone`'s. */
  | { readonly type: 'EntranceDug'; readonly x: number; readonly y: number }
  /** A chamber is emptied, and for `purpose` from now on (M8-23); its middle as `DigMarkDone`'s. */
  | {
      readonly type: 'ChamberTurned';
      readonly zone: number;
      readonly purpose: ChamberPurpose;
      readonly x: number;
      readonly y: number;
    }
  /** A place the player marked has been dug out (M3-01): a chamber's purpose, or null (M3-03). */
  | {
      readonly type: 'DigMarkDone';
      readonly purpose: ChamberPurpose | null;
      /** The mark's middle on the cut face (grid voxels, x across, y up; M5-02: its dust). */
      readonly x: number;
      readonly y: number;
    }
  /** A scout brought home honeydew from a plant's aphids: the colony tends them (M1-07). */
  | { readonly type: 'AphidsFound'; readonly plant: number }
  /** The last aphids of a plant died in the cold, leaving only their eggs (M4-02b). */
  | { readonly type: 'AphidEggsLaid'; readonly plant: number; readonly eggs: number }
  /** The tenders took the first egg of a plant's aphids into the nest (M10-01). */
  | { readonly type: 'AphidEggsStored'; readonly plant: number }
  /** A winter's event began (M10-03). */
  | { readonly type: 'WinterSpellBegan'; readonly kind: SpellKind }
  /** Mould started in the nest (M10-03). */
  | { readonly type: 'MouldAppeared' }
  /** A plant's winter eggs hatched in the spring (M4-02b). */
  | { readonly type: 'AphidsHatched'; readonly plant: number; readonly count: number }
  /** The garden's weather turned (M1-09). */
  | { readonly type: 'WeatherChanged'; readonly kind: WeatherKind; readonly from: WeatherKind }
  /** A pupa became a worker of the colony (M2-01). */
  | { readonly type: 'AntHatched'; readonly antId: number }
  /** One of the player's rules came on (M10-11). */
  | { readonly type: 'RuleFired'; readonly when: RuleCondition; readonly act: RuleAction }
  /** The colony's new queen came out (M10-08). */
  | { readonly type: 'QueenRaised'; readonly antId: number }
  /**
   * An ant died or, in kid mode, walked away (M2-03); `familiar`: the player knew it (renamed,
   * picked or followed), so its end is told.
   */
  | {
      readonly type: 'AntDeparted';
      readonly antId: number;
      readonly caste: Caste;
      readonly cause: DepartureCause;
      readonly familiar: boolean;
      /** It was one of the player's favourites (M2-07d). */
      readonly favourite: boolean;
    }
  /** The colony raises winged ants (M6-01); they have their wings; the year's went to waste. */
  | { readonly type: 'AlatesBegun'; readonly queens: number; readonly males: number }
  | {
      readonly type: 'AlatesGrown';
      readonly queens: number;
      readonly males: number;
      /** They may fly in this season already. */
      readonly inWindow: boolean;
    }
  | { readonly type: 'AlatesGone'; readonly count: number }
  /** The nuptial flight began, and is over (M6-02): so many young queens got away. */
  | { readonly type: 'FlightBegan'; readonly queens: number; readonly males: number }
  | {
      readonly type: 'FlightOver';
      readonly queens: number;
      readonly queensAway: number;
      readonly stars: 1 | 2 | 3;
    }
  /** The last ant is gone (realistic mode, M2-03). */
  | { readonly type: 'ColonyEnded' }
  /** The colony earned a stamp of the field journal (M2-07). */
  | { readonly type: 'StampEarned'; readonly id: StampId }
  /** The player made an observation of the field journal, on ant `antId` (M2-07b). */
  | { readonly type: 'ObservationMade'; readonly id: ObservationId; readonly antId: number };

export type DomainEventType = DomainEvent['type'];

export type DomainEventOf<K extends DomainEventType> = Extract<DomainEvent, { readonly type: K }>;

/** Where the model writes its events: the live event bus, or the away journal during catch-up. */
export interface EventSink {
  emit(event: DomainEvent): void;
}
