import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PREY_KINDS } from '@domain/prey/PreyBalance';
import {
  ANT_LOOKS,
  ANT_PALETTE_ROW,
  ANT_PARTS,
  type AntLook,
  createAntColorTable,
  lookRowOf,
  PALETTE_GRID,
  partOfUv,
} from '@view3d/crowd/antColors';
import { Color, DataUtils } from '@view3d/gfx/three';
import { describe, expect, it } from 'vitest';
import { assetPaths } from '../../../tools/assets/paths.ts';

/** `ant_body_light` → `bodyLight` */
function partName(slot: string): string {
  return slot
    .replace(/^ant_/, '')
    .replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase());
}

/** The ant slots of hvart/palette.py: name → [column, row, hex]. */
function blenderPalette(): Map<string, [number, number, string]> {
  const source = readFileSync(join(assetPaths().hvart, 'palette.py'), 'utf8');
  const slots = new Map<string, [number, number, string]>();
  for (const match of source.matchAll(/"(ant_[a-z_]+)": \((\d+), (\d+), "(#[0-9a-f]{6})"\)/g)) {
    const [, slot = '', column = '', row = '', hex = ''] = match;
    slots.set(partName(slot), [Number(column), Number(row), hex]);
  }
  return slots;
}

/** The prey's rows of hvart/palette.py (PREY_ROWS): insect → [row, colours in part order]. */
function preyRows(): [string, number, string[]][] {
  const source = readFileSync(join(assetPaths().hvart, 'palette.py'), 'utf8');
  const block = source.slice(source.indexOf('PREY_ROWS:'), source.indexOf('for _insect'));
  return [...block.matchAll(/"([a-z]+)": \((\d+), \(([^)]+)\)/g)].map((match) => [
    match[1] ?? '',
    Number(match[2]),
    [...(match[3] ?? '').matchAll(/#[0-9a-f]{6}/g)].map(([hex]) => hex),
  ]);
}

/** The click beetle's colours of hvart/palette.py (ELATER), in part order. */
function elaterColours(): string[] {
  const source = readFileSync(join(assetPaths().hvart, 'palette.py'), 'utf8');
  const block = /^ELATER = \(([^)]+)\)/m.exec(source)?.[1] ?? '';
  return [...block.matchAll(/#[0-9a-f]{6}/g)].map(([hex]) => hex);
}

describe('ant colours', () => {
  it('the prey have the rows and colours of their Blender palette (MS-08)', () => {
    const rows = preyRows();
    // The palette has no row left for the click beetle (M5-05b): its colours lie apart.
    expect([...rows.map(([insect]) => insect), 'elater']).toEqual([...PREY_KINDS]);
    expect(ANT_PARTS.map((part) => ANT_LOOKS.prey_elater[part])).toEqual(elaterColours());
    for (const [insect, row, colours] of rows) {
      const look = `prey_${insect}` as AntLook;
      expect(lookRowOf(look)).toBe(row - ANT_PALETTE_ROW);
      expect(ANT_PARTS.map((part) => ANT_LOOKS[look][part])).toEqual(colours);
    }
    expect(lookRowOf('ant_queen')).toBe(0);
  });

  it('row 0 matches the ant row of the Blender palette (the previews)', () => {
    const palette = blenderPalette();
    expect([...palette.keys()].sort()).toEqual([...ANT_PARTS].sort());
    ANT_PARTS.forEach((part, column) => {
      expect(palette.get(part)).toEqual([
        column,
        ANT_PALETTE_ROW,
        ANT_LOOKS.lasiusNigerWorker[part],
      ]);
    });
  });

  it('builds a part × look table in linear colour, magenta where no look is set', () => {
    const table = createAntColorTable();
    const data = table.image.data as Uint16Array;
    expect([table.image.width, table.image.height]).toEqual([ANT_PARTS.length, 10]);
    const body = new Color(ANT_LOOKS.lasiusNigerWorker.body);
    expect(DataUtils.fromHalfFloat(data[0] ?? 0)).toBeCloseTo(body.r, 3);
    expect(DataUtils.fromHalfFloat(data[1] ?? 0)).toBeCloseTo(body.g, 3);
    const unused = ANT_PARTS.length * 4 * Object.keys(ANT_LOOKS).length;
    expect(
      [data[unused], data[unused + 1], data[unused + 2]].map((v) =>
        DataUtils.fromHalfFloat(v ?? 0),
      ),
    ).toEqual([1, 0, 1]);
    table.dispose();
  });

  it('reads the body part from a palette UV in the ant row, else falls back to the body', () => {
    const cell = (column: number, row: number) =>
      [(column + 0.5) / PALETTE_GRID, (row + 0.5) / PALETTE_GRID] as const;
    expect(partOfUv(...cell(ANT_PARTS.indexOf('eye'), ANT_PALETTE_ROW))).toBe(
      ANT_PARTS.indexOf('eye'),
    );
    // The prey's rows hold the same parts.
    expect(partOfUv(...cell(ANT_PARTS.indexOf('eye'), 12))).toBe(ANT_PARTS.indexOf('eye'));
    expect(partOfUv(...cell(ANT_PARTS.indexOf('limb'), 3))).toBe(ANT_PARTS.indexOf('body'));
    expect(partOfUv(...cell(12, ANT_PALETTE_ROW))).toBe(ANT_PARTS.indexOf('body'));
  });
});
