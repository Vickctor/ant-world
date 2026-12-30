import { ProfileController } from '@application/controllers/ProfileController';
import {
  DEFAULT_PROFILE,
  type PlayerProfile,
  PROFILE_NAME_MAX_LENGTH,
} from '@application/ports/ProfileStore';
import { describe, expect, it, vi } from 'vitest';

function setup(first: PlayerProfile = DEFAULT_PROFILE) {
  const save = vi.fn<(profile: PlayerProfile) => void>();
  const profile = new ProfileController({ load: () => first, save });
  const heard = vi.fn();
  const stop = profile.subscribe(heard);
  return { profile, save, heard, stop };
}

describe('ProfileController', () => {
  it('keeps the name without the spaces round it, and no longer than it may be', () => {
    const { profile, save } = setup();
    profile.setName('  Viola ');
    expect(profile.getSnapshot()).toEqual({ name: 'Viola', picture: 'ant' });
    profile.setName('x'.repeat(50));
    expect(profile.getSnapshot().name).toHaveLength(PROFILE_NAME_MAX_LENGTH);
    expect(save).toHaveBeenCalledTimes(2);
  });

  it('tells of a change, and only of a change', () => {
    const { profile, save, heard, stop } = setup();
    const before = profile.getSnapshot();
    profile.setPicture('ant');
    profile.setName(' ');
    expect(profile.getSnapshot()).toBe(before);
    expect(save).not.toHaveBeenCalled();
    profile.setPicture('queen');
    expect(heard).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith({ name: '', picture: 'queen' });
    stop();
    profile.setPicture('spider');
    expect(heard).toHaveBeenCalledTimes(1);
  });
});
