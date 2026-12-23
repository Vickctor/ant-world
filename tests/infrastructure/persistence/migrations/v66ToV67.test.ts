import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V66_TO_V67 } from '@infrastructure/persistence/migrations/v66ToV67';
import { describe, expect, it } from 'vitest';

describe('V66_TO_V67', () => {
  it('starts with no successor under way', () => {
    expect([V66_TO_V67.from, V66_TO_V67.to]).toEqual([66, 67]);
    expect(MIGRATIONS).toContain(V66_TO_V67);
    expect(V66_TO_V67.migrate({ world: { colony: { ants: [] } } })).toEqual({
      world: { colony: { ants: [], succession: null } },
    });
  });

  it('leaves a game without a colony, and odd data, as they are', () => {
    expect(V66_TO_V67.migrate({ world: { colony: null } })).toEqual({ world: { colony: null } });
    expect(V66_TO_V67.migrate(null)).toBeNull();
  });
});
