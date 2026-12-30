/**
 * The two codes a player signs in with (ADR-0168), both carrying the server's address, which the
 * game itself does not know: an invite opens a new vault, a device code opens an existing one.
 * `HVM.<address>.<invite>` and `HVE.<address>.<secret>`; the address in base64url.
 */
export interface CloudCode {
  readonly kind: 'invite' | 'device';
  readonly server: string;
  readonly value: string;
}

const MARKS = { invite: 'HVM', device: 'HVE' } as const;
const SECRET = /^[\w-]{43}$/;
const INVITE = /^[0-9A-Za-z-]{16,32}$/;

export function cloudCodeText({ kind, server, value }: CloudCode): string {
  return `${MARKS[kind]}.${toBase64Url(new TextEncoder().encode(server))}.${value}`;
}

/** Reads a code, on its own or at the end of a link; null if it is none. */
export function parseCloudCode(typed: string): CloudCode | null {
  const match = /(HVM|HVE)\.([\w-]+)\.([\w-]+)\s*$/.exec(typed.trim());
  if (!match) return null;
  const [, mark, address = '', value = ''] = match;
  const kind = mark === MARKS.device ? 'device' : 'invite';
  const server = serverOf(address);
  if (server === null || !(kind === 'device' ? SECRET : INVITE).test(value)) return null;
  return { kind, server, value };
}

/** The server's address without a closing slash; only a safe connection, or this machine. */
function serverOf(address: string): string | null {
  try {
    const url = new URL(new TextDecoder().decode(fromBase64Url(address)));
    const here = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
    if (url.protocol !== 'https:' && !(here && url.protocol === 'http:')) return null;
    if (url.username || url.password || url.search || url.hash) return null;
    return `${url.origin}${url.pathname}`.replace(/\/+$/, '');
  } catch {
    return null;
  }
}

export function toBase64Url(bytes: Uint8Array): string {
  const text = btoa(String.fromCharCode(...bytes));
  return text.replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

export function fromBase64Url(text: string): Uint8Array {
  const plain = atob(text.replaceAll('-', '+').replaceAll('_', '/'));
  return Uint8Array.from(plain, (char) => char.charCodeAt(0));
}
