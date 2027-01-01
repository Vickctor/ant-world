import { GameContainer } from '@app/GameContainer';
import type { LocalSimulationPort } from '@application/LocalSimulationPort';
import { BIRD_BALANCE } from '@content/balance/bird';
import type { DomainEvent } from '@domain/core/DomainEvent';
import type { DifficultyId } from '@domain/difficulty/DifficultyPolicy';
import type { SaveGame } from '@domain/sim/SaveGame';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';

/** The hungry bird, end to end (MV-02, ADR-0171): the game, headless. */
const SLOW_MS = 120_000;
const DAY_MS = 86_400_000;
const TOLD = ['BirdComing', 'BirdStruck', 'BirdLeft', 'AntDeparted', 'FoodAppeared'] as const;

function boot(seed: number, difficulty: DifficultyId = 'normal') {
  const clock = new FakeClock();
  clock.wall = Math.floor(clock.wall / DAY_MS) * DAY_MS + 6 * 3_600_000;
  const frames = new ManualFrames(clock);
  const game = new GameContainer(
    { seed, phase: 'established', debug: true, workers: 200, difficulty },
    { wallClock: clock, frames, calendar: DAYTIME_CALENDAR },
  );
  game.start();
  frames.frame(0);
  game.port.send({ type: 'DebugSetWeather', kind: 'clear' });
  play(frames, 1_800);
  const events: DomainEvent[] = [];
  for (const type of TOLD) game.port.on(type, (event) => events.push(event));
  const of = (type: DomainEvent['type']) => events.filter((event) => event.type === type);
  return { game, frames, events, of };
}
type Game = ReturnType<typeof boot>;

/** Plays on in ten steps a second. */
function play(frames: ManualFrames, steps: number): void {
  for (let k = 0; k < steps; k++) frames.frame(100);
}

const alarmOf = ({ game }: Game) => game.port.query({ type: 'Alarm' });
const saveOf = ({ game }: Game): SaveGame => (game.port as LocalSimulationPort).save();
const workersOf = ({ game }: Game) =>
  (game.port.query({ type: 'Colony' })?.ants ?? []).filter(({ caste }) => caste === 'worker')
    .length;

/** Calls the hungry bird, as soon as no other is about. */
function call(run: Game): void {
  for (let k = 0; k < 900 && !alarmOf(run)?.bird; k++) {
    run.game.port.send({ type: 'DebugCallBird', hungry: true });
    run.frames.frame(100);
  }
}

function untilGone(run: Game): void {
  for (let k = 0; k < 2_000 && run.of('BirdLeft').length === 0; k++) run.frames.frame(100);
}

describe('the hungry bird', () => {
  it(
    'gives warning, picks up a few ants, and drops what the colony may carry home',
    () => {
      const run = boot(1);
      const before = workersOf(run);
      call(run);
      play(run.frames, 3);
      expect(run.of('BirdComing')).toHaveLength(1);
      expect(alarmOf(run)?.bird).toMatchObject({ landed: false });
      untilGone(run);
      const caught = run.of('BirdStruck').length;
      expect(caught).toBeGreaterThan(0);
      expect(caught).toBeLessThanOrEqual(BIRD_BALANCE.hungry.appetite[1]);
      expect(run.of('BirdLeft')).toMatchObject([{ caught }]);
      const eaten = run.of('AntDeparted').filter((e) => 'cause' in e && e.cause === 'bird');
      expect(eaten).toHaveLength(caught);
      expect(workersOf(run)).toBeLessThanOrEqual(before - caught);
      expect(run.of('FoodAppeared')).toContainEqual(expect.objectContaining({ kind: 'insect' }));
      expect(alarmOf(run)?.bird).toBeNull();
      expect(saveOf(run).world.birds).toMatchObject({ caught });
      play(run.frames, 40);
      expect(run.game.port.query({ type: 'Feather' })).not.toBeNull();
    },
    SLOW_MS,
  );

  it(
    'finds hardly anybody when the alarm calls them home in time',
    () => {
      // One far out may still be caught on its way home: told over four gardens.
      const caughtWith = (alarm: boolean) => {
        let caught = 0;
        for (const seed of [1, 2, 3, 4]) {
          const run = boot(seed);
          call(run);
          play(run.frames, 30);
          if (alarm) run.game.port.send({ type: 'SetAlarm', on: true });
          untilGone(run);
          expect(run.of('BirdLeft')).toHaveLength(1);
          caught += run.of('BirdStruck').length;
        }
        return caught;
      };
      const unwarned = caughtWith(false);
      expect(unwarned).toBeGreaterThanOrEqual(8);
      expect(caughtWith(true)).toBeLessThanOrEqual(unwarned / 4);
    },
    SLOW_MS,
  );

  it(
    'never comes in the kid mode: a called one only picks about',
    () => {
      const run = boot(1, 'kid');
      call(run);
      play(run.frames, 1_000);
      expect(run.of('BirdComing')).toEqual([]);
      expect(run.of('BirdStruck')).toEqual([]);
    },
    SLOW_MS,
  );
});
