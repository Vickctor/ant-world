import { NOTES_BALANCE } from '@content/balance/notes';
import { WEATHER_BALANCE } from '@content/balance/weather';
import { NoteOccasions } from '@domain/notes/NoteOccasions';
import type { RestoredWorld } from './restoreWorld';

/** When a decision note's occasion holds, as the model sees it (M2-06b). */
export function noteOccasions(world: RestoredWorld): NoteOccasions {
  return new NoteOccasions(
    {
      rainWithinHours: NOTES_BALANCE.rain.withinHours,
      proteinRecoverAt: NOTES_BALANCE.protein.recoverAt,
      wasteRecoverAt: NOTES_BALANCE.waste.recoverAt,
      shelter: WEATHER_BALANCE.shelter,
      weatherSlotMs: WEATHER_BALANCE.slotMs,
    },
    world.chain,
    world.needs,
  );
}
