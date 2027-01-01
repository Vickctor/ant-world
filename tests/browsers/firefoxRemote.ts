import { execFile } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';

const PORT = 9333;

interface Answer {
  readonly id?: number;
  readonly error?: string;
  readonly message?: string;
  readonly result?: unknown;
  readonly method?: string;
  readonly params?: { readonly level?: string; readonly text?: string };
}

/**
 * The installed Firefox, headless and with an empty profile, driven by its own WebDriver BiDi
 * socket (M11-04). Playwright starts the program itself, which then never finishes starting on
 * this macOS; opened by the system it does.
 */
export class FirefoxRemote {
  readonly #socket: WebSocket;
  readonly #waiting = new Map<number, (answer: Answer) => void>();
  /** The pages' errors, in the order they came. */
  readonly errors: string[] = [];
  #sent = 0;
  #context = '';

  private constructor(socket: WebSocket) {
    this.#socket = socket;
    socket.addEventListener('message', ({ data }) => this.#hear(JSON.parse(String(data))));
  }

  static async open(): Promise<FirefoxRemote> {
    const profile = mkdtempSync(join(tmpdir(), 'hangyavilag-firefox-'));
    const own = ['--headless', '--no-remote', '--profile', profile];
    await promisify(execFile)('open', [
      ...['-g', '-n', '-a', 'Firefox', '--args', ...own],
      ...['--remote-debugging-port', String(PORT), '--width', '1440', '--height', '900'],
    ]);
    const firefox = new FirefoxRemote(await connected());
    await firefox.#ask('session.new', { capabilities: {} });
    await firefox.#ask('session.subscribe', { events: ['log.entryAdded'] });
    const tree = (await firefox.#ask('browsingContext.getTree', {})) as {
      contexts: { context: string }[];
    };
    firefox.#context = tree.contexts[0]?.context ?? '';
    await firefox.#ask('browsingContext.setViewport', {
      ...{ context: firefox.#context, viewport: { width: 1440, height: 900 } },
    });
    return firefox;
  }

  async goto(url: string): Promise<void> {
    await this.#ask('browsingContext.navigate', { context: this.#context, url, wait: 'complete' });
  }

  /** Runs the body of an async function in the page; what it returns is text or a number. */
  async run(body: string): Promise<string | number> {
    const answer = (await this.#ask('script.evaluate', {
      ...{ expression: `(async () => {${body}})()`, awaitPromise: true },
      target: { context: this.#context },
    })) as { result?: { value?: string | number }; exceptionDetails?: { text: string } };
    if (answer.exceptionDetails) throw new Error(answer.exceptionDetails.text);
    return answer.result?.value ?? '';
  }

  async picture(): Promise<Buffer> {
    const shot = await this.#ask('browsingContext.captureScreenshot', { context: this.#context });
    return Buffer.from((shot as { data: string }).data, 'base64');
  }

  async close(): Promise<void> {
    await this.#ask('browser.close', {});
    this.#socket.close();
  }

  #ask(method: string, params: object): Promise<unknown> {
    const id = ++this.#sent;
    return new Promise((resolve, reject) => {
      this.#waiting.set(id, ({ error, message, result }) =>
        error ? reject(new Error(`${method}: ${error} ${message}`)) : resolve(result),
      );
      this.#socket.send(JSON.stringify({ id, method, params }));
    });
  }

  #hear(answer: Answer): void {
    if (answer.id !== undefined) {
      this.#waiting.get(answer.id)?.(answer);
      this.#waiting.delete(answer.id);
    } else if (answer.method === 'log.entryAdded' && answer.params?.level === 'error') {
      this.errors.push(answer.params.text ?? '');
    }
  }
}

/** The program's socket, once it has started. */
async function connected(): Promise<WebSocket> {
  for (let tries = 0; tries < 60; tries++) {
    const socket = new WebSocket(`ws://127.0.0.1:${PORT}/session`);
    const open = await new Promise<boolean>((resolve) => {
      socket.addEventListener('open', () => resolve(true));
      socket.addEventListener('error', () => resolve(false));
    });
    if (open) return socket;
    await new Promise((next) => setTimeout(next, 500));
  }
  throw new Error('Firefox did not start');
}
