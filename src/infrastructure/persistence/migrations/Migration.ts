/**
 * Turns the game data of one schema version into the next. It works on raw data (`unknown`),
 * because the old shape has no type any more; `parseSaveGame` checks the end result.
 */
export interface Migration {
  readonly from: number;
  readonly to: number;
  migrate(raw: unknown): unknown;
}
