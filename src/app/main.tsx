import { App } from '@ui/App';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { DebugPanel } from './debug/DebugPanel';
import { GameContainer } from './GameContainer';
import { parseLaunchOptions, randomSeed } from './launchOptions';
import { parseSpikeOptions } from './spike/spikeOptions';
import { parseViewerOptions } from './viewer/viewerOptions';

const container = document.getElementById('root');
if (!container) {
  throw new Error('Root element #root not found');
}

const spike = parseSpikeOptions(window.location.search);
const viewer = parseViewerOptions(window.location.search);
if (spike) {
  // Measurement pages load in their own chunk, with three.js.
  import('./spike/startSpike').then((module) => module.startSpike(container, spike));
} else if (viewer) {
  import('./viewer/startViewer').then((module) => module.startViewer(container, viewer));
} else {
  startGame(container);
}

function startGame(root: HTMLElement): void {
  const launch = parseLaunchOptions(window.location.search);
  const game = new GameContainer({
    debug: launch.debug,
    seed: launch.seed ?? randomSeed(),
    phase: launch.phase ?? 'founding',
  });

  createRoot(root).render(
    <StrictMode>
      <App hud={game.hud} />
      {game.debug && <DebugPanel controller={game.debug.controller} view={game.debug.presenter} />}
    </StrictMode>,
  );

  game.start();
  import.meta.hot?.dispose(() => game.dispose());
}
