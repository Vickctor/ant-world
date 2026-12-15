import type { FavouritesViewModel } from '@application/presenters/FavouritesPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { useViewModel } from '../hooks/useViewModel';
import { t } from '../i18n/t';
import styles from './FavouritesList.module.css';

export interface FavouritesListProps {
  readonly favourites: ViewModelSource<FavouritesViewModel>;
  /** Picks ant `antId` and follows it. */
  readonly onFind: (antId: number) => void;
}

/**
 * The player's favourites on the colony's card (M2-07d, ADR-0044): a star and a name each; a
 * click finds the ant and follows it. Nothing shows until one is starred.
 */
export function FavouritesList({ favourites, onFind }: FavouritesListProps) {
  const { ants } = useViewModel(favourites);
  if (ants.length === 0) return null;
  return (
    <nav className={styles.list} aria-label={t('favourites.label')} data-testid="favourites">
      <span className={styles.star} aria-hidden="true">
        ★
      </span>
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
    </nav>
  );
}
