import { edgePoint } from '@ui/screens/sighting/edgePoint';
import { describe, expect, it } from 'vitest';

describe('edgePoint (MV-01)', () => {
  it('stands on the edge of the frame on the way to the thing', () => {
    expect(edgePoint(3, 0, 800, 400)).toEqual({ x: 800, y: 200, turnDeg: 90 });
    expect(edgePoint(0, -2, 800, 400)).toEqual({ x: 400, y: 0, turnDeg: 0 });
    const corner = edgePoint(-2, 1, 800, 400);
    expect([corner.x, corner.y]).toEqual([0, 300]);
    expect(corner.turnDeg).toBeCloseTo(-104.04, 1);
  });
});
