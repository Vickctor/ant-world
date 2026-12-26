import type { Machine, MachineInfo } from '@application/ports/Machine';

const KEPT_ERRORS = 5;
const ERROR_CHARS = 200;

/** The browser's window, as far as the report needs it; tests pass a small one. */
export type MachineWindow = Pick<
  Window,
  'addEventListener' | 'innerWidth' | 'innerHeight' | 'devicePixelRatio'
> & {
  readonly navigator: Pick<Navigator, 'userAgent' | 'hardwareConcurrency'> & {
    /** Chromium only. */
    readonly deviceMemory?: number;
  };
};

/** The machine as the browser shows it, and the errors since the page opened (ADR-0156). */
export class BrowserMachine implements Machine {
  readonly #window: MachineWindow;
  readonly #errors: string[] = [];
  /** Set once the graphics were asked (`GraphicsProbe`). */
  graphics: string | null = null;
  software = false;

  constructor(source: MachineWindow) {
    this.#window = source;
    source.addEventListener('error', (event) => this.#keep(event.message));
    source.addEventListener('unhandledrejection', (event) => this.#keep(String(event.reason)));
  }

  read(): MachineInfo {
    const { navigator, innerWidth, innerHeight, devicePixelRatio } = this.#window;
    return {
      browser: navigator.userAgent,
      graphics: this.graphics,
      software: this.software,
      cores: navigator.hardwareConcurrency || null,
      memoryGb: navigator.deviceMemory ?? null,
      widthPx: innerWidth,
      heightPx: innerHeight,
      pixelRatio: devicePixelRatio,
      errors: [...this.#errors],
    };
  }

  #keep(message: string): void {
    this.#errors.push(message.slice(0, ERROR_CHARS));
    if (this.#errors.length > KEPT_ERRORS) this.#errors.shift();
  }
}
