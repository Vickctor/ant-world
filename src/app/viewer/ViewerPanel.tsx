import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { useViewModel } from '@ui/hooks/useViewModel';
import { formatDecimal, formatInteger } from '@ui/i18n/format';
import { type MessageKey, t } from '@ui/i18n/t';
import type { ShowcaseSlotState } from '@view3d/assets/AssetShowcase';
import type { ShowcaseClip } from '@view3d/assets/CreatureShowcase';
import styles from '../spike/SpikePage.module.css';
import own from './ViewerPanel.module.css';
import type { ViewerViewModel } from './ViewerPresenter';
import { VIEWER_CAMERAS, type ViewerCamera } from './viewerOptions';

export interface ViewerPanelProps {
  readonly view: ViewModelSource<ViewerViewModel>;
  readonly onLod: (level: number) => void;
  readonly onPlaceholders: (show: boolean) => void;
  readonly onCamera: (camera: ViewerCamera) => void;
  readonly onClip: (clip: ShowcaseClip) => void;
  readonly onFocus: (index: number) => void;
}

const LODS = [0, 1, 2] as const;
/** The game's clips (ANT_CLIPS), in the order the panel offers them. */
const CLIPS: readonly ShowcaseClip[] = [
  'idle',
  'walk',
  'carry_walk',
  'feed',
  'tend',
  'rest',
  'lay',
  'dead',
];

/** The asset viewer's panel: what is shown, each asset's status, and the view switches. */
export function ViewerPanel({
  view,
  onLod,
  onPlaceholders,
  onCamera,
  onClip,
  onFocus,
}: ViewerPanelProps) {
  const vm = useViewModel(view);
  const unknown = vm.status === 'running' && vm.slots.length === 0;
  return (
    <aside
      className={styles.panel}
      data-testid="viewer-panel"
      data-status={vm.status}
      aria-label={t('viewer.title')}
    >
      <h2 className={styles.title}>{t('viewer.title')}</h2>
      {vm.status === 'loading' && <p>{t('viewer.loading')}</p>}
      {vm.status === 'failed' && (
        <p className={styles.error}>{t('viewer.failed', { message: vm.error ?? '' })}</p>
      )}
      {unknown && <p className={styles.error}>{t('viewer.unknown', { name: vm.target })}</p>}

      <section className={styles.group}>
        <h3 className={styles.groupTitle}>{t('viewer.shown')}</h3>
        <div className={styles.value}>
          <span>{t('viewer.target')}</span>
          <span>{vm.target}</span>
        </div>
        <div className={styles.value}>
          <span>{t('spike.backend')}</span>
          <span data-testid="viewer-backend">{vm.backend ?? t('debug.none')}</span>
        </div>
        {!vm.single && (
          <div className={styles.value}>
            <span>{t('viewer.detail')}</span>
            <span className={own.choices}>
              {LODS.map((level) => (
                <button
                  key={level}
                  type="button"
                  aria-pressed={vm.lod === level}
                  onClick={() => onLod(level)}
                >
                  {t('viewer.lod', { level })}
                </button>
              ))}
            </span>
          </div>
        )}
        {vm.clip !== null && (
          <div className={styles.value}>
            <span>{t('viewer.clip')}</span>
            <span className={own.choices}>
              {CLIPS.map((clip) => (
                <button
                  key={clip}
                  type="button"
                  data-testid={`viewer-clip-${clip}`}
                  aria-pressed={vm.clip === clip}
                  onClick={() => onClip(clip)}
                >
                  {t(`viewer.clips.${clip}`)}
                </button>
              ))}
            </span>
          </div>
        )}
        <div className={styles.value}>
          <span>{t('viewer.camera')}</span>
          <span className={own.choices}>
            {VIEWER_CAMERAS.map((camera) => (
              <button key={camera} type="button" onClick={() => onCamera(camera)}>
                {t(`viewer.cameraPreset.${camera}`)}
              </button>
            ))}
          </span>
        </div>
        <label className={styles.value}>
          <span>{t('viewer.placeholders')}</span>
          <input
            type="checkbox"
            data-testid="viewer-placeholders"
            checked={vm.showPlaceholders}
            onChange={(event) => onPlaceholders(event.target.checked)}
          />
        </label>
      </section>

      <section className={styles.group}>
        <h3 className={styles.groupTitle}>{t('viewer.items')}</h3>
        {vm.slots.map((slot, index) => (
          <SlotRow key={`${slot.id}:${slot.lod}`} slot={slot} onFocus={() => onFocus(index)} />
        ))}
      </section>

      <p className={styles.hint}>{t('viewer.grid')}</p>
      {(vm.clip === 'walk' || vm.clip === 'carry_walk') && (
        <p className={styles.hint}>{t('viewer.walkHint')}</p>
      )}
      <p className={styles.hint}>{t('spike.controls')}</p>
    </aside>
  );
}

function SlotRow({
  slot,
  onFocus,
}: {
  readonly slot: ShowcaseSlotState;
  readonly onFocus: () => void;
}) {
  const [x, y, z] = slot.size;
  return (
    <div className={own.item} data-testid="viewer-item" data-id={slot.id} data-status={slot.status}>
      <div className={own.itemName}>
        <span>
          {t(`assets.${slot.id}` satisfies MessageKey)} · {t('viewer.lod', { level: slot.lod })}
        </span>
        <span className={own.status} data-status={slot.status}>
          {t(`viewer.status.${slot.status}`)}
        </span>
        <button type="button" className={own.focus} onClick={onFocus}>
          {t('viewer.focus')}
        </button>
      </div>
      <div className={own.itemDetail}>
        {t('viewer.size', { x: formatDecimal(x), y: formatDecimal(y), z: formatDecimal(z) })} ·{' '}
        {t('viewer.triangles', { value: formatInteger(slot.triangles) })}
      </div>
    </div>
  );
}
