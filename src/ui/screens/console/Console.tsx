import type { ReactNode } from 'react';
import mound from '../../assets/console/mound.webp';
import { t } from '../../i18n/t';
import styles from './Console.module.css';

export interface ConsoleProps {
  /** The buttons on the mound: the squads, posts and trails. */
  readonly mound?: ReactNode;
  readonly map: ReactNode;
  readonly stores: ReactNode;
  readonly work?: ReactNode;
  readonly selection?: ReactNode;
  readonly commands?: ReactNode;
}

/**
 * The colony console along the bottom of the screen (ADR-0105): hollows in the soil under an
 * ant mound, from left to right the map with the forest / nest switch, the colony and its
 * stores, the work split, what is picked, and the commands.
 */
export function Console(props: ConsoleProps) {
  return (
    <div className={styles.console} data-testid="console">
      <div className={styles.soil} aria-hidden="true">
        <div className={styles.groove} />
      </div>
      <img className={styles.mound} src={mound} alt="" />
      {props.mound && <div className={styles.squads}>{props.mound}</div>}
      <section className={styles.panels} aria-label={t('layout.console.label')}>
        {props.map}
        {props.stores}
        {props.work}
        {props.selection}
        {props.commands}
      </section>
    </div>
  );
}
