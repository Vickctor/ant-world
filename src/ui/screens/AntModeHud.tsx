import type { AntModeController } from '@application/controllers/AntModeController';
import type { AntModeViewModel } from '@application/presenters/AntModePresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import type { HuntOdds } from '@domain/hunt/HuntBalance';
import { type ReactNode, useEffect, useRef } from 'react';
import { useViewModel } from '../hooks/useViewModel';
import { formatInteger } from '../i18n/format';
import { t } from '../i18n/t';
import styles from './AntModeHud.module.css';

export interface AntModeProps {
  readonly presenter: ViewModelSource<AntModeViewModel>;
  readonly controller: AntModeController;
}

/**
 * What is over the scene while the player is in an ant (M9-02): which way the nest is, what she
 * carries, the danger, and for a moment the keys. How the ride ended is told after it.
 */
export function AntModeHud({ presenter, controller }: AntModeProps) {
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
      <HomeArrow controller={controller} goal={mode.goal} />
      {mode.danger && (
        <p className={styles.danger} role="alert">
          {t(`antMode.danger.${mode.danger}`)}
        </p>
      )}
      {mode.waiting && <p className={styles.waiting}>{t('antMode.waiting')}</p>}
      <div className={styles.low}>
        {mode.sniffing && <Smells />}
        <Fight controller={controller} mode={mode} />
        <Deed controller={controller} mode={mode} />
        <Scent trail={mode.trail} />
        {mode.load && <p className={styles.line}>{t(`antCard.carrying.${mode.load}`)}</p>}
        {mode.keys && <Keys />}
      </div>
    </section>
  );
}

/** Points to her goal from where she looks; follows her head by itself, not through React. */
function HomeArrow(props: {
  readonly controller: AntModeController;
  readonly goal: AntModeViewModel['goal'];
}) {
  const { controller, goal } = props;
  const arrow = useRef<HTMLSpanElement>(null);
  const text = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let frame = 0;
    let shown = -1;
    const follow = () => {
      frame = requestAnimationFrame(follow);
      if (arrow.current) arrow.current.style.rotate = `${controller.homeBearing.toFixed(3)}rad`;
      const cm = Math.round(controller.homeMm / 10);
      if (cm === shown || !text.current) return;
      shown = cm;
      text.current.textContent = t(`antMode.${goal}`, { cm: formatInteger(cm) });
    };
    follow();
    return () => cancelAnimationFrame(frame);
  }, [controller, goal]);
  return (
    <div className={styles.nest}>
      <span ref={arrow} className={styles.arrow} aria-hidden="true">
        ▲
      </span>
      <span ref={text} />
    </div>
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

function Keys() {
  return (
    <p className={styles.line}>
      <Key name="WASD">{t('antMode.keys.walk')}</Key>
      <span>{t('antMode.keys.look')}</span>
      <Key name="Shift">{t('antMode.keys.run')}</Key>
      <span>{t('antMode.keys.behind')}</span>
      <Key name="Q">{t('antMode.keys.smell')}</Key>
      <Key name="Esc">{t('antMode.keys.leave')}</Key>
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
