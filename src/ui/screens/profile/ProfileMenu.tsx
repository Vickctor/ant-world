import type { CloudController } from '@application/controllers/CloudController';
import type { ProfileController } from '@application/controllers/ProfileController';
import {
  type PlayerProfile,
  PROFILE_NAME_MAX_LENGTH,
  PROFILE_PICTURES,
} from '@application/ports/ProfileStore';
import { useCallback, useId, useState } from 'react';
import { ProfilePicture } from '../../components/ProfilePicture';
import { useEscape } from '../../hooks/useEscape';
import { useRoomBelow } from '../../hooks/useRoomBelow';
import { useViewModel } from '../../hooks/useViewModel';
import { t } from '../../i18n/t';
import { CloudSection } from './CloudSection';
import styles from './ProfileMenu.module.css';

export interface ProfileMenuProps {
  readonly profile: ProfileController;
  /** Signing in for several devices (ADR-0169); absent with the debug URL. */
  readonly cloud?: CloudController | undefined;
  /** Leaves the game for the start page; absent on that page itself. */
  readonly onToStart?: (() => void) | undefined;
}

/** The player's picture, top right, and the page it opens: the name, the picture and the other devices. */
export function ProfileMenu({ profile, cloud, onToStart }: ProfileMenuProps) {
  const vm = useViewModel(profile);
  const [open, setOpen] = useState(() => Boolean(cloud?.getSnapshot().offered));
  const close = useCallback(() => setOpen(false), []);
  useEscape(open ? close : null);
  const fitRoom = useRoomBelow();
  const label = vm.name ? `${t('profile.open')}: ${vm.name}` : t('profile.open');
  return (
    <div className={styles.menu}>
      <button
        type="button"
        className={styles.badge}
        aria-label={label}
        title={label}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        data-testid="profile-open"
      >
        <ProfilePicture picture={vm.picture} size={30} />
      </button>
      {open && (
        <section
          ref={fitRoom}
          className={styles.panel}
          aria-label={t('profile.title')}
          data-testid="profile"
        >
          <button
            type="button"
            className={styles.close}
            aria-label={t('profile.close')}
            title={t('profile.close')}
            onClick={close}
          >
            ×
          </button>
          <h2 className={styles.title}>{t('profile.title')}</h2>
          <NameRow vm={vm} profile={profile} />
          <PictureRow vm={vm} profile={profile} />
          {cloud ? <CloudSection cloud={cloud} /> : null}
          {onToStart && (
            <div className={styles.leave}>
              <button
                type="button"
                className={styles.button}
                title={t('profile.toStartHint')}
                onClick={onToStart}
                data-testid="profile-to-start"
              >
                {t('profile.toStart')}
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}

interface RowProps {
  readonly vm: PlayerProfile;
  readonly profile: ProfileController;
}

/** What is being typed stays as typed; the profile keeps it without the spaces round it. */
function NameRow({ vm, profile }: RowProps) {
  const id = useId();
  const [name, setName] = useState(vm.name);
  return (
    <div className={styles.row}>
      <label className={styles.label} htmlFor={id}>
        {t('profile.name')}
      </label>
      <input
        id={id}
        className={styles.name}
        value={name}
        maxLength={PROFILE_NAME_MAX_LENGTH}
        placeholder={t('profile.namePlaceholder')}
        autoComplete="off"
        onChange={(event) => {
          setName(event.target.value);
          profile.setName(event.target.value);
        }}
        data-testid="profile-name"
      />
    </div>
  );
}

function PictureRow({ vm, profile }: RowProps) {
  const group = useId();
  return (
    <fieldset className={styles.row}>
      <legend className={styles.label}>{t('profile.picture')}</legend>
      <div className={styles.pictures}>
        {PROFILE_PICTURES.map((picture) => (
          <label
            key={picture}
            className={styles.choice}
            title={t(`profile.pictureName.${picture}`)}
            data-chosen={vm.picture === picture}
          >
            <input
              type="radio"
              name={group}
              aria-label={t(`profile.pictureName.${picture}`)}
              checked={vm.picture === picture}
              onChange={() => profile.setPicture(picture)}
              data-testid={`profile-picture-${picture}`}
            />
            <ProfilePicture picture={picture} size={52} />
          </label>
        ))}
      </div>
    </fieldset>
  );
}
