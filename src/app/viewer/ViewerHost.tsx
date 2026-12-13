import { RafFrameScheduler } from '@infrastructure/time/RafFrameScheduler';
import { useEffect, useRef } from 'react';
import { SpikeCameraInput } from '../spike/SpikeCameraInput';
import styles from '../spike/SpikePage.module.css';
import type { ViewerSession } from './ViewerSession';

/** The viewer's canvas: renderer and manifest first, then resize, mouse input and frames. */
export function ViewerHost({ session }: { readonly session: ViewerSession }) {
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

    Promise.all([session.createRenderer(canvas), session.loadManifest()]).then(
      ([renderer, manifest]) => {
        if (disposed) {
          renderer.dispose();
          return;
        }
        session.attach(renderer, manifest);
        const resize = (): void => {
          const { clientWidth, clientHeight } = canvas;
          renderer.setSize(clientWidth, clientHeight, false);
          session.resize(clientWidth, clientHeight);
        };
        resize();
        observer = new ResizeObserver(resize);
        observer.observe(canvas);
        input = new SpikeCameraInput(canvas, session);
        stopFrames = new RafFrameScheduler().start(() => session.frame());
      },
      (error: unknown) => session.failed(error),
    );

    return () => {
      disposed = true;
      stopFrames?.();
      observer?.disconnect();
      input?.dispose();
    };
  }, [session]);

  return <canvas ref={canvasRef} className={styles.canvas} data-testid="viewer-canvas" />;
}
