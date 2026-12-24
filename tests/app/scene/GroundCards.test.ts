import { GroundCards, type GroundScene } from '@app/scene/GroundCards';
import { FoodController } from '@application/controllers/FoodController';
import { PlantController } from '@application/controllers/PlantController';
import { ThingController, type ThingKind } from '@application/controllers/ThingController';
import { describe, expect, it } from 'vitest';
import { fakePort } from '../../support/fakePort';

function setup() {
  const port = fakePort({
    Food: { version: 1, items: [{ id: 3, kind: 'seeds', x: 0, z: 0, left: 1 }] },
  });
  const food = new FoodController(port, 12);
  const plants = new PlantController([{ x: 100, z: 0, radiusMm: 30 }], { send: () => {} });
  const things = new ThingController();
  const cards = new GroundCards({ food, plants, things });
  const scene = (
    ground: [number, number] | null,
    thing: ThingKind | null,
    stalk = -1,
  ): GroundScene => ({
    pickGround: () => (ground ? Float32Array.from(ground) : null),
    pickThing: () => thing,
    pickPlant: () => stalk,
  });
  return { food, plants, things, cards, scene };
}

describe('clicks on the forest floor (M5-02e)', () => {
  it('opens food first, then a dandelion, then a forest thing, one card at a time', () => {
    const { food, plants, things, cards, scene } = setup();
    cards.open(scene([2, 0], 'stone'), 0, 0, true);
    expect([food.opened, plants.opened, things.opened]).toEqual([3, null, null]);
    cards.open(scene([100, 5], 'stone'), 0, 0, true);
    expect([food.opened, plants.opened, things.opened]).toEqual([null, 0, null]);
    cards.open(scene([300, 0], 'tree'), 0, 0, true);
    expect([food.opened, plants.opened, things.opened]).toEqual([null, null, 'tree']);
    // A tree's top, high over the ground, has no ground point under it.
    cards.open(scene(null, 'tree'), 0, 0, true);
    expect(things.opened).toBe('tree');
    cards.open(scene([300, 0], null), 0, 0, true);
    expect([food.opened, plants.opened, things.opened]).toEqual([null, null, null]);
  });

  it('opens a dandelion by its stalk or barn, standing in front of food or a thing', () => {
    const { food, plants, things, cards, scene } = setup();
    cards.open(scene([2, 0], 'stone', 0), 0, 0, true);
    expect([food.opened, plants.opened, things.opened]).toEqual([null, 0, null]);
    cards.open(scene(null, null, 0), 0, 0, true);
    expect(plants.opened).toBe(0);
    expect(cards.over(scene(null, null, 0), 0, 0)).toBe(true);
  });

  it('leaves them all closed when something else took the click', () => {
    const { food, things, cards, scene } = setup();
    cards.open(scene([2, 0], 'stone'), 0, 0, true);
    cards.open(scene([2, 0], 'stone'), 0, 0, false);
    expect([food.opened, things.opened]).toEqual([null, null]);
  });

  it('shows the hand where a card would open', () => {
    const { cards, scene } = setup();
    expect(cards.over(scene([2, 0], null), 0, 0)).toBe(true);
    expect(cards.over(scene([100, 0], null), 0, 0)).toBe(true);
    expect(cards.over(scene(null, 'fern'), 0, 0)).toBe(true);
    expect(cards.over(scene([300, 0], null), 0, 0)).toBe(false);
  });
});
