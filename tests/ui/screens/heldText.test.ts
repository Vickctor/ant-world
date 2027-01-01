import { nestGauge } from '@application/presenters/nestOverview';
import { heldIn } from '@ui/screens/nest/heldText';
import { describe, expect, it } from 'vitest';

describe('what a chamber holds (M8-27)', () => {
  it('tells the food in mg, and only what there is', () => {
    const gauges = [nestGauge('sugar', 90, 90), nestGauge('protein', 0, 36)];
    expect(heldIn({ restRoom: null, gauges })).toBe('cukor 90 mg, tele');
    const both = [nestGauge('sugar', 64, 90), nestGauge('protein', 12, 36)];
    expect(heldIn({ restRoom: null, gauges: both })).toBe('cukor 64 mg · fehérje 12 mg');
  });

  it('tells the young in percent, and an empty or one without a purpose in a word', () => {
    expect(heldIn({ restRoom: null, gauges: [nestGauge('young', 30, 60)] })).toBe('50%');
    expect(heldIn({ restRoom: null, gauges: [nestGauge('young', 0, 60)] })).toBe('üres');
    expect(heldIn({ restRoom: null, gauges: [] })).toBe('még nincs célja');
    expect(heldIn({ restRoom: 220, gauges: [] })).toBe('220 hangyának hely');
  });
});
