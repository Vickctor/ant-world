import type {
  GroundCell,
  GroundsPresenter,
  GroundsViewModel,
} from '@application/presenters/GroundsPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { useViewModel } from '../hooks/useViewModel';
import { formatInteger } from '../i18n/format';
import { t } from '../i18n/t';
import { EventStrip } from './actions/EventStrip';
import styles from './GroundsSection.module.css';

export interface GroundsProps {
  readonly grounds: ViewModelSource<GroundsViewModel> & Pick<GroundsPresenter, 'choose'>;
}

/** The foraging grounds (MJ-01): the known areas on a map, and where the gatherers go. */
export function GroundsSection({ grounds }: GroundsProps) {
  const model = useViewModel(grounds);
  if (!model.available) return null;
  return (
    <section data-testid="grounds">
      <h2 className={styles.heading}>{t('grounds.heading')}</h2>
      <GroundsMap model={model} onChoose={(area) => grounds.choose(area)} />
      <p className={styles.hint}>{t('grounds.hint')}</p>
    </section>
  );
}

/** While the gatherers' area is exhausted and a richer one is known: the map to pick it on. */
export function GroundsNews({ grounds }: GroundsProps) {
  const model = useViewModel(grounds);
  if (!model.moveOn) return null;
  return (
    <EventStrip summary={t('grounds.moveOn')} testId="grounds-news">
      <GroundsMap model={model} onChoose={(area) => grounds.choose(area)} />
    </EventStrip>
  );
}

function GroundsMap(props: { model: GroundsViewModel; onChoose: (area: number) => void }) {
  const { side, home, chosen, cells } = props.model;
  const now = cells.find((cell) => cell?.area === chosen);
  return (
    <>
      <fieldset
        className={styles.map}
        style={{ gridTemplateColumns: `repeat(${side}, 1fr)` }}
        aria-label={t('grounds.mapLabel')}
      >
        {cells.map((cell, place) =>
          cell ? (
            <button
              key={cell.area}
              type="button"
              className={styles.area}
              data-level={cell.level}
              data-home={cell.area === home || undefined}
              data-testid={`ground-${cell.area}`}
              aria-pressed={cell.area === chosen}
              aria-label={describe(cell, home)}
              title={describe(cell, home)}
              onClick={() => props.onChoose(cell.area)}
            />
          ) : (
            // biome-ignore lint/suspicious/noArrayIndexKey: an area is its place on the map.
            <span key={place} className={styles.unknown} />
          ),
        )}
      </fieldset>
      {now && (
        <p className={styles.now} data-testid="grounds-now">
          {t('grounds.now')} {describe(now, home)}
        </p>
      )}
    </>
  );
}

function describe({ area, level, percent, distanceCm }: GroundCell, home: number): string {
  return t(area === home ? 'grounds.home' : 'grounds.area', {
    level: t(`grounds.level.${level}`),
    percent: formatInteger(percent),
    distance: formatInteger(distanceCm),
  });
}
