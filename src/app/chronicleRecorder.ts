import { CHRONICLE_BALANCE } from '@content/balance/chronicle';
import { STAMP_BOOK } from '@content/balance/stamps';
import type { DifficultyPolicy } from '@domain/difficulty/DifficultyPolicy';
import { ChronicleRecorder } from '@domain/journal/ChronicleRecorder';
import type { ChronicleScribe } from '@domain/journal/ChronicleScribe';
import type { StampGroup } from '@domain/progress/Stamp';

/** The chronicle's writer of events; a hunt loses nobody where nobody dies (M5-03b). */
export function chronicleRecorder(
  scribe: ChronicleScribe,
  { huntKills }: DifficultyPolicy,
): ChronicleRecorder {
  const { feastFoods, losses } = CHRONICLE_BALANCE;
  const hunt = huntKills ? losses.hunt : Number.POSITIVE_INFINITY;
  return new ChronicleRecorder(scribe, feastFoods, { ...losses, hunt });
}

/** The group of stamp `id`, for its chronicle line's filter. */
export function stampGroup(id: string): StampGroup {
  for (const stamp of STAMP_BOOK) if (stamp.id === id) return stamp.group;
  return 'brood';
}
