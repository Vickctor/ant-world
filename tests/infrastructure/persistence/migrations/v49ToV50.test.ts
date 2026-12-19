import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V49_TO_V50 } from '@infrastructure/persistence/migrations/v49ToV50';
import { describe, expect, it } from 'vitest';

describe('V49_TO_V50', () => {
  it('is the step from version 49 to 50, and the last of the chain', () => {
    expect([V49_TO_V50.from, V49_TO_V50.to]).toEqual([49, 50]);
    expect(MIGRATIONS.at(-1)).toBe(V49_TO_V50);
  });

  it('gives every squad nothing carried yet, keeping its bites', () => {
    const squad = { slot: 1, loads: 7, ants: [3] };
    const out = V49_TO_V50.migrate({ config: {}, directives: { squads: [squad] } }) as {
      directives: { squads: unknown[] };
    };
    expect(out.directives.squads).toEqual([
      { ...squad, carried: { sugarMg: 0, proteinMg: 0, waterMg: 0 } },
    ]);
  });

  it('leaves a save without squads as it is', () => {
    const raw = { config: {}, directives: null };
    expect(V49_TO_V50.migrate(raw)).toEqual(raw);
  });
});
