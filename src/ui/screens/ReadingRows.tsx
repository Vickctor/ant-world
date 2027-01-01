import type { SettingsController } from '@application/controllers/SettingsController';
import { TEXT_LEVELS, TEXT_SIZES } from '@application/ports/SettingsStore';
import type { SettingsViewModel } from '@application/presenters/SettingsPresenter';
import type { ReactNode } from 'react';
import { t } from '../i18n/t';
import styles from './SettingsMenu.module.css';

/** How big the letters are and how the texts tell of things (M11-03, ADR-0186). */
export function ReadingRows(props: { vm: SettingsViewModel; controller: SettingsController }) {
  const { vm, controller } = props;
  return (
    <>
      <fieldset className={styles.row}>
        <legend className={styles.legend}>{t('reading.textSize')}</legend>
        <div className={styles.tiers}>
          {TEXT_SIZES.map((size) => (
            <Choice
              key={size}
              on={vm.textSize === size}
              onChoose={() => controller.setReading({ textSize: size })}
              testId={`settings-text-size-${size}`}
            >
              {t(`reading.textSizeName.${size}`)}
            </Choice>
          ))}
        </div>
      </fieldset>
      <fieldset className={styles.row}>
        <legend className={styles.legend}>{t('reading.textLevel')}</legend>
        <div className={styles.tiers}>
          {TEXT_LEVELS.map((level) => (
            <Choice
              key={level}
              on={vm.textLevel === level}
              onChoose={() => controller.setReading({ textLevel: level })}
              testId={`settings-text-level-${level}`}
            >
              {t(`reading.textLevelName.${level}`)}
            </Choice>
          ))}
        </div>
        <p className={styles.hint}>{t('reading.textLevelHint')}</p>
      </fieldset>
    </>
  );
}

function Choice(props: { on: boolean; onChoose: () => void; testId: string; children: ReactNode }) {
  return (
    <button
      type="button"
      className={styles.tier}
      aria-pressed={props.on}
      onClick={props.onChoose}
      data-testid={props.testId}
    >
      {props.children}
    </button>
  );
}

/** Each key, or the name of one, with what it does. */
const KEYS = [
  ['reading.key.space', 'reading.does.pause'],
  ['reading.key.speeds', 'reading.does.speeds'],
  ['reading.key.camera', 'reading.does.camera'],
  ['V', 'reading.does.view'],
  ['F', 'reading.does.upgrades'],
  ['P', 'reading.does.buildings'],
  ['N', 'reading.does.nest'],
  ['K', 'reading.does.queen'],
  ['J', 'reading.does.journal'],
  ['G', 'reading.does.squad'],
  ['U', 'reading.does.trail'],
  ['O', 'reading.does.post'],
  ['H', 'reading.does.home'],
  ['L', 'reading.does.seal'],
  ['M', 'reading.does.brood'],
  ['I', 'reading.does.ride'],
  ['reading.key.escape', 'reading.does.escape'],
  ['reading.key.tab', 'reading.does.tab'],
] as const;

type KeyOf = (typeof KEYS)[number][0];

/** Whether the key has a name of its own, and not just a letter. */
const named = (key: KeyOf): key is Extract<KeyOf, `reading.${string}`> => key.length > 1;

/** The list of the game's keys, folded until asked for. */
export function KeysRow() {
  return (
    <details className={styles.row} data-testid="settings-keys">
      <summary className={styles.keysTitle}>{t('reading.keys')}</summary>
      <dl className={styles.keys}>
        {KEYS.map(([key, does]) => (
          <div key={does} className={styles.key}>
            <dt>{named(key) ? t(key) : key}</dt>
            <dd>{t(does)}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
