import { FoePointer } from '@app/scene/FoePointer';
import { FoeController } from '@application/controllers/FoeController';
import type { SquadController } from '@application/controllers/SquadController';
import { describe, expect, it } from 'vitest';

describe('pointing a squad at an insect', () => {
  it('looks only with a squad selected, and again while the pointer rests', () => {
    const squads = { selected: null as number | null };
    let insect = 48;
    const foes = new FoeController();
    const scene = { pickPrey: () => insect };
    const pointer = new FoePointer(foes, squads as unknown as SquadController, () => scene);
    pointer.hover(0, 0);
    expect(foes.under).toBeNull();
    squads.selected = 1;
    pointer.frame(0.25);
    expect(foes.under).toBe(48);
    // The insect walks away from under the pointer.
    insect = -1;
    pointer.frame(0.05);
    expect(foes.under).toBe(48);
    pointer.frame(0.2);
    expect(foes.under).toBeNull();
    insect = 48;
    pointer.hover(0, 0);
    pointer.leave();
    pointer.frame(1);
    expect(foes.under).toBeNull();
  });
});
