import { type NestChamberKind, nestGauge } from '@application/presenters/nestOverview';
import { heldIn } from '@ui/screens/nest/heldText';
import { describe, expect, it } from 'vitest';

const chamber = (kind: NestChamberKind, gauges: ReturnType<typeof nestGauge>[] = []) => ({
  ...{ kind, gauges, restRoom: null, wasteMg: null },
});

describe('what a chamber holds (M8-27)', () => {
  it('tells the food in mg, and only what there is', () => {
    const gauges = [nestGauge('sugar', 90, 90), nestGauge('protein', 0, 36)];
    expect(heldIn(chamber('store', gauges))).toBe('cukor 90 mg, tele');
    const both = [nestGauge('sugar', 64, 90), nestGauge('protein', 12, 36)];
    expect(heldIn(chamber('store', both))).toBe('cukor 64 mg · fehérje 12 mg');
  });

  it('tells the young in percent, and an empty one in a word', () => {
    expect(heldIn(chamber('brood', [nestGauge('young', 30, 60)]))).toBe('50%');
    expect(heldIn(chamber('brood', [nestGauge('young', 0, 60)]))).toBe('üres');
    expect(heldIn(chamber('wintering'))).toBe('pihenőhely');
    expect(heldIn(chamber('queen'))).toBe('a királynőé');
    expect(heldIn(chamber('hollow'))).toBe('még nincs célja');
  });

  it('tells the ants a rest chamber has room for, and the waste', () => {
    expect(heldIn({ ...chamber('rest'), restRoom: 220 })).toBe('220 hangyának hely');
    expect(heldIn({ ...chamber('waste'), wasteMg: 4.5 })).toBe('4,5 mg hulladék');
  });
});
