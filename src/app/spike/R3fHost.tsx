import { Canvas, type RootState, useFrame, useThree } from '@react-three/fiber';
import type { WebGPURenderer } from '@view3d/gfx/three';
import { useEffect } from 'react';
import styles from './SpikePage.module.css';
import type { SpikeSession } from './SpikeSession';

/**
 * The React Three Fiber host (M0-05 comparison): R3F owns the canvas, the resize handling and
 * the frame loop; the scene, camera and view classes are the very same objects as in the
 * plain host. Rendering goes through the session in a priority frame callback, which is how
 * an R3F game with a post pipeline would render too.
 */
export function R3fHost({ session }: { readonly session: SpikeSession }) {
  const { scene, camera } = session.scene.root;
  return (
    <Canvas
      className={styles.canvas}
      data-testid="spike-canvas"
      dpr={1}
      frameloop="always"
      scene={scene}
      camera={camera}
      gl={async ({ canvas }) => {
        try {
          return await session.createRenderer(canvas as HTMLCanvasElement);
        } catch (error) {
          session.stats.failed(error);
          throw error;
        }
      }}
      onCreated={(state: RootState) => session.attach(state.gl as unknown as WebGPURenderer)}
    >
      <SessionFrame session={session} />
    </Canvas>
  );
}

function SessionFrame({ session }: { readonly session: SpikeSession }) {
  const width = useThree((state) => state.size.width);
  const height = useThree((state) => state.size.height);

  useEffect(() => {
    session.resize(width, height);
  }, [session, width, height]);

  // Priority 1 takes over rendering from R3F's default render call.
  useFrame(() => session.frame(performance.now()), 1);
  return null;
}
