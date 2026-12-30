import { readFile } from 'node:fs/promises';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { closeFilmLook, openInFilmLook } from '../../support/filmLook';

const PARTS = ['head', 'mesosoma', 'petiole', 'gaster', 'mandible.L', 'mandible.R'] as const;
const LEVELS = [0, 1, 2, 3];

/** The film's ant as the page would load it, `answer` standing in for the network. */
async function loaded(answer: () => Promise<Response>) {
  vi.stubGlobal('fetch', vi.fn(answer));
  const sculpt = await import('@view3d/crowd/antSculpt');
  await sculpt.loadSculpt();
  return sculpt;
}

const fromDisk = async () => new Response(await readFile('public/film/ant.bin'));

describe('antSculpt', () => {
  beforeEach(openInFilmLook);
  afterEach(closeFilmLook);

  it('reads whole, well-formed parts from the file', async () => {
    const { sculpted, sculptOf } = await loaded(fromDisk);
    expect(sculpted()).toBe(true);
    for (const part of PARTS) {
      expect(sculptOf(part, 0), part).not.toBeNull();
      for (const level of LEVELS) {
        const made = sculptOf(part, level);
        if (!made) continue;
        const { position, normal, surface } = made.attributes;
        const count = position?.count ?? 0;
        expect(Math.max(...(made.getIndex()?.array ?? [])), part).toBeLessThan(count);
        expect(position?.array.every(Number.isFinite)).toBe(true);
        for (let k = 0; k < count; k += 7) {
          const [x, y, z] = [normal?.getX(k) ?? 0, normal?.getY(k) ?? 0, normal?.getZ(k) ?? 0];
          expect(Math.abs(Math.hypot(x, y, z) - 1)).toBeLessThan(0.05);
          expect(surface?.getX(k)).toBeGreaterThan(0);
          expect(surface?.getX(k)).toBeLessThanOrEqual(1.05);
        }
      }
    }
  });

  it('has fewer triangles on every farther level', async () => {
    const { sculptOf } = await loaded(fromDisk);
    const sizes = LEVELS.map((level) => sculptOf('gaster', level)?.getIndex()?.count ?? 0);
    const there = sizes.filter((size) => size > 0);
    expect(there.length).toBeGreaterThan(1);
    expect(there).toEqual([...there].sort((a, b) => b - a));
  });

  it('leaves the usual ant when the file does not come', async () => {
    for (const answer of [
      async () => new Response('', { status: 404 }),
      async () => Promise.reject(new TypeError('offline')),
    ]) {
      openInFilmLook();
      const { sculpted, sculptOf } = await loaded(answer);
      expect(sculpted()).toBe(false);
      expect(sculptOf('head', 0)).toBeNull();
    }
  });

  it('loads nothing in the usual look', async () => {
    closeFilmLook();
    const { sculpted } = await loaded(fromDisk);
    expect(sculpted()).toBe(false);
    expect(fetch).not.toHaveBeenCalled();
  });
});
