import type { AntModeController } from '@application/controllers/AntModeController';
import type { AntModeViewModel } from '@application/presenters/AntModePresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import type { HuntOdds } from '@domain/hunt/HuntBalance';
import { type ReactNode, useEffect, useRef } from 'react';
import { useViewModel } from '../hooks/useViewModel';
import { t } from '../i18n/t';
import styles from './AntModeHud.module.css';
import { AntGuide, GoalArrow } from './antmode/AntGuide';
import type { AntMapProps } from './antmode/AntMap';

export interface AntModeProps {
  readonly presenter: ViewModelSource<AntModeViewModel>;
  readonly controller: AntModeController;
  /** Her small map (M9-07); without it only the keys are told. */
  readonly map?: AntMapProps;
}

/**
 * What is over the scene while the player is in an ant (M9-02): which way the nest is, what she
 * carries, the danger, her map and the keys. How the ride ended is told after it.
 */
export function AntModeHud({ presenter, controller, map }: AntModeProps) {
  const mode = useViewModel(presenter);
  if (mode.ended) {
    return (
      <p className={styles.ended} role="status" data-testid="ant-mode-ended">
        {t(`antMode.ended.${mode.ended}`, { name: mode.name })}
      </p>
    );
  }
  if (!mode.active) return null;
  return (
    <section className={styles.hud} aria-label={t('antMode.label')} data-testid="ant-mode">
      <GoalArrow controller={controller} goal={mode.goal} />
      {mode.danger && (
        <p className={styles.danger} role="alert">
          {t(`antMode.danger.${mode.danger}`)}
        </p>
      )}
      {mode.waiting && <p className={styles.waiting}>{t('antMode.waiting')}</p>}
      <div className={styles.low}>
        {mode.sniffing && <Smells />}
        <Touch touch={mode.touch} />
        <Fight controller={controller} mode={mode} />
        <Deed controller={controller} mode={mode} />
        <Scent trail={mode.trail} />
        {mode.load && <p className={styles.line}>{t(`antCard.carrying.${mode.load}`)}</p>}
      </div>
      <AntGuide controller={controller} map={map} inNest={mode.goal !== 'nest'} />
    </section>
  );
}

/** What the E key does here, or how far she is with it. */
function Deed(props: { readonly controller: AntModeController; readonly mode: AntModeViewModel }) {
  const { controller, mode } = props;
  const { offer, doing, dry } = mode;
  if (doing !== 'none') {
    return (
      <div className={styles.deed} data-testid="ant-mode-doing">
        <p>{t(dry && doing === 'milk' ? 'antMode.dry' : `antMode.doing.${doing}`)}</p>
        <Progress share={() => controller.player?.done ?? 0} />
      </div>
    );
  }
  if (offer === 'none') return null;
  return (
    <p className={styles.line} data-testid="ant-mode-offer">
      <Key name="E">{t(`antMode.offer.${offer}`)}</Key>
    </p>
  );
}

/** What her antennae feel, or what her bite did (M9-08). */
function Touch({ touch }: Pick<AntModeViewModel, 'touch'>) {
  if (!touch) return null;
  const { kind, deed } = touch;
  return (
    <p className={styles.line} data-testid="ant-mode-touch" data-touch={kind} data-deed={deed}>
      {deed === 'dropped' ? t('antMode.dropped') : t(`antMode.${deed}.${kind}`)}
    </p>
  );
}

/** The insect before her and the chances, the fight itself, and how it went. */
function Fight(props: { readonly controller: AntModeController; readonly mode: AntModeViewModel }) {
  const { controller, mode } = props;
  const { foe, gripping, odds, helped, fought } = mode;
  if (!foe || !odds) {
    if (fought === 'none') return null;
    return (
      <p className={styles.line} role="status" data-testid="ant-mode-fought">
        {t(`antMode.fought.${fought}`)}
      </p>
    );
  }
  return (
    <div className={styles.deed} data-testid="ant-mode-foe" data-gripping={gripping}>
      <p>
        {t(`prey.name.${foe}`)} · {t(oddsKey(foe, odds))}
      </p>
      {gripping && <Progress share={() => 1 - (controller.player?.foe?.vigour ?? 1)} />}
      <p>
        <Key name="E">{t(gripping ? 'antMode.fight.letGo' : 'antMode.fight.seize')}</Key>
      </p>
      {helped && <p>{t('antMode.fight.helped')}</p>}
    </div>
  );
}

/** The spider is driven off rather than killed. */
function oddsKey(foe: NonNullable<AntModeViewModel['foe']>, odds: HuntOdds) {
  if (foe === 'spider' && odds === 'good') return 'prey.odds.spiderGood';
  if (foe === 'spider' && odds === 'sure') return 'prey.odds.spiderSure';
  return `prey.odds.${odds}` as const;
}

/** Her trail home: the R key for it, or how it goes. */
function Scent({ trail }: { readonly trail: AntModeViewModel['trail'] }) {
  if (trail === 'none') return null;
  const text = t(`antMode.scent.${trail}`);
  return (
    <p className={styles.line} data-testid="ant-mode-scent" data-scent={trail}>
      {trail === 'ready' ? <Key name="R">{text}</Key> : <span>{text}</span>}
      {trail === 'laying' && <Key name="R">{t('antMode.scent.stop')}</Key>}
    </p>
  );
}

/** Follows `share` (0 … 1) by itself, not through React. */
function Progress({ share }: { readonly share: () => number }) {
  const bar = useRef<HTMLSpanElement>(null);
  const now = useRef(share);
  now.current = share;
  useEffect(() => {
    let frame = 0;
    const follow = () => {
      frame = requestAnimationFrame(follow);
      if (bar.current) bar.current.style.scale = `${now.current()} 1`;
    };
    follow();
    return () => cancelAnimationFrame(frame);
  }, []);
  return (
    <span className={styles.track} aria-hidden="true">
      <span ref={bar} className={styles.bar} />
    </span>
  );
}

const SMELLS = ['food', 'trail', 'nest', 'queen', 'danger'] as const;

/** What the colours mean. */
function Smells() {
  return (
    <p className={styles.line}>
      {SMELLS.map((kind) => (
        <span key={kind} className={styles.smell} data-smell={kind}>
          {t(`antMode.smells.${kind}`)}
        </span>
      ))}
    </p>
  );
}

function Key(props: { readonly name: string; readonly children: ReactNode }) {
  return (
    <span>
      <kbd className={styles.key}>{props.name}</kbd> {props.children}
    </span>
  );
}
