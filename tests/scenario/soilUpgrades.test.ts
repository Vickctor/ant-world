import { GameContainer } from '@app/GameContainer';
import type { LocalSimulationPort } from '@application/LocalSimulationPort';
import { UPGRADE_BALANCE } from '@content/balance/upgrades';
import { NEST_SLICE } from '@content/blueprints/nestSlice';
import type { DomainEvent } from '@domain/core/DomainEvent';
import { CARRY_SOIL_CODE, STEP_CARRY_BARN_SOIL, TASK_DIG } from '@domain/labor/AntAgents';
import { inMark } from '@domain/nest/NestDigging';
import { SUN_BOX } from '@domain/nest/SunChamber';
import type { UpgradeId } from '@domain/projects/Upgrade';
import type { SaveGame } from '@domain/sim/SaveGame';
import { AIR } from '@domain/soil/SoilMaterial';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';
import { resumeAt } from '../support/resumeGame';

/**
 * The upgrades built of soil, end to end (M3-02b, ADR-0057): the tenders carry pellets up to
 * the first dandelion and the shell grows, live and away at about the same pace; the sun
 * chamber is dug by the diggers, and the pupae are taken there.
 */
const FPS = 60;
const SLOW_MS = 180_000;

/** A garden whose aphids are found, with `upgrade` started. */
function boot(upgrade: UpgradeId) {
  const clock = new FakeClock();
  const first = new ManualFrames(clock);
  const fresh = new GameContainer(
    { seed: 3, phase: 'established', debug: true },
    { wallClock: clock, frames: first, calendar: DAYTIME_CALENDAR },
  );
  fresh.start();
  first.frame(0);
  first.frames(2 * FPS);
  fresh.port.send({ type: 'DebugSetWeather', kind: 'clear' });
  first.frames(2);
  const save = (fresh.port as LocalSimulationPort).save(fresh.loop.pendingMs);
  const colony = save.world.colony;
  if (!colony) throw new Error('a colony expected');
  const { projects } = colony;
  const started: SaveGame = {
    ...save,
    world: {
      ...save.world,
      colony: { ...colony, projects: { ...projects, building: upgrade } },
      aphids: save.world.aphids?.map((c) => ({ ...c, known: true, count: 40 })) ?? null,
    },
  };
  const { game, frames } = resumeAt(started, clock);
  const { jobs } = game.work.labor;
  if (!jobs.find('tendAphids', 0)) jobs.post('tendAphids', 0, 6);
  const told: DomainEvent[] = [];
  game.port.on('UpgradeDone', (event) => told.push(event));
  game.port.on('CommandRejected', (event) => told.push(event));
  const item = () =>
    game.port.query({ type: 'Upgrades' })?.items.find((upgraded) => upgraded.id === upgrade);
  return { game, frames, clock, told, item, progress: () => item()?.progress ?? 0 };
}

describe('the aphid barn', () => {
  it(
    'grows with every pellet a tender carries up, and the save keeps it',
    () => {
      const { game, frames, clock, progress } = boot('aphidBarn');
      const { agents } = game.work.labor;
      const barn = () => game.port.query({ type: 'Aphids' })?.barn ?? null;
      expect(barn()).toBeNull();
      let carrying = 0;
      for (let s = 0; s < 60 * 60; s++) {
        frames.frames(FPS);
        for (let i = 0; i < agents.count; i++) {
          if (agents.step[i] !== STEP_CARRY_BARN_SOIL) continue;
          expect(agents.carryKind[i]).toBe(CARRY_SOIL_CODE);
          carrying++;
        }
      }
      expect(carrying).toBeGreaterThan(0);
      const { pellets } = UPGRADE_BALANCE.upgrades.aphidBarn;
      const laid = progress() * pellets;
      expect(laid).toBeCloseTo(Math.round(laid), 6);
      expect(laid).toBeGreaterThan(5);
      expect(barn()?.share).toBeCloseTo(progress(), 9);
      expect(barn()?.lumps.length).toBeGreaterThan(300);
      const save = (game.port as LocalSimulationPort).save(game.loop.pendingMs);
      const again = resumeAt(save, clock);
      expect(again.game.port.query({ type: 'StateHash' })).toBe(
        game.port.query({ type: 'StateHash' }),
      );
      // Away the tenders' trips bring about as many.
      const away = boot('aphidBarn');
      away.game.debug?.away.controller.jump(60);
      away.frames.frame();
      const far = away.progress() * pellets;
      expect(far / laid).toBeGreaterThan(0.6);
      expect(far / laid).toBeLessThan(1.6);
    },
    SLOW_MS,
  );

  it(
    'is finished in a day or so away, and then no more soil goes up',
    () => {
      const { game, frames, told, item } = boot('aphidBarn');
      let hours = 0;
      for (; hours < 72 && (item()?.level ?? 0) < 1; hours++) {
        game.debug?.away.controller.jump(60);
        frames.frame();
      }
      // Its first level; the second is made from the surplus (M5-04).
      expect(item()?.level).toBe(1);
      expect(hours).toBeGreaterThan(2);
      expect(hours).toBeLessThan(24);
      expect(game.port.query({ type: 'Aphids' })?.barn?.share).toBe(1);
      expect(told).not.toContainEqual(expect.objectContaining({ type: 'CommandRejected' }));
    },
    SLOW_MS,
  );
});

