import { StateHasher } from '@domain/core/StateHasher';
import { Chronicle, NO_CHRONICLE } from '@domain/journal/Chronicle';
import { JOURNAL_COMMAND_HANDLERS } from '@domain/journal/journalCommandHandlers';
import { parseChronicle } from '@domain/journal/parseSavedChronicle';
import { SaveFormatError } from '@domain/sim/saveFields';
import { describe, expect, it } from 'vitest';
import { absence } from '../../support/absenceFixtures';
import { createState } from '../../support/testSimulation';

const hash = (chronicle: Chronicle) => new StateHasher().add(chronicle).digest();

describe('Chronicle', () => {
  it('keeps the latest summary until the next one, and knows when it was read', () => {
    const chronicle = new Chronicle();
    expect(chronicle.lastAbsence).toBeNull();
    expect(chronicle.seeAbsence()).toBe(false);
    const first = absence();
    chronicle.recordAbsence(first);
    expect(chronicle.lastAbsence).toBe(first);
    expect(chronicle.seeAbsence()).toBe(true);
    expect(chronicle.lastAbsence).toEqual({ ...first, seen: true });
    expect(chronicle.seeAbsence()).toBe(false);
    const next = absence({ fromWall: 1_800_100_000_000, toWall: 1_800_200_000_000 });
    chronicle.recordAbsence(next);
    expect(chronicle.lastAbsence).toBe(next);
  });

  it('is part of the state, and comes back the same from the save', () => {
    const chronicle = new Chronicle();
    const empty = hash(chronicle);
    chronicle.recordAbsence(absence());
    expect(hash(chronicle)).not.toBe(empty);
    const saved = JSON.parse(JSON.stringify(chronicle.data()));
    const back = new Chronicle(parseChronicle(saved));
    expect(back.data()).toEqual(chronicle.data());
    expect(hash(back)).toBe(hash(chronicle));
    back.seeAbsence();
    expect(hash(back)).not.toBe(hash(chronicle));
    expect(parseChronicle(JSON.parse(JSON.stringify(NO_CHRONICLE)))).toEqual(NO_CHRONICLE);
  });

  it('refuses a summary that does not fit the schema', () => {
    const bad = (changes: object) => ({ lastAbsence: { ...absence(), ...changes } });
    expect(() => parseChronicle(bad({ queen: 'tired' }))).toThrow(SaveFormatError);
    expect(() => parseChronicle(bad({ hatched: -1 }))).toThrow(SaveFormatError);
    expect(() => parseChronicle(bad({ familiar: [0] }))).toThrow(SaveFormatError);
    expect(() => parseChronicle(bad({ seen: 'yes' }))).toThrow(SaveFormatError);
    expect(() => parseChronicle(bad({ weatherHours: { clear: 1 } }))).toThrow(SaveFormatError);
    const before = { ...absence().before, eggs: 1.5 };
    expect(() => parseChronicle(bad({ before }))).toThrow(SaveFormatError);
    expect(() => parseChronicle(null)).toThrow(SaveFormatError);
  });

  it('marks the summary read with a command, and refuses one with nothing new to read', () => {
    const { SeeAbsence } = JOURNAL_COMMAND_HANDLERS;
    const state = createState(1, 'established');
    const command = { type: 'SeeAbsence' } as const;
    expect(SeeAbsence.validate(state, command)).toBe('no-change');
    state.chronicle.recordAbsence(absence());
    expect(SeeAbsence.validate(state, command)).toBeNull();
    SeeAbsence.apply(state, command, { emit: () => {} });
    expect(state.chronicle.lastAbsence?.seen).toBe(true);
    expect(SeeAbsence.validate(state, command)).toBe('no-change');
  });

  it('refuses a story that does not fit the schema', () => {
    const line = {
      kind: 'rain',
      category: 'garden',
      worldMs: 60_000,
      day: 1,
      antId: null,
      name: null,
      param: null,
      count: null,
    };
    const story = (changes: object) => ({ ...structuredClone(NO_CHRONICLE), ...changes });
    expect(parseChronicle(story({ entries: [line] })).entries).toEqual([line]);
    const bad = (changes: object) => () => parseChronicle(story(changes));
    expect(bad({ entries: [{ ...line, kind: 'party' }] })).toThrow(SaveFormatError);
    expect(bad({ entries: [{ ...line, category: 'fun' }] })).toThrow(SaveFormatError);
    expect(bad({ entries: [{ ...line, antId: -1 }] })).toThrow(SaveFormatError);
    expect(bad({ entries: [{ ...line, name: 'x'.repeat(201) }] })).toThrow(SaveFormatError);
    expect(bad({ entries: [line, { ...line, worldMs: 0 }] })).toThrow(SaveFormatError);
    expect(bad({ hidden: [{ day: 1, count: 0 }] })).toThrow(SaveFormatError);
    expect(bad({ series: [{ day: 1 }] })).toThrow(SaveFormatError);
    expect(bad({ watch: { ...NO_CHRONICLE.watch, hunger: 'no' } })).toThrow(SaveFormatError);
    expect(bad({ entries: undefined })).toThrow(SaveFormatError);
  });
});
