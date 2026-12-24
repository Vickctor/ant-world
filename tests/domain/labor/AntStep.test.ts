import * as steps from '@domain/labor/AntStep';
import { describe, expect, it } from 'vitest';

/** `dropDepot` for `STEP_DROP_DEPOT`. */
const nameOf = (constant: string) =>
  constant
    .replace('STEP_', '')
    .toLowerCase()
    .replace(/_(.)/g, (_, letter: string) => letter.toUpperCase());

describe('STEPS', () => {
  it('names every step the ants take, at its own number: the save writes these names', () => {
    const codes = Object.entries(steps).filter(([key]) => key.startsWith('STEP_'));
    expect(codes.length).toBe(steps.STEPS.length);
    for (const [key, code] of codes) expect(steps.STEPS[Number(code)]).toBe(nameOf(key));
  });
});
