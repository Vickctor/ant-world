import type { SquadController } from '@application/controllers/SquadController';
import type { HuntNews } from '@application/huntInfo';
import type {
  EndedSquad,
  SquadCard,
  SquadsViewModel,
  SquadTarget,
} from '@application/presenters/SquadPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import type { HuntOdds } from '@domain/hunt/HuntBalance';
import { useViewModel } from '../hooks/useViewModel';
import { formatDecimal, formatInteger, formatShare } from '../i18n/format';
import { t } from '../i18n/t';
import { EventStrip } from './actions/EventStrip';
import { PanelActions, PanelCard } from './console/PanelCard';
import { HuntProgress } from './HuntProgress';
import styles from './SquadPanel.module.css';

export interface SquadEventsProps {
  readonly squads: ViewModelSource<SquadsViewModel>;
  readonly controller: SquadController;
  /** A squad's place is in the garden: the view turns there. */
  readonly onArm: () => void;
}

/**
 * The squads' news in the top right corner (MS-05b, ADR-0064; ADR-0105): a refused order, how
 * a hunt or a squad ended, and who rests after a fight.
 */
export function SquadNews({ squads }: Pick<SquadEventsProps, 'squads'>) {
  const model = useViewModel(squads);
  if (!model.available) return null;
  return (
    <>
      <News model={model} />
      {model.resting > 0 && (
        <EventStrip
          summary={
            model.resting === 1
              ? t('squads.resting.one')
              : t('squads.resting.many', { count: formatInteger(model.resting) })
          }
          testId="squad-resting"
        />
      )}
    </>
  );
}

/**
 * What a new squad asks for in the console's selection panel (ADR-0105): a click in the garden
 * while „Új osztag” is armed, then the plan with its count.
 */
export function SquadPrompt({ squads, controller }: Omit<SquadEventsProps, 'onArm'>) {
  const model = useViewModel(squads);
  if (!model.available) return null;
  const putAway = () => controller.putAway();
  return (
    <>
      {model.armed && (
        <div className={styles.card}>
          <p className={styles.line}>{t('squads.armed')}</p>
          <Cancel onCancel={putAway} />
        </div>
      )}
      {model.planned !== null && <Plan model={model} controller={controller} onCancel={putAway} />}
    </>
  );
}

/**
 * One squad in the console's selection panel (ADR-0105): the one being commanded, else the one
 * picked on the mound (`slot`); nothing when neither.
 */
export function SquadItem(props: SquadEventsProps & { readonly slot: number | null }) {
  const { squads, controller, onArm } = props;
  const model = useViewModel(squads);
  if (!model.available) return null;
  const squad =
    model.squads.find((one) => one.selected) ?? model.squads.find((one) => one.slot === props.slot);
  if (!squad) return null;
  const select = () => {
    if (!squad.selected) onArm();
    controller.select(squad.selected ? null : squad.slot);
  };
  return <Squad squad={squad} onSelect={select} onDisband={() => controller.disband(squad.slot)} />;
}

/** What it does; hauling with what it took so far, in mg and of the HUD meter (M5-02g). */
function doingText(squad: SquadCard): string {
  const counts = { arrived: formatInteger(squad.arrived), loads: formatInteger(squad.loads) };
  if (squad.waitsFor !== null) {
    return t('squads.doing.storeFull', { nutrient: t(`squads.nutrient.${squad.waitsFor}`) });
  }
  if (squad.doing !== 'hauling' || squad.nutrient === null) {
    return t(`squads.doing.${squad.doing}`, counts);
  }
  return t('squads.doing.haulingMg', { ...counts, ...haulOf(squad) });
}

/** What a squad took so far, in mg and of its HUD meter (M5-02g); null before the first load. */
function haulOf({ nutrient, carriedMg, carriedShare }: SquadCard) {
  if (nutrient === null) return null;
  const mg = carriedMg < 1 ? formatDecimal(carriedMg) : formatInteger(carriedMg);
  const name = t(`squads.nutrient.${nutrient}`);
  return { mg, nutrient: name, share: formatShare(carriedShare) };
}

