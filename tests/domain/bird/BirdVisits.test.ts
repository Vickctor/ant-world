import { BIRD_BALANCE } from '@content/balance/bird';
import { FOREST } from '@content/blueprints/forest';
import type { BirdVisit } from '@domain/bird/BirdVisit';
import { BirdVisits } from '@domain/bird/BirdVisits';
import { GardenGround } from '@domain/world/GardenGround';
import { describe, expect, it } from 'vitest';

const ground = new GardenGround(FOREST);
const seen = { entrance: FOREST.entrance, obstacles: ground.obstacles };
const birds = (seed = 7, sun = 40, gentle = false) =>
  new BirdVisits(seed, seen, () => sun, BIRD_BALANCE, gentle);
const SLOTS = 200;
const drawn = (from = birds()) =>
  Array.from({ length: SLOTS }, (_, slot) => from.draw(slot)).filter((v) => v !== null);

describe('BirdVisits (MV-01)', () => {
  it('brings a bird to most slots, one at a time, the same whenever asked', () => {
    const visits = drawn();
    expect(visits.length / SLOTS).toBeGreaterThan(BIRD_BALANCE.chance - 0.12);
    expect(visits.length / SLOTS).toBeLessThan(BIRD_BALANCE.chance + 0.12);
    expect(drawn()).toEqual(visits);
    expect(drawn(birds(8))).not.toEqual(visits);
    let free = 0;
    for (const { arrivesAt, lengthMs } of visits) {
      expect(arrivesAt).toBeGreaterThanOrEqual(free);
      free = arrivesAt + lengthMs;
    }
  });

  it('is there from its arrival to its leaving, and not after', () => {
    const all = birds();
    const visit = drawn()[0] as BirdVisit;
    expect(all.at(visit.arrivesAt - 1)).toBeNull();
    expect(all.at(visit.arrivesAt)).toEqual(visit);
    expect(all.at(visit.arrivesAt + visit.lengthMs - 1)).toEqual(visit);
    expect(all.at(visit.arrivesAt + visit.lengthMs)).toBeNull();
  });

  it('stays away in the dark', () => {
    expect(drawn(birds(7, -10))).toEqual([]);
  });

  it('comes when it is called, once', () => {
    const night = birds(7, -10);
    expect(night.call(1_000)).toBe(true);
    expect(night.at(1_000)?.arrivesAt).toBe(1_000);
    expect(night.call(2_000)).toBe(false);
    expect(night.at(1_000_000)).toBeNull();
    expect(night.call(1_000_000)).toBe(true);
  });
});

describe('the hungry bird (MV-02)', () => {
  const { hungry } = BIRD_BALANCE;
  const DAYS = 12;
  const perDay = (24 * 60 * 60_000) / BIRD_BALANCE.slotMs;
  const drawnFor = (from: BirdVisits) =>
    Array.from({ length: DAYS * perDay }, (_, slot) => from.draw(slot)).filter((v) => v?.hungry);

  it('comes a few times a day where the sun never sets, and never where nobody dies', () => {
    const count = drawnFor(birds()).length / DAYS;
    expect(count).toBeGreaterThan(1.5);
    expect(count).toBeLessThan(5);
    expect(drawnFor(birds(7, 40, true))).toEqual([]);
  });

  it('flies over the clearing before it lands, and drops a piece of an insect', () => {
    const all = birds();
    const visit = drawnFor(birds())[0] as BirdVisit;
    expect(all.at(visit.arrivesAt - 1)).toBeNull();
    expect(all.near(visit.arrivesAt - 1)).toEqual(visit);
    expect(all.near(visit.arrivesAt - hungry.omenMs)).toEqual(visit);
    expect([visit.drops, visit.feather]).toEqual(['insect', true]);
  });

  it('leaves a feather for a while', () => {
    const all = birds();
    const visit = drawnFor(birds())[0] as BirdVisit;
    const gone = visit.arrivesAt + visit.lengthMs;
    const last = visit.acts.at(-1);
    const feather = all.featherAt(gone);
    expect(feather?.id).toBe(visit.id);
    expect(
      Math.hypot((feather?.x ?? 0) - (last?.x ?? 0), (feather?.z ?? 0) - (last?.z ?? 0)),
    ).toBeCloseTo(22);
    expect(all.featherAt(gone + BIRD_BALANCE.feather.lastsMs)?.id).not.toBe(visit.id);
  });

  it('is called with its warning, and is met by a long step once', () => {
    const all = birds(7, -10);
    expect(all.call(5_000, true)).toBe(true);
    expect(all.at(5_000)).toBeNull();
    expect(all.near(5_001)?.arrivesAt).toBe(5_001 + hungry.omenMs);
    let met = 0;
    all.during(0, 3 * 60 * 60_000, () => {
      met++;
    });
    expect(met).toBe(1);
  });
});

describe('BirdScript (MV-01)', () => {
  const visits = drawn();

  it('goes on without a gap from landing to leaving, and pecks and preens in between', () => {
    for (const { acts, lengthMs, hungry } of visits) {
      expect(acts[0]?.deed).toBe('arrive');
      expect(acts.at(-1)?.deed).toBe('leave');
      let last = acts[0] as (typeof acts)[number];
      expect(last.startMs).toBe(0);
      for (const act of acts.slice(1)) {
        expect(act.startMs).toBe(last.endMs);
        // A peck leaves the feet where they are; all else ends where the next begins.
        const [x, z] = last.deed === 'peck' ? [last.x, last.z] : [last.toX, last.toZ];
        expect([act.x, act.z, act.yaw]).toEqual([x, z, last.toYaw]);
        last = act;
      }
      expect(last.endMs).toBe(lengthMs);
      const count = (deed: string) => acts.filter((act) => act.deed === deed).length;
      const { places } = hungry ? BIRD_BALANCE.hungry.habits : BIRD_BALANCE.calm;
      expect(count('peck')).toBeGreaterThanOrEqual(places[0]);
      expect(count('preen') >= 1).toBe(!hungry);
      expect(count('hop')).toBeGreaterThanOrEqual(3);
      expect(lengthMs).toBeGreaterThan(20_000);
      expect(lengthMs).toBeLessThan(90_000);
    }
  });

  it('keeps its feet on free ground, away from the entrance', () => {
    const { entranceMm, clearingMm } = BIRD_BALANCE.ground;
    for (const { x, z } of visits.flatMap(({ acts }) => acts)) {
      expect(Math.hypot(x, z)).toBeLessThanOrEqual(clearingMm);
      expect(Math.hypot(x - FOREST.entrance.x, z - FOREST.entrance.z)).toBeGreaterThanOrEqual(
        entranceMm,
      );
      for (const o of seen.obstacles) {
        expect(Math.hypot(x - o.x, z - o.z)).toBeGreaterThanOrEqual(o.radius);
      }
    }
  });
});
