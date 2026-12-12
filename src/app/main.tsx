import { App } from '@ui/App';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { DebugPanel } from './debug/DebugPanel';
import { GameContainer } from './GameContainer';
import { parseLaunchOptions, randomSeed } from './launchOptions';

const container = document.getElementById('root');
if (!container) {
  throw new Error('Root element #root not found');
}

const launch = parseLaunchOptions(window.location.search);
const game = new GameContainer({
  debug: launch.debug,
  seed: launch.seed ?? randomSeed(),
  phase: launch.phase ?? 'founding',
});

createRoot(container).render(
  <StrictMode>
    <App hud={game.hud} />
    {game.debug && <DebugPanel controller={game.debug.controller} view={game.debug.presenter} />}
  </StrictMode>,
);

game.start();
import.meta.hot?.dispose(() => game.dispose());
