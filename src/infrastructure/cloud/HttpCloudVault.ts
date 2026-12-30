import {
  CloudError,
  type CloudHead,
  type CloudKeys,
  type CloudProblem,
  type CloudSave,
  type CloudState,
  type CloudVault,
  type UploadOptions,
} from '@application/ports/CloudVault';
import type { WallClock } from '@application/ports/WallClock';
import { SaveSealer } from './SaveSealer';

/** Asking takes a moment; a save may take longer on a slow line. */
const ASK_TIMEOUT_MS = 8_000;
const SAVE_TIMEOUT_MS = 40_000;

const PROBLEMS: Readonly<Record<string, CloudProblem>> = {
  'bad-invite': 'bad-invite',
  'no-such-vault': 'signed-out',
  'no-token': 'signed-out',
  'newer-save': 'newer-save',
  'playing-elsewhere': 'playing-elsewhere',
  'too-often': 'too-often',
};

interface Call {
  readonly body?: BodyInit;
  readonly headers?: Record<string, string>;
  readonly timeoutMs?: number;
  readonly keepalive?: boolean;
}

/** The player's vault over HTTP. Everything is sealed before it goes and opened after it came. */
export class HttpCloudVault implements CloudVault {
  readonly #keys: CloudKeys;
  readonly #sealer: SaveSealer;
  readonly #clock: WallClock;
  /** The server's clock less this machine's, so that devices agree on what is later. */
  #aheadMs: number | null = null;
  /** Known once derived, so that the last word of a closing page needs no waiting. */
  #token: string | null = null;

  constructor(keys: CloudKeys, clock: WallClock) {
    this.#keys = keys;
    this.#sealer = new SaveSealer(keys.secret);
    this.#clock = clock;
  }

  async open(invite: string): Promise<CloudState> {
    return this.#state(await this.#json('POST', '/v1/vault', { body: JSON.stringify({ invite }) }));
  }

  async state(): Promise<CloudState> {
    return this.#state(await this.#json('GET', '/v1/vault'));
  }

  async download(revision: number): Promise<CloudSave> {
    const answer = await this.#call('GET', `/v1/saves/${revision}`, { timeoutMs: SAVE_TIMEOUT_MS });
    return this.#sealer.open(new Uint8Array(await body(answer.arrayBuffer())));
  }

  async upload(save: CloudSave, options: UploadOptions): Promise<CloudHead> {
    if (this.#aheadMs === null) await this.state();
    const answer = await this.#json('PUT', '/v1/saves', {
      body: await this.#sealer.seal(save),
      headers: {
        'Content-Type': 'application/octet-stream',
        'X-Base-Revision': String(options.baseRevision),
        'X-Saved-At': String(Math.max(0, Math.round(options.savedAt + (this.#aheadMs ?? 0)))),
        ...(options.keepBase && { 'X-Pin-Base': '1' }),
      },
      timeoutMs: SAVE_TIMEOUT_MS,
    });
    const { head } = this.#state(answer);
    if (!head) throw new CloudError('server');
    return head;
  }

  async lease(take: boolean): Promise<CloudState> {
    return this.#state(await this.#json('POST', '/v1/lease', { body: JSON.stringify({ take }) }));
  }

  async release(): Promise<void> {
    await this.#call('DELETE', '/v1/lease', { keepalive: true });
  }

  async destroy(): Promise<void> {
    await this.#call('DELETE', '/v1/vault');
  }

  async #json(method: string, path: string, call?: Call): Promise<Record<string, unknown>> {
    const answer = await this.#call(method, path, call);
    const data = await body(answer.json() as Promise<unknown>);
    if (typeof data !== 'object' || data === null) throw new CloudError('server');
    const { now } = data as { now?: unknown };
    if (typeof now === 'number') this.#aheadMs = now - this.#clock.nowEpochMs();
    return data as Record<string, unknown>;
  }

  async #call(method: string, path: string, call: Call = {}): Promise<Response> {
    this.#token ??= await this.#sealer.token();
    let answer: Response;
    try {
      answer = await fetch(`${this.#keys.server}${path}`, {
        method,
        body: call.body ?? null,
        headers: {
          Authorization: `Bearer ${this.#token}`,
          'X-Device': this.#keys.device,
          ...call.headers,
        },
        cache: 'no-store',
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        keepalive: call.keepalive ?? false,
        signal: AbortSignal.timeout(call.timeoutMs ?? ASK_TIMEOUT_MS),
      });
    } catch (error) {
      throw new CloudError('offline', error);
    }
    if (answer.ok) return answer;
    const told = (await answer.json().catch(() => null)) as { error?: unknown } | null;
    throw new CloudError(PROBLEMS[String(told?.error)] ?? 'server');
  }

  #state(data: Record<string, unknown>): CloudState {
    const head = data.head as Partial<Record<keyof CloudHead, unknown>> | null | undefined;
    const playingElsewhere = data.playingElsewhere === true;
    if (!head) return { head: null, playingElsewhere };
    const { revision, savedAt, device } = head;
    if (typeof revision !== 'number' || typeof savedAt !== 'number') throw new CloudError('server');
    return {
      head: { revision, savedAt: savedAt - (this.#aheadMs ?? 0), device: String(device) },
      playingElsewhere,
    };
  }
}

/** The rest of an answer; a line that breaks in the middle of it is no answer. */
async function body<T>(rest: Promise<T>): Promise<T> {
  try {
    return await rest;
  } catch (error) {
    throw new CloudError('offline', error);
  }
}
