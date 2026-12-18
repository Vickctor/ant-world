import { AudioDirector } from '@application/audio/AudioDirector';
import { ViewController } from '@application/controllers/ViewController';
import type {
  AmbienceMix,
  AudioCue,
  AudioPort,
  AudioVolumes,
  Melody,
} from '@application/ports/AudioPort';
import type { SceneView } from '@application/ports/SceneViews';
import type { SimulationPort } from '@application/SimulationPort';
import { AUDIO_BALANCE } from '@content/balance/audio';
import type { DomainEvent } from '@domain/core/DomainEvent';
import { SeededRng } from '@domain/core/SeededRng';
import { epochMs } from '@domain/core/units';
import { describe, expect, it } from 'vitest';
import { fakePort } from '../../support/fakePort';

class FakeAudio implements AudioPort {
  ready = true;
  cues: AudioCue[] = [];
  mixes: AmbienceMix[] = [];
  melodies: Melody[] = [];
  volumes: AudioVolumes[] = [];
  unlock(): void {
    this.ready = true;
  }
  setVolumes(volumes: AudioVolumes): void {
    this.volumes.push(volumes);
  }
  setAmbience(mix: AmbienceMix): void {
    this.mixes.push(mix);
  }
  play(cue: AudioCue): void {
    this.cues.push(cue);
  }
  playMelody(melody: Melody): void {
    this.melodies.push(melody);
  }
}

function setup() {
  const answers = {
    Weather: { kind: 'clear' },
    Day: { minuteOfDay: 720, sunriseMin: 360, nightness: 0 },
    Season: { season: 'summer', airC: 22 },
  };
  const listeners = new Map<string, (event: DomainEvent) => void>();
  const port = {
    ...fakePort(answers),
    on: (type: string, listener: (event: DomainEvent) => void) => {
      listeners.set(type, listener);
      return () => void listeners.delete(type);
    },
  } as unknown as SimulationPort;
  const audio = new FakeAudio();
  const clock = { now: 0 };
  const views = new ViewController();
  const scene = { active: 'garden' as SceneView, switching: false, closeness: 0, show() {} };
  views.attach(scene);
  let volumes: AudioVolumes = { music: 0.6, effects: 0.7, muted: false };
  const director = new AudioDirector(port, {
    audio,
    views,
    volumes: () => volumes,
    clock: { nowEpochMs: () => epochMs(clock.now), monotonicMs: () => clock.now },
    rng: new SeededRng(7),
  });
  const emit = (event: DomainEvent) => listeners.get(event.type)?.(event);
  const setVolumes = (next: AudioVolumes) => {
    volumes = next;
  };
  return { answers, audio, clock, scene, director, emit, listeners, setVolumes };
}

describe('AudioDirector (M5-01)', () => {
  it('sounds danger and success for their events, and nothing for the others', () => {
    const { audio, emit } = setup();
    emit({ type: 'SpiderCame', id: 3 });
    emit({ type: 'StampEarned', id: 'firstWorker' } as DomainEvent);
    emit({ type: 'AntHatched' } as DomainEvent);
    expect(audio.cues).toEqual(['danger', 'success']);
  });

  it('keeps each kind of sound apart by real time, so speed does not rattle', () => {
    const { audio, clock, emit } = setup();
    emit({ type: 'FoodFound', id: 1, kind: 'seed' } as unknown as DomainEvent);
    emit({ type: 'FoodFound', id: 2, kind: 'seed' } as unknown as DomainEvent);
    clock.now = AUDIO_BALANCE.cueGapMs.success - 1;
    emit({ type: 'DigMarkDone', purpose: null, x: 0, y: 0 });
    clock.now = AUDIO_BALANCE.cueGapMs.success;
    emit({ type: 'DigMarkDone', purpose: null, x: 0, y: 0 });
    expect(audio.cues).toEqual(['success', 'success']);
    emit({ type: 'SpiderCame', id: 1 });
    expect(audio.cues.at(-1)).toBe('danger');
  });

  it('passes the volumes on only when they change', () => {
    const { audio, director, setVolumes } = setup();
    director.refresh();
    director.refresh();
    setVolumes({ music: 0.2, effects: 0.7, muted: true });
    director.refresh();
    expect(audio.volumes).toEqual([
      { music: 0.6, effects: 0.7, muted: false },
      { music: 0.2, effects: 0.7, muted: true },
    ]);
  });

  it('sets the garden’s sound from the weather and the view, once sound may play', () => {
    const { answers, audio, director, scene } = setup();
    audio.ready = false;
    director.refresh();
    expect(audio.mixes).toEqual([]);
    audio.ready = true;
    answers.Weather.kind = 'rain';
    scene.active = 'slice';
    director.refresh();
    expect(audio.mixes.at(-1)).toMatchObject({ rain: AUDIO_BALANCE.ambience.rain.rain, muffle: 1 });
  });

  it('starts the music soon, then plays phrase after phrase with a short rest', () => {
    const M = AUDIO_BALANCE.melody;
    const { audio, clock, director } = setup();
    director.refresh();
    clock.now = M.firstMs - 1;
    director.refresh();
    expect(audio.melodies).toHaveLength(0);
    clock.now = M.firstMs;
    director.refresh();
    expect(audio.melodies).toHaveLength(1);
    const phraseMs = M.beats * (audio.melodies[0]?.beatMs ?? 0);
    clock.now += phraseMs + M.minRestMs - 1;
    director.refresh();
    expect(audio.melodies).toHaveLength(1);
    clock.now += M.maxRestMs - M.minRestMs + 1;
    director.refresh();
    expect(audio.melodies).toHaveLength(2);
  });

  it('stops listening when disposed', () => {
    const { director, listeners } = setup();
    expect(listeners.size).toBeGreaterThan(0);
    director.dispose();
    expect(listeners.size).toBe(0);
  });
});
