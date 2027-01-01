import type { SettingsController } from '@application/controllers/SettingsController';
import { BeastPresenter } from '@application/presenters/BeastPresenter';
import { CaptionPresenter } from '@application/presenters/CaptionPresenter';
import type { NoteQuiet } from '@application/presenters/DecisionNotePresenter';
import { FeastPresenter } from '@application/presenters/FeastPresenter';
import { FlightPresenter } from '@application/presenters/FlightPresenter';
import { GroundsPresenter } from '@application/presenters/GroundsPresenter';
import { GrowthPresenter } from '@application/presenters/GrowthPresenter';
import { ReturnPresenter } from '@application/presenters/ReturnPresenter';
import { SightingsPresenter } from '@application/presenters/SightingsPresenter';
import { StormPresenter } from '@application/presenters/StormPresenter';
import { WebPresenter } from '@application/presenters/WebPresenter';
import { WildsPresenter } from '@application/presenters/WildsPresenter';
import type { SimulationPort } from '@application/SimulationPort';
import { DIRECTIVES_BALANCE } from '@content/balance/directives';
import { FLIGHT_CARD } from '@content/balance/flight';
import { GROUNDS_LOOK } from '@content/balance/grounds';
import { HUD_BALANCE } from '@content/balance/hud';
import { LADYBIRD_BALANCE } from '@content/balance/ladybird';
import { RETURN_BALANCE } from '@content/balance/returns';
import { SIGHTING_BALANCE } from '@content/balance/sightings';
import { STORY_BALANCE } from '@content/balance/story';
import { WEB_BALANCE } from '@content/balance/web';

/** The great events' cards and news (M5-03), the web spider's (M7-06), the areas' (M7-07). */
export interface StoryPresenters {
  readonly storm: StormPresenter;
  readonly feast: FeastPresenter;
  readonly web: WebPresenter;
  /** Those that lie in wait, and the ladybird (MV-04). */
  readonly beasts: BeastPresenter;
  /** The journal's page of the animals watched (MV-06). */
  readonly sightings: SightingsPresenter;
  /** The sounds in words (M11-03). */
  readonly captions: CaptionPresenter;
  readonly wilds: WildsPresenter;
  /** The foraging grounds (MJ-01). */
  readonly grounds: GroundsPresenter;
  /** The growth levels (MJ-02). */
  readonly growth: GrowthPresenter;
  /** The nuptial flight (M6). */
  readonly flight: FlightPresenter;
  /** What waits for a decision after an absence (MJ-03). */
  readonly returns: ReturnPresenter;
}

export function storyPresenters(
  port: SimulationPort,
  quiet: NoteQuiet,
  catchUp: { readonly busy: boolean },
  settings: SettingsController,
): StoryPresenters {
  const toldMs = HUD_BALANCE.departureNotice.showMs;
  const { squads, guards, marks } = DIRECTIVES_BALANCE;
  const rules = {
    toldMs,
    asksMs: STORY_BALANCE.feast.asksMs,
    mostSquads: squads.most,
    mostPosts: guards.most,
    squadAnts: squads.startCount,
    nearMm: guards.radiusMm,
  };
  const web = {
    ...{ toldMs, markMm: marks.defaultRadiusMm, mostMarks: marks.maxMarks },
    ...{ mostSquads: squads.most, squadAnts: squads.startCount },
    ...{ fewest: WEB_BALANCE.tear.strength, nearMm: WEB_BALANCE.tear.nearMm },
  };
  const { strength: fewest, nearMm } = LADYBIRD_BALANCE.driven;
  const beasts = { ...web, fewest, nearMm };
  return {
    storm: new StormPresenter(port, toldMs, quiet),
    feast: new FeastPresenter(port, rules, quiet),
    web: new WebPresenter(port, web, quiet),
    beasts: new BeastPresenter(port, beasts, quiet),
    sightings: new SightingsPresenter(port, SIGHTING_BALANCE.noteMs, quiet, settings),
    captions: new CaptionPresenter(port, HUD_BALANCE.captionMs, settings),
    wilds: new WildsPresenter(port, toldMs),
    grounds: new GroundsPresenter(port, GROUNDS_LOOK),
    growth: new GrowthPresenter(port),
    flight: new FlightPresenter(port, { ...FLIGHT_CARD, toldMs, mostSquads: squads.most }, quiet),
    returns: new ReturnPresenter(port, RETURN_BALANCE, catchUp),
  };
}
