import { TOAD_BALANCE } from '@content/balance/bigAnimals';
import { AmbushWatch } from '@domain/ambush/Ambush';
import { SeatPlaces, WaysidePlaces } from '@domain/ambush/LurkPlaces';
import { drawRng } from '@domain/core/drawRng';
import type { SimState } from '@domain/sim/SimState';
import { describe, expect, it } from 'vitest';

const STATE = {} as SimState;
const WAY = [0, 0, 200, 0, 400, 0];

function toadPlaces(ways: readonly (readonly number[])[], isFit = () => true) {
  return new WaysidePlaces({
    ...{ routes: { ways: () => ways }, isFit, entrance: { x: 0, z: 0 }, balance: TOAD_BALANCE },
  });
}

describe('WaysidePlaces', () => {
  it('settles beside a way, clear of the entrance', () => {
    const places = toadPlaces([WAY]);
    for (let k = 0; k < 30; k++) {
      const spot = places.find(STATE, new AmbushWatch(), drawRng(1, 2, k));
      expect(Math.abs(spot?.z ?? 999)).toBeLessThanOrEqual(TOAD_BALANCE.asideMm[1]);
      expect(Math.hypot(spot?.x ?? 0, spot?.z ?? 0)).toBeGreaterThanOrEqual(
        TOAD_BALANCE.clear.entranceMm,
      );
    }
  });

  it('settles round the nest where there is no way, and nowhere where nothing fits', () => {
    const spot = toadPlaces([]).find(STATE, new AmbushWatch(), drawRng(1, 2, 3));
    expect(Math.hypot(spot?.x ?? 0, spot?.z ?? 0)).toBeLessThanOrEqual(TOAD_BALANCE.roundMm[1]);
    const none = toadPlaces([WAY], () => false);
    expect(none.find(STATE, new AmbushWatch(), drawRng(1, 2, 3))).toBeNull();
  });
});

describe('SeatPlaces', () => {
  const SEATS = [
    { x: 100, z: 0 },
    { x: 0, z: 100 },
  ];

  it('chooses one of the seats nobody sits on', () => {
    const watch = new AmbushWatch();
    const taken = { id: 1, kind: 'lizard', x: 100, z: 0, since: 0, until: 9, readyAt: 0 } as const;
    watch.add({ ...taken, brokenUntil: 0, tries: 0, caught: 0, known: true });
    for (let k = 0; k < 10; k++) {
      expect(new SeatPlaces(SEATS).find(STATE, watch, drawRng(1, 2, k))).toEqual(SEATS[1]);
    }
  });

  it('finds none without seats', () => {
    expect(new SeatPlaces([]).find(STATE, new AmbushWatch(), drawRng(1, 2, 3))).toBeNull();
  });
});
