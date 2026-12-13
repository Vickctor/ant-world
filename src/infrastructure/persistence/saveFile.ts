/**
 * The save as one file (export, import, golden saves): a gzip-compressed container that keeps
 * typed arrays as raw bytes instead of base64 text (ADR-0018).
 *
 * Uncompressed layout, little-endian:
 *   "HVSV" (4 bytes) · header length (uint32) · header (UTF-8 JSON) · padding to 8 bytes ·
 *   the typed arrays, each starting at a multiple of 8 bytes from the start of the blob area.
 * The header is `{ blobs: [[offset, byteLength], …], data }`; in `data` each typed array is
 * replaced by `{ "$typed": "<constructor>", "blob": <index> }`.
 */

const MAGIC = [0x48, 0x56, 0x53, 0x56] as const; // "HVSV"
const ALIGN = 8;

const TYPED_ARRAYS = {
  Int8Array,
  Uint8Array,
  Int16Array,
  Uint16Array,
  Int32Array,
  Uint32Array,
  Float32Array,
  Float64Array,
} as const;

type TypedArrayName = keyof typeof TYPED_ARRAYS;
type TypedArray = InstanceType<(typeof TYPED_ARRAYS)[TypedArrayName]>;

/** Why a file could not be read: not a save at all, or a damaged one. */
export class SaveFileError extends Error {
  readonly problem: 'not-a-save' | 'corrupt';

  constructor(problem: 'not-a-save' | 'corrupt', message: string) {
    super(message);
    this.name = 'SaveFileError';
    this.problem = problem;
  }
}

export async function encodeSaveFile(data: unknown): Promise<Uint8Array> {
  return gzip(pack(data));
}

export async function decodeSaveFile(file: Uint8Array): Promise<unknown> {
  let bytes: Uint8Array;
  try {
    bytes = await gunzip(file);
  } catch {
    throw new SaveFileError('not-a-save', 'The file is not gzip-compressed');
  }
  return unpack(bytes);
}

/** The uncompressed container. */
export function pack(data: unknown): Uint8Array {
  const arrays: TypedArray[] = [];
  const blobs: [number, number][] = [];
  let blobBytes = 0;
  const dataJson = JSON.stringify(data, (_key, value: unknown) => {
    if (!isTypedArray(value)) {
      return value;
    }
    blobs.push([blobBytes, value.byteLength]);
    arrays.push(value);
    blobBytes = alignUp(blobBytes + value.byteLength);
    return { $typed: value.constructor.name, blob: blobs.length - 1 };
  });
  const header = new TextEncoder().encode(`{"blobs":${JSON.stringify(blobs)},"data":${dataJson}}`);
  const blobStart = alignUp(8 + header.byteLength);
  const out = new Uint8Array(blobStart + blobBytes);
  out.set(MAGIC, 0);
  new DataView(out.buffer).setUint32(4, header.byteLength, true);
  out.set(header, 8);
  arrays.forEach((array, i) => {
    const offset = blobs[i]?.[0] ?? 0;
    out.set(new Uint8Array(array.buffer, array.byteOffset, array.byteLength), blobStart + offset);
  });
  return out;
}

export function unpack(bytes: Uint8Array): unknown {
  if (bytes.length < 8 || MAGIC.some((byte, i) => bytes[i] !== byte)) {
    throw new SaveFileError('not-a-save', 'The file does not start with the save marker');
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const headerLength = view.getUint32(4, true);
  if (8 + headerLength > bytes.length) {
    throw new SaveFileError('corrupt', 'The header runs past the end of the file');
  }
  let header: { blobs: unknown; data: unknown };
  try {
    header = JSON.parse(
      new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(8, 8 + headerLength)),
    );
  } catch {
    throw new SaveFileError('corrupt', 'The header is not valid JSON');
  }
  const blobStart = alignUp(8 + headerLength);
  const blobs = Array.isArray(header.blobs) ? (header.blobs as unknown[]) : [];
  return revive(header.data, (name, index) => {
    const blob = blobs[index];
    const ctor = TYPED_ARRAYS[name as TypedArrayName];
    if (!ctor || !Array.isArray(blob)) {
      throw new SaveFileError('corrupt', `Unknown typed array ${name} #${index}`);
    }
    const [offset, length] = blob as [number, number];
    const start = blobStart + offset;
    if (!Number.isInteger(offset) || !Number.isInteger(length) || start + length > bytes.length) {
      throw new SaveFileError('corrupt', `Typed array #${index} runs past the end of the file`);
    }
    if (length % ctor.BYTES_PER_ELEMENT !== 0) {
      throw new SaveFileError('corrupt', `Typed array #${index} has a partial element`);
    }
    // A copy, so the array owns an aligned buffer of its own.
    return new ctor(bytes.slice(start, start + length).buffer);
  });
}

function revive(value: unknown, blob: (name: string, index: number) => TypedArray): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => revive(item, blob));
  }
  if (typeof value !== 'object' || value === null) {
    return value;
  }
  const record = value as Record<string, unknown>;
  if (typeof record.$typed === 'string' && typeof record.blob === 'number') {
    return blob(record.$typed, record.blob);
  }
  const result: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(record)) {
    result[key] = revive(item, blob);
  }
  return result;
}

function isTypedArray(value: unknown): value is TypedArray {
  return (
    ArrayBuffer.isView(value) &&
    !(value instanceof DataView) &&
    value.constructor.name in TYPED_ARRAYS
  );
}

function alignUp(value: number): number {
  return Math.ceil(value / ALIGN) * ALIGN;
}

async function gzip(bytes: Uint8Array): Promise<Uint8Array> {
  return transform(bytes, new CompressionStream('gzip'));
}

async function gunzip(bytes: Uint8Array): Promise<Uint8Array> {
  return transform(bytes, new DecompressionStream('gzip'));
}

async function transform(
  bytes: Uint8Array,
  stream: CompressionStream | DecompressionStream,
): Promise<Uint8Array> {
  const source = new Blob([bytes.slice().buffer]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(source).arrayBuffer());
}
