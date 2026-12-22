import type { GaugeNote, GaugesViewModel } from '@application/presenters/GaugesPresenter';
import type { Census, HudViewModel, NeedMeter } from '@application/presenters/HudPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { NeedIcon } from '../../components/NeedIcon';
import { useViewModel } from '../../hooks/useViewModel';
import { formatInteger } from '../../i18n/format';
import { t } from '../../i18n/t';
import { GaugeBubble } from '../GaugeBubble';
import { needHint, needLeft } from './needText';
import styles from './StoresPanel.module.css';

const NO_GAUGES: GaugesViewModel = { notes: [], news: null, kid: false };
const NO_SOURCE: ViewModelSource<GaugesViewModel> = {
  subscribe: () => () => {},
  getSnapshot: () => NO_GAUGES,
};

export interface StoresPanelProps {
  readonly hud: ViewModelSource<HudViewModel>;
  readonly gauges?: ViewModelSource<GaugesViewModel>;
  /** The meter whose explanation is open (M2-07e), and its switch. */
  readonly open: NeedMeter['kind'] | null;
  readonly onToggle?: (kind: NeedMeter['kind']) => void;
  readonly onClose: () => void;
}

/**
 * The colony and its stores in the console (ADR-0105): the ants of the nest's room, the young
 * by stage, and the five meters with their percent, store and how long they last. A click on a
 * meter opens its explanation above the console.
 */
export function StoresPanel(props: StoresPanelProps) {
  const { needs, census } = useViewModel(props.hud);
  const explained = useViewModel(props.gauges ?? NO_SOURCE);
  const openNeed = needs.find((need) => need.kind === props.open);
  const openNote = explained.notes.find((note) => note.kind === props.open);
  return (
    <section className={styles.panel} aria-label={t('layout.console.stores')}>
      {census && <CensusLine census={census} />}
      <ul className={styles.needs} aria-label={t('hud.needs')}>
        {needs.map((need) => (
          <Meter
            key={need.kind}
            need={need}
            note={explained.notes.find((note) => note.kind === need.kind)}
            onToggle={props.onToggle && (() => props.onToggle?.(need.kind))}
          />
        ))}
      </ul>
      {openNeed && openNote && (
        <div className={styles.bubble}>
          <GaugeBubble
            note={openNote}
            hint={needHint(openNeed)}
            kid={explained.kid}
            onClose={props.onClose}
          />
        </div>
      )}
    </section>
  );
}

/** How many ants of the nest's room (M2-07), and the young by stage (M2-01). */
function CensusLine({ census }: { readonly census: Census }) {
  const known = census.room > 0;
  const ants = formatInteger(census.ants);
  const young = census.eggs + census.larvae + census.pupae;
  const hint = known
    ? t('hud.roomHint', {
        room: formatInteger(census.room),
        used: ants,
        youngRoom: formatInteger(census.youngRoom),
        young: formatInteger(young),
      })
    : undefined;
  return (
    <p
      className={styles.census}
      title={hint}
      data-testid="hud-census"
      data-ants={census.ants}
      data-room={census.room}
    >
      <span className={styles.ants}>
        {known
          ? t('layout.console.antsOfRoom', { ants, room: formatInteger(census.room) })
          : t('layout.console.ants', { ants })}
      </span>
      <span className={styles.young}>
        {t('layout.console.young', {
          eggs: formatInteger(census.eggs),
          larvae: formatInteger(census.larvae),
          pupae: formatInteger(census.pupae),
        })}
      </span>
    </p>
  );
}

function Meter(props: {
  readonly need: NeedMeter;
  readonly note: GaugeNote | undefined;
  readonly onToggle: (() => void) | undefined;
}) {
  const { need, note, onToggle } = props;
  const name = t(`hud.need.${need.kind}`);
  const hint = needHint(need);
  return (
    <li
      className={styles.need}
      data-status={need.status}
      data-gauge={note?.level}
      data-testid={`hud-need-${need.kind}`}
      title={hint}
    >
      {onToggle && (
        <button
          type="button"
          className={styles.explain}
          onClick={onToggle}
          aria-label={t('gauges.open', { need: name })}
          data-testid={`hud-need-${need.kind}-explain`}
        />
      )}
      <span className={styles.line}>
        <NeedIcon kind={need.kind} />
        <span className={styles.name}>{name}</span>
        {note?.dot && (
          <span className={styles.dot} title={t('gauges.newLevel')} data-testid="gauge-dot" />
        )}
        <span className={styles.level}>
          {t('units.percent', { value: formatInteger(need.level) })}
        </span>
        <span
          className={styles.mg}
          data-testid={need.storeMg !== null ? `hud-need-${need.kind}-mg` : undefined}
        >
          {need.storeMg !== null && t('hud.storeMg', { mg: formatInteger(need.storeMg) })}
        </span>
        <span className={styles.left}>{needLeft(need)}</span>
      </span>
      <meter
        className={styles.bar}
        min={0}
        max={100}
        value={need.level}
        aria-label={name}
        aria-valuetext={hint}
      />
    </li>
  );
}
