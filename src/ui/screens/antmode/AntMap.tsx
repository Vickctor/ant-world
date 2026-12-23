import type { AntMapPlaces } from '@application/antMap';
import type { AntModeController } from '@application/controllers/AntModeController';
import type { MinimapViewModel } from '@application/presenters/MinimapPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { useEffect, useRef } from 'react';
import { t } from '../../i18n/t';
import styles from './AntGuide.module.css';
import { drawGroundMap, drawNestMap, drawNestPicture } from './drawAntMap';

/** The map's side (CSS px), as `.map` in the style sheet. */
const SIZE_PX = 188;
/** It is drawn anew this often at most (ms). */
const DRAWN_MS = 50;

export interface AntMapProps {
  readonly points: ViewModelSource<MinimapViewModel>;
  readonly places: AntMapPlaces;
}

/**
 * The small map of the player's ant (M9-07): the ground round her with what is ahead of her up,
 * in the nest its tunnels. Follows her by itself, not through React.
 */
export function AntMap(
  props: AntMapProps & { readonly controller: AntModeController; readonly inNest: boolean },
) {
  const { controller, points, places, inNest } = props;
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = SIZE_PX * ratio;
    canvas.height = SIZE_PX * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const soil = document.createElement('canvas');
    let version = -1;
    let frame = 0;
    let last = Number.NEGATIVE_INFINITY;
    const follow = (now: number) => {
      frame = requestAnimationFrame(follow);
      if (now - last < DRAWN_MS) return;
      last = now;
      const player = controller.player;
      if (!player) return;
      const [x = 0, y = 0, z = 0] = player.now;
      const heading = controller.mapHeading;
      if (!inNest) {
        drawGroundMap(ctx, SIZE_PX, { x, y: z, heading }, places, points.getSnapshot());
        return;
      }
      const { nest } = places;
      if (nest.version !== version) {
        version = nest.version;
        drawNestPicture(soil, nest);
      }
      drawNestMap(ctx, SIZE_PX, { x, y, heading }, nest, soil, player.store);
    };
    frame = requestAnimationFrame(follow);
    return () => cancelAnimationFrame(frame);
  }, [controller, points, places, inNest]);
  return (
    <canvas
      ref={ref}
      className={styles.map}
      role="img"
      aria-label={t(inNest ? 'antMode.map.nest' : 'antMode.map.ground')}
      data-testid="ant-mode-map"
    />
  );
}
