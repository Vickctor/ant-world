import type { NoteQuiet } from '@application/presenters/DecisionNotePresenter';
import { FeastPresenter } from '@application/presenters/FeastPresenter';
import { StormPresenter } from '@application/presenters/StormPresenter';
import type { SimulationPort } from '@application/SimulationPort';
import { DIRECTIVES_BALANCE } from '@content/balance/directives';
import { HUD_BALANCE } from '@content/balance/hud';
import { STORY_BALANCE } from '@content/balance/story';

/** The great events' cards and news (M5-03). */
export interface StoryPresenters {
  readonly storm: StormPresenter;
  readonly feast: FeastPresenter;
}

export function storyPresenters(port: SimulationPort, quiet: NoteQuiet): StoryPresenters {
  const toldMs = HUD_BALANCE.departureNotice.showMs;
  const { squads, guards } = DIRECTIVES_BALANCE;
  const rules = {
    toldMs,
    asksMs: STORY_BALANCE.feast.asksMs,
    mostSquads: squads.most,
    mostPosts: guards.most,
    squadAnts: squads.startCount,
    nearMm: guards.radiusMm,
  };
  return {
    storm: new StormPresenter(port, toldMs, quiet),
    feast: new FeastPresenter(port, rules, quiet),
  };
}
