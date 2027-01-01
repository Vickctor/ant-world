import type {
  FlightPage,
  FlightPresenter,
  FlightSky,
  FlightViewModel,
  NeedLine,
} from '@application/presenters/FlightPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { useViewModel } from '../../hooks/useViewModel';
import { formatInteger } from '../../i18n/format';
import { type MessageKey, t } from '../../i18n/t';
import { DirectionChoice } from './DirectionChoice';
import styles from './Flight.module.css';
import queen from './Queen.module.css';

export interface FlightProps {
  readonly flight: ViewModelSource<FlightViewModel> &
    Pick<FlightPresenter, 'answer' | 'dismiss' | 'setWanted' | 'read'>;
}

const WANTED = ['on', 'off'] as const;

/** The nuptial flight on the queen's panel (M6): what it takes, the winged ants, and the day. */
export function FlightSection({ flight }: FlightProps) {
  const { page } = useViewModel(flight);
  if (!page) return null;
  const { stage, alates, sky, course } = page;
  return (
    <section className={queen.block} data-testid="flight" data-stage={stage}>
      <h3 className={queen.paceLabel}>{t('flight.label')}</h3>
      <p className={queen.hint}>{t('flight.intro')}</p>
      <p className={`${queen.line} ${styles.stage}`} data-testid="flight-stage">
        {t(`flight.stage.${stage}`, {
          queens: formatInteger(alates?.queens ?? 0),
          males: formatInteger(alates?.males ?? 0),
        })}
      </p>
      {alates && stage === 'growing' && (
        <Bar percent={alates.percent} label={t('flight.grown', { percent: alates.percent })} />
      )}
      {(stage === 'preparing' || stage === 'resting') && <Needs needs={page.needs} />}
      {stage === 'waiting' && <Sky sky={sky} onStart={() => flight.answer('start')} />}
      {course && <Bar percent={course.percent} label={t('flight.course.title')} />}
      {!alates && stage !== 'flown' && (
        <Wanted wanted={page.wanted} onWanted={(on) => flight.setWanted(on)} />
      )}
    </section>
  );
}

function Wanted({
  wanted,
  onWanted,
}: Pick<FlightPage, 'wanted'> & { onWanted(on: boolean): void }) {
  return (
    <DirectionChoice
      name="flight-wanted"
      testId="flight-wanted"
      label={t('flight.wanted.label')}
      options={WANTED.map((value) => ({ value, label: t(`flight.wanted.${value}`) }))}
      chosen={wanted ? 'on' : 'off'}
      onChoose={(value) => onWanted(value === 'on')}
    >
      {t(wanted ? 'flight.wanted.onHint' : 'flight.wanted.offHint')}
    </DirectionChoice>
  );
}

function Bar({ percent, label }: { readonly percent: number; readonly label: string }) {
  return (
    <div className={styles.course}>
      <span>{label}</span>
      <progress className={styles.bar} value={percent} max={100} aria-label={label} />
    </div>
  );
}

function Needs({ needs }: { readonly needs: readonly NeedLine[] }) {
  return (
    <>
      <p className={styles.small}>{t('flight.needs.title')}</p>
      <ul className={styles.list}>
        {needs.map((need) => (
          <Check key={need.id} good={need.met} testId={`flight-need-${need.id}`}>
            {needText(need)}
          </Check>
        ))}
      </ul>
    </>
  );
}

function needText({ id, count, goal, upgrades, lacks }: NeedLine): string {
  const numbers = { count: formatInteger(count), goal: formatInteger(goal) };
  if (id === 'queen') {
    if (lacks === null) return t('flight.needs.queen');
    return t(lacks === 'age' ? 'flight.needs.queenAge' : 'flight.needs.queenStrength');
  }
  if (id !== 'nursery' || upgrades.length === 0) return t(`flight.needs.${id}`, numbers);
  const names = upgrades.map((upgrade) => `„${t(`upgrades.item.${upgrade}.name`)}”`);
  return t('flight.needs.nurseryMissing', { ...numbers, upgrades: names.join(', ') });
}

/** The day's good and bad signs, and the button: they fly when the player says so. */
function Sky({ sky, onStart }: { readonly sky: FlightSky; readonly onStart: () => void }) {
  const { signs, stop, count } = sky;
  return (
    <>
      <p className={styles.small}>{t('flight.sky.title')}</p>
      <ul className={styles.list}>
        {signs.map(({ id, good }) => (
          <Check key={id} good={good} testId={`flight-sign-${id}`}>
            {t(good ? `flight.sky.${id}` : `flight.sky.not${id}`)}
          </Check>
        ))}
      </ul>
      <p className={queen.line} data-testid="flight-verdict">
        {stop && stop !== 'none' ? t(`flight.stop.${stop}`) : verdict(count)}
      </p>
      <button
        type="button"
        className={styles.start}
        disabled={stop !== null}
        title={t('flight.startHint')}
        onClick={onStart}
        data-testid="flight-page-start"
      >
        {t('flight.start')}
      </button>
      <p className={queen.hint}>{t('flight.startHint')}</p>
    </>
  );
}

/** What the day's good signs come to. */
export function verdict(signs: number): string {
  return t(`flight.sky.verdict.s${Math.min(3, signs)}` as MessageKey);
}

function Check(props: { good: boolean; testId: string; children: string }) {
  return (
    <li className={styles.check} data-good={props.good} data-testid={props.testId}>
      <span aria-hidden="true">{props.good ? '✓' : '·'}</span>
      <span>
        {props.children}
        <span className={styles.hidden}>
          {' '}
          ({t(props.good ? 'flight.needs.met' : 'flight.needs.unmet')})
        </span>
      </span>
    </li>
  );
}
