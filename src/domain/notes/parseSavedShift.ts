import { finite, oneOf, record, SaveFormatError } from '../sim/saveFields';
import { NOTE_OPTIONS } from './NoteOption';
import type { SavedShift } from './TemporaryDirectives';

/** The save's running shift (schema 16, M2-06b), or null. */
export function parseShift(raw: unknown): SavedShift | null {
  if (raw === null) return null;
  const shift = record(raw, 'directives.shift');
  const sinceMs = finite(shift.sinceMs, 'directives.shift.sinceMs');
  const untilMs = finite(shift.untilMs, 'directives.shift.untilMs');
  if (!(untilMs > sinceMs)) throw new SaveFormatError('directives.shift.untilMs', 'must be later');
  return { option: oneOf(shift.option, NOTE_OPTIONS, 'directives.shift.option'), sinceMs, untilMs };
}
