import type { FeedbackFacts } from '@application/feedback';
import type { Machine } from '@application/ports/Machine';
import { BUILD } from './appVersion';
import type { GameContainer } from './GameContainer';
import type { GameView } from './scene/GameView';

/** What goes with a report of a problem, as it is when asked (ADR-0156). */
export function feedbackFacts(
  game: GameContainer,
  machine: Machine,
  view: GameView | null,
): () => FeedbackFacts {
  return () => {
    const { settings, loop } = game;
    const hud = game.hud.getSnapshot();
    return {
      build: BUILD,
      machine: machine.read(),
      backend: view?.picture.backend ?? null,
      quality: settings.applied,
      automatic: settings.automatic,
      eased: settings.eased,
      halfRate: settings.halfRate,
      frames: view?.picture.frames.read() ?? [],
      colonyDay: hud.colonyDay,
      difficulty: hud.difficulty,
      ants: hud.census?.ants ?? 0,
      speed: loop.speed,
    };
  };
}
