import type { AntMapNest, AntMapPlaces, Landmark, LandmarkKind } from '@application/antMap';
import { NEST_SLICE } from '@content/blueprints/nestSlice';
import type { VoxelGridView } from '@domain/soil/VoxelGrid';
import { logCircles } from '@domain/world/ForestLayout';
import type { GardenGround } from '@domain/world/GardenGround';

/** What the map of the player's ant shows of the 2 m forest and the nest (M9-07). */
export function antMapPlaces(ground: GardenGround, nest: VoxelGridView): AntMapPlaces {
  const { entrance, stones, plants } = ground.blueprint;
  const { forest, water, halfMm } = ground;
  const marks = (
    kind: LandmarkKind,
    spots: readonly { readonly x: number; readonly z: number; readonly radiusMm: number }[],
  ): Landmark[] => spots.map(({ x, z, radiusMm }) => ({ kind, x, z, radiusMm }));
  const logs = (forest?.logs ?? []).flatMap((log) => logCircles(log, halfMm));
  const round = ({ x, z, radius }: { x: number; z: number; radius: number }) => ({
    ...{ x, z },
    radiusMm: radius,
  });
  return {
    entrance,
    nest: nestMap(nest),
    landmarks: [
      ...marks('water', water.map(round)),
      ...marks('bush', forest?.bushes ?? []),
      ...marks('plant', plants),
      ...marks('stone', [...stones, ...(forest?.stones ?? [])]),
      ...marks('wood', [...(forest?.trunks ?? []), ...logs.map(round)]),
    ],
  };
}

function nestMap(nest: VoxelGridView): AntMapNest {
  const { sx, sy, sz, voxelMm } = nest;
  // The tunnels open onto the slice's front.
  const z = sz - Math.ceil(NEST_SLICE.tunnelDepthVoxels / 2);
  return {
    columns: sx,
    rows: sy,
    voxelMm,
    exitMm: (NEST_SLICE.entranceXVoxel + 0.5) * voxelMm,
    get version() {
      return nest.version;
    },
    isOpen: (column, row) => !nest.isSolid(nest.index(column, sy - 1 - row, z)),
  };
}
