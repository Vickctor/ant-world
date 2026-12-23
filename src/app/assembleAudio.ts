import { AudioDirector } from '@application/audio/AudioDirector';
import type { ViewController } from '@application/controllers/ViewController';
import type { SimulationPort } from '@application/SimulationPort';
import { SeededRng } from '@domain/core/SeededRng';
import type { AntModeParts } from './assembleAntMode';
import type { Presenters } from './assemblePresenters';
import type { Platform } from './gameOptions';

/**
 * The game's sound (M5-01): the director on the presenters' beat, or nothing where the
 * platform has no sound (tests). Its melodies are drawn from their own seed: no game draws.
 */
export function assembleAudio(
  port: SimulationPort,
  platform: Pick<Platform, 'audio' | 'wallClock'>,
  presenters: Pick<Presenters, 'settings' | 'scheduler'>,
  { views, antMode }: { readonly views: ViewController; readonly antMode: AntModeParts },
  seed: number,
): AudioDirector | null {
  const audio = platform.audio;
  if (!audio) return null;
  const settings = presenters.settings;
  const director = new AudioDirector(port, {
    audio,
    views,
    onTouch: antMode.controller.onSound,
    volumes: () => settings.volumes,
    clock: platform.wallClock,
    rng: new SeededRng(seed).fork('audio'),
  });
  presenters.scheduler.add(director);
  return director;
}
