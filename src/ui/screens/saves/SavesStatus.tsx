import type { SavesViewModel } from '@application/presenters/SavesPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { useViewModel } from '../../hooks/useViewModel';
import { formatSavedAt } from '../../i18n/format';
import { t } from '../../i18n/t';
import styles from '../SettingsMenu.module.css';

export interface SavesStatusProps {
  readonly saves: ViewModelSource<SavesViewModel>;
  readonly onOpen: () => void;
}

/**
 * The settings' saving row (M2-04): when the game last saved, whether the browser keeps the
 * saves for good (and if not, a quiet word about exporting), and the way to the saves page.
 */
export function SavesStatus({ saves, onOpen }: SavesStatusProps) {
  const vm = useViewModel(saves);
  return (
    <div className={styles.row} data-testid="settings-saves" data-persistence={vm.persistence}>
      <h3 className={styles.heading}>{t('settings.saves')}</h3>
      <p className={styles.hint}>
        {vm.lastSavedAt === null
          ? t('settings.notSavedYet')
          : t('settings.lastSaved', { when: formatSavedAt(vm.lastSavedAt) })}{' '}
        {vm.persistence === 'persistent' && t('settings.persistent')}
        {vm.persistence === 'best-effort' && t('settings.bestEffort')}
      </p>
      <button
        type="button"
        className={styles.tier}
        onClick={onOpen}
        data-testid="settings-open-saves"
      >
        {t('settings.openSaves')}
      </button>
    </div>
  );
}
