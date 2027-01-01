import type {
  SightingPlace,
  SightingsPresenter,
  SightingsViewModel,
} from '@application/presenters/SightingsPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import type { SightingId } from '@domain/progress/Sighting';
import { type CSSProperties, Fragment, useEffect, useRef, useState } from 'react';
import { useViewModel } from '../../../hooks/useViewModel';
import { itemCentre, lineEnd, useWrapColumns } from '../../../hooks/useWrapColumns';
import { dayCount, formatDate, formatInteger } from '../../../i18n/format';
import { t } from '../../../i18n/t';
import journal from '../FieldJournal.module.css';
import { SightingArt } from './SightingArt';
import styles from './Sightings.module.css';
import { sightingWords } from './sightingWords';

export type SightingsSource = ViewModelSource<SightingsViewModel> &
  Pick<SightingsPresenter, 'see' | 'dismiss'>;

/**
 * The journal's page of the forest's animals and scenes (MV-06, ADR-0177): a drawing of each one
 * watched, its day and a fact with its source; the empty places show a shadow and a hint. The
 * ones new when the page opened stay marked while it is open.
 */
export function SightingsTab({ sightings }: { readonly sightings: SightingsSource }) {
  const vm = useViewModel(sightings);
  const [fresh] = useState(() => freshIds(vm));
  const [chosen, setChosen] = useState<SightingId | null>(
    () => fresh.values().next().value ?? null,
  );
  useEffect(() => {
    if (vm.unseen > 0) sightings.see();
  }, [vm.unseen, sightings]);
  const choose = (id: SightingId) => setChosen(id === chosen ? null : id);
  return (
    <div data-testid="journal-sightings">
      <p className={journal.count}>
        {t('sightings.count', { made: formatInteger(vm.made), total: formatInteger(vm.total) })}
      </p>
      {chosen === null && <p className={journal.detailHint}>{t('sightings.pick')}</p>}
      <PlaceRow title="scenes" vm={vm} chosen={chosen} fresh={fresh} onChoose={choose} />
      <PlaceRow title="animals" vm={vm} chosen={chosen} fresh={fresh} onChoose={choose} />
    </div>
  );
}

/** The scenes or the animals; the chosen one's words open under its line. */
function PlaceRow(props: {
  readonly title: 'animals' | 'scenes';
  readonly vm: SightingsViewModel;
  readonly chosen: SightingId | null;
  readonly fresh: ReadonlySet<SightingId>;
  readonly onChoose: (id: SightingId) => void;
}) {
  const { title, vm, chosen, fresh, onChoose } = props;
  const places = vm[title];
  const ref = useRef<HTMLDivElement>(null);
  const layout = useWrapColumns(ref);
  const at = places.findIndex(({ id }) => id === chosen);
  const end = at < 0 ? -1 : lineEnd(at, places.length, layout.columns);
  const open = places[at];
  return (
    <section className={journal.row}>
      <h2 className={journal.rowTitle}>{t(`sightings.${title}`)}</h2>
      <div className={journal.stamps} ref={ref}>
        {places.map((place, k) => (
          <Fragment key={place.id}>
            <Place
              place={place}
              simple={vm.simple}
              wide={title === 'scenes'}
              fresh={fresh.has(place.id)}
              chosen={place.id === chosen}
              onChoose={() => onChoose(place.id)}
            />
            {k === end && open && (
              <Detail place={open} vm={vm} pointerPx={itemCentre(at, layout)} />
            )}
          </Fragment>
        ))}
      </div>
    </section>
  );
}

function Place(props: {
  readonly place: SightingPlace;
  readonly simple: boolean;
  readonly wide: boolean;
  readonly fresh: boolean;
  readonly chosen: boolean;
  readonly onChoose: () => void;
}) {
  const { id, worldMs } = props.place;
  const seen = worldMs !== null;
  const looks = [styles.cell, props.wide && styles.wide, !seen && styles.empty];
  return (
    <button
      type="button"
      className={[...looks, props.fresh && styles.fresh].filter(Boolean).join(' ')}
      aria-pressed={props.chosen}
      onClick={props.onChoose}
      data-testid={`sighting-${id}`}
      data-seen={seen}
    >
      <SightingArt id={id} seen={seen} />
      {seen ? sightingWords(id, props.simple).name : t('sightings.unknown')}
    </button>
  );
}

function Detail(props: {
  readonly place: SightingPlace;
  readonly vm: SightingsViewModel;
  readonly pointerPx: number;
}) {
  const { id, worldMs } = props.place;
  const seen = worldMs !== null;
  return (
    <section
      className={journal.detail}
      style={{ '--pointer-x': `${props.pointerPx}px` } as CSSProperties}
      aria-live="polite"
      data-testid="journal-sighting-detail"
    >
      <div className={styles.big}>
        <SightingArt id={id} seen={seen} />
      </div>
      <div className={journal.detailText}>
        {seen ? (
          <Seen id={id} worldMs={worldMs} vm={props.vm} />
        ) : (
          <>
            <h3 className={journal.detailTitle}>{t('sightings.unseen')}</h3>
            <p className={journal.fact}>{t(`sightings.hint.${id}`)}</p>
          </>
        )}
      </div>
    </section>
  );
}

function Seen({ id, worldMs, vm }: { id: SightingId; worldMs: number; vm: SightingsViewModel }) {
  const { name, text, fact, source } = sightingWords(id, vm.simple);
  const day = formatInteger(dayCount(vm.sinceWorldMs ?? worldMs, worldMs));
  return (
    <>
      <h3 className={journal.detailTitle}>{name}</h3>
      <p className={journal.detailWhen}>
        {t('sightings.seen', { date: formatDate(worldMs), day })}
      </p>
      <p className={journal.fact}>{text}</p>
      <p className={journal.fact}>{fact}</p>
      <p className={styles.source}>{t('nature.source', { source })}</p>
    </>
  );
}

function freshIds({ scenes, animals }: SightingsViewModel): ReadonlySet<SightingId> {
  return new Set([...scenes, ...animals].filter(({ fresh }) => fresh).map(({ id }) => id));
}
