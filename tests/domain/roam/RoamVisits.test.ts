import { ROAM_BALANCE } from '@content/balance/bigAnimals';
import { MS_PER_DAY, MS_PER_MINUTE } from '@domain/core/units';
import type { RoamKind, RoamVisit } from '@domain/roam/RoamVisit';
import { RoamVisits, roamerAt } from '@domain/roam/RoamVisits';
import { describe, expect, it } from 'vitest';

const DAY0 = 20_000 * MS_PER_DAY;
const TRUNKS = [
  { x: 300, z: 300, radius: 90 },
  { x: -400, z: 250, radius: 60 },
  { x: 100, z: -700, radius: 120 },
];

function visits(day = 280) {
  return new RoamVisits({
    ...{ seed: 5, entrance: { x: 0, z: 0 }, trunks: TRUNKS, balance: ROAM_BALANCE },
    days: {
      dayOf: (ms: number) => Math.floor(ms / MS_PER_DAY),
      minuteOfDay: (ms: number) => (ms % MS_PER_DAY) / MS_PER_MINUTE,
    } as never,
    dayOfYear: () => day,
  });
}

function drawn(roams: RoamVisits, kind: RoamKind, days = 20): RoamVisit[] {
  const { slotMs } = ROAM_BALANCE[kind];
  const first = DAY0 / slotMs;
  const found: RoamVisit[] = [];
  for (let slot = first; slot < first + (days * MS_PER_DAY) / slotMs; slot++) {
    const visit = roams.draw(kind, slot);
    if (visit) found.push(visit);
  }
  return found;
}

describe('RoamVisits (MV-05)', () => {
  it('brings the hedgehog by night and the squirrel by day', () => {
    const roams = visits();
    const minute = ({ arrivesAt }: RoamVisit) => (arrivesAt % MS_PER_DAY) / MS_PER_MINUTE;
    const hedgehogs = drawn(roams, 'hedgehog').map(minute);
    const squirrels = drawn(roams, 'squirrel').map(minute);
    expect(hedgehogs.length).toBeGreaterThan(5);
    expect(squirrels.length).toBeGreaterThan(5);
    for (const at of hedgehogs) expect(at >= 21 * 60 || at < 5 * 60).toBe(true);
    for (const at of squirrels) expect(at >= 7 * 60 && at < 17 * 60).toBe(true);
  });

  it('brings no squirrel in summer and nobody in deep winter', () => {
    expect(drawn(visits(190), 'squirrel')).toEqual([]);
    expect(drawn(visits(20), 'hedgehog')).toEqual([]);
  });

  it('writes a way in, past the entrance and out, round the trunks', () => {
    const roams = visits();
    for (const visit of [...drawn(roams, 'hedgehog'), ...drawn(roams, 'squirrel')]) {
      const { clearMm, fromMm, passMm, slotMs } = ROAM_BALANCE[visit.kind];
      const [first] = visit.acts;
      const last = visit.acts.at(-1);
      expect(Math.hypot(first?.fromX ?? 0, first?.fromZ ?? 0)).toBeCloseTo(fromMm);
      expect(Math.hypot(last?.x ?? 0, last?.z ?? 0)).toBeCloseTo(fromMm);
      expect(last?.endMs).toBe(visit.lengthMs);
      expect(Math.floor((visit.arrivesAt + visit.lengthMs) / slotMs)).toBe(visit.id);
      const at = { x: 0, z: 0 };
      for (let ms = 0; roamerAt(visit, ms, at); ms += 50) {
        expect(Math.hypot(at.x, at.z)).toBeGreaterThan(passMm[0] * 0.79);
        for (const { x, z, radius } of TRUNKS) {
          expect(Math.hypot(at.x - x, at.z - z)).toBeGreaterThanOrEqual(radius + clearMm - 0.01);
        }
      }
    }
  });

  it('is the same however it is asked, and passes each visit once', () => {
    const [visit] = drawn(visits(), 'hedgehog');
    if (!visit) throw new Error('no visit');
    const roams = visits();
    expect(roams.at(visit.arrivesAt + 1_000)).toEqual(visit);
    expect(roams.at(visit.arrivesAt + visit.lengthMs)?.id).not.toBe(visit.id);
    const passed: number[] = [];
    roams.during(visit.arrivesAt - 1_000, visit.arrivesAt + 200_000, ({ id }) => passed.push(id));
    expect(passed.filter((id) => id === visit.id)).toHaveLength(1);
  });

  it('comes when called, unless one is about', () => {
    const roams = visits(190);
    let now = DAY0 + 12 * 60 * MS_PER_MINUTE;
    let came = false;
    for (let k = 0; k < 10 && !came; k++) came = roams.call('squirrel', now);
    expect(came).toBe(true);
    expect(roams.at(now + 1)).toMatchObject({ kind: 'squirrel', arrivesAt: now + 1 });
    expect(roams.call('hedgehog', now + 2)).toBe(false);
    now += 10 * MS_PER_MINUTE;
    expect(roams.at(now)).toBeNull();
  });
});
