import type { DebugController } from '@application/controllers/DebugController';
import { LOOP_SPEEDS } from '@application/loop/loopTiming';
import type { DebugViewModel } from '@application/presenters/DebugPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { TIME_BALANCE } from '@content/balance/time';
import { GAME_PHASES } from '@domain/time/GamePhase';
import { useViewModel } from '@ui/hooks/useViewModel';
import {
  formatDecimal,
  formatDuration,
  formatHash,
  formatInteger,
  formatMs,
} from '@ui/i18n/format';
import { t } from '@ui/i18n/t';
import type { ReactNode } from 'react';
import styles from './DebugPanel.module.css';

/** Biological accelerator presets, up to the allowed maximum. */
const BIO_PRESETS = [100, 1_000, TIME_BALANCE.debug.maxBioScale] as const;

export interface DebugPanelProps {
  readonly controller: DebugController;
  readonly view: ViewModelSource<DebugViewModel>;
}

/** The `/?debug` panel: time controls, clocks, performance and state. */
export function DebugPanel({ controller, view }: DebugPanelProps) {
  const vm = useViewModel(view);
  return (
    <aside className={styles.panel} data-testid="debug-panel" aria-label={t('debug.title')}>
      <h2 className={styles.title}>{t('debug.title')}</h2>

      <Group title={t('debug.loop')}>
        <div className={styles.row}>
          <button
            type="button"
            data-testid="debug-pause"
            aria-pressed={vm.paused}
            onClick={() => controller.togglePause()}
          >
            {vm.paused ? t('debug.resume') : t('debug.pause')}
          </button>
          <button
            type="button"
            data-testid="debug-step"
            disabled={!vm.paused}
            onClick={() => controller.step()}
          >
            {t('debug.step')}
          </button>
        </div>
        <Choice label={t('debug.speed')}>
          {LOOP_SPEEDS.map((speed) => (
            <button
              key={speed}
              type="button"
              data-testid={`debug-speed-${speed}`}
              aria-pressed={vm.speed === speed}
              onClick={() => controller.setSpeed(speed)}
            >
              ×{speed}
            </button>
          ))}
        </Choice>
        <Choice label={t('debug.biology')}>
          <button
            type="button"
            data-testid="debug-bio-phase"
            aria-pressed={vm.bioScaleOverride === null}
            onClick={() => controller.setBioScale(null)}
          >
            {t('debug.phaseTempo')}
          </button>
          {BIO_PRESETS.map((scale) => (
            <button
              key={scale}
              type="button"
              data-testid={`debug-bio-${scale}`}
              aria-pressed={vm.bioScaleOverride === scale}
              onClick={() => controller.setBioScale(scale)}
            >
              ×{formatInteger(scale)}
            </button>
          ))}
        </Choice>
        <Choice label={t('debug.phase')}>
          {GAME_PHASES.map((phase) => (
            <button
              key={phase}
              type="button"
              data-testid={`debug-phase-${phase}`}
              aria-pressed={vm.phase === phase}
              onClick={() => controller.setPhase(phase)}
            >
              {t(`phase.${phase}`)}
            </button>
          ))}
        </Choice>
      </Group>

      <Group title={t('debug.clocks')}>
        <Value label={t('debug.tick')} testId="debug-tick" raw={vm.tick}>
          {formatInteger(vm.tick)}
        </Value>
        <Value label={t('debug.simTime')} testId="debug-sim-ms" raw={vm.simMs}>
          {formatDuration(vm.simMs)}
        </Value>
        <Value label={t('debug.bioTime')} testId="debug-bio-ms" raw={vm.bioMs}>
          {formatDuration(vm.bioMs)} (×{formatInteger(vm.bioScale)})
        </Value>
      </Group>

      <Group title={t('debug.performance')}>
        <Value label={t('debug.fps')}>{formatDecimal(vm.fps)}</Value>
        <Value label={t('debug.frame')}>{formatMs(vm.frameMs)}</Value>
        <Value label={t('debug.simCost')}>{formatMs(vm.simCostMs)}</Value>
        <Value label={t('debug.simCostMax')}>{formatMs(vm.simCostMaxMs)}</Value>
        <Value label={t('debug.steps')}>{formatDecimal(vm.stepsPerFrame)}</Value>
      </Group>

      <Group title={t('debug.state')}>
        <Value label={t('debug.seed')}>{vm.seed}</Value>
        <Value label={t('debug.hash')} testId="debug-hash">
          {formatHash(vm.stateHash)}
        </Value>
        <Value label={t('debug.gaps')}>
          {vm.gapCount > 0
            ? `${formatInteger(vm.gapCount)} · ${formatDuration(vm.lastGapMs)}`
            : t('debug.none')}
        </Value>
        <Value label={t('debug.lastRejection')}>
          {vm.lastRejection ? t(`rejection.${vm.lastRejection}`) : t('debug.none')}
        </Value>
      </Group>
    </aside>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={styles.group}>
      <h3 className={styles.groupTitle}>{title}</h3>
      {children}
    </section>
  );
}

function Choice({ label, children }: { label: string; children: ReactNode }) {
  return (
    <fieldset className={styles.choice}>
      <legend>{label}</legend>
      <div className={styles.row}>{children}</div>
    </fieldset>
  );
}

function Value(props: { label: string; testId?: string; raw?: number; children: ReactNode }) {
  return (
    <div className={styles.value}>
      <span className={styles.label}>{props.label}</span>
      <span data-testid={props.testId} data-value={props.raw}>
        {props.children}
      </span>
    </div>
  );
}
