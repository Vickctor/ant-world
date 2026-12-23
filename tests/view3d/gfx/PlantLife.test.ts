import { PlantLife } from '@view3d/gfx/PlantLife';
import { describe, expect, it } from 'vitest';

describe('PlantLife (MR-05)', () => {
  it('blows harder in the rain, a while after it began', () => {
    const life = new PlantLife();
    const before = life.wind;
    life.setWeather('rain');
    life.update(0.1, false, null);
    expect(life.wind).toBeLessThan(before + 0.1);
    for (let k = 0; k < 400; k++) life.update(0.1, false, null);
    expect(life.wind).toBeCloseTo(1, 2);
  });

  it('stands still when the player asked for less motion', () => {
    const life = new PlantLife();
    life.update(1, false, null);
    const at = life.seconds;
    life.update(1, true, null);
    expect(life.seconds).toBe(at);
  });
});
