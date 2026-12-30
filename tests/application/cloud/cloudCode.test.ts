import {
  type CloudCode,
  cloudCodeText,
  fromBase64Url,
  parseCloudCode,
  toBase64Url,
} from '@application/cloud/cloudCode';
import { describe, expect, it } from 'vitest';

const INVITE: CloudCode = {
  kind: 'invite',
  server: 'https://saves.example/ants',
  value: 'ABCD-EFGH-JKMN-PQRS',
};
const DEVICE: CloudCode = {
  kind: 'device',
  server: 'https://saves.example',
  value: 'x_-'.repeat(15).slice(0, 43),
};
const at = (server: string) => cloudCodeText({ ...INVITE, server });

describe('cloudCode', () => {
  it('reads back what it wrote, alone or at the end of a link', () => {
    for (const code of [INVITE, DEVICE]) {
      const text = cloudCodeText(code);
      expect(parseCloudCode(text)).toEqual(code);
      expect(parseCloudCode(`  https://game.example/ants/#${text}\n`)).toEqual(code);
    }
  });

  it('takes no other text', () => {
    const cut = cloudCodeText(DEVICE).slice(0, -1);
    for (const text of ['', 'hello', 'HVE.x.y', cut]) expect(parseCloudCode(text)).toBeNull();
  });

  it('takes only a safe address, or this machine', () => {
    expect(parseCloudCode(at('http://saves.example'))).toBeNull();
    expect(parseCloudCode(at('https://me:secret@saves.example'))).toBeNull();
    expect(parseCloudCode(at('https://saves.example/?q=1'))).toBeNull();
    expect(parseCloudCode(at('javascript:alert(1)'))).toBeNull();
    expect(parseCloudCode(at('http://localhost:8080/'))?.server).toBe('http://localhost:8080');
  });

  it('writes bytes without the characters an address would change', () => {
    const bytes = Uint8Array.from({ length: 256 }, (_, i) => i);
    expect(toBase64Url(bytes)).toMatch(/^[\w-]+$/);
    expect(fromBase64Url(toBase64Url(bytes))).toEqual(bytes);
  });
});
