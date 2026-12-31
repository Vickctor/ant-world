import { StateHasher } from '@domain/core/StateHasher';
import { MarkRegistry } from '@domain/world/MarkRegistry';
import { describe, expect, it } from 'vitest';

describe('MarkRegistry', () => {
  it('adds and removes marks, never reusing an id', () => {
    const marks = new MarkRegistry(null);
    const a = marks.add('gather', 10, 20, 30);
    const b = marks.add('avoid', -50, 0, 15);
    expect([a.id, b.id]).toEqual([1, 2]);
    expect(marks.version).toBe(2);
    expect(marks.remove(1)).toBe(true);
    expect(marks.remove(1)).toBe(false);
    expect(marks.add('gather', 0, 0, 20).id).toBe(3);
    expect(marks.marks.map((m) => m.id)).toEqual([2, 3]);
    expect(marks.byId(2)?.kind).toBe('avoid');
    expect(marks.byId(1)).toBeNull();
  });

  it('tells whether a point lies in a mark of a kind, and counts them', () => {
    const marks = new MarkRegistry(null);
    marks.add('avoid', 0, 0, 10);
    marks.add('gather', 100, 0, 20);
    marks.add('gather', -100, 0, 20);
    expect(marks.covers('avoid', 6, 6)).toBe(true);
    expect(marks.covers('avoid', 8, 8)).toBe(false);
    expect(marks.covers('gather', 0, 0)).toBe(false);
    expect(marks.covers('gather', -110, 5)).toBe(true);
    expect(marks.count('gather')).toBe(2);
    expect(marks.nth('gather', 1)?.x).toBe(-100);
    expect(marks.nth('avoid', 1)).toBeNull();
  });

  it('tells how far the avoid mark over a place reaches from there', () => {
    const marks = new MarkRegistry(null);
    marks.add('gather', 0, 0, 40);
    expect(marks.avoidedWithin(0, 0)).toBe(Number.POSITIVE_INFINITY);
    marks.add('avoid', 0, 0, 20);
    marks.add('avoid', 10, 0, 50);
    expect(marks.avoidedWithin(0, 0)).toBe(40);
    expect(marks.avoidedWithin(0, 70)).toBe(Number.POSITIVE_INFINITY);
  });

  it('saves and loads, and checks what it loads', () => {
    const marks = new MarkRegistry(null);
    marks.add('avoid', 1, 2, 30);
    marks.add('gather', 3, 4, 40);
    marks.remove(1);
    const saved = marks.save();
    expect(saved).toEqual({
      nextId: 3,
      marks: [{ id: 2, kind: 'gather', x: 3, z: 4, radiusMm: 40 }],
    });
    const loaded = new MarkRegistry(saved);
    expect(loaded.save()).toEqual(saved);
    expect(new StateHasher().add(loaded).digest()).toBe(new StateHasher().add(marks).digest());
    const mark = { id: 2, kind: 'gather' as const, x: 0, z: 0, radiusMm: 10 };
    expect(() => new MarkRegistry({ nextId: 2, marks: [mark] })).toThrow(RangeError);
    expect(() => new MarkRegistry({ nextId: 5, marks: [mark, mark] })).toThrow(RangeError);
    expect(() => new MarkRegistry({ nextId: 5, marks: [{ ...mark, radiusMm: 0 }] })).toThrow(
      RangeError,
    );
  });
});
