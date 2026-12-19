import type { BigForest } from './BigForest';
import { logCircles } from './ForestLayout';
import type { GroundObstacle } from './SurfaceNav';

/** Half the step the ground's slope is measured over (mm). */
const SLOPE_STEP_MM = 20;

/** The 20 m forest ground's up direction (unit) at (x, z), into `out[offset..offset+2]`. */
export function forestNormal(
  forest: BigForest,
  x: number,
  z: number,
  out: Float32Array,
  offset: number,
): void {
  const e = SLOPE_STEP_MM;
  const hx = (forest.heightAt(x + e, z) - forest.heightAt(x - e, z)) / (2 * e);
  const hz = (forest.heightAt(x, z + e) - forest.heightAt(x, z - e)) / (2 * e);
  const length = Math.hypot(hx, 1, hz);
  out[offset] = -hx / length;
  out[offset + 1] = 1 / length;
  out[offset + 2] = -hz / length;
}

/** What the ants walk round in the 20 m forest: trunks, logs (circles), bushes and stones. */
export function forestObstacles(forest: BigForest): GroundObstacle[] {
  const { trees, logs, bushes, stones } = forest.layout;
  const out: GroundObstacle[] = [];
  for (const t of trees) out.push({ x: t.x, z: t.z, radius: t.radiusMm });
  for (const log of logs) out.push(...logCircles(log, forest.halfMm));
  for (const b of bushes) out.push({ x: b.x, z: b.z, radius: b.radiusMm * 0.8 });
  for (const s of stones) out.push({ x: s.x, z: s.z, radius: s.radiusMm });
  return out;
}
