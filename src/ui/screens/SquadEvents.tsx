import type { SquadController } from '@application/controllers/SquadController';
import type { HuntNews } from '@application/huntInfo';
import type {
  EndedSquad,
  SquadCard,
  SquadsViewModel,
} from '@application/presenters/SquadPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import type { ReactNode } from 'react';
import { useViewModel } from '../hooks/useViewModel';
import { formatDecimal, formatInteger, formatShare } from '../i18n/format';
import { t } from '../i18n/t';
import { EventStrip } from './actions/EventStrip';
import { PanelActions, PanelCard } from './console/PanelCard';
import { PromptCard } from './console/PromptCard';
import { HuntProgress } from './HuntProgress';
import { SquadLeader } from './SquadLeader';
import styles from './SquadPanel.module.css';
import { oddsText, SquadPlan } from './SquadPlan';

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
        <PromptCard
          icon="squad"
          title={t('layout.cmd.newSquad')}
          text={t('squads.armed')}
          onCancel={putAway}
          cancelTestId="squad-cancel"
        />
      )}
      {model.planned !== null && (
        <SquadPlan model={model} controller={controller} onCancel={putAway} />
      )}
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
  return (
    <Squad squad={squad} onSelect={select} onDisband={() => controller.disband(squad.slot)}>
      <SquadLeader squad={squad} candidates={model.candidates} controller={controller} />
    </Squad>
  );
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

const nameOf = (slot: number) => t('squads.name', { slot: formatInteger(slot) });

const COLOURS = ['squad1', 'squad1', 'squad2', 'squad3'] as const;

/** A squad: its colour, number, ants and errand; opened, it can be commanded or disbanded. */
function Squad(props: {
  squad: SquadCard;
  onSelect: () => void;
  onDisband: () => void;
  children: ReactNode;
}) {
  const { squad, onSelect, onDisband, children } = props;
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
      {squad.soldiers > 0 && (
        <p className={styles.line} data-testid={`squad-soldiers-${squad.slot}`}>
          {t('squads.soldiers', { soldiers: formatInteger(squad.soldiers) })}
        </p>
      )}
      {children}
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
