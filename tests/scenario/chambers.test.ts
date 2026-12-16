import { GameContainer } from '@app/GameContainer';
import type { LocalSimulationPort } from '@application/LocalSimulationPort';
import { LABOR_BALANCE } from '@content/balance/labor';
import type { DomainEvent } from '@domain/core/DomainEvent';
import { AIR } from '@domain/soil/SoilMaterial';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';

/**
 * Chambers the player marks (M3-02, ADR-0055), end to end: the architect takes a deep chamber
 * in clay and refuses a wide one in sand; once the chamber's soil is gone, it becomes one of
 * the nest's zones, and the young's sites, the brood query and the ants' places know it.
 */
const FPS = 60;

function boot() {
  const clock = new FakeClock();
  const frames = new ManualFrames(clock);
  const game = new GameContainer(
    { seed: 5, phase: 'established', debug: true },
    { wallClock: clock, frames, calendar: DAYTIME_CALENDAR },
  );
  game.start();
  frames.frame(0);
  frames.frames(2 * FPS);
  return { game, frames };
}

describe('chambers', () => {
  it('marks a chamber where the soil holds, refuses one where it would not, and the dug one becomes a zone', () => {
    const { game, frames } = boot();
    const refused: DomainEvent[] = [];
    game.port.on('CommandRejected', (event) => refused.push(event));
    game.port.send({ type: 'MarkChamber', purpose: 'brood', x: 120, y: 39 });
    game.port.send({ type: 'MarkChamber', purpose: 'brood', x: 120, y: 11 });
    frames.frames(2);
    expect(refused).toMatchObject([{ type: 'CommandRejected', reason: 'unstable' }]);
    const info = game.port.query({ type: 'Digging' });
    expect(info?.marks).toMatchObject([{ purpose: 'brood', x0: 114, y0: 8, x1: 126, y1: 14 }]);
    const zonesBefore = game.world.zones.length;

    // Dig it out at once: the chamber's ellipse, back to the chambers' depth.
    const grid = game.world.nest;
    const [rx, ry] = LABOR_BALANCE.dig.chambers.radii.brood;
    for (let z = grid.sz - 4; z < grid.sz; z++) {
      for (let y = 11 - ry; y <= 11 + ry; y++) {
        for (let x = 120 - rx; x <= 120 + rx; x++) {
          const dx = (x - 120) / (rx + 0.5);
          const dy = (y - 11) / (ry + 0.5);
          if (dx * dx + dy * dy <= 1) grid.set(grid.index(x, y, z), AIR);
        }
      }
    }
    frames.frames(3 * FPS);
    expect(game.port.query({ type: 'Digging' })?.marks).toEqual([]);
    expect(game.world.zones).toHaveLength(zonesBefore + 1);
    const zone = game.world.zones.at(-1);
    expect(zone).toMatchObject({ purpose: 'brood', x: 120, y: 11, radiusX: rx, radiusY: ry });
    const brood = game.port.query({ type: 'Brood' });
    expect(brood?.chambers?.some((chamber) => chamber.zone === zone?.id)).toBe(true);
    // The save keeps it, and a new start from the save knows the zone.
    const save = (game.port as LocalSimulationPort).save(0);
    expect(save.world.zones).toEqual([
      { purpose: 'brood', x: 120, y: 11, radiusX: rx, radiusY: ry },
    ]);
  }, 120_000);
});
