import type { PostsViewModel } from '@application/presenters/PostPresenter';
import type { SquadsViewModel } from '@application/presenters/SquadPresenter';
import type { TrailsViewModel } from '@application/presenters/TrailPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { useCallback } from 'react';
import { useViewModel } from '../../hooks/useViewModel';
import { formatInteger } from '../../i18n/format';
import { t } from '../../i18n/t';
import styles from './MoundBar.module.css';
import { useNewSlot } from './useNewSlot';

/**
 * What the player picked over the console: a squad, a guard post or a trail by its slot, or the
 * favourites' tab (slot 0, M5-02j).
 */
export interface MoundFocus {
  readonly kind: 'squad' | 'post' | 'trail' | 'favourites';
  readonly slot: number;
}

export interface MoundBarProps {
  readonly squads: ViewModelSource<SquadsViewModel>;
  readonly posts: ViewModelSource<PostsViewModel>;
  readonly trails: ViewModelSource<TrailsViewModel>;
  readonly focus: MoundFocus | null;
  readonly onFocus: (focus: MoundFocus) => void;
  /** „Új osztag”: arms the squad tool (G). */
  readonly onNewSquad: () => void;
  /** A squad, post or trail just made: shown in the selection panel. */
  readonly onMade?: (focus: MoundFocus) => void;
}

const COLOURS = ['squad1', 'squad1', 'squad2', 'squad3'] as const;

/**
 * The buttons on the mound above the console (ADR-0105): the squads with their colour, size and
 * errand, the guard posts and the trails; a click shows one in the selection panel. „Új osztag”
 * at the end, with the free ants.
 */
export function MoundBar(props: MoundBarProps) {
  const squads = useViewModel(props.squads);
  const { onMade } = props;
  useNewSlot(
    squads.squads,
    useCallback((slot: number) => onMade?.({ kind: 'squad', slot }), [onMade]),
  );
  const on = (kind: MoundFocus['kind'], slot: number) =>
    props.focus?.kind === kind && props.focus.slot === slot;
  return (
    <nav className={styles.bar} aria-label={t('layout.console.squads')}>
      {squads.available &&
        squads.squads.map((squad) => (
          <Chip
            key={`s${squad.slot}`}
            badge={formatInteger(squad.slot)}
            colour={COLOURS[squad.slot] ?? 'squad1'}
            title={t('layout.mound.squad', { ants: formatInteger(squad.ants) })}
            sub={t(`layout.doing.${squad.doing}`)}
            on={squad.selected || on('squad', squad.slot)}
            testId={`squad-${squad.slot}-chip`}
            onClick={() => props.onFocus({ kind: 'squad', slot: squad.slot })}
          />
        ))}
      <Places {...props} on={on} />
      {squads.available && !squads.full && (
        <Chip
          badge="+"
          colour="new"
          title={t('layout.console.newSquad')}
          sub={t('layout.console.freeAnts', { free: formatInteger(squads.free) })}
          on={squads.armed || squads.planned !== null}
          testId="squad-new-chip"
          onClick={props.onNewSquad}
        />
      )}
    </nav>
  );
}

/** The guard posts and the trails. */
function Places(
  props: MoundBarProps & { on: (kind: MoundFocus['kind'], slot: number) => boolean },
) {
  const posts = useViewModel(props.posts);
  const trails = useViewModel(props.trails);
  const { onMade } = props;
  useNewSlot(
    posts.posts,
    useCallback((slot: number) => onMade?.({ kind: 'post', slot }), [onMade]),
  );
  useNewSlot(
    trails.trails,
    useCallback((slot: number) => onMade?.({ kind: 'trail', slot }), [onMade]),
  );
  return (
    <>
      {posts.available &&
        posts.posts.map((post) => (
          <Chip
            key={`p${post.slot}`}
            badge="⚑"
            colour="post"
            title={t(post.slot === 0 ? 'layout.mound.postEntrance' : 'layout.mound.post')}
            sub={t('layout.mound.guards', { guards: formatInteger(post.guards) })}
            on={props.on('post', post.slot)}
            testId={`post-${post.slot}-chip`}
            onClick={() => props.onFocus({ kind: 'post', slot: post.slot })}
          />
        ))}
      {trails.available &&
        trails.trails.map((trail) => (
          <Chip
            key={`t${trail.slot}`}
            badge="~"
            colour="trail"
            title={t('layout.mound.trail', { slot: formatInteger(trail.slot) })}
            sub={t('layout.mound.trailStrength', { percent: formatInteger(trail.percent) })}
            on={props.on('trail', trail.slot)}
            testId={`trail-${trail.slot}-chip`}
            onClick={() => props.onFocus({ kind: 'trail', slot: trail.slot })}
          />
        ))}
    </>
  );
}

function Chip(props: {
  badge: string;
  colour: string;
  title: string;
  sub: string;
  on: boolean;
  testId: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={styles.chip}
      aria-pressed={props.on}
      data-colour={props.colour}
      data-testid={props.testId}
      onClick={props.onClick}
    >
      <span className={styles.badge} aria-hidden="true">
        {props.badge}
      </span>
      <span className={styles.text}>
        <span className={styles.title}>{props.title}</span>
        <span className={styles.sub}>{props.sub}</span>
      </span>
    </button>
  );
}
