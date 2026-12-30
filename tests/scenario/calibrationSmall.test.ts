import { describe, it } from 'vitest';
import { expectSameLabour, labourRatios, SMALL } from '../support/calibrationCase';

/**
 * The ten workers' calibration (ADR-0037), apart from the larger colonies': its twelve seeds take
 * six minutes on the CI's machine, so they run beside the other files (M8-21).
 */
describe('the time-away labour of a small colony against the walking ants', () => {
  const [workers, seeds] = SMALL;

  it(`brings in and carries out what they do: ${workers} workers, seed ${seeds.join(' + ')}`, () => {
    expectSameLabour(workers, labourRatios(workers, seeds));
  }, 600_000);
});
