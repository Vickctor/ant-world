import type { UpgradeNode, UpgradesViewModel } from '@application/presenters/UpgradesPresenter';
import { lookOf, missingTexts, priceText, stateText } from '@ui/screens/upgrades/upgradeTexts';
import { describe, expect, it } from 'vitest';

const next = {
  ...{ by: 'surplus', sugarMg: 0, proteinMg: 1.2, workerDays: 12, points: 4 },
  rare: [
    { kind: 'violetSeed', mg: 6 },
    { kind: 'chitin', mg: 4 },
  ],
} as const;
const item = {
  ...{ id: 'larvaFeast', state: 'open', level: 2, levels: 3, affordable: true, next },
} as unknown as UpgradeNode;
const holding = (violetSeed: number, chitin: number) =>
  ({
    points: 4,
    materials: { resin: 0, needles: 0, violetSeed, chitin },
  }) as unknown as UpgradesViewModel;

describe('a third level’s price (M5-05b)', () => {
  it('names the rare materials', () => {
    expect(priceText(item)).toContain('1,2 mg fehérje · 6,0 mg ibolyamag · 4,0 mg csillogó kitin');
  });

  it('says what the treasury is still short of, and nothing once it holds all', () => {
    expect(missingTexts(item, holding(6, 1.95))).toEqual([
      'még 2,1 mg csillogó kitin a kincskamrába',
    ]);
    expect(missingTexts(item, holding(6, 4))).toEqual([]);
  });

  it('tells on the card what an open one is short of (M8-27)', () => {
    const short = { ...item, affordable: false, startable: false } as UpgradeNode;
    const model = { ...holding(6, 4), points: 3 };
    expect(stateText(short, model)).toBe('Még 1 fejlesztési pont');
    expect(lookOf(short)).toBe('short');
    const ready = { ...item, startable: true } as UpgradeNode;
    expect(stateText(ready, model)).toBe('Elkezdhető');
    expect(lookOf(ready)).toBe('open');
  });
});
