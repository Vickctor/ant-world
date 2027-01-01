import type { AmbushKind } from '../ambush/Ambush';
import type { WeatherKind } from '../climate/Weather';
import type { BroodStage } from '../colony/Brood';
import type { RationLevel } from '../colony/Rationing';
import type { LayingPace, RearingDirection } from '../colony/Rearing';
import type { ColonyRule } from '../colonyRules/ColonyRules';
import type { ShareKind } from '../labor/WorkKind';
import type { NoteOption } from '../notes/NoteOption';
import type { SteerStep } from '../player/PlayerAnt';
import type { PreyKind } from '../prey/PreyBalance';
import type { SightingId } from '../progress/Sighting';
import type { UpgradeId } from '../projects/Upgrade';
import type { RoamKind } from '../roam/RoamVisit';
import type { SpellKind } from '../story/WinterSpell';
import type { GamePhase } from '../time/GamePhase';
import type { FoodKind } from '../world/FoodItem';
import type { MarkKind } from '../world/MarkRegistry';
import type { ChamberPurpose, StoreKeeps } from '../world/Zone';

/**
 * Every player action is serializable data. Controllers queue commands, and the
 * CommandProcessor validates and applies them at the next tick boundary, so commands can
 * be logged, replayed and tested. Game commands (DropFood, RefillWater…) join from M1.
 */
