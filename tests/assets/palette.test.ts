import { readFileSync } from 'node:fs';
import { cellUv, placeUv, SURFACES, surfaceImages } from '@view3d/gfx/realistic/surfaceTable';
import { describe, expect, it } from 'vitest';

/** The slots of the pipeline's palette, by name: their column and row. */
function paletteSlots(): Map<string, readonly [number, number]> {
  const source = readFileSync('assets-src/pipeline/hvart/palette.py', 'utf8');
  const slots = source.matchAll(/^ {4}"(\w+)": \((\d+), (\d+), "#[0-9a-f]{6}"\)/gm);
  return new Map([...slots].map(([, name = '', col, row]) => [name, [Number(col), Number(row)]]));
}

describe('the surface table against the palette (MR-04)', () => {
  const slots = paletteSlots();

  it('names the cells the pipeline paints', () => {
    expect(slots.size).toBeGreaterThan(80);
    for (const [name, { cell }] of Object.entries(SURFACES)) {
      expect([name, slots.get(name)]).toEqual([name, cell]);
    }
  });

  it('says of everything but the creatures what it is made of', () => {
    const plain = [...slots].filter(([, [, row]]) => row < 8).map(([name]) => name);
    expect(plain.filter((name) => !(name in SURFACES))).toEqual([]);
  });

  it('points plain faces at the middle of a cell, leaves beside it', () => {
    expect(cellUv('stone')).toEqual([0.5 / 16, 3.5 / 16]);
    expect(placeUv('stone', 0.25, 0.75)).toEqual([0.25 / 16, 3.75 / 16]);
  });

  it('writes the table cell by cell', () => {
    const { skin, wood } = surfaceImages();
    const at = ([col, row]: readonly [number, number]) => (row * 16 + col) * 4;
    expect(skin[at(SURFACES.plant_green.cell) + 3]).toBe(255);
    expect(skin[at(SURFACES.leaf_brown.cell) + 3]).toBe(0);
    expect(wood[at(SURFACES.bark_oak.cell)]).toBe(255);
    expect(wood[at(SURFACES.stone.cell)]).toBe(0);
  });
});
