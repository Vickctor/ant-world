import { GameContainer } from '@app/GameContainer';
import { FOREST_AREA_MAP } from '@content/blueprints/forestAreas';
import type { ForestArea } from '@domain/world/ForestAreas';
import { REGION_SURFACE } from '@domain/world/Region';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';

const FPS = 60;

describe('the forest’s areas under the ants’ feet (M7-04)', () => {
  it('slow the walking ants among the ferns and on the moss', () => {
    const clock = new FakeClock();
    const frames = new ManualFrames(clock);
    const game = new GameContainer(
      // A seed whose ants walk much on the moss as well: with some hardly any does.
      { seed: 7, phase: 'established', debug: true, workers: 120 },
      { wallClock: clock, frames, calendar: DAYTIME_CALENDAR },
    );
    game.start();
    frames.frame(0);
    const { agents, moves } = game.work.labor;
    const { areas } = game.world.ground;
    if (!areas) throw new Error('no areas');
    const paces: Record<ForestArea, number[]> = { plain: [], ferny: [], mossy: [], flowery: [] };
    const was = new Float32Array(agents.count * 3);
    const now = new Float32Array(3);
    for (let s = 0; s < 1_200; s++) {
      for (let i = 0; i < agents.count; i++) moves.position(i, was, i * 3);
      frames.frames(FPS / 2);
      for (let i = 0; i < agents.count; i++) {
        moves.position(i, now, 0);
        const [x = 0, , z = 0] = now;
        if (Math.hypot(x, z) < 300) continue;
        const area = areas.at(x, z);
        const [px, pz] = [was[i * 3] ?? 0, was[i * 3 + 2] ?? 0];
        if (moves.region[i] !== REGION_SURFACE || areas.at(px, pz) !== area) continue;
        const share = Math.hypot(x - px, z - pz) / 0.5 / (moves.speed[i] ?? 1);
        if (share > 0.3) paces[area].push(share);
      }
    }
    game.dispose();
    const { pace } = FOREST_AREA_MAP;
    const usual = (area: ForestArea) => {
      const all = paces[area].toSorted((a, b) => a - b);
      return all[Math.floor(all.length / 2)] ?? 0;
    };
    for (const area of ['ferny', 'mossy'] as const) {
      expect(paces[area].length).toBeGreaterThan(50);
      expect(usual(area) / usual('plain')).toBeGreaterThan(pace[area] - 0.06);
      expect(usual(area) / usual('plain')).toBeLessThan(pace[area] + 0.06);
    }
  });
});
