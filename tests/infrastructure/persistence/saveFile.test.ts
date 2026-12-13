import { checksumOf } from '@infrastructure/persistence/saveChecksum';
import {
  decodeSaveFile,
  encodeSaveFile,
  pack,
  SaveFileError,
  unpack,
} from '@infrastructure/persistence/saveFile';
import { describe, expect, it } from 'vitest';

const DATA = {
  name: 'Bolyhos',
  nested: { list: [1, 2.5, null, true, 'x'], empty: {} },
  bytes: Uint8Array.from([1, 2, 3]),
  floats: Float32Array.from([0.5, -1.25, 3]),
  ints: Int16Array.from([-2, 7]),
  doubles: Float64Array.from([Math.PI]),
};

describe('checksumOf', () => {
  it('ignores key order, but not values or typed array contents', () => {
    const base = checksumOf(DATA).checksum;
    const reordered = Object.fromEntries(Object.entries(DATA).reverse());
    expect(checksumOf(reordered).checksum).toBe(base);
    expect(checksumOf({ ...DATA, name: 'Bolyhos2' }).checksum).not.toBe(base);
    expect(checksumOf({ ...DATA, bytes: Uint8Array.from([1, 2, 4]) }).checksum).not.toBe(base);
    expect(checksumOf({ ...DATA, bytes: Int8Array.from([1, 2, 3]) }).checksum).not.toBe(base);
  });

  it('tells apart values that print alike', () => {
    expect(checksumOf([1]).checksum).not.toBe(checksumOf(['1']).checksum);
    expect(checksumOf({ a: null }).checksum).not.toBe(checksumOf({}).checksum);
    expect(checksumOf({ a: undefined }).checksum).toBe(checksumOf({}).checksum);
  });

  it('counts the stored size, typed arrays raw', () => {
    expect(checksumOf(new Uint8Array(1_000)).bytes).toBe(1_000);
    expect(checksumOf({ n: 1 }).bytes).toBe(9);
  });

  it('refuses data that is not plain', () => {
    expect(() => checksumOf({ when: new Date(0) })).toThrow(TypeError);
    expect(() => checksumOf({ map: new Map() })).toThrow(/map/);
  });
});

describe('save file', () => {
  it('keeps typed arrays as raw bytes, aligned, and gives everything back', () => {
    const packed = pack(DATA);
    const back = unpack(packed) as typeof DATA;
    expect(back).toEqual(DATA);
    expect(back.floats).toBeInstanceOf(Float32Array);
    expect(back.doubles.byteOffset % 8).toBe(0);
    expect(checksumOf(back).checksum).toBe(checksumOf(DATA).checksum);
  });

  it('round-trips through gzip', async () => {
    const big = { cells: new Uint8Array(90_000).fill(2) };
    const file = await encodeSaveFile(big);
    expect(file.byteLength).toBeLessThan(2_000);
    expect(await decodeSaveFile(file)).toEqual(big);
  });

  it('says what is wrong with a bad file', async () => {
    await expect(decodeSaveFile(Uint8Array.from([1, 2, 3]))).rejects.toMatchObject({
      problem: 'not-a-save',
    });
    expect(() => unpack(new TextEncoder().encode('{"not":"a save"}'))).toThrow(SaveFileError);
    const packed = pack(DATA);
    expect(() => unpack(packed.subarray(0, packed.length - 8))).toThrow(/past the end/);
    const garbled = packed.slice();
    garbled[10] = 0x7b; // inside the header
    expect(() => unpack(garbled)).toThrow(SaveFileError);
  });
});
