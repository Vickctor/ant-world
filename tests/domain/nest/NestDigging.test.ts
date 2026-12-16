import { StateHasher } from '@domain/core/StateHasher';
import { NestDigging, NO_DIGGING } from '@domain/nest/NestDigging';
import { describe, expect, it } from 'vitest';

const hashOf = (digging: NestDigging) => {
  const hasher = new StateHasher();
  hasher.add(digging);
  return hasher.digest();
};

describe('NestDigging', () => {
  it('keeps the marks in order, and grows its version with every change', () => {
    const digging = new NestDigging(NO_DIGGING);
    expect(digging.first).toBeNull();
    const a = digging.add(1, 2, 5, 6);
    const b = digging.add(10, 2, 12, 4);
    expect([a.id, b.id, digging.nextId]).toEqual([1, 2, 3]);
    expect(digging.first).toBe(a);
    const version = digging.version;
    expect(digging.remove(a.id)).toBe(true);
    expect(digging.remove(a.id)).toBe(false);
    expect(digging.version).toBe(version + 1);
    expect(digging.first).toBe(b);
    expect(digging.byId(b.id)).toBe(b);
  });

  it('takes a voxel pellet by pellet, the last one taking it out', () => {
    const digging = new NestDigging(NO_DIGGING);
    expect(digging.takePellet(7, 3)).toBe(false);
    expect(digging.takePellet(7, 3)).toBe(false);
    expect(digging.taken(7)).toBe(2);
    expect(digging.takePellet(7, 3)).toBe(true);
    expect(digging.taken(7)).toBe(0);
    digging.takePellet(9, 3);
    digging.forget(9);
    expect(digging.taken(9)).toBe(0);
  });

  it('gathers the soil carried out, and saves and restores exactly', () => {
    const digging = new NestDigging(NO_DIGGING);
    digging.add(1, 1, 3, 3);
    digging.takePellet(40, 15);
    digging.takePellet(12, 15);
    digging.takePellet(12, 15);
    digging.deposit(0.5);
    digging.deposit(-1);
    expect(digging.moundMm3).toBe(0.5);
    const saved = digging.save();
    expect(saved.begun).toEqual([
      [12, 2],
      [40, 1],
    ]);
    const again = new NestDigging(saved);
    expect(again.save()).toEqual(saved);
    expect(hashOf(again)).toBe(hashOf(digging));
    again.deposit(0.1);
    expect(hashOf(again)).not.toBe(hashOf(digging));
  });

  it('refuses a broken save', () => {
    const mark = { id: 1, x0: 0, y0: 0, x1: 1, y1: 1, purpose: null };
    expect(() => new NestDigging({ ...NO_DIGGING, marks: [mark] })).toThrow(RangeError);
    expect(() => new NestDigging({ ...NO_DIGGING, nextId: 3, marks: [mark, { ...mark }] })).toThrow(
      RangeError,
    );
    expect(
      () => new NestDigging({ ...NO_DIGGING, nextId: 2, marks: [{ ...mark, x1: -1 }] }),
    ).toThrow(RangeError);
    expect(() => new NestDigging({ ...NO_DIGGING, begun: [[3, 0]] })).toThrow(RangeError);
    expect(() => new NestDigging({ ...NO_DIGGING, moundMm3: -1 })).toThrow(RangeError);
  });
});
