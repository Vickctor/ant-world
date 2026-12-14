import type { SettingsController } from '@application/controllers/SettingsController';
import { QUALITY_TIERS } from '@application/ports/SettingsStore';
import type { SettingsViewModel } from '@application/presenters/SettingsPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { useId, useState } from 'react';
import { useViewModel } from '../hooks/useViewModel';
import { t } from '../i18n/t';
import styles from './SettingsMenu.module.css';

export interface SettingsMenuProps {
  readonly settings: ViewModelSource<SettingsViewModel>;
  readonly controller: SettingsController;
  /** Loads the page again, so a new quality takes effect. */
  readonly onReload: () => void;
}

/**
 * The gear on the HUD and the journal page it opens (M1-12): whether the ants follow the time
 * of day, saved with the colony, and the device's quality, which takes effect on a reload.
 */
export function SettingsMenu({ settings, controller, onReload }: SettingsMenuProps) {
  const [open, setOpen] = useState(false);
  const vm = useViewModel(settings);
  const followId = useId();
  return (
    <>
      <button
        type="button"
        className={styles.gear}
        aria-label={t('settings.open')}
        title={t('settings.open')}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        data-testid="settings-open"
      >
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
          <path
            fill="currentColor"
            d="M19.4 13a7.6 7.6 0 0 0 0-2l2-1.6-2-3.4-2.4 1a7.4 7.4 0 0 0-1.7-1L15 3.5h-4l-.4 2.5a7.4 7.4 0 0 0-1.7 1l-2.4-1-2 3.4 2 1.6a7.6 7.6 0 0 0 0 2l-2 1.6 2 3.4 2.4-1a7.4 7.4 0 0 0 1.7 1l.4 2.5h4l.4-2.5a7.4 7.4 0 0 0 1.7-1l2.4 1 2-3.4zM13 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z"
            transform="translate(-1 0)"
          />
        </svg>
      </button>
      {open && (
        <section className={styles.panel} aria-label={t('settings.title')} data-testid="settings">
          <button
            type="button"
            className={styles.close}
            aria-label={t('settings.close')}
            title={t('settings.close')}
            onClick={() => setOpen(false)}
          >
            ×
          </button>
          <h2 className={styles.title}>{t('settings.title')}</h2>
          {vm.followDay !== null && (
            <div className={styles.row}>
              <label className={styles.toggle} htmlFor={followId}>
                <input
                  id={followId}
                  type="checkbox"
                  checked={vm.followDay}
                  onChange={(event) => controller.setFollowDay(event.currentTarget.checked)}
                  data-testid="settings-follow-day"
                />
                {t('settings.followDay')}
              </label>
              <p className={styles.hint}>{t('settings.followDayHint')}</p>
            </div>
          )}
          <fieldset className={styles.row}>
            <legend className={styles.legend}>{t('settings.quality')}</legend>
            <div className={styles.tiers}>
              {QUALITY_TIERS.map((tier) => (
                <button
                  key={tier}
                  type="button"
                  className={styles.tier}
                  aria-pressed={vm.quality === tier}
                  title={t(`settings.tierHint.${tier}`)}
                  onClick={() => controller.setQuality(tier)}
                  data-testid={`settings-quality-${tier}`}
                >
                  {t(`settings.tier.${tier}`)}
                </button>
              ))}
            </div>
            <p className={styles.hint}>
              {t(`settings.tierHint.${vm.quality}`)} {t('settings.qualityHint')}
            </p>
            {vm.quality !== vm.applied && (
              <p className={styles.reload} data-testid="settings-reload-needed">
                {t('settings.reloadNeeded')}{' '}
                <button type="button" className={styles.link} onClick={onReload}>
                  {t('settings.reload')}
                </button>
              </p>
            )}
          </fieldset>
        </section>
      )}
    </>
  );
}
