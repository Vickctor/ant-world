import { RafFrameScheduler } from '@infrastructure/time/RafFrameScheduler';
import { useEffect, useRef } from 'react';
import { SpikeCameraInput } from './SpikeCameraInput';
import styles from './SpikePage.module.css';
import type { SpikeSession } from './SpikeSession';

/**
 * The host of the measurement scene: our own canvas, resize observer, mouse input and frame
 * loop around the plain three.js view classes (ADR-0007).
 */
export function PlainHost({ session }: { readonly session: SpikeSession }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    let disposed = false;
    let stopFrames: (() => void) | null = null;
    let observer: ResizeObserver | null = null;
    let input: SpikeCameraInput | null = null;

    session.createRenderer(canvas).then(
      (renderer) => {
        if (disposed) {
          renderer.dispose();
          return;
        }
        session.attach(renderer);
        const resize = (): void => {
          const { clientWidth, clientHeight } = canvas;
          renderer.setSize(clientWidth, clientHeight, false);
          session.resize(clientWidth, clientHeight);
        };
        resize();
        observer = new ResizeObserver(resize);
        observer.observe(canvas);
        input = new SpikeCameraInput(canvas, session.scene, session.dig);
        stopFrames = new RafFrameScheduler().start(() => session.frame(performance.now()));
      },
      (error: unknown) => session.stats.failed(error),
    );

    return () => {
      disposed = true;
      stopFrames?.();
      observer?.disconnect();
      input?.dispose();
    };
  }, [session]);

  return <canvas ref={canvasRef} className={styles.canvas} data-testid="spike-canvas" />;
}
