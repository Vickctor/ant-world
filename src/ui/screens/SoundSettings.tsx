import type { SettingsController } from '@application/controllers/SettingsController';
import type { SettingsViewModel } from '@application/presenters/SettingsPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { useId } from 'react';
import { useViewModel } from '../hooks/useViewModel';
import { t } from '../i18n/t';
import styles from './SettingsMenu.module.css';

/** The sound's rows on the settings page (M5-01): music and effects, each with a slider. */
export function SoundRows(props: { vm: SettingsViewModel; controller: SettingsController }) {
  const { vm, controller } = props;
  const captions = useId();
  return (
    <fieldset className={styles.row} data-testid="settings-sound">
      <legend className={styles.legend}>{t('settings.sound')}</legend>
      <VolumeSlider
        label={t('settings.music')}
        value={vm.music}
        onChange={(level) => controller.setVolume('music', level)}
        testId="settings-music"
      />
      <VolumeSlider
        label={t('settings.effects')}
        value={vm.effects}
        onChange={(level) => controller.setVolume('effects', level)}
        testId="settings-effects"
      />
      <p className={styles.hint}>{t('settings.soundHint')}</p>
      <label className={styles.toggle} htmlFor={captions}>
        <input
          id={captions}
          type="checkbox"
          checked={vm.captions}
          onChange={(event) => controller.setReading({ captions: event.currentTarget.checked })}
          data-testid="settings-captions"
        />
        {t('reading.captions')}
      </label>
      <p className={styles.hint}>{t('reading.captionsHint')}</p>
    </fieldset>
  );
}

function VolumeSlider(props: {
  label: string;
  value: number;
  onChange: (level: number) => void;
  testId: string;
}) {
  const id = useId();
  return (
    <div className={styles.volume}>
      <label htmlFor={id}>{props.label}</label>
      <input
        id={id}
        type="range"
        min={0}
        max={100}
        step={5}
        value={Math.round(props.value * 100)}
        onChange={(event) => props.onChange(Number(event.currentTarget.value) / 100)}
        data-testid={props.testId}
      />
    </div>
  );
}

/** The speaker on the HUD (M5-01): mutes and unmutes all sound at once. */
export function MuteButton(props: {
  settings: ViewModelSource<SettingsViewModel>;
  controller: SettingsController;
}) {
  const vm = useViewModel(props.settings);
  const label = vm.muted ? t('settings.unmute') : t('settings.mute');
  return (
    <button
      type="button"
      className={styles.gear}
      aria-label={label}
      title={label}
      aria-pressed={vm.muted}
      onClick={() => props.controller.setMuted(!vm.muted)}
      data-testid="sound-mute"
      data-muted={vm.muted}
    >
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
        <path fill="currentColor" d="M4 9h4l5-4v14l-5-4H4z" />
        {vm.muted ? (
          <path
            d="M16 9l5 6M21 9l-5 6"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        ) : (
          <path
            d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        )}
      </svg>
    </button>
  );
}
