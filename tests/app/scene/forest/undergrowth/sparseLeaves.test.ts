import { buildForestMesh } from '@app/scene/forest/forestMesh';
import { noHomes } from '@app/scene/forest/life/homes';
import { type LeafCard, PlantMesh } from '@app/scene/forest/undergrowth/PlantMesh';
import { FOREST } from '@content/blueprints/forest';
import { GardenGround } from '@domain/world/GardenGround';
import { describe, expect, it } from 'vitest';

const LEAF: LeafCard = {
  foot: [0, 0, 0],
  yaw: 0,
  pitch: 0.4,
  length: 10,
  width: 5,
  droop: 0.3,
  fold: 0.3,
  slot: 'plant_green',
  kind: 'oval',
  column: 0,
  pieces: 2,
};

const trianglesOf = (sparse: boolean, kind: LeafCard['kind']): number => {
  const mesh = new PlantMesh(sparse);
  for (let k = 0; k < 9; k++) mesh.leaf({ ...LEAF, kind });
  return (mesh.build()?.index?.count ?? 0) / 3;
};

describe('the low tier’s foliage (M8-07)', () => {
  it('leaves out every third leaf, and keeps every petal', () => {
    expect(trianglesOf(false, 'oval')).toBe(9 * 8);
    expect(trianglesOf(true, 'oval')).toBe(6 * 4);
    expect(trianglesOf(true, 'petal')).toBe(9 * 4);
  });

  it('thins the forest, but every plant stands where it did', () => {
    const ground = new GardenGround(FOREST);
    const [full, thin] = [noHomes(), noHomes()];
    const whole = buildForestMesh(ground, full)?.index?.count ?? 0;
    const sparse = buildForestMesh(ground, thin, true)?.index?.count ?? 0;
    expect(sparse).toBeLessThan(whole * 0.8);
    expect(thin).toEqual(full);
  });
});
