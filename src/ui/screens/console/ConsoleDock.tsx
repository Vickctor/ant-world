import type { FavouritesViewModel } from '@application/presenters/FavouritesPresenter';
import type { MissionsViewModel } from '@application/presenters/MissionsPresenter';
import type { NestViewModel } from '@application/presenters/NestPresenter';
import type { ObservationsViewModel } from '@application/presenters/ObservationsPresenter';
import type { StampsViewModel } from '@application/presenters/StampsPresenter';
import type { UpgradesViewModel } from '@application/presenters/UpgradesPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { useCallback } from 'react';
import { useKey } from '../../hooks/useKey';
import { useViewModel } from '../../hooks/useViewModel';
import { formatInteger } from '../../i18n/format';
import { t } from '../../i18n/t';
import { CommandGlyph } from './CommandGlyph';
import styles from './ConsoleDock.module.css';
import type { CommandIcon } from './commandIcons';

/** The pages the dock opens over the scene (ADR-0105). */
export type DockPage = 'upgrades' | 'buildings' | 'nest' | 'queen' | null;

export interface ConsoleDockProps {
  /** The upgrades, for the points on their button; omitted where none can be made. */
  readonly upgrades?: ViewModelSource<UpgradesViewModel>;
  /** Whether the buildings page can open. */
  readonly buildings: boolean;
  /** The nest's page (M8-22), for the dot when something is full; omitted without a 3D view. */
  readonly nest?: ViewModelSource<NestViewModel>;
  /** Whether the queen's panel can open (M8-21). */
  readonly queen?: boolean;
  readonly page: DockPage;
  readonly onPage: (page: DockPage) => void;
  /** The field journal, with what it has unread; omitted where there is none. */
  readonly book?: {
    readonly stamps: ViewModelSource<StampsViewModel>;
    readonly missions: ViewModelSource<MissionsViewModel>;
    readonly observations: ViewModelSource<ObservationsViewModel>;
    readonly open: boolean;
    readonly onToggle: () => void;
  };
  /** The favourites, listed in the selection panel. */
  readonly favourites?: {
    readonly ants: ViewModelSource<FavouritesViewModel>;
    readonly open: boolean;
    readonly onToggle: () => void;
  };
}

/**
 * The console's pages, at its right end above the commands (ADR-0105, M5-02j): the upgrades with
 * their points, the buildings, the queen, the field journal and the favourite ants.
 */
export function ConsoleDock({
  upgrades,
  buildings,
  nest,
  queen,
  page,
  onPage,
  book,
  favourites,
}: ConsoleDockProps) {
  const toggle = (to: Exclude<DockPage, null>) => () => onPage(page === to ? null : to);
  return (
    <nav className={styles.dock} aria-label={t('layout.dock.label')}>
      {upgrades && (
        <UpgradesButton
          upgrades={upgrades}
          open={page === 'upgrades'}
          onClick={toggle('upgrades')}
        />
      )}
      {buildings && (
        <DockButton
          icon="buildings"
          label={t('layout.dock.buildings')}
          open={page === 'buildings'}
          shortcut="P"
          testId="buildings-sheet-open"
          onClick={toggle('buildings')}
        />
      )}
      {nest && <NestButton nest={nest} open={page === 'nest'} onClick={toggle('nest')} />}
      {queen && (
        <DockButton
          icon="queen"
          label={t('layout.dock.queen')}
          hint={t('layout.dock.queenHint')}
          open={page === 'queen'}
          shortcut="K"
          testId="queen-panel-toggle"
          onClick={toggle('queen')}
        />
      )}
      {book && <BookButton {...book} />}
      {favourites && <FavouritesButton {...favourites} />}
    </nav>
  );
}

function UpgradesButton(props: {
  upgrades: ViewModelSource<UpgradesViewModel>;
  open: boolean;
  onClick: () => void;
}) {
  const model = useViewModel(props.upgrades);
  if (!model.ready) return null;
  const points = formatInteger(model.points);
  return (
    <DockButton
      icon="upgrades"
      label={t('layout.dock.upgrades')}
      hint={model.points > 0 ? t('layout.dock.pointsHint', { points }) : undefined}
      badge={model.points > 0 ? points : null}
      dot={model.building !== null}
      open={props.open}
      shortcut="F"
      testId="upgrades-sheet"
      onClick={props.onClick}
    />
  );
}

/** The nest's page, with a dot while something has no more room. */
function NestButton(props: {
  nest: ViewModelSource<NestViewModel>;
  open: boolean;
  onClick: () => void;
}) {
  const { available, advice } = useViewModel(props.nest);
  if (!available) return null;
  const full = advice?.state === 'full' && !advice.digging;
  return (
    <DockButton
      icon="nest"
      label={t('layout.dock.nest')}
      hint={t(full ? 'layout.dock.nestFull' : 'layout.dock.nestHint')}
      dot={full}
      open={props.open}
      shortcut="N"
      testId="nest-panel-toggle"
      onClick={props.onClick}
    />
  );
}

/** The book, with its dot while new stamps, observations or done missions wait. */
function BookButton(props: NonNullable<ConsoleDockProps['book']>) {
  const stamps = useViewModel(props.stamps).unseen;
  const observations = useViewModel(props.observations).unseen;
  const missions = useViewModel(props.missions).unseen;
  const news = stamps + observations + missions > 0;
  return (
    <DockButton
      icon="book"
      label={t('layout.dock.journal')}
      hint={
        news ? `${t('journal.book.open')}: ${t('journal.book.newStamps')}` : t('journal.book.open')
      }
      dot={news}
      news={news}
      open={props.open}
      shortcut="J"
      testId="journal-open"
      onClick={props.onToggle}
    />
  );
}

function FavouritesButton(props: NonNullable<ConsoleDockProps['favourites']>) {
  const { ants } = useViewModel(props.ants);
  return (
    <DockButton
      icon="favourite"
      label={t('layout.dock.favourites')}
      hint={t('favourites.label')}
      badge={ants.length > 0 ? formatInteger(ants.length) : null}
      open={props.open}
      testId="favourites-open"
      onClick={props.onToggle}
    />
  );
}

function DockButton(props: {
  icon: CommandIcon;
  label: string;
  open: boolean;
  testId: string;
  onClick: () => void;
  /** The key that presses it (M11-03), but not while the player is in an ant. */
  shortcut?: string;
  hint?: string;
  badge?: string | null;
  dot?: boolean;
  news?: boolean;
}) {
  const { shortcut, onClick } = props;
  const press = useCallback(() => {
    if (document.documentElement.dataset.antEye === undefined) onClick();
  }, [onClick]);
  useKey(shortcut ?? '', shortcut ? press : null);
  const hint = props.hint ?? props.label;
  return (
    <button
      type="button"
      className={styles.button}
      title={shortcut ? `${hint} (${shortcut})` : hint}
      aria-keyshortcuts={shortcut}
      aria-expanded={props.open}
      data-testid={props.testId}
      data-news={props.news}
      onClick={props.onClick}
    >
      <CommandGlyph icon={props.icon} size={22} />
      <span>{props.label}</span>
      {props.badge && <span className={styles.badge}>{props.badge}</span>}
      {props.dot && <span className={styles.dot} />}
    </button>
  );
}
