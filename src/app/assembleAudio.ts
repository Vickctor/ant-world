import { AudioDirector } from '@application/audio/AudioDirector';
import type { SightingController } from '@application/controllers/SightingController';
import type { ViewController } from '@application/controllers/ViewController';
import type { SimulationPort } from '@application/SimulationPort';
import { SeededRng } from '@domain/core/SeededRng';
import type { AntModeParts } from './assembleAntMode';
import type { Presenters } from './assemblePresenters';
import type { Platform } from './gameOptions';

interface Heard {
  readonly views: ViewController;
  readonly antMode: AntModeParts;
  readonly sighting: SightingController;
}

/**
 * The game's sound (M5-01): the director on the presenters' beat, or nothing where the
 * platform has no sound (tests). Its melodies are drawn from their own seed: no game draws.
 */
export function assembleAudio(
  port: SimulationPort,
  platform: Pick<Platform, 'audio' | 'wallClock'>,
  presenters: Pick<Presenters, 'settings' | 'scheduler'>,
  { views, antMode, sighting }: Heard,
  seed: number,
): void {
  const audio = platform.audio;
  if (!audio) return;
  const settings = presenters.settings;
  presenters.scheduler.add(
    new AudioDirector(port, {
      audio,
      views,
      heard: [antMode.controller.onSound, sighting.onSound],
      volumes: () => settings.volumes,
      clock: platform.wallClock,
      rng: new SeededRng(seed).fork('audio'),
    }),
  );
}
