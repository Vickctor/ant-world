import type { SelectionController } from '@application/controllers/SelectionController';
import type { AntCardViewModel } from '@application/presenters/AntCardPresenter';
import type { DigViewModel } from '@application/presenters/DigPresenter';
import type { DirectivesViewModel } from '@application/presenters/DirectivesPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import type { ViewViewModel } from '@application/presenters/ViewPresenter';
import type { ChamberPurpose } from '@domain/world/Zone';
import { useViewModel } from '../../hooks/useViewModel';
import { t } from '../../i18n/t';
import type { ActionsProps } from '../actions/actionsProps';
import { type ActionModels, useActionModels } from '../actions/useActionModels';
import type { ColonyPanelProps } from '../ColonyPanel';
import type { DigSectionProps } from '../DigSection';
import { rescueHint } from '../RescueSection';
import { type Command, CommandGrid } from './CommandGrid';

/** A source that never changes, for the parts a game does not have. */
function still<T>(value: T): ViewModelSource<T> {
  return { subscribe: () => () => {}, getSnapshot: () => value };
}
const NO_VIEW = still<ViewViewModel | null>(null);
const NO_SPLIT = still<DirectivesViewModel | null>(null);
const NO_DIG = still<DigViewModel | null>(null);
const NO_ANT = still<AntCardViewModel | null>(null);
const NOTHING = () => {};

export interface CommandsProps {
  readonly actions: ActionsProps;
  readonly view?: ViewModelSource<ViewViewModel>;
  /** The marks on the garden (M1-08) and the split, for „Több ásó”. */
  readonly directives?: Omit<ColonyPanelProps, 'dig'>;
  /** The chamber tools of the slice (M3-02). */
  readonly dig?: Omit<DigSectionProps, 'idle'>;
  /** The picked ant, for „Kedvenc hangya” (M2-07d). */
  readonly ant?: {
    readonly presenter: ViewModelSource<AntCardViewModel>;
    readonly selection: SelectionController;
  };
}

/**
 * The console's commands (ADR-0105): over the garden the squads, trails, posts, the two marks
 * and the favourite; in the nest the three chambers, one more digger and the last mark cleared;
 * at the bottom always the three emergencies. The keys (H, L, M, O, U, G, Esc) work as before.
 */
export function Commands(props: CommandsProps) {
  const models = useActionModels(props.actions, NOTHING);
  const view = useViewModel(props.view ?? NO_VIEW);
  const nest = view?.active === 'slice';
  // Both rows are worked out each time: hooks may not depend on the view.
  const forest = useForestRow(props, models);
  const below = useNestRow(props, models);
  const top = nest ? below : forest;
  const { entrance } = models;
  const auto =
    entrance.available && entrance.auto !== 'locked'
      ? { on: entrance.auto === 'on', onToggle: () => props.actions.entrance.toggleAuto() }
      : undefined;
  return <CommandGrid commands={[...top, ...dangerRow(props.actions, models)]} auto={auto} />;
}

function useForestRow(props: CommandsProps, models: ActionModels): Command[] {
  const split = useViewModel(props.directives?.panel ?? NO_SPLIT);
  const ant = useViewModel(props.ant?.presenter ?? NO_ANT);
  const { posts, trails } = models;
  const marking = split?.available ? split : null;
  const mark = (kind: 'gather' | 'avoid'): Command => ({
    label: t(`layout.cmd.${kind}`),
    hint: t(`directives.toolHint.${kind}`),
    icon: kind,
    testId: `mark-tool-${kind}`,
    pressed: marking?.tool === kind,
    disabled: !marking || (marking.tool !== kind && marking.marks.length >= marking.maxMarks),
    onClick: () => props.directives?.controller.arm(marking?.tool === kind ? null : kind),
  });
  const card = ant?.card ?? null;
  return [
    squadCommand(models),
    {
      label: t('layout.cmd.newTrail'),
      hint: t(trails.full ? 'trails.full' : 'trails.openHint'),
      icon: 'trail',
      key: 'U',
      testId: 'trail-open',
      pressed: trails.armed,
      disabled: !trails.available || trails.full,
      onClick: trails.armed ? () => props.actions.trails.controller.putAway() : models.armTrail,
    },
    {
      label: t('layout.cmd.newPost'),
      hint: t(posts.full ? 'guards.full' : 'guards.openHint'),
      icon: 'post',
      key: 'O',
      testId: 'post-open',
      pressed: posts.armed,
      disabled: !posts.available || posts.full,
      onClick: posts.armed ? () => props.actions.posts.controller.putAway() : models.armPost,
    },
    mark('gather'),
    mark('avoid'),
    {
      label: t('layout.cmd.favourite'),
      hint: t(card?.canStar ? 'layout.cmd.favouriteHint' : 'layout.cmd.favouriteNone'),
      icon: 'favourite',
      testId: 'cmd-favourite',
      pressed: card?.favourite ?? false,
      disabled: !card?.canStar,
      onClick: () => props.ant?.selection.star(!(card?.favourite ?? false)),
    },
  ];
}

