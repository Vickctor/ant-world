import { StateHasher } from '@domain/core/StateHasher';

export interface ChecksumResult {
  /** 32-bit fingerprint of the data. */
  readonly checksum: number;
  /** About how many bytes the data takes when stored: typed arrays raw, numbers as 8 bytes. */
  readonly bytes: number;
}

/** A tag per kind of value, so `[1]` and `"1"` hash differently. */
const TAG = { null: 0, bool: 1, number: 2, string: 3, array: 4, typed: 5, object: 6 } as const;

/**
 * Checksum of save data: plain objects, arrays, numbers, strings, booleans, null and typed
 * arrays. Object keys are taken in sorted order and keys holding `undefined` are skipped, so
 * the result does not depend on key order or on a JSON round trip. Typed arrays are hashed
 * by their bytes, four at a time.
 */
export function checksumOf(value: unknown): ChecksumResult {
  const walker = new ChecksumWalker();
  walker.add(value, '');
  return { checksum: walker.hasher.digest(), bytes: walker.bytes };
}

class ChecksumWalker {
  readonly hasher = new StateHasher();
  bytes = 0;

  add(value: unknown, path: string): void {
    const hasher = this.hasher;
    if (value === null) {
      hasher.uint32(TAG.null);
      this.bytes += 4;
    } else if (typeof value === 'boolean') {
      hasher.uint32(TAG.bool).bool(value);
      this.bytes += 4;
    } else if (typeof value === 'number') {
      hasher.uint32(TAG.number).float64(value);
      this.bytes += 8;
    } else if (typeof value === 'string') {
      hasher.uint32(TAG.string).string(value);
      this.bytes += value.length;
    } else if (Array.isArray(value)) {
      hasher.uint32(TAG.array).uint32(value.length);
      for (let i = 0; i < value.length; i++) {
        this.add(value[i], `${path}[${i}]`);
      }
    } else if (ArrayBuffer.isView(value) && !(value instanceof DataView)) {
      this.#addBytes(value);
    } else if (typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
      const entries = Object.entries(value as Record<string, unknown>)
        .filter(([, item]) => item !== undefined)
        .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
      hasher.uint32(TAG.object).uint32(entries.length);
      for (const [key, item] of entries) {
        hasher.string(key);
        this.bytes += key.length;
        this.add(item, `${path}.${key}`);
      }
    } else {
      throw new TypeError(`Save data at '${path || '.'}' is not plain data`);
    }
  }

  #addBytes(view: ArrayBufferView): void {
    const bytes = new Uint8Array(view.buffer, view.byteOffset, view.byteLength);
    const hasher = this.hasher;
    hasher.uint32(TAG.typed).string(view.constructor.name).uint32(bytes.length);
    const whole = bytes.length - (bytes.length % 4);
    for (let i = 0; i < whole; i += 4) {
      hasher.uint32(
        (bytes[i] ?? 0) |
          ((bytes[i + 1] ?? 0) << 8) |
          ((bytes[i + 2] ?? 0) << 16) |
          ((bytes[i + 3] ?? 0) << 24),
      );
    }
    for (let i = whole; i < bytes.length; i++) {
      hasher.uint32(bytes[i] ?? 0);
    }
    this.bytes += bytes.length;
  }
}