const oddsText = (odds: HuntOdds) => t('squads.odds.label', { odds: t(`squads.odds.${odds}`) });

const nameOf = (slot: number) => t('squads.name', { slot: formatInteger(slot) });

const COLOURS = ['squad1', 'squad1', 'squad2', 'squad3'] as const;

/** A squad: its colour, number, ants and errand; opened, it can be commanded or disbanded. */
function Squad(props: { squad: SquadCard; onSelect: () => void; onDisband: () => void }) {
  const { squad, onSelect, onDisband } = props;
  const name = nameOf(squad.slot);
  const doing = doingText(squad);
  return (
    <PanelCard
      title={name}
      colour={COLOURS[squad.slot] ?? 'squad1'}
      testId={`squad-${squad.slot}`}
      data={{
        'data-slot': squad.slot,
        'data-selected': squad.selected,
        'data-ants': squad.ants,
        'data-doing': squad.doing,
      }}
    >
      <p className={styles.line}>{doing}</p>
      <p className={styles.line}>
        {t('squads.size', {
          count: formatInteger(squad.ants),
          target: t(`squads.food.${squad.target}`),
        })}
      </p>
      {squad.odds !== null && <p className={styles.line}>{oddsText(squad.odds)}</p>}
      {squad.waitsFor !== null && (
        <p className={styles.line} data-testid={`squad-store-full-${squad.slot}`}>
          {t('squads.storeFullHint', { nutrient: t(`squads.nutrient.${squad.waitsFor}`) })}
        </p>
      )}
      {squad.doing === 'hauling' && squad.nutrient !== null && (
        <p className={styles.line} data-testid={`squad-haul-${squad.slot}`}>
          {t('squads.haul', haulOf(squad) ?? {})}
        </p>
      )}
      {squad.stage !== null && <HuntProgress squad={squad} stage={squad.stage} />}
      {squad.selected && squad.doing !== 'fighting' && (
        <p className={styles.order}>{t('squads.selected')}</p>
      )}
      <PanelActions>
        <button
          type="button"
          className={styles.send}
          aria-pressed={squad.selected}
          title={squad.selected ? t('squads.letGo') : t('squads.select', { name })}
          data-testid={`squad-select-${squad.slot}`}
          onClick={onSelect}
        >
          {t(squad.selected ? 'squads.release' : 'squads.command')}
        </button>
        <button
          type="button"
          className={styles.plain}
          aria-label={`${name}: ${t('squads.disband')}`}
          data-testid={`squad-disband-${squad.slot}`}
          onClick={onDisband}
        >
          {t('squads.disband')}
        </button>
      </PanelActions>
    </PanelCard>
  );
}

/** A refused order, or how the last squad ended. */
function News({ model: { rejection, ended, hunt } }: { model: SquadsViewModel }) {
  if (rejection !== null) {
    return (
      <EventStrip
        summary={t('squads.rejected', { reason: t(`rejection.${rejection}`) })}
        testId="squad-rejected"
      />
    );
  }
  return (
    <>
      {hunt && <Hunt hunt={hunt} />}
      {ended && <Ended ended={ended} />}
    </>
  );
}

/** How a hunt ended, and what it cost (MS-09). */
function Hunt({ hunt: { slot, prey, outcome, lost } }: { hunt: HuntNews }) {
  const spider = prey === 'spider' && outcome === 'drivenOff';
  const head = t(spider ? 'squads.hunt.drivenOffSpider' : `squads.hunt.${outcome}`, {
    name: nameOf(slot),
    prey: prey === null ? '' : t(`squads.food.${prey}`),
  });
  const tail =
    lost > 0 ? t('squads.hunt.lost', { count: formatInteger(lost) }) : t('squads.hunt.noneLost');
  return (
    <EventStrip
      summary={`${head} ${tail}`}
      testId="squad-hunt"
      data={{ 'data-outcome': outcome }}
    />
  );
}

