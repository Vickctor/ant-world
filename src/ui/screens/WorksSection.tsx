import type { WorksController } from '@application/controllers/WorksController';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import type { DepotCard, WorksViewModel } from '@application/presenters/WorksPresenter';
import { useViewModel } from '../hooks/useViewModel';
import { formatDecimal, formatInteger } from '../i18n/format';
import { t } from '../i18n/t';
import { EventStrip } from './actions/EventStrip';
import styles from './buildings/BuildingsSheet.module.css';
import { PromptCard } from './console/PromptCard';
import upgradeStyles from './upgrades/UpgradesPage.module.css';

export interface WorksProps {
  readonly works: ViewModelSource<WorksViewModel>;
  readonly controller: WorksController;
}

const depotName = (slot: number) => t('works.depotName', { slot: formatInteger(slot) });

/** The rampart and the depots on the buildings' sheet (M8-03). */
export function WorksCards(
  props: WorksProps & {
    readonly onArm: () => void;
    /** Arms the dig tool for the second way out (M8-04); omitted where nothing is dug. */
    readonly onMarkEntrance?: () => void;
  },
) {
  const { works, controller, onArm, onMarkEntrance } = props;
  const { available, rampart, depots, full, secondEntrance } = useViewModel(works);
  if (!available) return null;
  return (
    <>
      <li className={styles.work} data-testid="building-rampart" data-state={rampart?.state}>
        <span className={upgradeStyles.name}>{t('works.rampart.name')}</span>
        <span className={styles.state}>{t('works.rampart.about')}</span>
        {rampart ? (
          <Progress state={rampart.state} percent={rampart.percent} />
        ) : (
          <button
            type="button"
            className={styles.order}
            data-testid="rampart-build"
            onClick={() => controller.buildRampart()}
          >
            {t('works.rampart.build')}
          </button>
        )}
      </li>
      <li className={styles.work} data-testid="building-depot">
        <span className={upgradeStyles.name}>{t('works.depot.name')}</span>
        <span className={styles.state}>{t('works.depot.about')}</span>
        {depots.map((depot) => (
          <Depot key={depot.slot} depot={depot} onRemove={() => controller.remove(depot.slot)} />
        ))}
        {!full && (
          <button
            type="button"
            className={styles.order}
            data-testid="depot-place"
            onClick={() => {
              onArm();
              controller.arm();
            }}
          >
            {t('works.depot.place')}
          </button>
        )}
      </li>
      {onMarkEntrance && <SecondEntrance entrance={secondEntrance} onMark={onMarkEntrance} />}
    </>
  );
}

/** The nest's second way out (M8-04): its place to mark, or how its digging stands. */
function SecondEntrance({
  entrance,
  onMark,
}: {
  entrance: WorksViewModel['secondEntrance'];
  onMark: () => void;
}) {
  return (
    <li className={styles.work} data-testid="building-secondEntrance" data-state={entrance?.state}>
      <span className={upgradeStyles.name}>{t('works.secondEntrance.name')}</span>
      <span className={styles.state}>{t('works.secondEntrance.about')}</span>
      {entrance ? (
        <strong className={styles.state}>
          {t(`works.secondEntrance.${entrance.state}`, {
            percent: formatInteger(entrance.percent),
          })}
        </strong>
      ) : (
        <button
          type="button"
          className={styles.order}
          data-testid="second-entrance-place"
          onClick={onMark}
        >
          {t('works.secondEntrance.place')}
        </button>
      )}
    </li>
  );
}

function Progress({ state, percent }: Pick<DepotCard, 'state' | 'percent'>) {
  return (
    <strong className={styles.state}>
      {t(`works.state.${state}`, { percent: formatInteger(percent) })}
    </strong>
  );
}

function Depot({ depot, onRemove }: { depot: DepotCard; onRemove: () => void }) {
  const { slot, state, percent, guarded } = depot;
  const name = depotName(slot);
  return (
    <div className={styles.depot} data-testid={`depot-${slot}`} data-state={state}>
      <strong className={styles.state}>{name}</strong>
      <Progress state={state} percent={percent} />
      {state === 'done' && (
        <>
          <span className={styles.state} data-testid={`depot-stored-${slot}`}>
            {storedText(depot)}
          </span>
          <span className={styles.state}>
            {t(guarded ? 'works.depot.guarded' : 'works.depot.unguarded')}
          </span>
        </>
      )}
      <button
        type="button"
        className={styles.order}
        aria-label={`${name}: ${t('works.depot.remove')}`}
        data-testid={`depot-remove-${slot}`}
        onClick={onRemove}
      >
        {t('works.depot.remove')}
      </button>
    </div>
  );
}

function storedText({ storedMg, capacityMg, spoiled }: DepotCard): string {
  if (storedMg <= 0) return t('works.depot.empty');
  if (spoiled) return t('works.depot.spoiled');
  const stored = formatDecimal(storedMg);
  return t('works.depot.stored', { stored, capacity: formatInteger(capacityMg) });
}

/** The depot tool's prompt in the console's selection panel while it is armed. */
export function DepotPrompt({ works, controller }: WorksProps) {
  const { armed } = useViewModel(works);
  if (!armed) return null;
  return (
    <PromptCard
      icon="buildings"
      title={t('works.depot.name')}
      text={t('works.depot.armed')}
      testId="depot-armed"
      onCancel={() => controller.putAway()}
      cancelTestId="depot-cancel"
    />
  );
}

/** What was built or robbed, and a place refused, told for a while. */
export function WorksNews({ works }: Pick<WorksProps, 'works'>) {
  const { news, rejection } = useViewModel(works);
  if (rejection !== null) {
    const reason = rejection === 'too-close' ? t('works.tooClose') : t(`rejection.${rejection}`);
    return <EventStrip summary={t('works.rejected', { reason })} testId="depot-rejected" />;
  }
  if (!news) return null;
  const { kind, slot, mg } = news;
  return (
    <EventStrip
      summary={t(`works.news.${kind}`, { name: depotName(slot), mg: formatDecimal(mg) })}
      tone={kind === 'robbed' ? 'alert' : 'status'}
      testId="works-news"
      data={{ 'data-kind': kind }}
    />
  );
}
