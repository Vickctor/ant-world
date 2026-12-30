import type { AppProps } from '../../App';
import type { AppUi } from '../../appUi';
import { PORTRAITS } from '../../components/portraits';
import { AntCard } from '../AntCard';
import { ChamberCard } from '../ChamberCard';
import { MarkPrompt } from '../ColonyPanel';
import { DigPrompt } from '../DigSection';
import { FavouritesList } from '../FavouritesList';
import { FoodCard } from '../FoodCard';
import { Minimap } from '../minimap/Minimap';
import { PlantCard } from '../PlantCard';
import { PostItem, PostPrompt } from '../PostSection';
import { PreyCard } from '../PreyCard';
import { SquadItem, SquadPrompt } from '../SquadEvents';
import { ThingCard } from '../ThingCard';
import { TrailItem, TrailPrompt } from '../TrailSection';
import { DepotPrompt } from '../WorksSection';
import { ColonySummary } from './ColonySummary';
import { Commands } from './Commands';
import { Console } from './Console';
import { ConsoleDock } from './ConsoleDock';
import { MoundBar, type MoundFocus } from './MoundBar';
import { AntPicked, Picked, PreyPicked, SelectionPanel } from './SelectionPanel';
import { StoresPanel } from './StoresPanel';
import { WorkPanel } from './WorkPanel';

/**
 * The console put together from the game's presenters and controllers (ADR-0105): the mound's
 * buttons, the map, the stores, the work split, the selection panel and the commands.
 */
export function GameConsole({ app, ui }: { app: AppProps; ui: AppUi }) {
  const { view, directives, squads, journal } = app;
  return (
    <Console
      mound={squads && <Mound app={app} ui={ui} />}
      dock={<Dock app={app} ui={ui} />}
      map={
        view && (
          <Minimap
            map={app.minimap?.presenter}
            camera={app.minimap?.camera}
            view={view.presenter}
            controller={view.controller}
          />
        )
      }
      stores={
        <StoresPanel
          hud={app.hud}
          gauges={journal?.gauges}
          open={ui.gauge}
          onToggle={
            journal &&
            ((kind) => {
              ui.setGauge(ui.gauge === kind ? null : kind);
              journal.gauges.open(kind);
            })
          }
          onClose={() => ui.setGauge(null)}
        />
      }
      work={
        directives && (
          <WorkPanel
            panel={directives.panel}
            controller={directives.controller}
            details={ui.details}
            onDetails={ui.toggleDetails}
          />
        )
      }
      selection={<Selection app={app} ui={ui} />}
      commands={
        squads && (
          <Commands
            actions={squads}
            view={view?.presenter}
            directives={directives}
            dig={directives?.dig}
            ant={
              app.antCard && { presenter: app.antCard.presenter, selection: app.antCard.selection }
            }
          />
        )
      }
    />
  );
}

/** The mound's buttons; picking one puts the scene's own pick away. */
function Mound({ app, ui }: { app: AppProps; ui: AppUi }) {
  const { squads } = app;
  if (!squads) return null;
  return (
    <MoundBar
      squads={squads.squads}
      posts={squads.posts.posts}
      trails={squads.trails.trails}
      focus={ui.focus}
      onFocus={(focus) => pickFocus(app, ui, focus)}
      onMade={ui.setFocus}
    />
  );
}

/** Picks a squad, post, trail or the favourites over the console, or lets go of the same one. */
function pickFocus(app: AppProps, ui: AppUi, focus: MoundFocus) {
  const { squads } = app;
  clearPicks(app);
  const selected = squads?.squads.getSnapshot().squads.find((one) => one.selected)?.slot;
  const commanded = focus.kind === 'squad' && focus.slot === selected;
  const same = ui.focus?.kind === focus.kind && ui.focus.slot === focus.slot;
  // The commanded squad's card comes first in the panel: another pick lets go of it.
  if (!commanded || same) squads?.controller.select(null);
  ui.setFocus(same ? null : focus);
}

