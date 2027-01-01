import type { Installer } from '@application/ports/Releases';
import { useViewModel } from '../hooks/useViewModel';
import { t } from '../i18n/t';
import styles from './SettingsMenu.module.css';

/** The settings' row that puts the game on the device (M11-02); none once it is there. */
export function InstallRow({ installer }: { readonly installer: Installer }) {
  const { way } = useViewModel(installer);
  if (way === 'none') return null;
  return (
    <div className={styles.row} data-testid="settings-install" data-way={way}>
      <h3 className={styles.heading}>{t('install.title')}</h3>
      <p className={styles.hint}>{t(way === 'offer' ? 'install.hint' : 'install.byHand')}</p>
      {way === 'offer' && (
        <button
          type="button"
          className={styles.tier}
          onClick={() => void installer.install()}
          data-testid="settings-install-now"
        >
          {t('install.now')}
        </button>
      )}
    </div>
  );
}