export type Command =
  /** Debug time accelerator: overrides the phase's biological scale; `null` removes it. */
  | { readonly type: 'DebugSetBioScale'; readonly scale: number | null }
  /** Runs the garden's time faster (M1-05); null back to the wall time. */
  | { readonly type: 'DebugSetWorldScale'; readonly scale: number | null }
  /** Debug: jumps to another game phase. */
  | { readonly type: 'DebugSetPhase'; readonly phase: GamePhase }
  /**
   * Debug (M0-08): digs out, or fills in, a disc of the nest slice around voxel column
   * (x, y) of the cut face, reaching `depth` voxels back. Stone is never dug.
   */
  | {
      readonly type: 'DebugDig';
      readonly x: number;
      readonly y: number;
      readonly radius: number;
      readonly depth: number;
      readonly fill: boolean;
    }
  /**
   * Debug (M1-06): a piece of food of `kind` turns up on free ground near the entrance, so
   * the ants' work can be tried without waiting for the garden.
   */
  | { readonly type: 'DebugDropFood'; readonly kind: FoodKind }
  /** Debug (MS-08): an insect of `kind` comes in at the garden's edge. */
  | { readonly type: 'DebugCallPrey'; readonly kind: PreyKind }
  /** Debug (MS-04): shows all that is in the garden, as if an ant had just seen it. */
  | { readonly type: 'DebugSeeGarden' }
  /**
   * Debug (M1-09): holds the garden's weather at `kind` from now on; null lets the weather
   * go its own way again.
   */
  | { readonly type: 'DebugSetWeather'; readonly kind: WeatherKind | null }
  /** Debug (M5-03a): a cloudburst comes with the next garden hour. */
  | { readonly type: 'DebugCallCloudburst' }
  /** The season's feast falls near the nest now (M5-03b). */
  | { readonly type: 'DebugCallFeast' }
  /** The web spider spins its web now (M7-06). */
  | { readonly type: 'DebugSpinWeb' }
  /** Debug (MV-01): a bird comes to the clearing now, a `hungry` one after the ants (MV-02). */
  | { readonly type: 'DebugCallBird'; readonly hungry?: boolean }
  /** One that lies in wait for the ants comes now; a ladybird flies to the aphids (MV-04). */
  | { readonly type: 'DebugCallAmbush'; readonly kind: AmbushKind }
  | { readonly type: 'DebugCallLadybird' }
  /** Debug (MV-05): a hedgehog or a squirrel passes through now. */
  | { readonly type: 'DebugCallRoamer'; readonly kind: RoamKind }
  /** The ants know the passages of the special areas (M7-07). */
  | { readonly type: 'DebugFindWilds' }
  /** Debug (M1-10): `mg` of waste turns up in the nest, so the cleaning can be tried. */
  | { readonly type: 'DebugAddWaste'; readonly mg: number }
  /** The quarantine at the mouldy waste, on or off (M10-03). */
  | { readonly type: 'SetQuarantine'; readonly on: boolean }
  /** Debug (M10-03): `mg` of mould turns up among the waste. */
  | { readonly type: 'DebugAddMould'; readonly mg: number }
  /** Debug (M10-03): a winter's event begins now. */
  | { readonly type: 'DebugWinterSpell'; readonly kind: SpellKind }
  /**
   * Debug (M2-01): `count` young at the start of `stage` turn up in the brood, so hatching can
   * be watched without waiting for the queen.
   */
  | { readonly type: 'DebugAddBrood'; readonly stage: BroodStage; readonly count: number }
  /**
   * Debug (M1-12): holds the garden's time of day at `minute` (local clock, 0 … 1439) for the
   * light and the ants; null lets the real time of day back.
   */
  | { readonly type: 'DebugSetTimeOfDay'; readonly minute: number | null }
  /** Debug (M4-01): shifts the date to a day of the year (0 for 1 January), or back with null. */
  | { readonly type: 'DebugSetDate'; readonly dayOfYear: number | null }
  /** The player's setting (M1-12): whether the ants' behaviour follows the time of day. */
  | { readonly type: 'SetFollowDay'; readonly follow: boolean }
  /**
   * Debug (M2-03): empties the colony's food and water stores, so hunger and thirst can be
   * tried without waiting.
   */
  | { readonly type: 'DebugEmptyStores' }
  /** The queen dies of hunger, to try what follows (M10-08). */
  | { readonly type: 'DebugLoseQueen' }
  /** Drops `pellets` of soil on the mound around the entrance (M3-01b), to watch it grow. */
  | { readonly type: 'DebugAddSoil'; readonly pellets: number }
  /**
   * Debug (M2-03): wears ant `antId` as `days` biological days of work outside the nest would,
   * so old age can be watched.
   */
  | { readonly type: 'DebugAgeAnt'; readonly antId: number; readonly days: number }
  /** Debug (M5-04): `points` upgrade points, to try the upgrade tree without waiting. */
  | { readonly type: 'DebugAddPoints'; readonly points: number }
  /**
   * The player looked at ant `antId` (picked or followed it, M2-03): the colony tells of its
   * end when it comes, and remembers it.
   */
  | { readonly type: 'MeetAnt'; readonly antId: number }
  /** The player closed the latest absence's summary (M2-06): it is not shown by itself again. */
  | { readonly type: 'SeeAbsence' }
  /** The player looked at the field journal's stamps (M2-07): the new ones are not new any more. */
  | { readonly type: 'SeeStamps' }
  /** The player has watched an animal or a scene of the forest (MV-06), as their view tells. */
  | { readonly type: 'NoteSighting'; readonly id: SightingId }
  /** The player read the page of the animals watched (MV-06). */
  | { readonly type: 'SeeSightings' }
  /**
   * The player clicked ant `antId` (M2-07b): if it is doing an open observation of the field
   * journal now, the observation is made. Otherwise refused quietly.
   */
  | { readonly type: 'RecordObservation'; readonly antId: number }
  /** The player asked for another observation in place `slot` (M2-07b): once a garden day. */
  | { readonly type: 'SwapObservation'; readonly slot: number }
  /** The player read the journal's observations (M2-07b): the new ones are not new any more. */
  | { readonly type: 'SeeObservations' }
  /**
   * The answer to a decision note (M2-06b): shifts the directives for a while, until the
   * option's occasion is over. Not answering sends nothing.
   */
  | { readonly type: 'ChooseNote'; readonly option: NoteOption }
  /**
   * Calls everyone home, the squads too, or lets them out again (MS-11, ADR-0067): they wait in
   * the nest until it is called off, an hour of the garden's time at most.
   */
  | { readonly type: 'SetAlarm'; readonly on: boolean }
  /**
   * Closes the nest's entrance with soil, everyone being called in first, or has it dug open
   * (MS-07, ADR-0073).
   */
  | { readonly type: 'SealEntrance'; readonly sealed: boolean }
  /** The chamber the colony is to winter in (M10-02), or null: the warmest one. */
  | { readonly type: 'SetWinterChamber'; readonly zone: number | null }
  /** What store chamber `zone` keeps from now on (M8-25b). */
  | { readonly type: 'SetStoreKeeps'; readonly zone: number; readonly keeps: StoreKeeps }
  /**
   * Chamber `zone` is to be for `purpose` (M8-23), once it is emptied; its own purpose calls that
   * off. Below 0: a starting chamber without one (`hollowId`).
   */
  | { readonly type: 'TurnChamber'; readonly zone: number; readonly purpose: ChamberPurpose }
  /** How sparingly the colony eats (M10-02). */
  | { readonly type: 'SetRation'; readonly level: RationLevel }
  /**
   * Has the young carried down to the deepest safe chamber, the nest's workers leaving their
   * other work meanwhile, or back where they belong (MS-07b).
   */
  | { readonly type: 'RescueBrood'; readonly on: boolean }
  /** Switches the self-closing entrance on or off, once it is built (MS-07b). */
  | { readonly type: 'SetAutoSeal'; readonly on: boolean }
  /** Gives ant `antId` a new name (M1-03): some visible text, at most 32 characters. */
  | { readonly type: 'RenameAnt'; readonly antId: number; readonly name: string }
  /** Stars ant `antId` as a favourite, or takes the star away (M2-07d): at most five. */
  | { readonly type: 'SetFavourite'; readonly antId: number; readonly on: boolean }
  /** How much the queen should lay (M8-01a, ADR-0110): the nurses feed her by it. */
  | { readonly type: 'SetLayingPace'; readonly pace: LayingPace }
  /** Whether some of the larvae should grow into soldiers (M8-01b), once the colony can. */
  | { readonly type: 'SetSoldierRearing'; readonly direction: RearingDirection }
  /** Whether the queen eats first when food is short (M8-21, ADR-0165). */
  | { readonly type: 'SetQueenFirst'; readonly on: boolean }
  /** How many nurses more than usual keep with the queen (M8-21). */
  | { readonly type: 'SetQueenEscort'; readonly nurses: number }
  /**
   * Assigns `count` workers to a work (MS-01b, ADR-0062), from the free ones or back to them:
   * no other work changes. More than there are free is taken as all of them.
   */
  | { readonly type: 'AssignWorkers'; readonly kind: ShareKind; readonly count: number }
  /** The tenders may eat plant `plant`'s aphids in a protein shortage, or only milk (M10-05). */
  | { readonly type: 'SetAphidEating'; readonly plant: number; readonly on: boolean }
  /**
   * A circle on the garden (mm, M1-08): gather here, or avoid. An avoid mark may not come
   * near the entrance.
   */
  | {
      readonly type: 'MarkSurface';
      readonly kind: MarkKind;
      readonly x: number;
      readonly z: number;
      readonly radiusMm: number;
    }
  /**
   * Makes a squad of `count` free ants (MS-05b, ADR-0064) and sends it to the garden's (x, z),
   * or to the food `foodId` there. More than there are free is taken as all of them.
   */
  | {
      readonly type: 'FormSquad';
      readonly x: number;
      readonly z: number;
      readonly foodId: number | null;
      /** A living insect to hunt (MS-09): it goes after it, wherever it walks. */
      readonly preyId?: number | null;
      readonly count: number;
    }
  /** Sends squad `slot` elsewhere: to (x, z), or to the food `foodId` there (MS-05b). */
  | {
      readonly type: 'SendSquad';
      readonly slot: number;
      readonly x: number;
      readonly z: number;
      readonly foodId: number | null;
      readonly preyId?: number | null;
    }
  /** Puts a favourite at the head of a squad, or nobody (M10-04). */
  | { readonly type: 'SetSquadLeader'; readonly slot: number; readonly antId: number | null }
  /** Squad `slot` is no more: its ants go home and are free again (MS-05b). */
  | { readonly type: 'DisbandSquad'; readonly slot: number }
  /**
   * A pheromone trail from the nest entrance along the line drawn (MS-06, ADR-0070): x, z, x, z …
   * on the garden (mm). Up to three free ants lay it.
   */
  | { readonly type: 'DrawTrail'; readonly points: readonly number[] }
  /** Trail `slot` is no more (MS-06). */
  | { readonly type: 'ClearTrail'; readonly slot: number }
  /** The diggers build a roof of soil over trail `slot` (M8-02). */
  | { readonly type: 'CoverTrail'; readonly slot: number }
  /** The diggers build a rampart round the entrance (M8-03). */
  | { readonly type: 'BuildRampart' }
  /** A depot at (x, z) (M8-03), and depot `slot` given up with the food in it. */
  | { readonly type: 'PlaceDepot'; readonly x: number; readonly z: number }
  | { readonly type: 'RemoveDepot'; readonly slot: number }
  /** A second way out of the nest, dug at column `x` of the slice (voxels, M8-04). */
  | { readonly type: 'MarkEntrance'; readonly x: number }
  /** Marks a guard post at (x, z) mm (MS-10): the guards are shared among the posts. */
  | { readonly type: 'PlacePost'; readonly x: number; readonly z: number }
  /** Guard post `slot` is no more (MS-10). */
  | { readonly type: 'RemovePost'; readonly slot: number }
  /** Takes mark `markId` away (M1-08). */
  | { readonly type: 'ClearMark'; readonly markId: number }
  /**
   * A place of the slice to dig out (M3-01): a rectangle in grid voxels, x across and y up,
   * corners in any order. The marks are dug in the order they were made.
   */
  | {
      readonly type: 'MarkDig';
      readonly x0: number;
      readonly y0: number;
      readonly x1: number;
      readonly y1: number;
    }
  /**
   * A chamber for `purpose` centred on grid voxel (x, y) of the slice (M3-02): the nest
   * architect gives it its size, and refuses a place it cannot go.
   */
  | {
      readonly type: 'MarkChamber';
      readonly purpose: ChamberPurpose;
      readonly x: number;
      readonly y: number;
    }
  /** Takes dig mark `markId` away (M3-01); what is dug stays dug. */
  | { readonly type: 'ClearDigMark'; readonly markId: number }
  /** Starts making upgrade `upgrade` (M2-08). */
  | { readonly type: 'StartProject'; readonly upgrade: UpgradeId }
  /** The player gets into ant `antId` and walks her (M9-02); nobody else gives her work then. */
  | { readonly type: 'TakeAnt'; readonly antId: number }
  /** Out of her: she goes on with the colony's work. */
  | { readonly type: 'ReleaseAnt' }
  /**
   * Which way the player's ant looks and goes: `yaw` radians to the left of where she looked when
   * taken, as her surface turns under her; sent only when it changes.
   */
  | {
      readonly type: 'SteerAnt';
      readonly yaw: number;
      readonly ahead: SteerStep;
      readonly side: SteerStep;
      readonly run: boolean;
    }
  /** The player's ant does what she can where she stands (M9-04): takes, milks, puts away. */
  | { readonly type: 'AntAct' }
  /** The player's ant begins to lay a trail on her way home (M9-05), or gives it up. */
  | { readonly type: 'AntTrail' }
  /** The player asked for another mission in place `slot` (MS-22a): once a garden hour. */
  | { readonly type: 'SwapMission'; readonly slot: number }
  /** The player read the journal's missions (MS-22a): the done ones are not new any more. */
  | { readonly type: 'SeeMissions' }
  /** The colony's „if … then …” rules anew, in their order (M10-11). */
  /** The gatherers go to this area of the grounds from now on (MJ-01); null: round the nest. */
  | { readonly type: 'ChooseGrounds'; readonly area: number | null }
  /** The colony grows up a level (MJ-02), or for the debug panel all of them. */
  | { readonly type: 'GrowUp' }
  | { readonly type: 'DebugGrowUp' }
  | { readonly type: 'SetRules'; readonly rules: readonly ColonyRule[] }
  /** The player read the latest season's card (M10-10). */
  | { readonly type: 'SeeYear' }
  /** Whether the colony raises winged ants when it can (M6-01). */
  | { readonly type: 'SetAlateRearing'; readonly on: boolean }
  /** The winged ants fly now (M6-02); and the player read the page of the flight that is over. */
  | { readonly type: 'StartFlight' }
  | { readonly type: 'SeeFlight' }
  /** Winged ants half grown, and asked again with their wings, for the debug panel. */
  | { readonly type: 'DebugRaiseAlates' };

