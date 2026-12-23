import { CHRONICLE_BALANCE } from '@content/balance/chronicle';
import type { DifficultyPolicy } from '@domain/difficulty/DifficultyPolicy';
import { ChronicleRecorder } from '@domain/journal/ChronicleRecorder';
import type { ChronicleScribe } from '@domain/journal/ChronicleScribe';

/** The chronicle's writer of events; a hunt loses nobody where nobody dies (M5-03b). */
export function chronicleRecorder(
  scribe: ChronicleScribe,
  { huntKills }: DifficultyPolicy,
): ChronicleRecorder {
  const { feastFoods, losses } = CHRONICLE_BALANCE;
  const hunt = huntKills ? losses.hunt : Number.POSITIVE_INFINITY;
  return new ChronicleRecorder(scribe, feastFoods, { ...losses, hunt });
}
