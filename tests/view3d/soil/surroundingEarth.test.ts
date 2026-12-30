import type { BufferGeometry } from '@view3d/gfx/three';
import { SoilView } from '@view3d/soil/SoilView';
import { skyAbove } from '@view3d/soil/skyAbove';
import { surroundingEarth } from '@view3d/soil/surroundingEarth';
import { describe, expect, it } from 'vitest';

const [WIDTH, HEIGHT, Z] = [320, 200, 30];
/** Two layers: 2 under half the height, 1 over it. */
const layers = (_x: number, y: number) => (y < HEIGHT / 2 ? 2 : 1);

const of = (geometry: BufferGeometry, name: string) => {
  const attribute = geometry.getAttribute(name);
  return { count: attribute.count, at: (k: number, i: number) => attribute.array[k * 4 + i] ?? 0 };
};

describe('surroundingEarth', () => {
  const earth = surroundingEarth(WIDTH, HEIGHT, Z, layers);
  const place = earth.getAttribute('position');
  const soil = of(earth, 'soil');

  it('leaves the slice open, and laps over its rim only', () => {
    const index = earth.getIndex();
    const inside = (k: number) =>
      place.getX(k) > 3 && place.getX(k) < WIDTH - 3 && place.getY(k) > 3;
    for (let k = 0; k < place.count; k++) expect(inside(k)).toBe(false);
    for (let k = 0; k < (index?.count ?? 0); k++) expect(index?.getX(k)).toBeLessThan(place.count);
    earth.computeBoundingBox();
    expect(earth.boundingBox?.min.x).toBeLessThan(-WIDTH);
    expect(earth.boundingBox?.max.y).toBe(HEIGHT);
  });

  it('goes on with the layers of the slice, never with air', () => {
    for (let k = 0; k < soil.count; k++) expect([1, 2]).toContain(soil.at(k, 0));
    for (let k = 0; k < place.count; k++) {
      const atRim = place.getX(k) === 2.4 || place.getX(k) === WIDTH - 2.4;
      if (atRim && place.getY(k) > 1 && place.getY(k) < HEIGHT - 1)
        expect(soil.at(k, 0)).toBe(layers(0, place.getY(k)));
    }
  });

  it('is darker the farther it lies', () => {
    const lightAt = (x: number) => {
      for (let k = 0; k < place.count; k++)
        if (Math.abs(place.getX(k) - x) < 9 && place.getY(k) > 50) return soil.at(k, 2);
      throw new Error(`no earth at ${x}`);
    };
    expect(lightAt(0)).toBeGreaterThan(lightAt(-200));
    expect(lightAt(-200)).toBeGreaterThan(lightAt(-440));
  });
});

describe('the earth and the garden round the slice', () => {
  it('has a material of its own, which goes with the soil', () => {
    const view = new SoilView({ widthMm: WIDTH, depthMm: HEIGHT, cols: 4, rows: 4, start: 0.5 });
    const mesh = view.surroundings(WIDTH, HEIGHT, Z, layers);
    const material = mesh.material as unknown as { snow: { value: number } };
    let gone = false;
    (
      mesh.material as unknown as { addEventListener(t: string, f: () => void): void }
    ).addEventListener('dispose', () => {
      gone = true;
    });
    view.setSnow(0.7);
    expect(material.snow.value).toBe(0.7);
    view.dispose();
    expect(gone).toBe(true);
  });

  it('keeps the grass off the way in', () => {
    const place = skyAbove(WIDTH, HEIGHT, Z).geometry.getAttribute('position');
    // The light's sheet hangs far behind; what stands near the cut face is grass.
    let blades = 0;
    for (let k = 0; k < place.count; k++) {
      if (place.getZ(k) < Z - 31) continue;
      blades++;
      if (place.getY(k) < HEIGHT) expect(Math.abs(place.getX(k) - WIDTH / 2)).toBeGreaterThan(20);
    }
    expect(blades).toBeGreaterThan(1000);
  });
});
