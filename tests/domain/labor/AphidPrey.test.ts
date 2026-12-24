import type { Colony } from '@domain/colony/Colony';
import type { NeedsEvaluator } from '@domain/colony/NeedsEvaluator';
import type { NeedStatus } from '@domain/colony/needKinds';
import { AphidPrey } from '@domain/labor/AphidPrey';
import type { AphidColony } from '@domain/world/AphidColony';
import { describe, expect, it } from 'vitest';

const COLONY = {} as Colony;
const YES = { eatsAt: (plant: number) => plant === 0 };
const NO = { eatsAt: () => false };
const herd = (count: number, plant = 0) => ({ count, plant }) as AphidColony;

function prey(protein: NeedStatus) {
  const needs = { statusOf: () => protein } as unknown as NeedsEvaluator;
  return new AphidPrey(needs, { eatAbove: 40, freshMg: 0.2, proteinMg: 0.04 });
}

describe('AphidPrey', () => {
  it('spares the surplus above 40 while the protein is in trouble', () => {
    for (const status of ['low', 'critical'] as const) {
      expect(prey(status).spare(COLONY, YES, herd(55))).toBe(15);
      expect(prey(status).spare(COLONY, YES, herd(40))).toBe(0);
      expect(prey(status).spare(COLONY, YES, herd(12))).toBe(0);
    }
  });

  it('spares none with enough protein, without the player’s leave, or without aphids', () => {
    expect(prey('ok').spare(COLONY, YES, herd(60))).toBe(0);
    expect(prey('critical').spare(COLONY, NO, herd(60))).toBe(0);
    expect(prey('critical').spare(COLONY, YES, herd(60, 1))).toBe(0);
    expect(prey('critical').spare(COLONY, null, herd(60))).toBe(0);
    expect(prey('critical').spare(COLONY, YES, null)).toBe(0);
  });

  it('takes more while the sugar is in plenty (M10-05)', () => {
    const needs = {
      statusOf: (_: unknown, kind: string) => (kind === 'sugar' ? 'ok' : 'low'),
    } as unknown as NeedsEvaluator;
    const balance = { eatAbove: 40, eatAboveSweet: 30, freshMg: 0.2, proteinMg: 0.04 };
    expect(new AphidPrey(needs, balance).spare(COLONY, YES, herd(55))).toBe(25);
  });

  it('leaves what is not protein as waste', () => {
    expect(prey('ok').wasteMg).toBeCloseTo(0.16);
  });
});
