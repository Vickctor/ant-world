import { GameContainer } from '@app/GameContainer';
import { SNAPSHOT_POSE_FLOATS, SNAPSHOT_VISUAL_BYTES } from '@domain/sim/RenderSnapshot';
import { yearDayOf } from '@domain/time/Season';
import { REGION_NEST } from '@domain/world/Region';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';

/**
 * The winter gathering (M4-02b, ADR-0081; the owner's choices of 2026-12-17): in winter the
 * workers with nothing to do gather in the chamber the colony winters in, and doze there; the
 * chamber's card says so. In summer they stroll through all the chambers.
 */
const FPS = 60;
const VOXEL_MM = 2;

function boot(dayOfYear: number | null) {
  const clock = new FakeClock();
  const frames = new ManualFrames(clock);
  const game = new GameContainer(
    { seed: 11, phase: 'established', debug: true, difficulty: 'normal' },
    { wallClock: clock, frames, calendar: DAYTIME_CALENDAR },
  );
  game.start();
  frames.frame(0);
  frames.frames(FPS);
  if (dayOfYear !== null) {
    game.port.send({ type: 'DebugSetDate', dayOfYear });
    game.port.send({ type: 'DebugSetWeather', kind: 'overcast' });
  }
  return { game, frames };
}

/** The share of the ants in the nest that stand in `chamber` (voxels, with a margin). */
function shareIn(game: GameContainer, chamber: { x: number; y: number; radiusX: number }) {
  const snapshot = game.port.snapshots?.current;
  if (!snapshot) return 0;
  let inNest = 0;
  let inside = 0;
  for (let i = 0; i < snapshot.antCount; i++) {
    if (snapshot.antVisual[i * SNAPSHOT_VISUAL_BYTES] !== REGION_NEST) continue;
    inNest++;
    const x = (snapshot.antPose[i * SNAPSHOT_POSE_FLOATS] ?? 0) / VOXEL_MM;
    const y = (snapshot.antPose[i * SNAPSHOT_POSE_FLOATS + 1] ?? 0) / VOXEL_MM;
    if (Math.abs(x - chamber.x) <= chamber.radiusX + 2 && Math.abs(y - chamber.y) <= 6) inside++;
  }
  return inNest > 0 ? inside / inNest : 0;
}

describe('the winter gathering', () => {
  it('gathers the idle workers in the winter chamber, and its card tells of it', () => {
    const { game, frames } = boot(yearDayOf(1, 15));
    frames.frames(4 * 60 * FPS);
    const chambers = game.port.query({ type: 'Chambers' })?.chambers ?? [];
    const winter = chambers.filter((chamber) => chamber.winter !== null);
    expect(winter).toHaveLength(1);
    const chamber = winter[0];
    if (!chamber) return;
    expect(chamber.winter?.ants).toBeGreaterThan(0);
    const share = shareIn(game, chamber);
    const summer = boot(null);
    summer.frames.frames(4 * 60 * FPS);
    expect(summer.game.port.query({ type: 'Chambers' })?.chambers.some((c) => c.winter)).toBe(
      false,
    );
    const summerShare = shareIn(summer.game, chamber);
    expect(share).toBeGreaterThan(0.6);
    expect(share).toBeGreaterThan(summerShare + 0.2);
  }, 120_000);
});
