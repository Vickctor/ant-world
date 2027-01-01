import type { FeedbackFacts } from '@application/feedback';
import type { NameOffers, NewGameChoice } from '@application/newGame';
import type { Installer } from '@application/ports/Releases';
import { App, type AppProps } from '@ui/App';
import { FoeSigns } from '@ui/screens/FoeSigns';
import { ChamberSigns } from '@ui/screens/nest/ChamberSigns';
import { SightingMark } from '@ui/screens/sighting/SightingMark';
import { lazy, type ReactNode, Suspense } from 'react';
import type { GameContainer } from './GameContainer';
import type { AntEye } from './scene/AntEye';
import type { FrameCost } from './scene/GamePicture';

/** Only `/?debug` needs it: players do not download it. */
const DebugPanel = lazy(async () => ({
  default: (await import('./debug/DebugPanel')).DebugPanel,
}));

export interface GameScreenProps {
  readonly game: GameContainer;
  /** The 3D scene; null where the HUD stands alone (`&scene=off`). */
  readonly scene: ReactNode;
  /** What the 3D view's last frames cost, for the debug panel. */
  readonly frameCost?: () => FrameCost;
  /** The ant's-eye camera (M9-01). */
  readonly antEye?: () => AntEye | null;
  /** The browser draws without the graphics card (ADR-0150). */
  readonly softwareDrawing?: boolean;
  /** The installed game and its updates (M11-02). */
  readonly installer?: Installer | undefined;
  readonly update?: AppProps['update'];
  /** What goes with a report of a problem (ADR-0156). */
  readonly feedback?: () => FeedbackFacts;
  /** The player's profile, and the way back to the start page (MF-02a). */
  readonly profile: AppProps['profile'];
  readonly names: NameOffers;
  /** Starts a new colony over this one (M2-03). */
  readonly onNewGame: (choice: NewGameChoice) => void;
  /** The debug panel's new game with this many workers (M1-11). */
  readonly onDebugColony: (workers: number) => void;
  readonly onReload: () => void;
}

/** The running game on the page: the HUD over the scene, and the debug panel with `?debug`. */
export function GameScreen(props: GameScreenProps) {
  const { game, scene } = props;
  const picking = scene !== null;
  return (
    <>
      <App
        hud={game.hud}
        speed={game.speed}
        view={picking ? { presenter: game.viewPresenter, controller: game.views } : undefined}
        {...(picking && antProps(game))}
        {...(picking && nestProps(game))}
        settings={{
          settings: game.settingsPresenter,
          controller: game.settings,
          onReload: props.onReload,
          feedback: props.feedback,
          installer: props.installer,
          onGuide: () => game.guide.controller.ask(),
        }}
        profile={props.profile}
        departures={{
          presenter: game.departures,
          onDismiss: (key) => game.departures.dismiss(key),
        }}
        saves={
          game.savesPage
            ? { presenter: game.savesPage.presenter, controller: game.savesPage.controller }
            : undefined
        }
        guide={game.guide}
        update={props.update}
        forestNews={forestNews(game)}
        softwareDrawing={props.softwareDrawing}
        upgrades={picking ? game.upgrades : undefined}
        minimap={
          picking ? { presenter: game.minimap.presenter, camera: game.minimap.camera } : undefined
        }
        catchUp={game.catchUpPresenter}
        journal={journalProps(game)}
        newGame={{
          names: props.names,
          difficulty: game.port.query({ type: 'Game' }).difficulty,
          onStart: props.onNewGame,
        }}
        scene={
          picking && (
            <>
              {scene}
              <SightingMark controller={game.sighting} />
              <ChamberSigns
                overview={game.chamber.overview}
                signs={game.chamber.controller.signs}
              />
              <FoeSigns signs={game.foes.presenter} controller={game.foes.controller} />
            </>
          )
        }
      />
      <DebugSide {...props} />
    </>
  );
}

/** The debug panel, with `?debug` only. */
function DebugSide({ game, onDebugColony, frameCost, antEye }: GameScreenProps) {
  if (!game.debug) return null;
  const { controller, presenter, losses, away } = game.debug;
  return (
    <Suspense fallback={null}>
      <DebugPanel
        controller={controller}
        view={presenter}
        losses={losses}
        away={away}
        onNewColony={onDebugColony}
        frameCost={frameCost}
        antEye={antEye}
        sighting={game.sighting}
        beasts={{
          read: () => game.port.query({ type: 'Beasts' }),
          lookAt: (x, z, nearMm) => game.minimap.camera.lookAt(x, z, nearMm),
          lookAtGuest: () => game.sighting.look(),
          lookAtWeb: () => {
            const web = game.port.query({ type: 'Web' });
            if (web) game.minimap.camera.lookAt(web.x, web.z, 110);
          },
        }}
      />
    </Suspense>
  );
}

