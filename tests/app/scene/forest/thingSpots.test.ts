import { CRITTERS } from '@app/scene/forest/life/critterKinds';
import { thingSpots } from '@app/scene/forest/thingSpots';
import { THING_KINDS } from '@application/controllers/ThingController';
import { FOREST } from '@content/blueprints/forest';
import { GARDEN_PATCH } from '@content/blueprints/gardenPatch';
import { GardenGround } from '@domain/world/GardenGround';
import { UPRIGHT_FLOATS } from '@view3d/picking/uprightPick';
import { describe, expect, it } from 'vitest';

describe('the forest things a click finds (M5-02e)', () => {
  const ground = new GardenGround(FOREST);
  const spots = thingSpots(ground);

  it('has every kind of thing, each cylinder with its kind', () => {
    expect(spots.cylinders.length).toBe(spots.kinds.length * UPRIGHT_FLOATS);
    // The animals move about (ForestLife), the guests come and go (GardenGuests).
    const moving: readonly string[] = [
      ...[...CRITTERS, 'robin', 'feather', 'antlion'],
      ...['toad', 'lizard', 'hedgehog', 'squirrel'],
    ];
    const still = THING_KINDS.filter((kind) => !moving.includes(kind));
    expect(new Set(spots.kinds)).toEqual(new Set(still));
  });

  it('stands the trunks and saplings tall over their own ground, the moss low', () => {
    const tops = new Map<string, number>();
    spots.kinds.forEach((kind, k) => {
      const base = ground.terrain.heightAt(
        spots.cylinders[k * UPRIGHT_FLOATS] ?? 0,
        spots.cylinders[k * UPRIGHT_FLOATS + 1] ?? 0,
      );
      const top = (spots.cylinders[k * UPRIGHT_FLOATS + 4] ?? 0) - base;
      tops.set(kind, Math.max(tops.get(kind) ?? 0, top));
    });
    expect(tops.get('tree')).toBeGreaterThan(1_000);
    expect(tops.get('sapling')).toBeGreaterThan(150);
    expect(tops.get('moss')).toBeLessThan(20);
  });

  it('keeps to the clearing on the old patch, with its stones, leaves and midden', () => {
    const patch = thingSpots(new GardenGround(GARDEN_PATCH));
    expect(new Set(patch.kinds)).toEqual(new Set(['stone', 'leaf', 'midden']));
  });
});
