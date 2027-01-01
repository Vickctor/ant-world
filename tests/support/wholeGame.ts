import { GameContainer } from '@app/GameContainer';
import type { UpgradeInfo } from '@application/queries/upgradeAnswers';
import type { DifficultyId } from '@domain/difficulty/DifficultyPolicy';
import type { FlightResult } from '@domain/flight/NuptialFlight';
import type { UpgradeId } from '@domain/projects/Upgrade';
import { FixedOffsetCalendar } from '@domain/time/Calendar';
import { dig, shareWork } from './crewPlayer';
import { FakeClock, ManualFrames } from './fakePlatform';
import { chooseGrounds } from './foragingPlayer';
import { markChamber, playLevels } from './levelPlayer';
import { hunt } from './summerWeek';

const MS_PER_MINUTE = 60_000;
const MINUTES_PER_DAY = 24 * 60;
/** A live visit a day: a quarter of an hour, in 20 ms steps, played in so many parts. */
const VISIT_MIN = 15;
const VISIT_PARTS = 15;
const PART_FRAMES = (VISIT_MIN * MS_PER_MINUTE) / 20 / VISIT_PARTS;
const LOOK_EVERY_HOURS = 4;
/** Central European summer time. */
const ZONE_MIN = 120;
/** The days of the year the player rations the food for (from November to March). */
const WINTER = { from: 304, to: 90 };
/** What the flight asks for comes first, then what helps the colony most. */
const WISHES: readonly UpgradeId[] = ['larvaFeast', 'queenCare'];

/** The colony at the end of a real day. */
export interface GameDay {
  readonly day: number;
  readonly yearDay: number;
  readonly ants: number;
  readonly brood: number;
  readonly sugar: number;
  readonly protein: number;
  /** The growth levels reached. */
  readonly level: number;
  /** What the flight still lacks, or how far the winged ants are. */
  readonly flight: string;
  /** Hatched and lost that day, and what of. */
  readonly hatched: number;
  readonly lost: string;
  /** How well the young are fed and looked after (%). */
  readonly fed: number;
  readonly care: number;
  /** Each work's workers, and the nurses at the young of those wanted. */
  readonly crew: string;
}

interface Tally {
  day: number;
  hatched: number;
  lost: Record<string, number>;
}

/** The garden's year in real days: ten a season. */
export const YEAR_DAYS = 40;

export interface WholeGame {
  readonly days: readonly GameDay[];
  readonly flight: FlightResult | null;
  /** The real day of the flight, from 1; null: none within `most` days. */
  readonly flightDay: number | null;
  /** The player's own time until the flight (min): the daily visits. */
  readonly playedMin: number;
  /** The colony died out on this day. */
  readonly lostOn: number | null;
  /** Each upgrade made, and the day. */
  readonly made: readonly string[];
}

/**
 * A whole game from fresh soil to the first nuptial flight (M11-05), in the garden year: the
 * player visits once a day for a quarter of an hour, sees to the growth levels, the upgrades, the
 * grounds and the hunts, and from then on waits for a good summer's day to let the winged ants go.
 */
export function wholeGame(difficulty: DifficultyId, seed: number, most = 60): WholeGame {
  const clock = new FakeClock();
  clock.wall = Date.UTC(2027, 5, 1, 9, 0);
  const frames = new ManualFrames(clock);
  const game = new GameContainer(
    { seed, phase: 'established', debug: true, difficulty, nest: 'fresh', year: 'garden' },
    { wallClock: clock, frames, calendar: new FixedOffsetCalendar(ZONE_MIN) },
  );
  game.start();
  frames.frame(0);
  const made: string[] = [];
  const tally: Tally = { day: 1, hatched: 0, lost: {} };
  const lose = (cause: string, count: number) => {
    if (count > 0) tally.lost[cause] = (tally.lost[cause] ?? 0) + count;
  };
  game.port.on('AntDeparted', ({ cause }) => lose(cause, 1));
  game.port.on('AntHatched', () => tally.hatched++);
  const days: GameDay[] = [];
  let flightDay: number | null = null;
  const over = (lostOn: number | null): WholeGame => ({
    ...{ days, flightDay, lostOn, made },
    flight: game.port.query({ type: 'Flight' })?.results[0] ?? null,
    playedMin: (flightDay ?? lostOn ?? most) * VISIT_MIN,
  });
  for (; tally.day <= most; tally.day++) {
    Object.assign(tally, { lost: {}, hatched: 0 });
    visit(game, frames);
    for (let left = MINUTES_PER_DAY - VISIT_MIN; left > 0; ) {
      const minutes = Math.min(left, LOOK_EVERY_HOURS * 60);
      game.debug?.away.controller.jump(minutes);
      frames.frame();
      const absence = game.port.query({ type: 'Absence' });
      tally.hatched += absence?.hatched ?? 0;
      for (const [cause, count] of Object.entries(absence?.departed ?? {})) lose(cause, count);
      fly(game, frames);
      left -= minutes;
    }
    days.push(dayOf(game, tally));
    for (const { id, level } of game.port.query({ type: 'Upgrades' })?.items ?? []) {
      const line = `${id}${level}`;
      if (level > 0 && !made.some((one) => one.endsWith(`:${line}`)))
        made.push(`${tally.day}:${line}`);
    }
    if (flown(game)) flightDay ??= tally.day;
    if ((game.port.query({ type: 'Brood' })?.ants ?? 0) === 0) return over(tally.day);
    // On to the end of the garden's year after the flight: the colony lives on.
    if (flightDay !== null && tally.day >= YEAR_DAYS) break;
  }
  return over(null);
}