export type CommandType = Command['type'];

export type CommandOf<K extends CommandType> = Extract<Command, { readonly type: K }>;

export const REJECTION_CODES = [
  'unknown-command',
  'invalid-value',
  'no-change',
  'not-found',
  'too-many',
  'near-entrance',
  'outside-garden',
  /** A dig mark outside the nest or through its roof (M3-01). */
  'outside-nest',
  /** A chamber with too little soil above it (M3-02). */
  'too-shallow',
  /** A chamber too near a hollow or another mark (M3-02). */
  'too-close',
  /** A chamber mostly in stone (M3-02). */
  'stony',
  /** A chamber whose roof would not hold (M3-02, `StabilityRule`). */
  'unstable',
  'no-occasion',
  /** An upgrade's stamp is not earned yet (M2-08). */
  'locked',
  /** Another upgrade is under way (M2-08). */
  'busy',
  /** Too few upgrade points for the level (M5-04). */
  'too-few-points',
  'too-few-materials',
  /** A squad sent inside an avoid mark (MS-05). */
  'avoided',
  /** Every ant is assigned to a work or in a squad (MS-05). */
  'no-free-ants',
  /** A squad sent for a rare material before the nest has a treasury (M5-05a). */
  'no-treasury',
  /** The last chamber that keeps something cannot give it up (M8-25b). */
  'last-room',
  /** The chamber is being emptied for another use (M8-23). */
  'emptying',
  /** The young are being rescued there just now (M8-23). */
  'rescuing',
] as const;

/** Why a command was rejected; the UI maps each code to a message. */
export type RejectionCode = (typeof REJECTION_CODES)[number];
