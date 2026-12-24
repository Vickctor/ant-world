import type { AlarmViewModel } from '@application/presenters/AlarmPresenter';
import type { EntranceViewModel } from '@application/presenters/EntrancePresenter';
import type { PostsViewModel } from '@application/presenters/PostPresenter';
import type { SquadsViewModel } from '@application/presenters/SquadPresenter';
import type { TrailsViewModel } from '@application/presenters/TrailPresenter';
import { useKey } from '../../hooks/useKey';
import { useViewModel } from '../../hooks/useViewModel';
import type { ActionsProps } from './actionsProps';

/** What the actions sheet shows, and what its buttons and keys do. */
export interface ActionModels {
  readonly alarm: AlarmViewModel;
  readonly entrance: EntranceViewModel;
  readonly posts: PostsViewModel;
  readonly trails: TrailsViewModel;
  readonly squads: SquadsViewModel;
  readonly armPost: () => void;
  readonly armTrail: () => void;
  readonly armSquad: () => void;
}

/**
 * The actions' view models, and their keys (H, L, M, O, U, G, Esc): these work with the sheet
 * closed too. Arming a tool turns to the garden and calls `onArmed` (the sheet closes).
 */
export function useActionModels(props: ActionsProps, onArmed: () => void): ActionModels {
  const { alarm, entrance, posts, trails, controller, onArm } = props;
  const models = {
    alarm: useViewModel(alarm),
    entrance: useViewModel(entrance),
    posts: useViewModel(posts.posts),
    trails: useViewModel(trails.trails),
    squads: useViewModel(props.squads),
  };
  const armed = (arm: () => void) => () => {
    onArm();
    onArmed();
    arm();
  };
  const armPost = armed(() => posts.controller.arm());
  const armTrail = armed(() => trails.controller.arm());
  const armSquad = armed(() => controller.arm());
  useDangerKeys(props, models.alarm, models.entrance);
  useToolKeys(props, models, { armPost, armTrail, armSquad });
  return { ...models, armPost, armTrail, armSquad };
}

function useDangerKeys(props: ActionsProps, alarm: AlarmViewModel, entrance: EntranceViewModel) {
  useKey('h', alarm.available ? () => props.alarm.toggle() : null);
  useKey('l', entrance.available ? () => props.entrance.toggle() : null);
  useKey('m', entrance.available && entrance.rescueTo ? () => props.entrance.toggleRescue() : null);
}

function useToolKeys(
  props: ActionsProps,
  { posts, trails, squads }: Pick<ActionModels, 'posts' | 'trails' | 'squads'>,
  arm: Pick<ActionModels, 'armPost' | 'armTrail' | 'armSquad'>,
) {
  const putPost = () => props.posts.controller.putAway();
  const putTrail = () => props.trails.controller.putAway();
  const putSquad = () => props.controller.putAway();
  const planning = squads.armed || squads.planned !== null;
  const commanding = squads.squads.some((squad) => squad.selected);
  useKey('o', toolKey(posts.armed, posts.available && !posts.full, putPost, arm.armPost));
  useKey('u', toolKey(trails.armed, trails.available && !trails.full, putTrail, arm.armTrail));
  useKey('g', toolKey(planning, squads.available && !squads.full, putSquad, arm.armSquad));
  useKey('Escape', posts.armed ? putPost : trails.armed ? putTrail : null);
  const { armed: placing } = useViewModel(props.works.works);
  useKey('Escape', placing ? () => props.works.controller.putAway() : null);
  useKey('Escape', planning || commanding ? putSquad : null);
}

/** A tool's key: puts it away while armed, arms it where it can be. */
function toolKey(armed: boolean, can: boolean, putAway: () => void, arm: () => void) {
  if (armed) return putAway;
  return can ? arm : null;
}
