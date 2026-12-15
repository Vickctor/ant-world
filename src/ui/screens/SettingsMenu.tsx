import type { SettingsController } from '@application/controllers/SettingsController';
import { QUALITY_TIERS } from '@application/ports/SettingsStore';
import type { AwaySummaryViewModel } from '@application/presenters/AwaySummaryPresenter';
import type { SavesViewModel } from '@application/presenters/SavesPresenter';
import type { SettingsViewModel } from '@application/presenters/SettingsPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { useId, useState } from 'react';
import { useViewModel } from '../hooks/useViewModel';
import { t } from '../i18n/t';
import styles from './SettingsMenu.module.css';
import { SavesStatus } from './saves/SavesStatus';

export interface SettingsMenuProps {
  readonly settings: ViewModelSource<SettingsViewModel>;
  readonly controller: SettingsController;
  /** Loads the page again, so a new quality takes effect. */
  readonly onReload: () => void;
  /** Opens the new-game dialog (M2-03); without it no new colony can be started from here. */
  readonly onNewColony?: () => void;
  /** When the game last saved, and the way to the saves page (M2-04); absent without saving. */
  readonly saves?: {
    readonly status: ViewModelSource<SavesViewModel>;
    readonly onOpen: () => void;
  };
  /** The latest absence's summary, to read again (M2-06); absent where there is none. */
  readonly away?: {
    readonly summary: ViewModelSource<AwaySummaryViewModel>;
    readonly onOpen: () => void;
  };
}

/**
 * The gear on the HUD and the journal page it opens (M1-12): whether the ants follow the time
 * of day, saved with the colony, the device's quality, which takes effect on a reload, the
 * colony with the way to a new one (M2-03), and the saving with the way to the saves (M2-04).
 */
export function SettingsMenu(props: SettingsMenuProps) {
  const { settings, controller, onReload, onNewColony, saves, away } = props;
  const [open, setOpen] = useState(false);
  const vm = useViewModel(settings);
  const followId = useId();
  return (
    <>
      <GearButton open={open} onToggle={() => setOpen(!open)} />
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
          <Quality vm={vm} controller={controller} onReload={onReload} />
          <ColonyRow
            vm={vm}
            onNewColony={
              onNewColony &&
              (() => {
                setOpen(false);
                onNewColony();
              })
            }
          />
          {away && (
            <AwayRow
              summary={away.summary}
              onOpen={() => {
                setOpen(false);
                away.onOpen();
              }}
            />
          )}
          {saves && (
            <SavesStatus
              saves={saves.status}
              onOpen={() => {
                setOpen(false);
                saves.onOpen();
              }}
            />
          )}
        </section>
      )}
    </>
  );
}

/** The device's quality, which takes effect on a reload. */
function Quality(props: {
  vm: SettingsViewModel;
  controller: SettingsController;
  onReload: () => void;
}) {
  const { vm, controller, onReload } = props;
  return (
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
  );
}

/**
 * The colony and its mode, which cannot be changed, and the way to a new colony (M2-03): asked
 * twice, because the running colony ends here.
 */
function ColonyRow(props: { vm: SettingsViewModel; onNewColony: (() => void) | undefined }) {
  const { vm, onNewColony } = props;
  const [asking, setAsking] = useState(false);
  return (
    <div className={styles.row} data-testid="settings-colony" data-difficulty={vm.difficulty}>
      <h3 className={styles.heading}>{t('settings.colony')}</h3>
      <p className={styles.colony}>
        {t('settings.colonyLine', {
          name: vm.colonyName || t('settings.colonyUnnamed'),
          mode: t(`difficulty.mode.${vm.difficulty}`),
        })}
      </p>
      <p className={styles.hint}>{t('settings.colonyHint')}</p>
      {onNewColony && !asking && (
        <button
          type="button"
          className={styles.tier}
          onClick={() => setAsking(true)}
          data-testid="settings-new-colony"
        >
          {t('settings.newColony')}
        </button>
      )}
      {onNewColony && asking && (
        <div className={styles.confirm} role="alert">
          <p className={styles.hint}>{t('settings.newColonyConfirm')}</p>
          <button
            type="button"
            className={styles.tier}
            onClick={onNewColony}
            data-testid="settings-new-colony-yes"
          >
            {t('settings.newColonyYes')}
          </button>{' '}
          <button type="button" className={styles.link} onClick={() => setAsking(false)}>
            {t('settings.newColonyNo')}
          </button>
        </div>
      )}
    </div>
  );
}

/** The latest absence's summary, while the game keeps one (M2-06). */
function AwayRow(props: { summary: ViewModelSource<AwaySummaryViewModel>; onOpen: () => void }) {
  const { record } = useViewModel(props.summary);
  if (!record) return null;
  return (
    <div className={styles.row}>
      <h3 className={styles.heading}>{t('settings.away')}</h3>
      <p className={styles.hint}>{t('settings.awayHint')}</p>
      <button
        type="button"
        className={styles.tier}
        onClick={props.onOpen}
        data-testid="settings-away-summary"
      >
        {t('settings.awayOpen')}
      </button>
    </div>
  );
}

/** The gear on the HUD that opens and closes the settings. */
function GearButton(props: { open: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      className={styles.gear}
      aria-label={t('settings.open')}
      title={t('settings.open')}
      aria-expanded={props.open}
      onClick={props.onToggle}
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
  );
}
