import {
  ClampToEdgeWrapping,
  DataTexture,
  LinearFilter,
  RGBAFormat,
  UnsignedByteType,
} from 'three/webgpu';

/**
 * A moisture field (M1-09) as a small texture: 0 … 1 per cell in red, linearly filtered, so
 * the ground and the soil darken smoothly between the cells. Row 0 is the texture's first row.
 */
export function createMoistureTexture(cols: number, rows: number, fill: number): DataTexture {
  const bytes = new Uint8Array(cols * rows * 4);
  const texture = new DataTexture(bytes, cols, rows, RGBAFormat, UnsignedByteType);
  texture.minFilter = LinearFilter;
  texture.magFilter = LinearFilter;
  texture.wrapS = ClampToEdgeWrapping;
  texture.wrapT = ClampToEdgeWrapping;
  writeMoisture(texture, null, fill);
  return texture;
}

/** Copies a field into the texture (same size); without one, fills it with `fill`. */
export function writeMoisture(texture: DataTexture, values: Float32Array | null, fill = 0): void {
  const bytes = texture.image.data as Uint8Array;
  const cells = bytes.length / 4;
  for (let c = 0; c < cells; c++) {
    const v = values ? (values[c] ?? 0) : fill;
    bytes[c * 4] = Math.round(Math.min(1, Math.max(0, v)) * 255);
    bytes[c * 4 + 3] = 255;
  }
  texture.needsUpdate = true;
}
