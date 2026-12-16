import type { FoeController } from '@application/controllers/FoeController';
import type { FoeOdds, FoeViewModel } from '@application/presenters/FoePresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import type { ScreenAnchor } from '@application/ScreenAnchor';
import type { FoeRank } from '@domain/hunt/HuntBalance';
import { type ReactNode, useEffect, useRef } from 'react';
import { FoeJaws } from '../components/FoeJaws';
import { useViewModel } from '../hooks/useViewModel';
import { formatInteger } from '../i18n/format';
import { t } from '../i18n/t';
import styles from './FoeSigns.module.css';

export interface FoeSignsProps {
  readonly signs: ViewModelSource<FoeViewModel>;
  readonly controller: FoeController;
}

/** Nearer the top of the garden than this (px), a sign hangs under its insect. */
const ROOM_ABOVE_PX = 150;
/** A sign's middle stays this far from the garden's sides (px). */
const SIDE_PX = 130;

/**
 * The signs over the garden's insects (ADR-0072): the toughness of the one clicked, in jaws and
 * a nickname, and the selected squad's chances against the one under the pointer. They go with
 * the insect and let every click through.
 */
export function FoeSigns({ signs, controller }: FoeSignsProps) {
  const { rank, odds, together } = useViewModel(signs);
  return (
    <>
      {rank && (
        <Sign anchor={controller.marked} testId="foe-sign">
          <Rank rank={rank} />
          {odds && together && <Odds odds={odds} />}
        </Sign>
      )}
      {odds && !together && (
        <Sign anchor={controller.pointed} testId="foe-pointed">
          <Odds odds={odds} />
        </Sign>
      )}
    </>
  );
}

/** A slip of paper that the scene moves with its insect. */
function Sign(props: { anchor: ScreenAnchor; testId: string; children: ReactNode }) {
  const { anchor } = props;
  const ref = useRef<HTMLDivElement>(null);
  useEffect(
    () =>
      anchor.attach((x, y, visible) => {
        const sign = ref.current;
        if (!sign) return;
        sign.style.visibility = visible ? 'visible' : 'hidden';
        if (!visible) return;
        const width = sign.parentElement?.clientWidth ?? 0;
        const across = Math.max(SIDE_PX, Math.min(width - SIDE_PX, x));
        sign.dataset.side = y < ROOM_ABOVE_PX ? 'below' : 'above';
        sign.style.translate = `${across}px ${y}px`;
      }),
    [anchor],
  );
  return (
    <div ref={ref} className={styles.sign}>
      <div className={styles.paper} data-testid={props.testId}>
        {props.children}
      </div>
    </div>
  );
}

function Rank({ rank }: { rank: FoeRank }) {
  return (
    <p className={styles.rank} data-rank={rank}>
      <FoeJaws rank={rank} /> {t(`prey.nickname.${rank}`)}
    </p>
  );
}

function Odds({ odds: { kind, odds, slot, ants, advised } }: { odds: FoeOdds }) {
  return (
    <div className={styles.odds} data-testid="foe-odds" data-odds={odds}>
      <p className={styles.squad}>
        {t('prey.odds.squad', { slot: formatInteger(slot), count: formatInteger(ants) })}
      </p>
      <p className={styles.chance}>{t(`prey.odds.${sentenceOf(kind === 'spider', odds)}`)}</p>
      {advised !== null && (
        <p className={styles.advice}>{t('prey.odds.advice', { count: formatInteger(advised) })}</p>
      )}
    </div>
  );
}

/** The spider is mostly driven off, not killed (MS-11): its good odds are about that. */
function sentenceOf(spider: boolean, odds: FoeOdds['odds']) {
  if (spider && odds === 'good') return 'spiderGood';
  if (spider && odds === 'sure') return 'spiderSure';
  return odds;
}
