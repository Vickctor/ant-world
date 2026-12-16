import type { SurfaceRaise } from '@domain/world/SurfaceRaise';
import type { MoundInfo } from '../moundInfo';

/**
 * The `Mound` query's answers (M3-01b): copies of the raised ground and the latest pellets,
 * made again only when the mound changed, so the view rebuilds its ground only then.
 */
export class MoundAnswers {
  readonly #raise: SurfaceRaise;
  #info: MoundInfo | null = null;

  constructor(raise: SurfaceRaise) {
    this.#raise = raise;
  }

  info(): MoundInfo {
    const raise = this.#raise;
    const info = this.#info;
    if (info && info.version === raise.version) return info;
    this.#info = {
      version: raise.version,
      side: raise.side,
      heights: raise.heights.slice(),
      recent: raise.recent.slice(),
      recentCount: raise.recentCount,
    };
    return this.#info;
  }
}
