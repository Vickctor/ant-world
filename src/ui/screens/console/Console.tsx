import type { ReactNode } from 'react';
import hill from '../../assets/console/hill.webp';
import { useTouch } from '../../hooks/useTouch';
import { t } from '../../i18n/t';
import styles from './Console.module.css';
import { SharedWell } from './SharedWell';

export interface ConsoleProps {
  /** The buttons on the mound: the squads, posts and trails. */
  readonly mound?: ReactNode;
  /** The pages' buttons, over the commands. */
  readonly dock?: ReactNode;
  readonly map: ReactNode;
  readonly stores: ReactNode;
  readonly work?: ReactNode;
  readonly selection?: ReactNode;
  readonly commands?: ReactNode;
}

/**
 * The colony console along the bottom of the screen (ADR-0105): hollows in the soil under a
 * low edge of clods and grass, from left to right the map with the forest / nest switch, the colony and its
 * stores, the work split, what is picked, and the commands.
 */
export function Console(props: ConsoleProps) {
  const touch = useTouch();
  return (
    <div className={styles.console} data-testid="console">
      <div className={styles.soil} aria-hidden="true">
        <div className={styles.groove} />
      </div>
      <div className={styles.crest} aria-hidden="true">
        <img className={styles.hill} src={hill} alt="" />
      </div>
      <div className={styles.buttons}>
        <div className={styles.squads}>{props.mound}</div>
        {props.dock}
      </div>
      <section className={styles.panels} aria-label={t('layout.console.label')}>
        {props.map}
        {props.stores}
        {touch && props.work ? (
          <SharedWell work={props.work} selection={props.selection} />
        ) : (
          <>
            {props.work}
            {props.selection}
          </>
        )}
        {props.commands}
      </section>
    </div>
  );
}
