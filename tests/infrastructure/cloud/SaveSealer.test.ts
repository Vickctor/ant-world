import { PROFILE_NAME_MAX_LENGTH } from '@application/ports/ProfileStore';
import { SaveSealer } from '@infrastructure/cloud/SaveSealer';
import { describe, expect, it } from 'vitest';

const SECRET = 'AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8';
const SAVE = {
  file: Uint8Array.from({ length: 1_000 }, (_, i) => i % 251),
  profile: { name: 'Viola', picture: 'queen' },
} as const;

describe('SaveSealer', () => {
  it('opens what a device with the same secret sealed', async () => {
    const sealed = await new SaveSealer(SECRET).seal(SAVE);
    expect(await new SaveSealer(SECRET).open(sealed)).toEqual(SAVE);
  });

  it('shows nothing of the save, and seals the same one differently every time', async () => {
    const sealer = new SaveSealer(SECRET);
    const [one, two] = [await sealer.seal(SAVE), await sealer.seal(SAVE)];
    expect(one).not.toEqual(two);
    expect(new TextDecoder('latin1').decode(one)).not.toContain('Viola');
  });

  it('does not open with another secret, or once changed', async () => {
    const sealed = await new SaveSealer(SECRET).seal(SAVE);
    const other = new SaveSealer(`B${SECRET.slice(1)}`);
    await expect(other.open(sealed)).rejects.toMatchObject({ problem: 'unreadable' });
    for (const at of [0, 5, 500]) {
      const changed = sealed.slice();
      changed[at] = (changed[at] ?? 0) ^ 1;
      const opening = new SaveSealer(SECRET).open(changed);
      await expect(opening).rejects.toMatchObject({ problem: 'unreadable' });
    }
    const empty = new SaveSealer(SECRET).open(new Uint8Array());
    await expect(empty).rejects.toMatchObject({ problem: 'unreadable' });
  });

  it('gives the same token to every device, and never the secret', async () => {
    const token = await new SaveSealer(SECRET).token();
    expect(token).toMatch(/^[\w-]{43}$/);
    expect(token).toBe(await new SaveSealer(SECRET).token());
    expect(token).not.toBe(SECRET);
  });

  it('takes a profile only as the game knows it', async () => {
    const profile = { name: 'x'.repeat(99), picture: 'dragon' } as never;
    const sealer = new SaveSealer(SECRET);
    const opened = await sealer.open(await sealer.seal({ ...SAVE, profile }));
    expect(opened.profile).toEqual({ name: 'x'.repeat(PROFILE_NAME_MAX_LENGTH), picture: 'ant' });
  });
});
