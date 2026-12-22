import type { CameraController } from '@application/controllers/CameraController';
import type { MinimapViewModel } from '@application/presenters/MinimapPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import type { ViewViewModel } from '@application/presenters/ViewPresenter';
import { useViewModel } from '@ui/hooks/useViewModel';
import { t } from '@ui/i18n/t';
import { type PointerEvent, useEffect, useRef, useState } from 'react';
import { drawMinimap, minimapPoint } from './drawMinimap';
import styles from './Minimap.module.css';

/** The map's side on the screen (CSS px). */
const SIZE_PX = 176;

export interface MinimapProps {
  readonly map: ViewModelSource<MinimapViewModel>;
  readonly camera: CameraController;
  /** The garden ↔ nest switch: the map shows over the garden only. */
  readonly view: ViewModelSource<ViewViewModel>;
  /** Whether it was open last time, and where to keep it. */
  readonly open: boolean;
  readonly onOpen: (open: boolean) => void;
}

/**
 * The minimap over the 20 m forest, bottom left (M7-02d, ADR-0104): what the colony has explored,
 * its ants out, the food and insects seen, the squads and posts, and where the camera looks. A
 * click sends the camera there; it folds away into its title.
 */
export function Minimap(props: MinimapProps) {
  const vm = useViewModel(props.map);
  const view = useViewModel(props.view);
  const [open, setOpen] = useState(props.open);
  if (!vm.available || view.active !== 'garden') return null;
  const toggle = () => {
    setOpen(!open);
    props.onOpen(!open);
  };
  return (
    <section
      className={styles.minimap}
      data-testid="minimap"
      data-open={open}
      data-camera={vm.camera ? `${Math.round(vm.camera.x)},${Math.round(vm.camera.z)}` : ''}
    >
      <button type="button" className={styles.title} aria-expanded={open} onClick={toggle}>
        {t('minimap.title')} <span aria-hidden="true">{open ? '▾' : '▴'}</span>
      </button>
      {open && <MapCanvas vm={vm} camera={props.camera} />}
    </section>
  );
}

function MapCanvas({ vm, camera }: { vm: MinimapViewModel; camera: CameraController }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const ratio = window.devicePixelRatio || 1;
    if (canvas.width !== SIZE_PX * ratio) {
      canvas.width = SIZE_PX * ratio;
      canvas.height = SIZE_PX * ratio;
    }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    drawMinimap(ctx, vm, SIZE_PX);
  }, [vm]);
  const jump = (event: PointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const fx = (event.clientX - rect.left) / Math.max(1, rect.width);
    const fy = (event.clientY - rect.top) / Math.max(1, rect.height);
    const [x, z] = minimapPoint(vm, fx, fy);
    camera.lookAt(x, z);
  };
  return (
    <canvas
      ref={ref}
      className={styles.map}
      style={{ width: SIZE_PX, height: SIZE_PX }}
      title={t('minimap.hint')}
      aria-label={t('minimap.hint')}
      data-testid="minimap-map"
      onPointerDown={jump}
    />
  );
}
