import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V51_TO_V52 } from '@infrastructure/persistence/migrations/v51ToV52';
import { describe, expect, it } from 'vitest';

describe('V51_TO_V52', () => {
  it('is the step from version 51 to 52, and the last of the chain', () => {
    expect([V51_TO_V52.from, V51_TO_V52.to]).toEqual([51, 52]);
    expect(MIGRATIONS.at(-2)).toBe(V51_TO_V52);
  });

  it('starts the aphid eating off, keeping the split', () => {
    const directives = { workShares: { forage: 3 }, crew: null, alarm: null };
    const out = V51_TO_V52.migrate({ config: {}, directives }) as { directives: unknown };
    expect(out.directives).toEqual({ ...directives, eatAphids: false });
  });

  it('leaves a save without a colony as it is', () => {
    const raw = { config: {}, directives: null };
    expect(V51_TO_V52.migrate(raw)).toEqual(raw);
  });
});
