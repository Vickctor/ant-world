import type { DebugViewModel as View } from '@application/presenters/DebugPresenter';
import { DEBUG_COLONY } from '@content/balance/colony';
import { UPGRADE_BALANCE } from '@content/balance/upgrades';
import { WASTE_BALANCE } from '@content/balance/waste';
import { PREY_KINDS, type PreyKind } from '@domain/prey/PreyBalance';
import { FOOD_KINDS } from '@domain/world/FoodItem';
import { formatDuration, formatInteger, formatPrecise } from '@ui/i18n/format';
import { t } from '@ui/i18n/t';
import styles from './DebugPanel.module.css';
import { Choice, Group, Value } from './debugParts';

/** The colony's queen and workers; a new colony can be started with more workers (M1-11). */
export function ColonyGroup(props: {
  colony: NonNullable<View['colony']>;
  onNewColony: ((workers: number) => void) | undefined;
}) {
  const { queen, workers, outside } = props.colony;
  const onNewColony = props.onNewColony;
  return (
    <Group title={t('debug.colony')}>
      <Value label={t('debug.queen')} testId="debug-queen">
        {queen ?? t('debug.none')}
      </Value>
      <Value label={t('debug.workers')} testId="debug-workers" raw={workers.length}>
        {t('debug.workersOutside', {
          count: formatInteger(workers.length),
          outside: formatInteger(outside),
        })}
      </Value>
      <Value label={t('debug.names')}>
        <span className={styles.names} data-testid="debug-names">
          {workers.join(', ')}
        </span>
      </Value>
      {onNewColony && (
        <Choice label={t('debug.newColony')}>
          {DEBUG_COLONY.workerChoices.map((count) => (
            <button
              key={count}
              type="button"
              data-testid={`debug-new-colony-${count}`}
              onClick={() => onNewColony(count)}
            >
              {t('debug.newColonyButton', { count: formatInteger(count) })}
            </button>
          ))}
        </Choice>
      )}
    </Group>
  );
}

/** "12", or "12, átlag 1 p 4 mp" once the trips have an average. */
function tripsText(count: number, meanMs: number | null): string {
  return meanMs === null
    ? formatInteger(count)
    : t('debug.tripsMean', { count: formatInteger(count), mean: formatDuration(meanMs) });
}

/** The work outside (M1-06…M1-10): who does what, the trips, the waste and the aphids. */
export function LaborGroup(props: {
  labor: NonNullable<View['labor']>;
  aphids: View['aphids'];
  onDrop: (kind: (typeof FOOD_KINDS)[number]) => void;
  onCallPrey: (kind: PreyKind) => void;
  onSeeGarden: () => void;
  onAddWaste: () => void;
  onAddSoil?: () => void;
  onAddPoints: () => void;
  onGrowUp: () => void;
}) {
  const { haulers, jobs, trips, meanTripMs } = props.labor;
  const { tendTrips, meanTendTripMs, cleanTrips, meanCleanTripMs } = props.labor;
  const { wasteNestMg, wasteMiddenMg } = props.labor;
  return (
    <Group title={t('debug.labor')}>
      <Value label={t('debug.laborOut')} testId="debug-labor" raw={haulers}>
        {laborCounts(props.labor)}
      </Value>
      <Value label={t('debug.jobs')} testId="debug-jobs" raw={jobs}>
        {formatInteger(jobs)}
      </Value>
      <Value label={t('debug.trips')} testId="debug-trips" raw={trips}>
        {tripsText(trips, meanTripMs)}
      </Value>
      <Value label={t('debug.tendTrips')} testId="debug-tend-trips" raw={tendTrips}>
        {tripsText(tendTrips, meanTendTripMs)}
      </Value>
      <Value label={t('debug.cleanTrips')} testId="debug-clean-trips" raw={cleanTrips}>
        {tripsText(cleanTrips, meanCleanTripMs)}
      </Value>
      <Value label={t('debug.waste')} testId="debug-waste" raw={wasteNestMg}>
        {t('debug.wasteAmounts', {
          nest: formatPrecise(wasteNestMg),
          midden: formatPrecise(wasteMiddenMg),
        })}
      </Value>
      {props.aphids && <AphidsValue aphids={props.aphids} />}
      <LaborActions
        onDrop={props.onDrop}
        onCallPrey={props.onCallPrey}
        onSeeGarden={props.onSeeGarden}
        onAddWaste={props.onAddWaste}
        onAddPoints={props.onAddPoints}
        onGrowUp={props.onGrowUp}
        {...(props.onAddSoil ? { onAddSoil: props.onAddSoil } : {})}
      />
    </Group>
  );
}

