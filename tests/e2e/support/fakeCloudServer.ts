import type { BrowserContext, Route } from '@playwright/test';

/** An address no request ever reaches: every device's requests are answered here. */
const ADDRESS = 'https://saves.example';
export const INVITE = `#HVM.${Buffer.from(ADDRESS).toString('base64url')}.ABCD-EFGH-JKMN-PQRS`;

interface Head {
  readonly revision: number;
  readonly savedAt: number;
  readonly device: string;
}

/** The cloud for the tests: one player's vault in memory, shared by the devices it serves. */
export class FakeCloudServer {
  readonly saves: Buffer[] = [];
  #head: Head | null = null;
  #playing: string | null = null;
  #open = false;

  async serve(device: BrowserContext): Promise<void> {
    await device.route(`${ADDRESS}/**`, (route) => this.#answer(route));
  }

  async #answer(route: Route): Promise<void> {
    const request = route.request();
    const headers = request.headers();
    const device = headers['x-device'] ?? '';
    const what = `${request.method()} ${new URL(request.url()).pathname}`;
    if (what === 'POST /v1/vault') this.#open = true;
    if (what === 'DELETE /v1/vault') this.#open = false;
    else if (!this.#open) return this.#json(route, { error: 'no-such-vault' }, 401);
    if (what.startsWith('GET /v1/saves/')) {
      const body = this.saves[Number(what.split('/').at(-1)) - 1] ?? Buffer.alloc(0);
      return route.fulfill({ body, headers: { 'access-control-allow-origin': '*' } });
    }
    if (what === 'DELETE /v1/lease' && this.#playing === device) this.#playing = null;
    if (what === 'PUT /v1/saves' || what === 'POST /v1/lease') {
      const take = what === 'POST /v1/lease' && request.postDataJSON().take === true;
      if (this.#playing !== null && this.#playing !== device && !take) {
        return this.#json(route, { error: 'playing-elsewhere' }, 423);
      }
      this.#playing = device;
    }
    if (what === 'PUT /v1/saves') {
      if (Number(headers['x-base-revision']) !== this.saves.length) {
        return this.#json(route, { error: 'newer-save' }, 409);
      }
      this.saves.push(request.postDataBuffer() ?? Buffer.alloc(0));
      const savedAt = Number(headers['x-saved-at']);
      this.#head = { revision: this.saves.length, savedAt, device };
    }
    const playingElsewhere = this.#playing !== null && this.#playing !== device;
    return this.#json(route, { head: this.#head, playingElsewhere, now: Date.now() });
  }

  #json(route: Route, data: unknown, status = 200): Promise<void> {
    const headers = { 'access-control-allow-origin': '*' };
    return route.fulfill({ status, headers, json: data });
  }
}
