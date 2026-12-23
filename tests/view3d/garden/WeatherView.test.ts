import { WeatherView } from '@view3d/garden/WeatherView';
import type { Mesh } from '@view3d/gfx/three';
import { describe, expect, it } from 'vitest';

const shown = (view: WeatherView): boolean[] => view.object.children.map((child) => child.visible);

describe('the weather in the garden (MR-06)', () => {
  it('draws the streaks and their rings while it rains, the flakes while it snows', () => {
    const view = new WeatherView(100);
    expect(shown(view)).toEqual([false, false, false]);
    view.setWeather('rain');
    view.update(2);
    expect(shown(view)).toEqual([true, true, false]);
    expect(view.water.rain.value).toBe(1);
    view.setWeather('snow');
    view.update(2);
    expect(shown(view)).toEqual([false, false, true]);
    expect(view.water.rain.value).toBe(0);
    view.dispose();
  });

  it('lays the rings on the ground', () => {
    const view = new WeatherView(100, (x) => x / 10);
    const rings = (view.object.children[1] as Mesh).geometry.getAttribute('spot');
    for (let k = 0; k < rings.count; k += 97) {
      expect(rings.getY(k) - rings.getX(k) / 10).toBeCloseTo(0.35, 3);
    }
    view.dispose();
  });
});