function Ended({ ended: { slot, reason, loads } }: { ended: EndedSquad }) {
  const head = t(`squads.ended.${reason}`, { name: nameOf(slot) });
  const tail = loads > 0 ? ` ${t('squads.endedLoads', { loads: formatInteger(loads) })}` : '';
  return (
    <EventStrip summary={`${head}${tail}`} testId="squad-ended" data={{ 'data-reason': reason }} />
  );
}

/** What the squad will do at its target. */
function aboutKey(planned: SquadTarget, hunting: boolean) {
  if (planned === 'place') return 'squads.aboutPlace';
  if (planned === 'larva') return 'squads.aboutLarva';
  if (planned === 'spider') return 'squads.aboutSpider';
  return hunting ? 'squads.aboutHunt' : 'squads.aboutFood';
}

/** The plan: what for, how many of the free ants, and the send button. */
function Plan(props: {
  model: SquadsViewModel;
  controller: SquadController;
  onCancel: () => void;
}) {
  const { model, controller, onCancel } = props;
  const { planned, odds, free, count, full } = model;
  if (planned === null) return null;
  return (
    <div className={styles.card} data-testid="squad-plan" data-target={planned}>
      <h2 className={styles.title}>
        {t('squads.target', { target: t(`squads.food.${planned}`) })}
      </h2>
      <p className={styles.line}>{t(aboutKey(planned, odds !== null))}</p>
      {full && <p className={styles.warning}>{t('squads.full')}</p>}
      {!full && free === 0 && <p className={styles.warning}>{t('squads.none')}</p>}
      {!full && free > 0 && (
        <Count
          free={free}
          guards={model.guards}
          count={count}
          onCount={(n) => controller.setCount(n)}
        />
      )}
      {!full && free > 0 && odds !== null && (
        <p className={styles.odds} data-testid="squad-odds" data-odds={odds}>
          {oddsText(odds)}
        </p>
      )}
      <div className={styles.actions}>
        <button
          type="button"
          className={styles.send}
          disabled={free === 0 || full}
          data-testid="squad-form"
          onClick={() => controller.form(count)}
        >
          {t('squads.form')}
        </button>
        <Cancel onCancel={onCancel} />
      </div>
    </div>
  );
}

function Count(props: {
  free: number;
  guards: number;
  count: number;
  onCount: (count: number) => void;
}) {
  const { free, guards, count, onCount } = props;
  const text = t('squads.count', { count: formatInteger(count) });
  return (
    <>
      <div className={styles.count}>
        <button
          type="button"
          className={styles.arrow}
          aria-label={t('squads.fewer')}
          disabled={count <= 1}
          data-testid="squad-fewer"
          onClick={() => onCount(count - 1)}
        >
          ‹
        </button>
        <output data-testid="squad-count">{text}</output>
        <button
          type="button"
          className={styles.arrow}
          aria-label={t('squads.more')}
          disabled={count >= free}
          data-testid="squad-more"
          onClick={() => onCount(count + 1)}
        >
          ›
        </button>
      </div>
      <input
        type="range"
        className={styles.slider}
        min={1}
        max={free}
        value={count}
        aria-label={t('squads.label')}
        aria-valuetext={text}
        data-testid="squad-slider"
        onChange={(event) => onCount(Number(event.target.value))}
      />
      <p className={styles.hint}>
        {t('squads.free', { free: formatInteger(free - guards) })}
        {guards > 0 && ` ${t('squads.guards', { guards: formatInteger(guards) })}`}
      </p>
    </>
  );
}

function Cancel({ onCancel }: { onCancel: () => void }) {
  return (
    <button type="button" className={styles.plain} data-testid="squad-cancel" onClick={onCancel}>
      {t('squads.cancel')}
    </button>
  );
}
