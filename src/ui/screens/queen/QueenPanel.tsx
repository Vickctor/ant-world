import type {
  QueenPage,
  QueenPresenter,
  QueenViewModel,
} from '@application/presenters/QueenPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { useEscape } from '../../hooks/useEscape';
import { useViewModel } from '../../hooks/useViewModel';
import { formatInteger } from '../../i18n/format';
import { t } from '../../i18n/t';
import sheet from '../buildings/BuildingsSheet.module.css';
import { type FlightProps, FlightSection } from './FlightSection';
import styles from './Queen.module.css';
import { EscortChoice, FirstChoice, PaceChoice, SoldierChoice } from './QueenChoices';
import { QueenHeader, QueenState } from './QueenHeader';

export interface QueenPanelProps {
  readonly queen: ViewModelSource<QueenViewModel> &
    Pick<QueenPresenter, 'setPace' | 'setSoldiers' | 'setFirst' | 'setEscort'>;
  /** The nuptial flight (M6). */
  readonly flight?: FlightProps['flight'] | undefined;
  readonly onClose: () => void;
}

/**
 * The queen's own panel (M8-21, ADR-0165), a card at the left like the buildings': how she is
 * and why, what holds her laying back and what helps, and everything the player can ask for her.
 * Her life story stays in the field journal.
 */
export function QueenPanel({ queen, flight, onClose }: QueenPanelProps) {
  const { page } = useViewModel(queen);
  useEscape(onClose);
  return (
    <section className={sheet.sheet} aria-label={t('queen.panel.title')} data-testid="queen-panel">
      <header className={sheet.top}>
        <h2 className={sheet.title}>{t('queen.panel.title')}</h2>
        <button
          type="button"
          className={sheet.close}
          data-testid="queen-panel-close"
          onClick={onClose}
        >
          {t('layout.pages.close')}
        </button>
      </header>
      <div className={sheet.panel}>
        {!page && <p className={styles.hint}>{t('queen.none')}</p>}
        {page && <QueenHeader page={page} />}
        {page && <QueenState page={page} />}
        {page && !page.gone && flight && <FlightSection flight={flight} />}
        {page && !page.gone && (
          <>
            <Limits care={page.care} />
            <Place care={page.care} />
            <PaceChoice page={page} onPace={(pace) => queen.setPace(pace)} />
            <SoldierChoice
              soldiers={page.soldiers}
              onSoldiers={(direction) => queen.setSoldiers(direction)}
            />
            <FirstChoice first={page.care.first} onFirst={(on) => queen.setFirst(on)} />
            <EscortChoice care={page.care} onEscort={(nurses) => queen.setEscort(nurses)} />
          </>
        )}
      </div>
    </section>
  );
}

/** The chamber she is in. */
function Place({ care: { place } }: { readonly care: QueenPage['care'] }) {
  if (!place) return null;
  return (
    <section className={styles.block}>
      <h3 className={styles.paceLabel}>{t('queen.place.label')}</h3>
      <p className={styles.line} data-testid="queen-place">
        {t('queen.place.at', {
          name: t(`chamber.name.${place.use}`),
          cm: formatInteger(place.depthCm),
        })}
        {place.percent !== null &&
          ` ${t('queen.place.moist', { percent: formatInteger(place.percent) })}`}
      </p>
      <p className={styles.hint}>{t('queen.place.hint')}</p>
    </section>
  );
}

/** What holds her laying back, the strongest first, each with what helps. */
function Limits({ care: { limits, nest } }: { readonly care: QueenPage['care'] }) {
  const tight = nest !== null && nest.state !== 'ok';
  return (
    <section className={styles.block} data-testid="queen-limits">
      <h3 className={styles.paceLabel}>{t('queen.limits.label')}</h3>
      {limits.length === 0 && <p className={styles.line}>{t('queen.limits.none')}</p>}
      <ul className={styles.limits}>
        {limits.map(({ id, percent }) => (
          <li key={id} className={styles.limit} data-testid={`queen-limit-${id}`}>
            <span className={styles.limitName}>
              {t(`queen.limits.${tight && id === 'room' ? 'tight' : id}.name`)}
            </span>
            <span className={styles.limitShare}>
              {percent > 0
                ? t('queen.limits.less', { percent: formatInteger(100 - percent) })
                : t('queen.limits.stops')}
            </span>
            <span className={styles.limitHelp}>
              {id === 'room' ? <RoomHelp nest={nest} /> : t(`queen.limits.${id}.help`)}
            </span>
          </li>
        ))}
      </ul>
      {limits.length > 0 && <p className={styles.hint}>{t('queen.limits.hint')}</p>}
    </section>
  );
}

/** How full the nest is of ants: the laying slows long before it is crowded (M8-22). */
function RoomHelp({ nest }: Pick<QueenPage['care'], 'nest'>) {
  if (!nest) return null;
  return t(`queen.limits.${nest.state === 'ok' ? 'room' : 'tight'}.help`, {
    percent: formatInteger(nest.percent),
    ants: formatInteger(nest.used),
    room: formatInteger(nest.room),
  });
}