function laborCounts(labor: NonNullable<View['labor']>): string {
  return t('debug.laborCounts', {
    scouts: formatInteger(labor.scouts),
    haulers: formatInteger(labor.haulers),
    tenders: formatInteger(labor.tenders),
    cleaners: formatInteger(labor.cleaners),
    carrying: formatInteger(labor.carrying),
  });
}

function AphidsValue({ aphids }: { aphids: NonNullable<View['aphids']> }) {
  return (
    <Value label={t('debug.aphids')} testId="debug-aphids" raw={aphids.count}>
      {t(aphids.known > 0 ? 'debug.aphidsKnown' : 'debug.aphidsUnknown', {
        count: formatInteger(aphids.count),
        plants: formatInteger(aphids.plants),
        honeydew: formatPrecise(aphids.honeydewMg),
      })}
    </Value>
  );
}

/** The kinds the debug panel drops: not the old garden's, which no longer come (M5-02f). */
const DROPPED_KINDS = FOOD_KINDS.filter((kind) => kind !== 'biscuit' && kind !== 'apple');

/** Food dropped in the garden, waste added to the nest. */
function LaborActions(props: {
  onDrop: (kind: (typeof FOOD_KINDS)[number]) => void;
  onCallPrey: (kind: PreyKind) => void;
  onSeeGarden: () => void;
  onAddWaste: () => void;
  onAddSoil?: () => void;
  onAddPoints: () => void;
  onGrowUp: () => void;
}) {
  return (
    <>
      <Choice label={t('debug.dropFood')}>
        {DROPPED_KINDS.map((kind) => (
          <button
            key={kind}
            type="button"
            data-testid={`debug-drop-${kind}`}
            onClick={() => props.onDrop(kind)}
          >
            {t(`debug.foodKind.${kind}`)}
          </button>
        ))}
      </Choice>
      <Choice label={t('debug.callPrey')}>
        {PREY_KINDS.map((kind) => (
          <button
            key={kind}
            type="button"
            data-testid={`debug-prey-${kind}`}
            onClick={() => props.onCallPrey(kind)}
          >
            {t(`prey.name.${kind}`)}
          </button>
        ))}
      </Choice>
      <Choice label={t('debug.seeGarden')}>
        <button type="button" data-testid="debug-see-garden" onClick={props.onSeeGarden}>
          {t('debug.seeGardenButton')}
        </button>
      </Choice>
      <Choice label={t('debug.addWaste')}>
        <button type="button" data-testid="debug-add-waste" onClick={props.onAddWaste}>
          {t('debug.addWasteButton', { mg: formatInteger(WASTE_BALANCE.debugAddMg) })}
        </button>
      </Choice>
      <Choice label={t('debug.addPoints')}>
        <button type="button" data-testid="debug-add-points" onClick={props.onAddPoints}>
          {t('debug.addPointsButton', { points: formatInteger(UPGRADE_BALANCE.debugPoints) })}
        </button>
        <button type="button" data-testid="debug-grow-up" onClick={props.onGrowUp}>
          {t('debug.growUpButton')}
        </button>
      </Choice>
      {props.onAddSoil && (
        <Choice label={t('debug.addSoil')}>
          <button type="button" data-testid="debug-add-soil" onClick={props.onAddSoil}>
            {t('debug.addSoilButton')}
          </button>
        </Choice>
      )}
    </>
  );
}