function visit(game: GameContainer, frames: ManualFrames): void {
  const { port } = game;
  const step = () => frames.frames(3);
  chooseGrounds(port);
  shareWork(port);
  // The winter's stores must last: the ration is cut when it gets cold, as the journal advises.
  const yearDay = port.query({ type: 'Season' })?.yearDay ?? 0;
  const wintering = yearDay > WINTER.from || yearDay < WINTER.to;
  port.send({ type: 'SetRation', level: wintering ? 'lean' : 'full' });
  // The growth level's chambers come first; `playLevels` marks them.
  const needs = port.query({ type: 'Growth' });
  const awaited =
    needs?.told &&
    needs.needs.some(({ need, have }) => need.kind === 'chamber' && have < need.count);
  if (!awaited) dig(port, (purpose) => markChamber(port, purpose, step));
  for (let part = 0; part < VISIT_PARTS; part++) {
    playLevels(port, step);
    build(game);
    hunt(game);
    fly(game, frames);
    frames.frames(PART_FRAMES);
  }
}

/** The next upgrade: the flight's first, then the cheapest, once the next level's points are kept. */
function build(game: GameContainer): void {
  const info = game.port.query({ type: 'Upgrades' });
  if (!info || info.building) return;
  const open = info.items.filter(({ state }) => state === 'open');
  const wish = open.find(({ id, level }) => WISHES.includes(id) && level === 0);
  const kept = game.port.query({ type: 'Growth' })?.points ?? 0;
  const free = (item: UpgradeInfo) => info.points - item.next.points >= kept;
  const next = wish ?? open.filter(free).sort((a, b) => a.next.points - b.next.points)[0];
  if (next) game.port.send({ type: 'StartProject', upgrade: next.id });
}

/** On a good day, or a fair one late in the season: guards to the mound, and off they go. */
function fly(game: GameContainer, frames: ManualFrames): void {
  const { port } = game;
  const info = port.query({ type: 'Flight' });
  if (!info || info.swarm || info.day.stop !== null || info.day.count < 2) return;
  const squads = port.query({ type: 'Squads' });
  for (const { slot } of squads?.squads ?? []) port.send({ type: 'DisbandSquad', slot });
  frames.frames(50);
  const count = Math.min(info.guardSize, port.query({ type: 'Squads' })?.free ?? 0);
  const { x, z } = info.post;
  if (count > 0) port.send({ type: 'FormSquad', x, z, count, foodId: null, preyId: null });
  // A minute for the guards to get there.
  frames.frames(3_000);
  port.send({ type: 'StartFlight' });
  frames.frames(50 * 60 * 11);
}

const flown = (game: GameContainer) =>
  (game.port.query({ type: 'Flight' })?.results.length ?? 0) > 0;

function dayOf(game: GameContainer, { day, hatched, lost }: Tally): GameDay {
  const { port } = game;
  const brood = port.query({ type: 'Brood' });
  const needs = port.query({ type: 'Needs' });
  return {
    ...{ day, hatched },
    lost: Object.entries(lost)
      .map(([cause, count]) => `${cause}${count}`)
      .join(' '),
    fed: Math.round((brood?.fed ?? 0) * 100),
    crew: `${Object.values(port.query({ type: 'Directives' })?.shares ?? {}).join('/')} n${brood?.nurses ?? 0}/${brood?.nursesWanted ?? 0} e${brood?.eggs} l${brood?.larvae} p${brood?.pupae}`,
    care: Math.round((brood?.care ?? 0) * 100),
    yearDay: Math.floor(port.query({ type: 'Season' })?.yearDay ?? 0),
    ants: brood?.ants ?? 0,
    brood: (brood?.eggs ?? 0) + (brood?.larvae ?? 0) + (brood?.pupae ?? 0),
    sugar: Math.round(needs?.sugar.level ?? 0),
    protein: Math.round(needs?.protein.level ?? 0),
    level: port.query({ type: 'Growth' })?.level ?? -1,
    flight: flightLine(game),
  };
}

function flightLine(game: GameContainer): string {
  const info = game.port.query({ type: 'Flight' });
  if (!info) return '';
  if (info.alates) return `wings ${Math.round(info.alates.grown * 100)}%`;
  const { workers, queen, plenty, nursery } = info.needs;
  return [
    workers.met ? '' : 'w',
    queen.met ? '' : queen.grownUp ? 'q-strength' : 'q-age',
    plenty.met ? '' : `p${Math.round(plenty.hours)}`,
    nursery.met
      ? ''
      : `n${nursery.chambers}${nursery.missing.length > 0 ? `-${nursery.missing.join('+')}` : ''}`,
  ]
    .filter(Boolean)
    .join(' ');
}
