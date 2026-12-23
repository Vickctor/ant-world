import { NEST_SLICE } from '@content/blueprints/nestSlice';
import type { GardenGround } from '@domain/world/GardenGround';
import { FeedbackFx } from './FeedbackFx';
import type { GardenLayer } from './GardenLayer';
import type { SliceLayer } from './SliceLayer';
import type { ClimateSources } from './sceneSources';

/** The feedback lights (M5-02), in the garden's and the slice's own frames. */
export function feedbackFx(
  climate: ClimateSources,
  ground: GardenGround,
  capacity: number,
  garden: GardenLayer,
  slice: SliceLayer,
): FeedbackFx | null {
  if (!climate.feedback) return null;
  const voxelMm = NEST_SLICE.voxelMm;
  const fx = new FeedbackFx(
    climate.feedback,
    {
      heightAt: (x, z) => ground.heightAt(x, z),
      voxelMm,
      faceZ: NEST_SLICE.thicknessVoxels * voxelMm,
    },
    capacity,
  );
  garden.object.add(fx.garden.object);
  slice.object.add(fx.slice.object);
  return fx;
}
