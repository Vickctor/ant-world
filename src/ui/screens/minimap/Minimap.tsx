import type { CameraController } from '@application/controllers/CameraController';
import type { ViewController } from '@application/controllers/ViewController';
import type { MinimapViewModel } from '@application/presenters/MinimapPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import type { ViewViewModel } from '@application/presenters/ViewPresenter';
import { useKey } from '@ui/hooks/useKey';
import { useViewModel } from '@ui/hooks/useViewModel';
import { t } from '@ui/i18n/t';
import { type PointerEvent, useCallback, useEffect, useRef } from 'react';
import { drawMinimap, minimapPoint } from './drawMinimap';
import styles from './Minimap.module.css';

/** The map's side on the screen (CSS px). */
const SIZE_PX = 164; // as `.map` in the style sheet, which draws it smaller in a low window

export interface MinimapProps {
  /** The map over the 20 m forest; omitted where there is none. */
  readonly map?: ViewModelSource<MinimapViewModel>;
  readonly camera?: CameraController;
  /** The garden ↔ nest switch under the map. */
  readonly view: ViewModelSource<ViewViewModel>;
  readonly controller: ViewController;
}

/**
 * The console's map well (M7-02d, ADR-0104; ADR-0105): what the colony has explored, its ants
 * out, the food and insects seen, the squads and posts and where the camera looks; a click
 * sends the camera there. Under it the Erdő / Fészek switch.
 */
export function Minimap(props: MinimapProps) {
  return (
    <section className={styles.well} aria-label={t('layout.console.map')}>
      <div className={styles.frame}>
        {props.map && props.camera && <MapCanvas map={props.map} camera={props.camera} />}
      </div>
      <ViewButtons view={props.view} controller={props.controller} />
    </section>
  );
}

function ViewButtons({ view, controller }: Pick<MinimapProps, 'view' | 'controller'>) {
  const { active, switching } = useViewModel(view);
  const other = active === 'garden' ? 'slice' : 'garden';
  const turn = useCallback(() => {
    if (document.documentElement.dataset.antEye === undefined) controller.show(other);
  }, [controller, other]);
  useKey('v', active === null || switching ? null : turn);
  if (active === null) return <div className={styles.switch} />;
  return (
    <nav
      className={styles.switch}
      aria-label={t('view.label')}
      data-testid="view-switch"
      data-view={active}
    >
      <button
        type="button"
        className={styles.view}
        aria-pressed={active === 'garden'}
        disabled={switching}
        title={t('view.toGardenHint')}
        data-testid="view-to-garden"
        onClick={() => controller.show('garden')}
      >
        {t('layout.console.toForest')}
      </button>
      <button
        type="button"
        className={styles.view}
        aria-pressed={active === 'slice'}
        disabled={switching}
        title={t('view.toSliceHint')}
        data-testid="view-to-slice"
        onClick={() => controller.show('slice')}
      >
        {t('layout.console.toNest')}
      </button>
    </nav>
  );
}

function MapCanvas(props: { map: ViewModelSource<MinimapViewModel>; camera: CameraController }) {
  const vm = useViewModel(props.map);
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || !vm.available) return;
    const ratio = window.devicePixelRatio || 1;
    if (canvas.width !== SIZE_PX * ratio) {
      canvas.width = SIZE_PX * ratio;
      canvas.height = SIZE_PX * ratio;
    }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    drawMinimap(ctx, vm, SIZE_PX);
  }, [vm]);
  if (!vm.available) return null;
  const jump = (event: PointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const fx = (event.clientX - rect.left) / Math.max(1, rect.width);
    const fy = (event.clientY - rect.top) / Math.max(1, rect.height);
    const [x, z] = minimapPoint(vm, fx, fy);
    props.camera.lookAt(x, z);
  };
  return (
    <div
      data-testid="minimap"
      data-camera={vm.camera ? `${Math.round(vm.camera.x)},${Math.round(vm.camera.z)}` : ''}
    >
      <canvas
        ref={ref}
        className={styles.map}
        title={t('minimap.hint')}
        aria-label={t('minimap.hint')}
        data-testid="minimap-map"
        onPointerDown={jump}
      />
    </div>
  );
}
