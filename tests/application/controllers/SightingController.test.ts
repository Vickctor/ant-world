import { SightingController } from '@application/controllers/SightingController';
import { describe, expect, it, vi } from 'vitest';

const setup = () => {
  const lookAt = vi.fn();
  return { lookAt, sighting: new SightingController({ lookAt }) };
};

describe('SightingController (MV-01)', () => {
  it('takes the camera to the animal only when the player asks, and only while it is there', () => {
    const { lookAt, sighting } = setup();
    sighting.look();
    sighting.show('robin');
    sighting.moveTo(30, -40);
    expect(lookAt).not.toHaveBeenCalled();
    sighting.look();
    expect(lookAt).toHaveBeenCalledExactlyOnceWith(30, -40, expect.any(Number));
    sighting.show(null);
    sighting.look();
    expect(lookAt).toHaveBeenCalledTimes(1);
  });

  it('goes to a small animal that is about, and says when there is none (MV-03)', () => {
    const { lookAt, sighting } = setup();
    expect(sighting.lookForSmall('bee')).toBe(false);
    sighting.smallLife = (kind) => (kind === 'bee' ? { x: 5, z: 6, nearMm: 300 } : null);
    expect(sighting.lookForSmall('firefly')).toBe(false);
    expect(lookAt).not.toHaveBeenCalled();
    expect(sighting.lookForSmall('bee')).toBe(true);
    expect(lookAt).toHaveBeenCalledExactlyOnceWith(5, 6, 300);
  });

  it('tells of a change once, and passes its sounds and its way on while listened to', () => {
    const { sighting } = setup();
    const [changed, hear, edge] = [vi.fn(), vi.fn(), vi.fn()];
    sighting.onChange(changed);
    const deaf = sighting.onSound(hear);
    const off = sighting.attachEdge(edge);
    sighting.show('robin');
    sighting.show('robin');
    expect(changed).toHaveBeenCalledTimes(1);
    sighting.sound('peck');
    sighting.point(2, 0, true);
    deaf();
    off();
    sighting.sound('peck');
    sighting.point(2, 0, true);
    expect(hear).toHaveBeenCalledExactlyOnceWith('peck');
    expect(edge).toHaveBeenCalledExactlyOnceWith(2, 0, true);
  });
});
