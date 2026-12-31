import type { Glimpses } from '@app/scene/watch/Glimpses';
import { SightingWatcher } from '@app/scene/watch/SightingWatcher';
import { SIGHTING_BALANCE } from '@content/balance/sightings';
import type { SightingId } from '@domain/progress/Sighting';
import { PerspectiveCamera } from '@view3d/gfx/three';
import { describe, expect, it } from 'vitest';

/** A camera at the origin that looks along −z. */
function watching(shown: (into: Glimpses) => void) {
  const camera = new PerspectiveCamera(45, 1.6, 1, 20_000);
  camera.updateMatrixWorld();
  const noted: SightingId[] = [];
  const book = {
    has: (id: SightingId) => noted.includes(id),
    note: (id: SightingId) => void noted.push(id),
  };
  const watcher = new SightingWatcher([{ glimpse: shown }]);
  const run = (seconds: number) => {
    for (let s = 0; s < seconds; s += 1 / 60) watcher.update(1 / 60, camera, book);
  };
  return { noted, run };
}

describe('SightingWatcher (MV-06)', () => {
  it('notes an animal that stays before the eye for a moment, once', () => {
    const { noted, run } = watching((into) => into.add('robin', 0, 0, -800));
    run(SIGHTING_BALANCE.animalS * 0.6);
    expect(noted).toEqual([]);
    run(3);
    expect(noted).toEqual(['robin']);
  });

  it('is content with a glance at a scene, which is short', () => {
    const { noted, run } = watching((into) => {
      into.add('robinMeal', 0, 0, -800);
      into.add('robin', 0, 0, -800);
    });
    run(0.8);
    expect(noted).toEqual(['robinMeal']);
  });

  it('does not count one too far, behind the camera, or at the edge', () => {
    const { noted, run } = watching((into) => {
      into.add('springtails', 0, 0, -800);
      into.add('toad', 0, 0, 300);
      into.add('lizard', 900, 0, -800);
    });
    run(4);
    expect(noted).toEqual([]);
  });

  it('starts anew when it was lost from sight', () => {
    let there = true;
    const { noted, run } = watching((into) => {
      if (there) into.add('snail', 0, 0, -500);
    });
    run(SIGHTING_BALANCE.animalS * 0.7);
    there = false;
    run(0.5);
    there = true;
    run(SIGHTING_BALANCE.animalS * 0.7);
    expect(noted).toEqual([]);
  });
});
