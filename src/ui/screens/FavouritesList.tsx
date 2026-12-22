import type { FavouritesViewModel } from '@application/presenters/FavouritesPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { useViewModel } from '../hooks/useViewModel';
import { formatInteger } from '../i18n/format';
import { t } from '../i18n/t';
import styles from './FavouritesList.module.css';

export interface FavouritesListProps {
  readonly favourites: ViewModelSource<FavouritesViewModel>;
  /** Picks ant `antId` and follows it. */
  readonly onFind: (antId: number) => void;
}

/**
 * The player's favourites (M2-07d, ADR-0044), a tab of the console's selection panel since
 * M5-02j: a click finds the ant and follows it. Empty, it says how to star one.
 */
export function FavouritesList({ favourites, onFind }: FavouritesListProps) {
  const { ants, max } = useViewModel(favourites);
  return (
    <section className={styles.panel} aria-label={t('favourites.label')} data-testid="favourites">
      <header className={styles.head}>
        <h2 className={styles.title}>{t('layout.dock.favourites')}</h2>
        {max > 0 && (
          <span className={styles.count}>
            {t('layout.favourites.count', { count: formatInteger(ants.length), max })}
          </span>
        )}
      </header>
      {ants.length === 0 && <p className={styles.hint}>{t('layout.favourites.empty')}</p>}
      <div className={styles.list}>
        {ants.map((ant) => {
          const name = ant.caste === 'queen' ? t('favourites.queen', { name: ant.name }) : ant.name;
          return (
            <button
              key={ant.id}
              type="button"
              className={styles.ant}
              title={t('favourites.find', { name })}
              onClick={() => onFind(ant.id)}
              data-testid="favourite"
            >
              {name}
            </button>
          );
        })}
      </div>
      {ants.length > 0 && <p className={styles.hint}>{t('layout.favourites.hint')}</p>}
    </section>
  );
}
