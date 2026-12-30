import { fromBase64Url, toBase64Url } from '@application/cloud/cloudCode';
import { CloudError, type CloudSave } from '@application/ports/CloudVault';
import {
  DEFAULT_PROFILE,
  type PlayerProfile,
  PROFILE_NAME_MAX_LENGTH,
  PROFILE_PICTURES,
} from '@application/ports/ProfileStore';

const VERSION = 1;
const IV_BYTES = 12;
const HEAD_BYTES = 1 + IV_BYTES;

interface Keys {
  readonly token: string;
  readonly box: CryptoKey;
}

/**
 * Seals a save so that only the player's own devices can open it (ADR-0168). From the secret come
 * two unrelated keys: the token the server knows the player by, and the AES-GCM key it never sees.
 * Sealed: a version byte, the nonce, then the encrypted length of the header, the header (who
 * plays, as JSON) and the save file. What was changed on the way does not open.
 */
export class SaveSealer {
  readonly #keys: Promise<Keys>;

  constructor(secret: string) {
    this.#keys = deriveKeys(fromBase64Url(secret));
    this.#keys.catch(() => undefined); // told to whoever asks for them
  }

  async token(): Promise<string> {
    return (await this.#keys).token;
  }

  async seal({ file, profile }: CloudSave): Promise<Uint8Array<ArrayBuffer>> {
    const header = new TextEncoder().encode(JSON.stringify({ profile }));
    const plain = new Uint8Array(4 + header.length + file.length);
    new DataView(plain.buffer).setUint32(0, header.length, true);
    plain.set(header, 4);
    plain.set(file, 4 + header.length);
    const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
    const { box } = await this.#keys;
    const sealed = await crypto.subtle.encrypt(cipher(iv), box, plain);
    const out = new Uint8Array(HEAD_BYTES + sealed.byteLength);
    out[0] = VERSION;
    out.set(iv, 1);
    out.set(new Uint8Array(sealed), HEAD_BYTES);
    return out;
  }

  async open(sealed: Uint8Array): Promise<CloudSave> {
    try {
      if (sealed[0] !== VERSION) throw new Error(`Unknown seal ${sealed[0]}`);
      const iv = sealed.slice(1, HEAD_BYTES);
      const { box } = await this.#keys;
      const body = sealed.slice(HEAD_BYTES);
      const plain = new Uint8Array(await crypto.subtle.decrypt(cipher(iv), box, body));
      const headerEnd = 4 + new DataView(plain.buffer).getUint32(0, true);
      const header: unknown = JSON.parse(new TextDecoder().decode(plain.subarray(4, headerEnd)));
      return { file: plain.slice(headerEnd), profile: profileOf(header) };
    } catch (error) {
      throw new CloudError('unreadable', error);
    }
  }
}

function cipher(iv: Uint8Array<ArrayBuffer>): AesGcmParams {
  return { name: 'AES-GCM', iv, additionalData: new TextEncoder().encode('hangyavilag-save') };
}

async function deriveKeys(secret: Uint8Array): Promise<Keys> {
  const root = await crypto.subtle.importKey('raw', secret.slice(), 'HKDF', false, [
    'deriveBits',
    'deriveKey',
  ]);
  const use = (info: string): HkdfParams => ({
    name: 'HKDF',
    hash: 'SHA-256',
    salt: new Uint8Array(32),
    info: new TextEncoder().encode(`hangyavilag/${info}/1`),
  });
  const token = await crypto.subtle.deriveBits(use('token'), root, 256);
  const box = await crypto.subtle.deriveKey(
    use('save'),
    root,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
  return { token: toBase64Url(new Uint8Array(token)), box };
}

function profileOf(header: unknown): PlayerProfile {
  const raw = (header as { profile?: Partial<Record<keyof PlayerProfile, unknown>> } | null)
    ?.profile;
  return {
    name: typeof raw?.name === 'string' ? raw.name.slice(0, PROFILE_NAME_MAX_LENGTH) : '',
    picture: PROFILE_PICTURES.find((id) => id === raw?.picture) ?? DEFAULT_PROFILE.picture,
  };
}
