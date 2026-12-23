import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V62_TO_V63 } from '@infrastructure/persistence/migrations/v62ToV63';
import { describe, expect, it } from 'vitest';

describe('V62_TO_V63', () => {
  it('gives an older game a clean nest, no quarantine and no winter event', () => {
    expect([V62_TO_V63.from, V62_TO_V63.to]).toEqual([62, 63]);
    expect(MIGRATIONS).toContain(V62_TO_V63);
    const raw = { world: { colony: { waste: { nestMg: 1 } }, story: { last: 'quiet' } } };
    expect(V62_TO_V63.migrate(raw)).toEqual({
      world: {
        colony: { quarantine: false, waste: { nestMg: 1, mouldMg: 0 } },
        story: { last: 'quiet', winter: null },
      },
    });
  });

  it('leaves odd data to the check', () => {
    expect(V62_TO_V63.migrate({ world: { colony: null } })).toEqual({ world: { colony: null } });
    expect(V62_TO_V63.migrate(null)).toBeNull();
  });
});
