import type {
  ObservationPlace,
  ObservationsViewModel,
} from '@application/presenters/ObservationsPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { useEffect, useRef, useState } from 'react';
import { ObservationFact } from '../../components/ObservationFact';
import { useViewModel } from '../../hooks/useViewModel';
import { formatDate, formatHour, formatInteger } from '../../i18n/format';
import { t } from '../../i18n/t';
import styles from './ObservationsTab.module.css';

export interface ObservationsTabProps {
  readonly observations: ViewModelSource<ObservationsViewModel>;
  /** The player read the page: the new observations are not new any more. */
  readonly onSee: () => void;
  readonly onSwap: (slot: number) => void;
}

/**
 * The field journal's observations (M2-07b, ADR-0042): the three open tasks with where to
 * look, the day's swap, and the observations made with their facts, newest first. The ones new
 * when the page opened stay marked while it is open.
 */
export function ObservationsTab({ observations, onSee, onSwap }: ObservationsTabProps) {
  const vm = useViewModel(observations);
  const [fresh] = useState(() => new Set(vm.made.filter((m) => m.fresh).map((m) => m.id)));
  const see = useRef(onSee);
  see.current = onSee;
  useEffect(() => {
    if (vm.unseen > 0) see.current();
  }, [vm.unseen]);
  const open = vm.places.some((place) => place.id !== null || place.waits);
  const done = vm.made.length >= vm.total && vm.total > 0;
  return (
    <div className={styles.tab} data-testid="journal-observations">
      <h2 className={styles.title}>{t('observations.open')}</h2>
      <p className={styles.intro}>{t('observations.intro')}</p>
      <ul className={styles.places}>
        {vm.places.map((place) => (
          <Place key={place.slot} place={place} swapped={vm.swapped} onSwap={onSwap} />
        ))}
      </ul>
      {!open && (
        <p className={styles.hint}>{done ? t('observations.allDone') : t('observations.empty')}</p>
      )}
      {vm.refusal && (
        <p className={styles.hint} role="status" data-testid="observation-refusal">
          {t(`observations.refusal.${vm.refusal}`)}
        </p>
      )}
      <h2 className={styles.title}>{t('observations.made')}</h2>
      <p className={styles.count}>
        {t('observations.count', {
          made: formatInteger(vm.made.length),
          total: formatInteger(vm.total),
        })}
      </p>
      {vm.made.length === 0 && <p className={styles.hint}>{t('observations.none')}</p>}
      <ul className={styles.made}>
        {vm.made.map((made) => (
          <li key={made.id} className={styles.entry} data-testid="observation-made">
            <h3 className={styles.entryTitle}>
              {t(`observations.name.${made.id}`)}
              {fresh.has(made.id) && (
                <span className={styles.fresh}>{t('observations.fresh')}</span>
              )}
            </h3>
            <p className={styles.when}>
              {t('observations.when', {
                date: `${formatDate(made.worldMs)}, ${formatHour(made.worldMs)}`,
              })}
            </p>
            <ObservationFact id={made.id} />
          </li>
        ))}
      </ul>
    </div>
  );
}

/** One open task, or the place waiting for tomorrow's. */
function Place(props: {
  place: ObservationPlace;
  swapped: boolean;
  onSwap: (slot: number) => void;
}) {
  const { place, swapped, onSwap } = props;
  if (place.id === null) {
    return place.waits ? (
      <li className={styles.waiting} data-testid="observation-waits">
        {t('observations.waits')}
      </li>
    ) : null;
  }
  return (
    <li className={styles.place} data-testid="observation-task" data-observation={place.id}>
      <p className={styles.task}>
        {t('observations.task', { what: t(`observations.what.${place.id}`) })}
      </p>
      <p className={styles.where}>
        {t('observations.where', { place: t(`observations.place.${place.id}`) })}
      </p>
      <button
        type="button"
        className={styles.swap}
        disabled={swapped}
        title={swapped ? t('observations.swapped') : t('observations.swapHint')}
        onClick={() => onSwap(place.slot)}
        data-testid="observation-swap"
      >
        {t('observations.swap')}
      </button>
    </li>
  );
}
