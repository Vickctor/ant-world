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

/** What the player may move the camera or the game with, on the scene or over it. */
const GESTURES = ['pointermove', 'pointerdown', 'wheel', 'keydown'] as const;

/** Calls `touch` at the player's every gesture; returns how to stop. */
function onGestures(touch: () => void): () => void {
  for (const type of GESTURES) window.addEventListener(type, touch, { passive: true });
  return () => {
    for (const type of GESTURES) window.removeEventListener(type, touch);
  };
}

/**
 * The game's canvas behind the HUD: renderer and asset manifest first, then the scene,
 * resizing, mouse input, and a frame drawn on every frame of the game loop.
 */
export function GameCanvas({ view, onFrame }: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let disposed = false;
    let stopFrames: Unsubscribe | null = null;
    let stopSizing: (() => void) | undefined;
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

    const stopGestures = onGestures(view.touch);
    Promise.all([view.createRenderer(canvas), view.surfaces])
      .then(([renderer, surfaces]) => {
        if (disposed) {
          renderer.dispose();
          return;
        }
        const scene = view.attach(renderer, surfaces);
        const resize = (): void => {
          const { clientWidth, clientHeight } = canvas;
          view.resize(clientWidth, clientHeight);
          renderer.setSize(clientWidth, clientHeight, false);
        };
        stopSizing = onResize(canvas, resize);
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
      stopGestures();
      stopFrames?.();
      stopSizing?.();
      input?.dispose();
      canvas.removeEventListener('pointermove', hover);
      canvas.removeEventListener('pointerleave', view.leave);
    };
  }, [view, onFrame]);

  return <canvas ref={canvasRef} className={styles.canvas} data-testid="game-canvas" />;
}

/** Calls `resize` now, when the canvas changes, and when the bars grow with the letters (M11-03). */
function onResize(canvas: HTMLCanvasElement, resize: () => void): () => void {
  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  window.addEventListener('resize', resize);
  return () => {
    observer.disconnect();
    window.removeEventListener('resize', resize);
  };
}
