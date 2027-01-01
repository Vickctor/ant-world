import { COLONY_ROOM } from '@content/balance/colony';
import { STORE_ROOM } from '@content/balance/needs';
import type {
  ChamberFood,
  ChamberInfo,
  ChamberState,
  ChambersInfo,
  ChamberUse,
} from '../chamberInfo';
import type { DigMarkInfo } from '../diggingInfo';

/** What takes up room in the nest. */
export type NestGaugeKind = 'ants' | 'young' | 'sugar' | 'protein' | 'materials';

/** How much of its room something takes up, in whole numbers (ants, young or mg). */
export interface NestGauge {
  readonly kind: NestGaugeKind;
  readonly used: number;
  readonly room: number;
  readonly percent: number;
  readonly state: ChamberState;
}

/** Whether `kind` is something the nest stores, told in mg and not in percent (M8-27). */
export function isStored(kind: NestGaugeKind): kind is 'sugar' | 'protein' | 'materials' {
  return kind === 'sugar' || kind === 'protein' || kind === 'materials';
}

/** What a chamber is called: its use, or the sun chamber. */
export type NestChamberKind = ChamberUse | 'sun';

/** A chamber on the nest's map and in its list. */
export interface NestChamber {
  readonly id: number;
  readonly kind: NestChamberKind;
  /** Its middle and radii on the slice (grid voxels, y up). */
  readonly x: number;
  readonly y: number;
  readonly radiusX: number;
  readonly radiusY: number;
  readonly depthCm: number;
  /** What it keeps, against its room; none in a chamber the ants only rest in. */
  readonly gauges: readonly NestGauge[];
  readonly state: ChamberState;
  readonly queen: boolean;
  /** How many ants a rest chamber gives room for (M8-23); null in every other. */
  readonly restRoom: number | null;
  /** What lies in a waste chamber (M8-24), mg; null in every other. */
  readonly wasteMg: number | null;
}

/** The chambers of one kind, the shallowest first. */
export interface NestGroup {
  readonly kind: NestChamberKind;
  readonly chambers: readonly NestChamber[];
}

/** A marked chamber not dug out yet. */
export interface NestMark {
  readonly id: number;
  readonly kind: NestChamberKind | 'plain';
  readonly x: number;
  readonly y: number;
  readonly radiusX: number;
  readonly radiusY: number;
  readonly percentDug: number;
}

/** What the nest is shortest of, and whether a chamber for it is already marked. */
export interface NestAdvice {
  readonly kind: NestGaugeKind;
  readonly state: ChamberState;
  readonly digging: boolean;
}

/** The order the kinds of chamber are listed in. */
const KINDS: readonly NestChamberKind[] = [
  ...(['founding', 'queen', 'brood', 'sun', 'store'] as const),
  ...(['rest', 'wintering', 'treasury', 'waste', 'hollow'] as const),
];

/** `plenty`: the colony thrives on so much of it, a full store is no trouble (M8-25). */
export function nestGauge(
  kind: NestGaugeKind,
  used: number,
  room: number,
  plenty = false,
): NestGauge {
  const share = room > 0 ? used / room : 1;
  const by =
    share >= STORE_ROOM.closedFrom ? 'full' : share >= COLONY_ROOM.fillingFrom ? 'filling' : 'ok';
  return {
    kind,
    used: Math.round(used),
    room: Math.round(room),
    percent: Math.round(share * 100),
    state: plenty && by !== 'ok' ? 'plenty' : by,
  };
}

/** The whole nest's room: the grown ants', the young's, the foods' and the rare materials'. */
export function nestGauges(
  info: ChambersInfo,
  ants: { readonly ants: number; readonly room: number } | null,
): NestGauge[] {
  const gauges: NestGauge[] = [];
  if (ants && ants.room > 0) gauges.push(nestGauge('ants', ants.ants, ants.room));
  if (info.youngRoom > 0) gauges.push(nestGauge('young', info.young, info.youngRoom));
  for (const food of ['sugar', 'protein'] as const) {
    let used = 0;
    let room = 0;
    for (const chamber of info.chambers) {
      used += chamber.food?.[food].mg ?? 0;
      room += chamber.food?.[food].roomMg ?? 0;
    }
    if (room > 0) gauges.push(nestGauge(food, used, room, food === 'sugar' && info.plenty));
  }
  const materials = materialsOf(info);
  if (materials) gauges.push(materials);
  return gauges;
}

