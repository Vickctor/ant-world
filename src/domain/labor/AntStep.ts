export const STEPS = [
  'wander',
  'patrol',
  'toFood',
  'approach',
  'take',
  'toStore',
  'unload',
  'return',
  'toAphids',
  'tend',
  'toWaste',
  'pickWaste',
  'toMidden',
  'dump',
  'doze',
  'toPantry',
  'fill',
  'toBrood',
  'feed',
  'toQueen',
  'feedQueen',
  'fetchBrood',
  'pickBrood',
  'carryBrood',
  'dropBrood',
  'leave',
  'carryAphid',
  'placeAphid',
  'toDig',
  'digSoil',
  'toMound',
  'dropSoil',
  'toBarnSoil',
  'takeBarnSoil',
  'carryBarnSoil',
  'placeBarnSoil',
  'toRally',
  'stalk',
  'seize',
  'fight',
  'layTrail',
  'carryEggIn',
  'dropEgg',
  'carryEggOut',
  'placeEgg',
  'toBuildSoil',
  'takeBuildSoil',
  'carryBuildSoil',
  'placeBuildSoil',
  'toDepot',
  'dropDepot',
  'settle',
] as const;
/**
 * Where an ant is in its task: the actions of docs/ARCHITECTURE.md "NPC-hangyák" (`MoveTo`,
 * `PickUp`, `Drop`, `Tend`, `Wait`) as the steps of a trip. Hauling is toFood → approach →
 * take → toStore → unload; tending is toAphids → tend → toStore → unload; cleaning is
 * toWaste → pickWaste → toMidden → dump (M1-10); scouting is patrol (… the steps of a trip,
 * when it finds food or aphids) → return. In the nest an ant wanders, and dozes at night
 * (M1-12). A nurse (M2-02) fills its crop in the store chamber and feeds the larvae or the
 * queen: toPantry → fill → toBrood → feed, or toQueen → feedQueen; or it carries the young to
 * the chamber that suits them: fetchBrood → pickBrood → carryBrood → dropBrood. An ant that
 * leaves for good walks to the garden's edge (leave, M2-03). A tender carries an aphid to a new
 * plant: carryAphid → placeAphid (M2-08c). One on its way out takes a pellet along for the
 * aphids' barn: toBarnSoil → takeBarnSoil → carryBarnSoil → placeBarnSoil → tend (M3-02b).
 * One in a squad walks to its place: toRally (MS-05), or hunts: stalk → seize → fight (MS-09).
 * A tender carries an aphid's egg into the nest in the autumn (carryEggIn → dropEgg) and back to
 * its plant from the spring on (carryEggOut → placeEgg → tend; M10-01). A digger builds the
 * colony's earthworks from the mound's soil: toBuildSoil → takeBuildSoil → carryBuildSoil →
 * placeBuildSoil (M8-02). A hauler may put its load down in a depot: take → toDepot →
 * dropDepot (M8-03). In a big colony one with nothing to do looks for a free place to stand in
 * its chamber: wander → settle (M8-05).
 */
export type Step = (typeof STEPS)[number];
export const STEP_WANDER = 0;
export const STEP_PATROL = 1;
export const STEP_TO_FOOD = 2;
export const STEP_APPROACH = 3;
export const STEP_TAKE = 4;
export const STEP_TO_STORE = 5;
export const STEP_UNLOAD = 6;
export const STEP_RETURN = 7;
export const STEP_TO_APHIDS = 8;
export const STEP_TEND = 9;
export const STEP_TO_WASTE = 10;
export const STEP_PICK_WASTE = 11;
export const STEP_TO_MIDDEN = 12;
export const STEP_DUMP = 13;
export const STEP_DOZE = 14;
/** Nursing (M2-02): to the store chamber, filling the crop there, to the young, feeding them. */
export const STEP_TO_PANTRY = 15;
export const STEP_FILL = 16;
export const STEP_TO_BROOD = 17;
export const STEP_FEED = 18;
export const STEP_TO_QUEEN = 19;
export const STEP_FEED_QUEEN = 20;
export const STEP_FETCH_BROOD = 21;
export const STEP_PICK_BROOD = 22;
export const STEP_CARRY_BROOD = 23;
export const STEP_DROP_BROOD = 24;
export const STEP_LEAVE = 25;
/** Carrying an aphid to a new plant, and putting it down there (M2-08c). */
export const STEP_CARRY_APHID = 26;
export const STEP_PLACE_APHID = 27;
/** Digging (M3-01): to the front of the marked place, a pellet dug, out to the entrance, dropped. */
export const STEP_TO_DIG = 28;
export const STEP_DIG_SOIL = 29;
export const STEP_TO_MOUND = 30;
export const STEP_DROP_SOIL = 31;
/** The aphid barn (M3-02b): to the mound for a pellet, up to the aphids with it, put on. */
export const STEP_TO_BARN_SOIL = 32;
export const STEP_TAKE_BARN_SOIL = 33;
export const STEP_CARRY_BARN_SOIL = 34;
export const STEP_PLACE_BARN_SOIL = 35;
export const STEP_TO_RALLY = 36;
/** To a ring round the insect or after it, to its side, holding on to it (MS-09). */
export const STEP_STALK = 37;
export const STEP_SEIZE = 38;
export const STEP_FIGHT = 39;
/** Along the player's line, laying the trail (MS-06). */
export const STEP_LAY_TRAIL = 40;
/** An aphid's egg to the nest, or back to its plant (M10-01). */
export const STEP_CARRY_EGG_IN = 41;
export const STEP_DROP_EGG = 42;
export const STEP_CARRY_EGG_OUT = 43;
export const STEP_PLACE_EGG = 44;
/** The earthworks (M8-02): to the mound for a pellet, out to the works with it, put on. */
export const STEP_TO_BUILD_SOIL = 45;
export const STEP_TAKE_BUILD_SOIL = 46;
export const STEP_CARRY_BUILD_SOIL = 47;
export const STEP_PLACE_BUILD_SOIL = 48;
/** A load into a depot instead of home (M8-03). */
export const STEP_TO_DEPOT = 49;
export const STEP_DROP_DEPOT = 50;
/** To a free place on the chamber's walls, and resting there (M8-05). */
export const STEP_SETTLE = 51;
