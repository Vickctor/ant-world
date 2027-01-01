import { describe, it } from 'vitest';
import { checkWholeGame, GAMES, GARDENS } from '../support/wholeGameCheck';

/** From fresh soil to the nuptial flight in realistic mode (M11-05); `pnpm balance game`. */
describe.skipIf(!GAMES)('a whole game', () => {
  for (const seed of GARDENS) {
    it(`comes to its flight (garden ${seed})`, () => checkWholeGame('realistic', seed), 1_800_000);
  }
});
