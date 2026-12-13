import { readFileSync } from 'node:fs';
import { PLANT_SHAPES } from '@content/blueprints/plantShapes';
import { describe, expect, it } from 'vitest';

/**
 * The ants climb the plant the recipe draws (ADR-0025): the climbing shape in content must be
 * the recipe's own numbers.
 */
const RECIPE = readFileSync(
  new URL('../../assets-src/recipes/garden_props.py', import.meta.url),
  'utf8',
);

/** A module constant of the recipe: a number, `math.pi`, or (nested) tuples of numbers. */
function constant(name: string): unknown {
  const line = new RegExp(`^${name} = (.+)$`, 'm').exec(RECIPE)?.[1];
  if (!line) throw new Error(`${name} is not in the recipe`);
  const json = line
    .replaceAll('math.pi', String(Math.PI))
    .replaceAll('(', '[')
    .replaceAll(')', ']');
  return JSON.parse(json);
}

describe('PLANT_SHAPES', () => {
  it("is the dandelion recipe's path leaf and flower stalk", () => {
    const { pathLeaf, stalk } = PLANT_SHAPES.dandelion;
    expect(pathLeaf.yaw).toBeCloseTo(constant('PATH_LEAF_YAW') as number, 12);
    expect(pathLeaf.lengthMm).toBe(constant('PATH_LEAF_LENGTH'));
    expect(pathLeaf.offsetMm).toBe(constant('LEAF_OFFSET'));
    expect(pathLeaf.liftMm).toEqual(constant('LEAF_LIFT'));
    expect(pathLeaf.thicknessMm).toBe(constant('LEAF_THICKNESS'));
    expect(stalk.points).toEqual(constant('FLOWER_STALK'));
    expect(stalk.radiiMm).toEqual(constant('FLOWER_STALK_RADII'));
  });

  it('keeps the aphids on the stalk, below the flower head', () => {
    const { stalk, aphidsMm } = PLANT_SHAPES.dandelion;
    const [from, to] = aphidsMm;
    expect(from).toBeGreaterThan(stalk.points[0][2]);
    expect(to).toBeGreaterThan(from);
    expect(to).toBeLessThan(stalk.points[stalk.points.length - 1]?.[2] ?? 0);
  });
});
