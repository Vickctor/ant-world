import type { Unsubscribe } from '@domain/core/EventBus';
import { useEffect, useRef } from 'react';
import { CameraInput } from './CameraInput';
import styles from './GameCanvas.module.css';
import type { GameView } from './GameView';

export interface GameCanvasProps {
  readonly view: GameView;
  /** Subscribes to the game loop's frames. */
  readonly onFrame: (listener: (monotonicMs: number) => void) => Unsubscribe;
}

/**
 * The game's canvas behind the HUD: renderer and asset manifest first, then the scene,
 * resizing, mouse input, and a frame drawn on every frame of the game loop.
 */
export function GameCanvas({ view, onFrame }: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    let disposed = false;
    let stopFrames: Unsubscribe | null = null;
    let observer: ResizeObserver | null = null;
    let input: CameraInput | null = null;
    // A hand over an ant says it can be picked; a crosshair, where a mark would go.
    const hover = (event: PointerEvent): void => {
      if (event.buttons !== 0) return;
      const rect = canvas.getBoundingClientRect();
      const x = ((event.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      const y = 1 - ((event.clientY - rect.top) / Math.max(1, rect.height)) * 2;
      canvas.style.cursor = view.hover(x, y);
      canvas.dataset.over = view.over;
    };

    Promise.all([view.createRenderer(canvas), view.loadManifest(), view.loadSky()])
      .then(([renderer, manifest, light]) => {
        if (disposed) {
          renderer.dispose();
          return;
        }
        const scene = view.attach(renderer, manifest, light);
        const resize = (): void => {
          const { clientWidth, clientHeight } = canvas;
          renderer.setSize(clientWidth, clientHeight, false);
          view.resize(clientWidth, clientHeight);
        };
        resize();
        observer = new ResizeObserver(resize);
        observer.observe(canvas);
        input = new CameraInput(canvas, scene, view.tap, view.dragTool);
        canvas.addEventListener('pointermove', hover);
        canvas.addEventListener('pointerleave', view.leave);
        return view.warmUp().then(() => {
          if (!disposed) {
            stopFrames = onFrame(view.frame);
          }
        });
      })
      .catch((error: unknown) => view.failed(error));

    return () => {
      disposed = true;
      stopFrames?.();
      observer?.disconnect();
      input?.dispose();
      canvas.removeEventListener('pointermove', hover);
      canvas.removeEventListener('pointerleave', view.leave);
    };
  }, [view, onFrame]);

  return <canvas ref={canvasRef} className={styles.canvas} data-testid="game-canvas" />;
}