/** The pages' buttons, over the commands (M5-02j). */
function Dock({ app, ui }: { app: AppProps; ui: AppUi }) {
  const { journal, upgrades, directives } = app;
  return (
    <ConsoleDock
      upgrades={upgrades}
      buildings={Boolean(directives?.dig || upgrades)}
      nest={app.nest?.overview}
      queen={Boolean(journal)}
      page={ui.page}
      onPage={ui.setPage}
      book={
        journal && {
          stamps: journal.stamps,
          missions: journal.missions,
          observations: journal.observations,
          open: ui.book.open,
          onToggle: ui.toggleBook,
        }
      }
      favourites={
        journal && {
          ants: journal.favourites,
          open: ui.focus?.kind === 'favourites',
          onToggle: () => pickFocus(app, ui, { kind: 'favourites', slot: 0 }),
        }
      }
    />
  );
}

/** Closes the cards of what was picked in the scene. */
function clearPicks(app: AppProps) {
  app.antCard?.selection.clear();
  app.chamber?.controller.close();
  app.plant?.controller.close();
  app.food?.controller.close();
  app.thing?.controller.close();
  app.prey?.controller.close();
}

function Selection({ app, ui }: { app: AppProps; ui: AppUi }) {
  return (
    <SelectionPanel
      prompts={<Prompts app={app} />}
      picks={<Picks app={app} />}
      focus={<Focus app={app} ui={ui} />}
      summary={
        <ColonySummary
          hud={app.hud}
          directives={app.directives?.panel}
          onQueen={app.journal && ui.openQueen}
        />
      }
    />
  );
}

/** A tool's hint while it waits for a click in the scene. */
function Prompts({ app }: { app: AppProps }) {
  const { squads, directives } = app;
  return (
    <>
      {directives && <MarkPrompt panel={directives.panel} controller={directives.controller} />}
      {directives?.dig && <DigPrompt {...directives.dig} />}
      {squads && <PostPrompt {...squads.posts} />}
      {squads && <TrailPrompt {...squads.trails} />}
      {squads && <DepotPrompt {...squads.works} />}
      {squads && <SquadPrompt squads={squads.squads} controller={squads.controller} />}
    </>
  );
}

/** The card of what was clicked in the scene. */
function Picks({ app }: { app: AppProps }) {
  const { antCard } = app;
  return (
    <>
      {antCard && (
        <AntPicked card={antCard.presenter}>
          <AntCard card={antCard.presenter} selection={antCard.selection} onTake={antCard.onTake} />
        </AntPicked>
      )}
      {app.chamber && (
        <Picked icon="brood">
          <ChamberCard {...app.chamber} />
        </Picked>
      )}
      {app.prey && (
        <PreyPicked card={app.prey.card}>
          <PreyCard {...app.prey} />
        </PreyPicked>
      )}
      <Picked icon="plant">{app.plant && <PlantCard {...app.plant} />}</Picked>
      <Picked icon="food">{app.food && <FoodCard {...app.food} />}</Picked>
      <Picked icon="forest">{app.thing && <ThingCard {...app.thing} />}</Picked>
    </>
  );
}

/** The squad, post, trail or favourites picked over the console (or the squad picked in the forest). */
function Focus({ app, ui }: { app: AppProps; ui: AppUi }) {
  const { squads, journal } = app;
  const focus = ui.focus;
  if (!squads) return null;
  return (
    <>
      <Picked portrait={PORTRAITS.ant}>
        <SquadItem
          squads={squads.squads}
          controller={squads.controller}
          onArm={squads.onArm}
          slot={focus?.kind === 'squad' ? focus.slot : null}
        />
      </Picked>
      <Picked icon="post">
        {focus?.kind === 'post' && <PostItem {...squads.posts} slot={focus.slot} />}
      </Picked>
      <Picked icon="trail">
        {focus?.kind === 'trail' && <TrailItem {...squads.trails} slot={focus.slot} />}
      </Picked>
      <Picked icon="favourite">
        {focus?.kind === 'favourites' && journal && (
          <FavouritesList
            favourites={journal.favourites}
            onFind={(antId) => app.antCard?.selection.select(antId)}
          />
        )}
      </Picked>
    </>
  );
}
