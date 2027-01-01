import type { AntMapNest } from '@application/antMap';
import type { NestViewModel } from '@application/presenters/NestPresenter';
import {
  isStored,
  type NestAdvice,
  type NestGauge,
  type NestGroup,
  type NestMark,
} from '@application/presenters/nestOverview';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { useEscape } from '../../hooks/useEscape';
import { useViewModel } from '../../hooks/useViewModel';
import { formatInteger } from '../../i18n/format';
import { t } from '../../i18n/t';
import sheet from '../buildings/BuildingsSheet.module.css';
import { CommandGlyph } from '../console/CommandGlyph';
import { CHAMBER_ICONS } from './chamberIcons';
import { heldIn } from './heldText';
import { NestMap } from './NestMap';
import styles from './NestPanel.module.css';

export interface NestPanelProps {
  readonly overview: ViewModelSource<NestViewModel>;
  readonly picture: AntMapNest;
  /** Goes to a chamber in the nest and opens its card. */
  readonly onShow: (id: number) => void;
  /** Puts a sign over every chamber, or only over the open one. */
  readonly onSigns: (on: boolean) => void;
  /** Opens the buildings, where a new chamber is marked; omitted where nothing is dug. */
  readonly onDig?: (() => void) | undefined;
  readonly onClose: () => void;
}

/**
 * The nest at a glance (M8-22, ADR-0168), a card at the left like the queen's: its cross-section,
 * how much room the ants, the young and the food have, what to dig for next, and every chamber
 * by its kind.
 */
export function NestPanel(props: NestPanelProps) {
  const { overview, picture, onShow, onSigns, onDig, onClose } = props;
  const nest = useViewModel(overview);
  useEscape(onClose);
  return (
    <section className={sheet.sheet} aria-label={t('nest.title')} data-testid="nest-panel">
      <header className={sheet.top}>
        <h2 className={sheet.title}>
          {t('nest.title')}{' '}
          <span className={styles.count}>
            {t('nest.count', { count: formatInteger(nest.count) })}
          </span>
        </h2>
        <button
          type="button"
          className={sheet.close}
          data-testid="nest-panel-close"
          onClick={onClose}
        >
          {t('layout.pages.close')}
        </button>
      </header>
      <div className={sheet.panel}>
        <NestMap nest={nest} picture={picture} onShow={onShow} />
        <label className={styles.signs} title={t('nest.signsHint')}>
          <input
            type="checkbox"
            checked={nest.allSigns}
            onChange={(event) => onSigns(event.currentTarget.checked)}
            data-testid="nest-signs-toggle"
          />
          {t('nest.signs')}
        </label>
        <h3 className={`${sheet.heading} ${styles.roomHeading}`}>{t('nest.room')}</h3>
        <Room gauges={nest.gauges} />
        <Advice advice={nest.advice} />
        {nest.plenty && (
          <p className={styles.plenty} data-testid="nest-plenty">
            {t('nest.plenty')}
          </p>
        )}
        {onDig && (
          <button type="button" className={sheet.order} data-testid="nest-dig" onClick={onDig}>
            {t('nest.dig')}
          </button>
        )}
        <Marks marks={nest.marks} />
        <h3 className={sheet.heading}>{t('nest.chambers')}</h3>
        {nest.groups.map((group) => (
          <Group key={group.kind} group={group} opened={nest.opened} onShow={onShow} />
        ))}
      </div>
    </section>
  );
}

/** The ants' and the young's room as bars, then the stores in plain mg (M8-27). */
function Room({ gauges }: { gauges: readonly NestGauge[] }) {
  return (
    <>
      <ul className={styles.gauges}>
        {gauges
          .filter(({ kind }) => !isStored(kind))
          .map((gauge) => (
            <Gauge key={gauge.kind} gauge={gauge} />
          ))}
      </ul>
      <h3 className={`${sheet.heading} ${styles.roomHeading}`} title={t('nest.storesHint')}>
        {t('nest.stores')}
      </h3>
      <ul className={styles.gauges} title={t('nest.storesHint')}>
        {gauges
          .filter(({ kind }) => isStored(kind))
          .map((gauge) => (
            <Stored key={gauge.kind} gauge={gauge} />
          ))}
      </ul>
    </>
  );
}

/** How much of a food there is, and how much more fits: no bar, the console has the one. */
function Stored({ gauge: { kind, used, room, state } }: { gauge: NestGauge }) {
  const left = Math.max(0, room - used);
  return (
    <li className={styles.stored} data-state={state} data-testid={`nest-gauge-${kind}`}>
      <span>{t(`nest.gauge.${kind}`)}</span>
      <strong>{t('nest.storedMg', { mg: formatInteger(used) })}</strong>
      <span className={styles.room}>
        {left === 0 ? t('nest.noRoom') : t('nest.left', { mg: formatInteger(left) })}
      </span>
    </li>
  );
}

function Gauge({ gauge: { kind, used, room, percent, state } }: { gauge: NestGauge }) {
  const numbers = { used: formatInteger(used), room: formatInteger(room) };
  return (
    <li className={styles.gauge} data-state={state} data-testid={`nest-gauge-${kind}`}>
      <span>{t(`nest.gauge.${kind}`)}</span>
      <span className={styles.used}>{t('nest.used', numbers)}</span>
      <strong>{t('nest.percent', { percent: formatInteger(percent) })}</strong>
      <span className={styles.bar} aria-hidden="true">
        <span style={{ width: `${Math.min(100, percent)}%` }} />
      </span>
    </li>
  );
}

function Advice({ advice }: { advice: NestAdvice | null }) {
  return (
    <p className={styles.advice} data-testid="nest-advice" data-kind={advice?.kind ?? 'none'}>
      {t(`nest.advice.${advice?.kind ?? 'none'}`)}
      {advice?.digging && ` ${t('nest.advice.digging')}`}
    </p>
  );
}

function Marks({ marks }: { marks: readonly NestMark[] }) {
  if (marks.length === 0) return null;
  return (
    <>
      <h3 className={sheet.heading}>{t('nest.marks')}</h3>
      <ul className={styles.list} data-testid="nest-marks">
        {marks.map(({ id, kind, percentDug }) => (
          <li key={id}>
            {t('nest.mark', {
              name: kind === 'plain' ? t('nest.plainMark') : t(`chamber.name.${kind}`),
              percent: formatInteger(percentDug),
            })}
          </li>
        ))}
      </ul>
    </>
  );
}

function Group(props: { group: NestGroup; opened: number | null; onShow: (id: number) => void }) {
  const { kind, chambers } = props.group;
  return (
    <section className={styles.group} data-testid={`nest-group-${kind}`}>
      <h4 className={styles.kind}>
        <CommandGlyph icon={CHAMBER_ICONS[kind]} size={18} />
        {t('nest.group', {
          name: t(`chamber.name.${kind}`),
          count: formatInteger(chambers.length),
        })}
      </h4>
      <ul className={styles.list}>
        {chambers.map((chamber) => (
          <li key={chamber.id}>
            <button
              type="button"
              className={styles.row}
              data-state={chamber.state}
              aria-pressed={chamber.id === props.opened}
              title={t('nest.showHint')}
              data-testid={`nest-chamber-${chamber.id}`}
              onClick={() => props.onShow(chamber.id)}
            >
              <span>
                {t('nest.depth', { cm: formatInteger(chamber.depthCm) })}
                {chamber.queen && `, ${t('nest.queen')}`}
              </span>
              <span className={styles.held}>{heldIn(chamber)}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