describe('the sun chamber', () => {
  it(
    'is marked, dug and kept for its upgrade, and the pupae are taken there',
    () => {
      const { game, frames, told, item, progress } = boot('sunChamber');
      frames.frames(3 * FPS);
      const marks = () => game.port.query({ type: 'Digging' })?.marks ?? [];
      expect(marks()).toMatchObject([{ ...SUN_BOX, purpose: 'brood', upgrade: 'sunChamber' }]);
      // Neither taken away nor built over.
      const id = marks()[0]?.id ?? 0;
      game.port.send({ type: 'ClearDigMark', markId: id });
      frames.frames(2);
      expect(told).toMatchObject([{ type: 'CommandRejected', reason: 'no-change' }]);
      expect(marks()).toHaveLength(1);
      const { agents } = game.work.labor;
      let digging = 0;
      for (let s = 0; s < 20 * 60; s++) {
        frames.frames(FPS);
        for (let i = 0; i < agents.count; i++) if (agents.task[i] === TASK_DIG) digging++;
      }
      expect(digging).toBeGreaterThan(0);
      const begun = progress();
      expect(begun).toBeGreaterThan(0);
      expect(begun).toBeLessThan(0.5);
      // The rest at once: the way from the entrance shaft and the chamber.
      const grid = game.world.nest;
      const back = grid.sz - NEST_SLICE.chamberDepthVoxels;
      const y = (SUN_BOX.y0 + SUN_BOX.y1) / 2;
      for (let z = back; z < grid.sz; z++) {
        for (let x = 74; x < SUN_BOX.x0; x++) {
          for (let dy = -1; dy <= 1; dy++) grid.set(grid.index(x, y + dy, z), AIR);
        }
      }
      frames.frames(2 * FPS);
      expect(progress()).toBeGreaterThan(begun);
      expect(progress()).toBeLessThan(1);
      const mark = marks()[0];
      if (!mark) throw new Error('the mark expected');
      for (let z = back; z < grid.sz; z++) {
        for (let my = mark.y0; my <= mark.y1; my++) {
          for (let x = mark.x0; x <= mark.x1; x++) {
            if (inMark(mark, x, my)) grid.set(grid.index(x, my, z), AIR);
          }
        }
      }
      frames.frames(4 * FPS);
      expect(item()?.state).toBe('done');
      expect(told).toContainEqual({ type: 'UpgradeDone', upgrade: 'sunChamber' });
      expect(marks()).toEqual([]);
      const chambers = () => game.port.query({ type: 'Chambers' })?.chambers ?? [];
      const sun = () => chambers().find((chamber) => chamber.sunny);
      const nest = chambers().find((chamber) => chamber.queen)?.tempC ?? 0;
      // Warmer than the queen's chamber: the stone's 5 °C on the soil's at its depth (M4-02).
      expect(sun()?.tempC ?? 0).toBeGreaterThan(nest);
      for (let k = 0; k < 2; k++) {
        game.port.send({ type: 'DebugAddBrood', stage: 'pupa', count: 10 });
      }
      for (let m = 0; m < 30 && (sun()?.young?.pupa ?? 0) === 0; m++) frames.frames(60 * FPS);
      expect(sun()?.young?.pupa).toBeGreaterThan(0);
    },
    SLOW_MS,
  );
});