/** The news of the forest, for a colony from before it that has not read it (M7-02c3). */
function forestNews({ options, settings }: GameContainer): AppProps['forestNews'] {
  if (!options.resume || settings.forestNewsRead) return undefined;
  return { onRead: () => settings.readForestNews() };
}

/** What is picked and marked in the 3D view: the chambers, the work split, the digging. */
function nestProps(
  game: GameContainer,
): Pick<
  AppProps,
  'chamber' | 'nest' | 'plant' | 'food' | 'thing' | 'prey' | 'suggestion' | 'directives' | 'squads'
> {
  const dig = {
    panel: game.digging.presenter,
    controller: game.digging.controller,
    onArm: () => game.views.show('slice'),
  };
  return {
    chamber: { card: game.chamber.presenter, controller: game.chamber.controller },
    nest: {
      overview: game.chamber.overview,
      picture: game.minimap.places.nest,
      onShow: (id) => showChamber(game, id),
      onSigns: (on) => game.chamber.controller.setAllSigns(on),
    },
    plant: { card: game.ground.plant.presenter, controller: game.ground.plant.controller },
    food: {
      card: game.ground.food.presenter,
      controller: game.ground.food.controller,
      onFetch: (id) => {
        game.ground.food.controller.close();
        game.squads.controller.aimAtFoodId(id);
      },
    },
    thing: { card: game.ground.thing.presenter, controller: game.ground.thing.controller },
    prey: {
      card: game.prey.presenter,
      controller: game.prey.controller,
      onHunt: (id) => {
        game.prey.controller.close();
        game.squads.controller.aimAtPrey(id);
      },
      onAttack: (slot, id) => {
        game.prey.controller.close();
        game.squads.controller.attack(slot, id);
      },
    },
    suggestion: { source: game.journal.chamberSuggestion, ...dig },
    squads: {
      squads: game.squads.presenter,
      controller: game.squads.controller,
      alarm: game.squads.alarm,
      entrance: game.squads.entrance,
      onShowSpider: (id) => {
        game.views.show('garden');
        game.prey.controller.show(id);
      },
      onShowBird: () => {
        game.views.show('garden');
        game.sighting.look();
      },
      onArm: () => game.views.show('garden'),
      posts: { posts: game.guards.presenter, controller: game.guards.controller },
      trails: { trails: game.trails.presenter, controller: game.trails.controller },
      works: { works: game.works.presenter, controller: game.works.controller },
    },
    directives: { panel: game.directivesPresenter, controller: game.directives, dig },
  };
}

/** Goes to a chamber picked on the nest's page: its card in the place of any other. */
function showChamber({ selection, prey, ground, views, chamber }: GameContainer, id: number): void {
  selection.clear();
  prey.controller.close();
  for (const card of [ground.plant, ground.food, ground.thing]) card.controller.close();
  views.show('slice');
  chamber.controller.show(id);
}

/** The journal's pages and the field journal, from the game's presenters. */
function journalProps(game: GameContainer): NonNullable<AppProps['journal']> {
  return {
    summary: game.journal.summary,
    onCloseSummary: () => game.journal.summary.close(),
    closing: game.journal.closing,
    stamps: game.journal.stamps,
    onSeeStamps: () => game.journal.stamps.see(),
    observations: game.journal.observations,
    onSeeObservations: () => game.journal.observations.see(),
    onSwapObservation: (slot) => game.journal.observations.swap(slot),
    missions: game.journal.missions,
    year: game.journal.year,
    chronicle: game.journal.chronicle,
    queen: game.journal.queen,
    favourites: game.journal.favourites,
    stats: game.journal.stats,
    gauges: game.journal.gauges,
    stampNotice: game.journal.stampNotice,
    onDismissStampNotice: () => game.journal.stampNotice.dismiss(),
    seasonNews: game.journal.seasonNews,
    onDismissSeasonNews: () => game.journal.seasonNews.dismiss(),
    storm: game.journal.storm,
    feast: game.journal.feast,
    web: game.journal.web,
    ...{ beasts: game.journal.beasts, sightings: game.journal.sightings },
    captions: game.journal.captions,
    wilds: game.journal.wilds,
    grounds: game.journal.grounds,
    growth: game.journal.growth,
    flight: {
      flight: game.journal.flight,
      gentle: game.port.query({ type: 'Game' }).difficulty === 'kid',
    },
    returns: game.journal.returns,
    notes: game.journal.notes,
    onChooseNote: (option) => game.journal.notes.choose(option),
    onDismissNote: () => game.journal.notes.dismiss(),
  };
}

/** The picked ant's card, and the player in her (M9-02). */
function antProps({
  antCard,
  selection,
  antMode,
  minimap,
}: GameContainer): Pick<AppProps, 'antCard' | 'antMode'> {
  return {
    antCard: { presenter: antCard, selection, onTake: () => antMode.controller.take() },
    antMode: { ...antMode, map: { points: minimap.presenter, places: minimap.places } },
  };
}
