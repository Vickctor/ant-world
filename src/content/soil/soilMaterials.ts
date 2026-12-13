/**
 * Soil materials of the nest slice (docs/ARCHITECTURE.md "Voxelrács"). Id 0 is air. Dig work
 * feeds the digging (M3); the spans (in voxels) feed the nest architect now and the collapse
 * rule after the MVP. The view's palette keys its colours by the same ids.
 */
export const SOIL_MATERIALS = [
  {
    key: 'air',
    id: 0,
    diggable: false,
    loose: false,
    digWorkMs: 0,
    maxSpanDry: 0,
    maxSpanWet: 0,
  },
  {
    key: 'humus',
    id: 1,
    diggable: true,
    loose: false,
    digWorkMs: 4_000,
    maxSpanDry: 6,
    maxSpanWet: 4,
  },
  {
    key: 'loam',
    id: 2,
    diggable: true,
    loose: false,
    digWorkMs: 5_000,
    maxSpanDry: 8,
    maxSpanWet: 5,
  },
  {
    key: 'sand',
    id: 3,
    diggable: true,
    loose: true,
    digWorkMs: 3_000,
    maxSpanDry: 3,
    maxSpanWet: 6,
  },
  {
    key: 'clay',
    id: 4,
    diggable: true,
    loose: false,
    digWorkMs: 8_000,
    maxSpanDry: 12,
    maxSpanWet: 8,
  },
  {
    key: 'stone',
    id: 5,
    diggable: false,
    loose: false,
    digWorkMs: 0,
    maxSpanDry: 0,
    maxSpanWet: 0,
  },
] as const;

export type SoilMaterialKey = (typeof SOIL_MATERIALS)[number]['key'];