/** Every chamber, grouped by what it is for. */
export function nestGroups(info: ChambersInfo, whole: readonly NestGauge[]): NestGroup[] {
  const materials = materialsOf(info);
  const all = info.chambers
    .map((chamber) => chamberOf(chamber, materials, whole))
    .sort((a, b) => a.depthCm - b.depthCm);
  return KINDS.map((kind) => ({
    kind,
    chambers: all.filter((chamber) => chamber.kind === kind),
  })).filter(({ chambers }) => chambers.length > 0);
}

/** The marked chambers still being dug; a way out's shaft is no chamber. */
export function nestMarks(marks: readonly DigMarkInfo[]): NestMark[] {
  return marks
    .filter((mark) => !mark.entrance)
    .map((mark) => ({
      id: mark.id,
      kind: mark.upgrade ? 'sun' : (mark.purpose ?? 'plain'),
      x: (mark.x0 + mark.x1) / 2,
      y: (mark.y0 + mark.y1) / 2,
      radiusX: (mark.x1 - mark.x0) / 2,
      radiusY: (mark.y1 - mark.y0) / 2,
      percentDug: Math.floor((1 - mark.leftVoxels / Math.max(1, mark.totalVoxels)) * 100),
    }));
}

/** The fullest of the gauges that begin to fill, or null while there is room for everything. */
export function nestAdvice(
  gauges: readonly NestGauge[],
  marks: readonly NestMark[],
): NestAdvice | null {
  let most: NestGauge | null = null;
  for (const gauge of gauges) {
    if (gauge.state !== 'ok' && gauge.state !== 'plenty' && gauge.percent > (most?.percent ?? 0))
      most = gauge;
  }
  if (!most) return null;
  const { kind, state } = most;
  return { kind, state, digging: marks.some((mark) => helps(mark, kind)) };
}

/** Whether the chamber being dug at `mark` gives room for `kind`; any does for the ants. */
function helps(mark: NestMark, kind: NestGaugeKind): boolean {
  if (kind === 'ants') return true;
  if (kind === 'young') return mark.kind === 'brood' || mark.kind === 'sun';
  return mark.kind === (kind === 'materials' ? 'treasury' : 'store');
}

function chamberOf(
  chamber: ChamberInfo,
  materials: NestGauge | null,
  whole: readonly NestGauge[],
): NestChamber {
  const { id, x, y, radiusX, radiusY, queen, restRoom, wasteMg } = chamber;
  const gauges = gaugesOf(chamber, materials, whole);
  return {
    ...{ id, x, y, radiusX, radiusY, queen, restRoom, wasteMg, gauges },
    kind: chamber.sunny ? 'sun' : chamber.use,
    depthCm: Math.round(chamber.depthMm / 10),
    state: fullest(gauges),
  };
}

/**
 * One chamber's food. The nearer chambers fill first, so a full one is as it should be: it is
 * marked only when the whole nest runs short of room for that food (M8-27).
 */
function foodGauge(
  kind: 'sugar' | 'protein',
  { mg, roomMg }: ChamberFood,
  whole: readonly NestGauge[],
): NestGauge {
  const gauge = nestGauge(kind, mg, roomMg);
  if (gauge.state === 'ok') return gauge;
  return { ...gauge, state: whole.find((all) => all.kind === kind)?.state ?? 'ok' };
}

function gaugesOf(
  chamber: ChamberInfo,
  materials: NestGauge | null,
  whole: readonly NestGauge[],
): NestGauge[] {
  const { young, food, winter } = chamber;
  const gauges: NestGauge[] = [];
  // One being emptied for another use has no room of its own (M8-23).
  if (young && young.room > 0)
    gauges.push(nestGauge('young', young.egg + young.larva + young.pupa, young.room));
  if (food) {
    // A food the chamber does not keep has no room there (M8-25b).
    if (food.sugar.roomMg > 0) gauges.push(foodGauge('sugar', food.sugar, whole));
    if (food.protein.roomMg > 0) gauges.push(foodGauge('protein', food.protein, whole));
  }
  // The treasuries share what they keep.
  if (chamber.use === 'treasury' && materials) gauges.push(materials);
  if (winter && gauges.length === 0) gauges.push(nestGauge('ants', winter.ants, winter.room));
  return gauges;
}

function materialsOf({ treasury }: ChambersInfo): NestGauge | null {
  if (!treasury) return null;
  const { resinMg, needlesMg, violetSeedMg, chitinMg, roomMg } = treasury;
  return nestGauge('materials', resinMg + needlesMg + violetSeedMg + chitinMg, roomMg);
}

function fullest(gauges: readonly NestGauge[]): ChamberState {
  if (gauges.some(({ state }) => state === 'full')) return 'full';
  if (gauges.some(({ state }) => state === 'filling')) return 'filling';
  return gauges.some(({ state }) => state === 'plenty') ? 'plenty' : 'ok';
}
