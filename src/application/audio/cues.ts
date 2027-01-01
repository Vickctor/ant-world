import type { DomainEventType } from '@domain/core/DomainEvent';
import type { AudioCue } from '../ports/AudioPort';

/**
 * Which of the model's events have a sound (M5-01; the owner chose danger and success). Each has
 * its caption too (M11-03): `captions.of` in the texts.
 */
export const CUE_OF = {
  SpiderCame: 'danger',
  CloudburstComing: 'danger',
  WebSpun: 'danger',
  AmbushFound: 'danger',
  SpiderStruck: 'danger',
  BirdComing: 'danger',
  BirdStruck: 'danger',
  WildOpened: 'success',
  WildStruck: 'danger',
  GuardsFought: 'danger',
  HuntBegan: 'danger',
  BroodDrowned: 'danger',
  DigMarkDone: 'success',
  ChamberTurned: 'success',
  EntranceDug: 'success',
  ObservationMade: 'success',
  StampEarned: 'success',
  FoodFound: 'success',
  FeastFallen: 'success',
  UpgradeDone: 'success',
  AlatesGrown: 'success',
  FlightBegan: 'success',
  FlightOver: 'success',
} as const satisfies Partial<Record<DomainEventType, AudioCue>>;

/** An event the player hears. */
export type HeardEvent = keyof typeof CUE_OF;

export const HEARD_EVENTS = Object.keys(CUE_OF) as readonly HeardEvent[];