function squadCommand(models: ActionModels): Command {
  const { squads } = models;
  const planning = squads.armed || squads.planned !== null;
  return {
    label: t('layout.cmd.newSquad'),
    hint: t(squads.full ? 'squads.full' : 'squads.openHint'),
    icon: 'squad',
    key: 'G',
    testId: 'squad-open',
    pressed: planning,
    disabled: !squads.available || squads.full || planning,
    onClick: models.armSquad,
  };
}

/** The chambers every colony can dig; the treasury needs its upgrade and is on the buildings card. */
const CHAMBERS = ['brood', 'store', 'wintering'] as const satisfies readonly ChamberPurpose[];
const CHAMBER_LABEL = {
  brood: 'layout.cmd.broodChamber',
  store: 'layout.cmd.storeChamber',
  wintering: 'layout.cmd.wintering',
} as const;

function useNestRow(props: CommandsProps, models: ActionModels): Command[] {
  const dig = useViewModel(props.dig?.panel ?? NO_DIG);
  const split = useViewModel(props.directives?.panel ?? NO_SPLIT);
  const digging = dig?.available ? dig : null;
  const full = digging !== null && digging.marks.length >= digging.maxMarks;
  const chamber = (purpose: (typeof CHAMBERS)[number]): Command => ({
    label: t(CHAMBER_LABEL[purpose]),
    hint: t(`directives.digMarks.about.${purpose}`),
    icon: purpose,
    testId: `cmd-dig-${purpose}`,
    pressed: digging?.armed === purpose,
    disabled: !digging || (digging.armed !== purpose && full),
    onClick: () => armChamber(props, digging?.armed === purpose ? null : purpose),
  });
  const last = digging?.marks.filter((mark) => mark.upgrade === null).at(-1) ?? null;
  const shares = split?.available ? split.shares : null;
  const free = shares && split ? shares.reserve - split.inSquads : 0;
  return [
    ...CHAMBERS.map(chamber),
    {
      label: t('layout.cmd.moreDiggers'),
      hint: t('layout.cmd.moreDiggersHint'),
      icon: 'dig',
      testId: 'cmd-more-diggers',
      disabled: !shares || free <= 0,
      onClick: () => {
        if (shares && split)
          props.directives?.controller.assign(shares, 'dig', shares.dig + 1, split.inSquads);
      },
    },
    {
      label: t('layout.cmd.clearMarks'),
      hint: t('layout.cmd.clearMarksHint'),
      icon: 'clear',
      testId: 'cmd-clear-mark',
      disabled: last === null,
      onClick: () => last && props.dig?.controller.clear(last.id),
    },
    squadCommand(models),
  ];
}

function armChamber(props: CommandsProps, purpose: ChamberPurpose | null) {
  props.dig?.controller.arm(purpose);
  if (purpose) props.dig?.onArm();
}

/** „Mindenki haza”, the entrance and the young: red, hot while the colony is in danger. */
function dangerRow(actions: ActionsProps, models: ActionModels): Command[] {
  const { alarm, entrance } = models;
  const spider = alarm.spiderId !== null && !alarm.fleeing;
  const tone = spider || (entrance.available && entrance.flooding) ? 'hot' : 'danger';
  const on = alarm.minutesLeft !== null;
  const closed = entrance.phase === 'closing' || entrance.phase === 'sealed';
  const rescuing = entrance.rescue !== null;
  return [
    {
      label: t(on ? 'layout.cmd.homeOff' : 'layout.cmd.home'),
      hint: t(on ? 'alarm.offHint' : 'alarm.homeHint'),
      icon: 'home',
      key: 'H',
      tone,
      testId: 'alarm-toggle',
      pressed: on,
      disabled: !alarm.available,
      onClick: () => actions.alarm.toggle(),
    },
    {
      label: t(closed ? 'layout.cmd.open' : 'layout.cmd.seal'),
      hint: t(closed ? 'entrance.openHint' : 'entrance.sealHint'),
      icon: 'seal',
      key: 'L',
      tone,
      testId: 'entrance-toggle',
      pressed: closed,
      disabled: !entrance.available,
      onClick: () => actions.entrance.toggle(),
    },
    {
      label: t(rescuing ? 'layout.cmd.rescueStop' : 'layout.cmd.rescue'),
      hint: rescuing ? t('rescue.stopHint') : rescueHint(entrance),
      icon: 'rescue',
      key: 'M',
      tone,
      testId: 'rescue-toggle',
      pressed: rescuing,
      disabled: !entrance.available || entrance.rescueTo === null,
      onClick: () => actions.entrance.toggleRescue(),
    },
  ];
}
