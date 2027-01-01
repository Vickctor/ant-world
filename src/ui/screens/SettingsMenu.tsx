import type { SettingsController } from '@application/controllers/SettingsController';
import type { FeedbackFacts } from '@application/feedback';
import type { Installer } from '@application/ports/Releases';
import { CREW_UNITS, QUALITY_TIERS } from '@application/ports/SettingsStore';
import type { SavesViewModel } from '@application/presenters/SavesPresenter';
import type { SettingsViewModel } from '@application/presenters/SettingsPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { useId, useState } from 'react';
import { useRoomBelow } from '../hooks/useRoomBelow';
import { useViewModel } from '../hooks/useViewModel';
import { t } from '../i18n/t';
import { FeedbackRow } from './FeedbackRow';
import { InstallRow } from './InstallRow';
import { KeysRow, ReadingRows } from './ReadingRows';
import styles from './SettingsMenu.module.css';
import { SoundRows } from './SoundSettings';
import { SavesStatus } from './saves/SavesStatus';

export interface SettingsMenuProps {
  readonly settings: ViewModelSource<SettingsViewModel>;
  readonly controller: SettingsController;
  /** Loads the page again, so a new quality takes effect. */
  readonly onReload: () => void;
  /** Starts the guided introduction again (M11-01). */
  readonly onGuide?: (() => void) | undefined;
  /** Puts the game on the device (M11-02). */
  readonly installer?: Installer | undefined;
  /** What goes with a report of a problem (ADR-0156); without it none can be written. */
  readonly feedback?: (() => FeedbackFacts) | undefined;
  /** Opens the new-game dialog (M2-03); without it no new colony can be started from here. */
  readonly onNewColony?: () => void;
  /** When the game last saved, and the way to the saves page (M2-04); absent without saving. */
  readonly saves?: {
    readonly status: ViewModelSource<SavesViewModel>;
    readonly onOpen: () => void;
  };
}

/**
 * The gear on the HUD and the journal page it opens (M1-12): whether the ants follow the time
 * of day, saved with the colony, the device's quality, which takes effect on a reload, the
 * colony with the way to a new one (M2-03), and the saving with the way to the saves (M2-04).
 */
export function SettingsMenu(props: SettingsMenuProps) {
  const [open, setOpen] = useState(false);
  const vm = useViewModel(props.settings);
  const fitRoom = useRoomBelow();
  return (
    <>
      <GearButton open={open} onToggle={() => setOpen(!open)} />
      {open && (
        <section
          ref={fitRoom}
          className={styles.panel}
          aria-label={t('settings.title')}
          data-testid="settings"
        >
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
          <SettingsRows {...props} vm={vm} onLeave={() => setOpen(false)} />
        </section>
      )}
    </>
  );
}

/** The page's rows, which scroll in a low window. */
function SettingsRows(
  props: SettingsMenuProps & { readonly vm: SettingsViewModel; readonly onLeave: () => void },
) {
  const { vm, controller, onReload, onNewColony, saves, feedback, onLeave, onGuide } = props;
  return (
    <div className={styles.page}>
      {vm.followDay !== null && (
        <ToggleRow
          checked={vm.followDay}
          onChange={(on) => controller.setFollowDay(on)}
          label={t('settings.followDay')}
          hint={t('settings.followDayHint')}
          testId="settings-follow-day"
        />
      )}
      <ToggleRow
        checked={vm.notes}
        onChange={(on) => controller.setNotes(on)}
        label={t('settings.notes')}
        hint={t('settings.notesHint')}
        testId="settings-notes"
      />
      <ToggleRow
        checked={vm.calmMotion}
        onChange={(on) => controller.setCalmMotion(on)}
        label={t('settings.calmMotion')}
        hint={t('settings.calmMotionHint')}
        testId="settings-calm-motion"
      />
      {onGuide && (
        <GuideRow
          onStart={() => {
            onLeave();
            onGuide();
          }}
        />
      )}
      <ReadingRows vm={vm} controller={controller} />
      <KeysRow />
      <CrewUnitRow vm={vm} controller={controller} />
      <SoundRows vm={vm} controller={controller} />
      <PictureRows vm={vm} controller={controller} onReload={onReload} />
      <ColonyRow
        vm={vm}
        onNewColony={
          onNewColony &&
          (() => {
            onLeave();
            onNewColony();
          })
        }
      />
      {saves && (
        <SavesStatus
          saves={saves.status}
          onOpen={() => {
            onLeave();
            saves.onOpen();
          }}
        />
      )}
      {props.installer && <InstallRow installer={props.installer} />}
      {feedback && <FeedbackRow facts={feedback} />}
    </div>
  );
}

