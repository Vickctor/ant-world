import { ColonyProjects, NO_PROJECTS } from '@domain/projects/ColonyProjects';
import { describe, expect, it } from 'vitest';

describe('ColonyProjects', () => {
  it('makes one level at a time, and counts the levels made (M5-04)', () => {
    const projects = new ColonyProjects();
    expect(projects.building).toBeNull();
    projects.start('queenCare');
    expect(() => projects.start('larvaFeast')).toThrow(RangeError);
    expect(projects.advance(0.6)).toBe(false);
    expect(projects.progressOf('queenCare')).toBeCloseTo(0.6);
    expect(projects.builtOf('queenCare')).toBeCloseTo(0.6);
    expect(projects.advance(0.6)).toBe(true);
    expect(projects.done('queenCare')).toBe(true);
    expect(projects.level('queenCare')).toBe(1);
    expect(projects.progressOf('queenCare')).toBe(0);
    expect(projects.builtOf('queenCare')).toBe(1);
    expect(projects.building).toBeNull();
    // Its next level begins afresh.
    projects.start('queenCare');
    expect(projects.advance(1)).toBe(true);
    expect(projects.level('queenCare')).toBe(2);
    projects.start('queenCare');
    projects.advance(1);
    expect(projects.level('queenCare')).toBe(3);
    expect(() => projects.start('queenCare')).toThrow(RangeError);
  });

  it('keeps what it saved', () => {
    const projects = new ColonyProjects();
    projects.start('larvaFeast');
    projects.advance(1);
    projects.start('strongRecruit');
    projects.advance(0.25);
    projects.feed(1, 0.5);
    const copy = new ColonyProjects(projects.data());
    expect(copy.data()).toEqual(projects.data());
    expect(copy.data()).toEqual({
      building: 'strongRecruit',
      levels: { ...NO_PROJECTS.levels, larvaFeast: 1 },
      progress: { ...NO_PROJECTS.progress, strongRecruit: 0.25 },
      richness: 0.5,
    });
  });

  it('turns down a progress, level or richness out of range', () => {
    const bad = { ...NO_PROJECTS, progress: { ...NO_PROJECTS.progress, larvaFeast: 1 } };
    expect(() => new ColonyProjects(bad)).toThrow(RangeError);
    const deep = { ...NO_PROJECTS, levels: { ...NO_PROJECTS.levels, larvaFeast: 4 } };
    expect(() => new ColonyProjects(deep)).toThrow(RangeError);
    expect(() => new ColonyProjects({ ...NO_PROJECTS, richness: -1 })).toThrow(RangeError);
  });
});
