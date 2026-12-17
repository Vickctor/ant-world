import { GameContainer } from '@app/GameContainer';
import type { LocalSimulationPort } from '@application/LocalSimulationPort';
import { HudPresenter } from '@application/presenters/HudPresenter';
import { type Calendar, FixedOffsetCalendar } from '@domain/time/Calendar';
import { yearDayOf } from '@domain/time/Season';
import type { CalendarMode } from '@domain/time/SeasonClock';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';
import { resumeAt, stateHash } from '../support/resumeGame';

/**
 * The seasons (M4-01, ADR-0078; the owner's choices of 2026-12-17): a garden year begins in
 * early summer and a season lasts ten days; the sun follows the garden's season, the clock the
 * player's; the debug panel shifts the date; the weather and the food follow the season, the
 * same live and away; a save keeps the year.
 */
const FPS = 60;

function boot(year: CalendarMode = 'garden', calendar: Calendar = DAYTIME_CALENDAR) {
  const clock = new FakeClock();
  const frames = new ManualFrames(clock);
  const game = new GameContainer(
    { seed: 11, phase: 'established', debug: true, year },
    { wallClock: clock, frames, calendar },
  );
  game.start();
  frames.frame(0);
  frames.frames(FPS);
  return { game, frames, clock };
}

const season = (game: GameContainer) => {
  const info = game.port.query({ type: 'Season' });
  if (!info) throw new Error('a year expected');
  return info;
};

const dayLength = (game: GameContainer) => {
  const day = game.port.query({ type: 'Day' });
  if (!day) throw new Error('a day expected');
  return day.sunsetMin - day.sunriseMin;
};

function away(game: GameContainer, frames: ManualFrames, hours: number) {
  game.debug?.away.controller.jump(hours * 60);
  frames.frame();
  frames.frames(FPS);
  const absence = game.port.query({ type: 'Absence' });
  if (!absence) throw new Error('an absence expected');
  return absence;
}

describe('the seasons', () => {
  it('begin a garden year on 1 June, and run nine garden days a day', () => {
    const { game, frames } = boot();
    const start = season(game);
    expect(start).toMatchObject({ mode: 'garden', season: 'summer', part: 'early', month: 6 });
    expect(start.dayOfMonth).toBe(1);
    expect(start.airC).toBeGreaterThan(10);
    expect(start.airC).toBeLessThan(30);
    expect(new HudPresenter(game.port).getSnapshot().season).toMatchObject({ season: 'summer' });
    away(game, frames, 24);
    const next = season(game);
    expect(next.dayOfYear - start.dayOfYear).toBeGreaterThanOrEqual(8);
    expect(next.dayOfYear - start.dayOfYear).toBeLessThanOrEqual(10);
  });

  it('turn to winter on the debug panel: short days, cold air, grey skies, little food', () => {
    const summer = boot();
    const summerDay = dayLength(summer.game);
    const summerFood = away(summer.game, summer.frames, 48).foodAppeared;

    const { game, frames } = boot();
    game.port.send({ type: 'DebugSetDate', dayOfYear: yearDayOf(1, 15) });
    frames.frames(FPS);
    expect(season(game)).toMatchObject({ season: 'winter', part: 'mid', month: 1 });
    expect(season(game).airC).toBeLessThan(8);
    // The sun follows the garden's season: about 9 hours of day in January, 16 in June.
    expect(dayLength(game)).toBeLessThan(summerDay - 5 * 60);
    const absence = away(game, frames, 48);
    expect(absence.weatherHours.heat + absence.weatherHours.drought).toBe(0);
    // Mostly grey: overcast outweighs clear in winter (the snow's share: the chain's tests).
    expect(absence.weatherHours.overcast).toBeGreaterThan(absence.weatherHours.clear);
    // Little food, and below 5 °C nobody goes out to see it (M4-02).
    expect(absence.foodAppeared).toBeLessThan(summerFood * 0.5);
  }, 120_000);

  it('lay snow on the ground in a winter snowfall (M4-01b)', () => {
    const { game, frames } = boot();
    // The climate's first run, once a second, starts the weather that the panel holds.
    frames.frames(FPS);
    game.port.send({ type: 'DebugSetDate', dayOfYear: yearDayOf(1, 15) });
    game.port.send({ type: 'DebugSetWeather', kind: 'snow' });
    frames.frames(FPS);
    away(game, frames, 3);
    const snowMm = game.port.query({ type: 'Moisture' })?.snowMm ?? 0;
    // About 8 mm an hour; the climate's tests show it the same live and in one long step.
    expect(snowMm).toBeGreaterThan(15);
    expect(snowMm).toBeLessThan(30);
  });

  it('are kept by the save: the year, the shift and the hash', () => {
    const { game, frames, clock } = boot();
    game.port.send({ type: 'DebugSetDate', dayOfYear: yearDayOf(10, 10) });
    frames.frames(FPS);
    const save = (game.port as LocalSimulationPort).save(game.loop.pendingMs);
    expect(save.config.calendar.mode).toBe('garden');
    expect(save.world.season?.shiftDays).toBeGreaterThan(0);
    const resumed = resumeAt(save, clock);
    expect(season(resumed.game)).toEqual(season(game));
    for (let k = 0; k < 30; k++) {
      frames.frame(1_000 / FPS);
      resumed.frames.frame(1_000 / FPS);
    }
    expect(stateHash(resumed.game)).toBe(stateHash(game));
  });

  it('follow the player’s date on the real calendar', () => {
    // The fake clock stands in January 2027.
    const { game } = boot('real', new FixedOffsetCalendar());
    expect(season(game)).toMatchObject({ mode: 'real', season: 'winter', month: 1 });
  });
});
