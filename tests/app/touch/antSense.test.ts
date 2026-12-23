import { solidGround } from '@app/solid/solidGround';
import { AntSense } from '@app/touch/AntSense';
import { AntModeController } from '@application/controllers/AntModeController';
import { FOREST } from '@content/blueprints/forest';
import { GardenGround } from '@domain/world/GardenGround';
import { describe, expect, it, vi } from 'vitest';

const ground = new GardenGround(FOREST);
const sense = new AntSense(ground, solidGround(ground));

describe('what the player ant feels before her (M9-08)', () => {
  it('knows every kind of ground of the clearing', () => {
    const found = new Set<string>();
    for (let x = -200; x <= 200; x += 3) {
      for (let z = -200; z <= 200; z += 3) found.add(sense.at(x, z));
    }
    for (const kind of ['soil', 'stone', 'wood', 'moss', 'leaf', 'stem', 'water']) {
      expect(found).toContain(kind);
    }
  });

  it('puts small animals under the leaf, not on it', () => {
    let under = 0;
    for (let x = -200; x <= 200; x += 3) {
      for (let z = -200; z <= 200; z += 3) {
        if (!sense.sheltered(x, z)) continue;
        expect(sense.underAt(x, z)).toBeLessThanOrEqual(sense.floorAt(x, z));
        under++;
      }
    }
    expect(under).toBeGreaterThan(0);
  });
});

describe('a bite of the player ant (M9-08)', () => {
  const biting = (player: object) => {
    const act = vi.fn();
    const controller = Object.create(AntModeController.prototype, {
      player: { value: player },
      act: { value: act },
    }) as AntModeController;
    controller.bite();
    return act;
  };

  it('is her work at food and her fight at an insect', () => {
    expect(biting({ offer: 'bite', doing: 'none', foe: null })).toHaveBeenCalledOnce();
    expect(biting({ offer: 'none', doing: 'none', foe: { held: false } })).toHaveBeenCalledOnce();
  });

  it('never lets go of what she grips, and is nothing else', () => {
    expect(biting({ offer: 'none', doing: 'none', foe: { held: true } })).not.toHaveBeenCalled();
    expect(biting({ offer: 'none', doing: 'none', foe: null })).not.toHaveBeenCalled();
  });
});
