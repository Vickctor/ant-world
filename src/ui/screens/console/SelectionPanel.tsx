import type { AntCardViewModel } from '@application/presenters/AntCardPresenter';
import type { PreyViewModel } from '@application/presenters/PreyPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import type { ReactNode } from 'react';
import antPortrait from '../../assets/console/portrait_ant.jpg';
import caterpillarPortrait from '../../assets/console/portrait_cat.jpg';
import queenPortrait from '../../assets/console/portrait_queen.jpg';
import spiderPortrait from '../../assets/console/portrait_spider.jpg';
import { useViewModel } from '../../hooks/useViewModel';
import { t } from '../../i18n/t';
import type { CommandIcon } from './commandIcons';
import { IconWell } from './IconWell';
import styles from './SelectionPanel.module.css';

export const PORTRAITS = {
  ant: antPortrait,
  queen: queenPortrait,
  spider: spiderPortrait,
  caterpillar: caterpillarPortrait,
} as const;

export type PortraitKind = keyof typeof PORTRAITS;

export interface SelectionPanelProps {
  /** What a tool asks for right now: a click in the garden, a squad's plan. */
  readonly prompts: ReactNode;
  /** The cards of what the player clicked in the scene, each in its `Picked` frame. */
  readonly picks: ReactNode;
  /** The squad, post or trail picked on the mound. */
  readonly focus: ReactNode;
  /** What shows when nothing else does: the colony's summary. */
  readonly summary: ReactNode;
}

/**
 * The console's selection panel (ADR-0105): a paper card in a carved frame. Of its layers only
 * the first that has something shows: a tool's prompt, then the picked thing's card, then the
 * squad, post or trail picked on the mound, then the colony's summary. The layers decide by
 * their content alone (CSS), so the cards keep their own presenters and controllers.
 */
export function SelectionPanel({ prompts, picks, focus, summary }: SelectionPanelProps) {
  return (
    <section
      className={styles.panel}
      aria-label={t('layout.console.selection')}
      data-testid="selection-panel"
    >
      <div className={styles.layer}>{prompts}</div>
      <div className={styles.layer}>{picks}</div>
      <div className={styles.layer}>{focus}</div>
      <div className={styles.layer}>{summary}</div>
    </section>
  );
}

/**
 * What the panel within `root` shows of its own, as a word that changes with it: '' while there is
 * only the colony's summary. It looks as the style sheet does.
 */
export function pickedIn(root: Element): string {
  const layers = root.querySelectorAll(`.${styles.layer}`);
  for (let k = 0; k < layers.length - 1; k++) {
    const card = layers[k]?.querySelector(`:scope > :not(.${styles.picked}), .${styles.body} > *`);
    if (!(card instanceof HTMLElement)) continue;
    return `${k} ${card.dataset.testid} ${card.querySelector('h2, h3')?.textContent}`;
  }
  return '';
}

/**
 * A card with its portrait to the left; the frame hides itself while the card draws nothing.
 * What has no portrait gets its icon there (M5-02j).
 */
export function Picked(props: { portrait?: string; icon?: CommandIcon; children: ReactNode }) {
  const { portrait, icon, children } = props;
  return (
    <div className={styles.picked}>
      {portrait && <img className={styles.portrait} src={portrait} alt="" />}
      {!portrait && icon && <IconWell icon={icon} />}
      <div className={styles.body}>{children}</div>
    </div>
  );
}

/** The picked ant's portrait: the queen's, or a worker's. */
export function AntPicked(props: { card: ViewModelSource<AntCardViewModel>; children: ReactNode }) {
  const { card } = useViewModel(props.card);
  const kind: PortraitKind = card?.caste === 'queen' ? 'queen' : 'ant';
  return <Picked portrait={PORTRAITS[kind]}>{props.children}</Picked>;
}

/** The picked insect's portrait, where there is one: the spider's, a caterpillar's. */
export function PreyPicked(props: { card: ViewModelSource<PreyViewModel>; children: ReactNode }) {
  const { card } = useViewModel(props.card);
  const kind = card?.kind;
  const portrait =
    kind === 'spider'
      ? PORTRAITS.spider
      : kind === 'caterpillar' || kind === 'larva'
        ? PORTRAITS.caterpillar
        : undefined;
  return (
    <Picked portrait={portrait} icon="insect">
      {props.children}
    </Picked>
  );
}