/** What the picture costs the machine: its quality and its frames. */
function PictureRows(props: Parameters<typeof Quality>[0]) {
  const { vm, controller, onReload } = props;
  return (
    <>
      <Quality vm={vm} controller={controller} onReload={onReload} />
      <ToggleRow
        checked={vm.sparing}
        onChange={(on) => controller.setSparing(on)}
        label={t('settings.sparing')}
        hint={t('settings.sparingHint')}
        testId="settings-sparing"
      />
      <ToggleRow
        checked={vm.halfRate}
        onChange={(on) => controller.setHalfRate(on)}
        label={t('settings.halfRate')}
        hint={t('settings.halfRateHint')}
        testId="settings-half-rate"
      />
    </>
  );
}

/** A setting that is on or off, with a line on what it does. */
function ToggleRow(props: {
  checked: boolean;
  onChange: (on: boolean) => void;
  label: string;
  hint: string;
  testId: string;
}) {
  const id = useId();
  return (
    <div className={styles.row}>
      <label className={styles.toggle} htmlFor={id}>
        <input
          id={id}
          type="checkbox"
          checked={props.checked}
          onChange={(event) => props.onChange(event.currentTarget.checked)}
          data-testid={props.testId}
        />
        {props.label}
      </label>
      <p className={styles.hint}>{props.hint}</p>
    </div>
  );
}

/** The guided introduction from its beginning (M11-01). */
function GuideRow({ onStart }: { readonly onStart: () => void }) {
  return (
    <div className={styles.row}>
      <h3 className={styles.heading}>{t('guide.settings')}</h3>
      <p className={styles.hint}>{t('guide.settingsHint')}</p>
      <button type="button" className={styles.tier} onClick={onStart} data-testid="settings-guide">
        {t('guide.settingsStart')}
      </button>
    </div>
  );
}

/** Whether the work split is written in workers or in percent (MS-01b). */
function CrewUnitRow({
  vm,
  controller,
}: {
  vm: SettingsViewModel;
  controller: SettingsController;
}) {
  return (
    <fieldset className={styles.row}>
      <legend className={styles.legend}>{t('settings.crewUnit')}</legend>
      <div className={styles.tiers}>
        {CREW_UNITS.map((unit) => (
          <button
            key={unit}
            type="button"
            className={styles.tier}
            aria-pressed={vm.crewUnit === unit}
            onClick={() => controller.setCrewUnit(unit)}
            data-testid={`settings-crew-unit-${unit}`}
          >
            {t(`settings.crewUnitName.${unit}`)}
          </button>
        ))}
      </div>
      <p className={styles.hint}>{t('settings.crewUnitHint')}</p>
    </fieldset>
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
        <button
          type="button"
          className={styles.tier}
          aria-pressed={vm.automatic}
          title={t('settings.tierAutoHint')}
          onClick={() => controller.setAutomatic()}
          data-testid="settings-quality-auto"
        >
          {t('settings.tierAuto')}
        </button>
        {QUALITY_TIERS.map((tier) => (
          <button
            key={tier}
            type="button"
            className={styles.tier}
            aria-pressed={!vm.automatic && vm.quality === tier}
            title={t(`settings.tierHint.${tier}`)}
            onClick={() => controller.setQuality(tier)}
            data-testid={`settings-quality-${tier}`}
          >
            {t(`settings.tier.${tier}`)}
          </button>
        ))}
      </div>
      <p className={styles.hint}>
        {vm.automatic &&
          `${t('settings.tierAutoNow', { tier: t(`settings.tier.${vm.quality}`) })} `}
        {t(`settings.tierHint.${vm.quality}`)} {t('settings.qualityHint')}
      </p>
      {vm.eased && !vm.needsReload && (
        <p className={styles.hint} data-testid="settings-eased">
          {t('settings.eased')}
        </p>
      )}
      {vm.needsReload && (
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
