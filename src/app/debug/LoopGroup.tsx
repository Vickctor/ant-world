import type { DebugController } from '@application/controllers/DebugController';
import { LOOP_SPEEDS } from '@application/loop/loopTiming';
import type { DebugViewModel as View } from '@application/presenters/DebugPresenter';
import { TIME_BALANCE } from '@content/balance/time';
import { GAME_PHASES } from '@domain/time/GamePhase';
import { formatInteger } from '@ui/i18n/format';
import { t } from '@ui/i18n/t';
import styles from './DebugPanel.module.css';
import { Choice, Group } from './debugParts';

/** Biological accelerator presets, up to the allowed maximum. */
const BIO_PRESETS = [100, 1_000, TIME_BALANCE.debug.maxBioScale] as const;
/** World accelerator presets (M1-05): a food slot every 10 s, or every second. */
const WORLD_PRESETS = [60, TIME_BALANCE.debug.maxWorldScale] as const;

/** The loop: pause and step, its speed, the biological and the garden's accelerators, the phase. */
export function LoopGroup({ controller, vm }: { controller: DebugController; vm: View }) {
  return (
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
      <ScaleChoice
        label={t('debug.biology')}
        id="bio"
        free={{ id: 'phase', label: t('debug.phaseTempo') }}
        presets={BIO_PRESETS}
        current={vm.bioScaleOverride}
        onSet={(scale) => controller.setBioScale(scale)}
      />
      <ScaleChoice
        label={t('debug.world')}
        id="world"
        free={{ id: 'wall', label: t('debug.wallTempo') }}
        presets={WORLD_PRESETS}
        current={vm.worldScaleOverride}
        onSet={(scale) => controller.setWorldScale(scale)}
      />
      <PhaseChoice controller={controller} vm={vm} />
    </Group>
  );
}

/** An accelerator: its own tempo (`free`, null) or one of the presets. */
function ScaleChoice(props: {
  label: string;
  id: string;
  free: { readonly id: string; readonly label: string };
  presets: readonly number[];
  current: number | null;
  onSet: (scale: number | null) => void;
}) {
  return (
    <Choice label={props.label}>
      <button
        type="button"
        data-testid={`debug-${props.id}-${props.free.id}`}
        aria-pressed={props.current === null}
        onClick={() => props.onSet(null)}
      >
        {props.free.label}
      </button>
      {props.presets.map((scale) => (
        <button
          key={scale}
          type="button"
          data-testid={`debug-${props.id}-${scale}`}
          aria-pressed={props.current === scale}
          onClick={() => props.onSet(scale)}
        >
          ×{formatInteger(scale)}
        </button>
      ))}
    </Choice>
  );
}

function PhaseChoice({ controller, vm }: { controller: DebugController; vm: View }) {
  return (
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
  );
}
