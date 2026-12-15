import { ColonyProjects, NO_PROJECTS } from '@domain/projects/ColonyProjects';
import { describe, expect, it } from 'vitest';

describe('ColonyProjects', () => {
  it('makes one upgrade at a time, and a done one stays done', () => {
    const projects = new ColonyProjects();
    expect(projects.building).toBeNull();
    projects.start('queenCare');
    expect(() => projects.start('larvaFeast')).toThrow(RangeError);
    expect(projects.advance(0.6)).toBe(false);
    expect(projects.progressOf('queenCare')).toBeCloseTo(0.6);
    expect(projects.advance(0.6)).toBe(true);
    expect(projects.done('queenCare')).toBe(true);
    expect(projects.building).toBeNull();
    expect(() => projects.start('queenCare')).toThrow(RangeError);
  });

  it('keeps what it saved', () => {
    const projects = new ColonyProjects();
    projects.start('strongRecruit');
    projects.advance(0.25);
    projects.feed(1, 0.5);
    const copy = new ColonyProjects(projects.data());
    expect(copy.data()).toEqual(projects.data());
    expect(copy.data()).toEqual({
      building: 'strongRecruit',
      progress: { larvaFeast: 0, queenCare: 0, strongRecruit: 0.25, aphidColony: 0 },
      richness: 0.5,
    });
  });

  it('turns down a progress or richness that is not a share', () => {
    const bad = { ...NO_PROJECTS, progress: { ...NO_PROJECTS.progress, larvaFeast: 2 } };
    expect(() => new ColonyProjects(bad)).toThrow(RangeError);
    expect(() => new ColonyProjects({ ...NO_PROJECTS, richness: -1 })).toThrow(RangeError);
  });
});
