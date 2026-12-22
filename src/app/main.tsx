import { parseSampleOptions } from './sample/sampleOptions';
import { parseSpikeOptions } from './spike/spikeOptions';
import { startGame } from './startGame';
import { parseViewerOptions } from './viewer/viewerOptions';

const container = document.getElementById('root');
if (!container) {
  throw new Error('Root element #root not found');
}

const spike = parseSpikeOptions(window.location.search);
const sample = parseSampleOptions(window.location.search);
const viewer = parseViewerOptions(window.location.search);
if (spike) {
  // Measurement pages load in their own chunk, with three.js.
  import('./spike/startSpike').then((module) => module.startSpike(container, spike));
} else if (sample) {
  import('./sample/startSample').then((module) => module.startSample(container, sample));
} else if (viewer) {
  import('./viewer/startViewer').then((module) => module.startViewer(container, viewer));
} else {
  void startGame(container);
}
