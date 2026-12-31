import { SitterGuest, turnTo } from '@app/scene/animal/SitterGuest';
import { lizardSeat, toadSeat } from '@app/scene/animal/seats';
import { stoneTopMm } from '@app/scene/gardenDecor';
import type { AmbushInfo } from '@application/beastInfo';
import { LIZARD_STONES } from '@content/balance/bigAnimals';
import { FOREST } from '@content/blueprints/forest';
import { GardenGround } from '@domain/world/GardenGround';
import { LIZARD_MOVES } from '@view3d/animal/lizardMoves';
import { TOAD_MOVES } from '@view3d/animal/toadMoves';
import { describe, expect, it } from 'vitest';

const veil = { over: <T>(colour: T) => colour };
const guest = (kind: 'toad' | 'lizard') =>
  new SitterGuest({
    ...{ kind, veil, blob: false, heightAt: () => 0 },
    moves: kind === 'toad' ? TOAD_MOVES : LIZARD_MOVES,
    seatAt: (x, z) => ({ x, y: 0, z, yaw: 0, slope: 0 }),
    mouthMm: kind === 'toad' ? 0 : 66,
  });
const info = (over: Partial<AmbushInfo> = {}): AmbushInfo => ({
  ...{ id: 4, kind: 'toad', x: 100, z: 0, known: true, dug: 1, tries: 0, caught: 0 },
  ...{ hereMs: 60_000, aim: null, avoided: false },
  ...over,
});
const awayMm = (one: SitterGuest) => Math.hypot((one.shown?.x ?? 0) - 100, one.shown?.z ?? 0);

describe('SitterGuest (MV-05)', () => {
  it('is found sitting by one who comes late, and is seen coming by one who is there', () => {
    const late = guest('toad');
    late.sync(info());
    late.update(1);
    expect(awayMm(late)).toBeCloseTo(0, 6);
    const early = guest('toad');
    early.update(1);
    early.sync(info({ hereMs: 500 }));
    early.update(1.1);
    expect(awayMm(early)).toBeGreaterThan(300);
    early.update(1 + TOAD_MOVES.travel.s + 0.1);
    early.update(1 + TOAD_MOVES.travel.s + 0.2);
    expect(awayMm(early)).toBeCloseTo(0, 6);
  });

  it('goes its way when the rules are done with it, and is gone', () => {
    const toad = guest('toad');
    toad.sync(info());
    toad.update(1);
    toad.sync(null);
    toad.update(1 + TOAD_MOVES.travel.s / 2);
    expect(awayMm(toad)).toBeGreaterThan(100);
    toad.update(2 + TOAD_MOVES.travel.s);
    expect(toad.shown).toBeNull();
  });

  it('darts at the ant as a lizard, no nearer than its mouth, and back to its seat', () => {
    const lizard = guest('lizard');
    lizard.sync(info({ kind: 'lizard' }));
    lizard.update(1);
    lizard.sync(info({ kind: 'lizard', tries: 1, aim: { x: 240, z: 0 } }));
    let most = 0;
    for (let k = 0; k < 120; k++) {
      lizard.update(1 + k / 60);
      most = Math.max(most, awayMm(lizard));
    }
    expect(most).toBeGreaterThan(60);
    expect(most).toBeLessThanOrEqual(140 - 66 + 0.01);
    lizard.update(5);
    expect(awayMm(lizard)).toBeCloseTo(0, 6);
  });

  it('turns the shorter way round', () => {
    expect(turnTo(3, -3, 0.5)).toBeCloseTo(Math.PI, 1);
    expect(turnTo(1, 2, 1)).toBeCloseTo(2, 9);
  });
});

describe('the seats (MV-05)', () => {
  const ground = new GardenGround(FOREST);

  it('sets the toad on the ground', () => {
    const { x, y, z, slope } = toadSeat(ground)(50, 60, 3);
    expect([x, z, slope]).toEqual([50, 60, 0]);
    expect(y).toBe(ground.heightAt(50, 60));
  });

  it('lays the lizard over the stones it basks on, its breast up, its hips behind', () => {
    const stones = FOREST.stones.filter(
      ({ x, z, radiusMm }) =>
        radiusMm >= LIZARD_STONES.leastMm && Math.hypot(x, z) < LIZARD_STONES.withinMm,
    );
    expect(stones.length).toBeGreaterThan(0);
    for (const stone of stones) {
      const seat = lizardSeat(ground)(stone.x, stone.z, 2);
      const top = stoneTopMm(ground, stone);
      expect(top).toBeGreaterThan(ground.heightAt(stone.x, stone.z));
      expect(seat.y).toBeLessThan(top);
      expect(seat.slope).toBeGreaterThan(0);
      expect(seat.slope).toBeLessThan(1);
      expect(Math.hypot(seat.x - stone.x, seat.z - stone.z)).toBeCloseTo(27, 6);
    }
  });
});
