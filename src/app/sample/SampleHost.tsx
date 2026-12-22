import { RafFrameScheduler } from '@infrastructure/time/RafFrameScheduler';
import { useEffect, useRef } from 'react';
import { CameraInput } from '../scene/CameraInput';
import styles from '../spike/SpikePage.module.css';
import type { SampleSession } from './SampleSession';

/** The sample's canvas: loads the scene, then resize, mouse input and frames. */
export function SampleHost({ session }: { readonly session: SampleSession }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let disposed = false;
    let stopFrames: (() => void) | null = null;
    const resize = (): void =>
      session.resize(canvas.clientWidth, canvas.clientHeight, window.devicePixelRatio);
    const observer = new ResizeObserver(resize);
    const input = new CameraInput(canvas, session);

    session.start(canvas).then(
      () => {
        if (disposed) {
          session.dispose();
          return;
        }
        resize();
        observer.observe(canvas);
        stopFrames = new RafFrameScheduler().start(() => session.frame());
      },
      (error: unknown) => session.failed(error),
    );

    return () => {
      disposed = true;
      stopFrames?.();
      observer.disconnect();
      input.dispose();
    };
  }, [session]);

  return <canvas ref={canvasRef} className={styles.canvas} data-testid="sample-canvas" />;
}
