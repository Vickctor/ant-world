import type { FeedbackFacts } from '@application/feedback';
import { t } from './i18n/t';

/** The text the player copies (ADR-0156): their words first, then the facts. */
export function feedbackReport(words: string, facts: FeedbackFacts): string {
  return [
    t('feedback.report.heading'),
    '',
    words.trim() || t('feedback.report.noWords'),
    '',
    ...feedbackLines(facts),
  ].join('\n');
}

export function feedbackLines(facts: FeedbackFacts): string[] {
  const { machine } = facts;
  const unknown = t('feedback.report.unknown');
  return [
    t('feedback.report.build', { build: facts.build }),
    t('feedback.report.colony', {
      day: facts.colonyDay,
      ants: facts.ants,
      mode: t(`difficulty.mode.${facts.difficulty}`),
      speed: facts.speed,
    }),
    t('feedback.report.quality', {
      tier: t(`settings.tier.${facts.quality}`),
      notes: qualityNotes(facts),
    }),
    ...frameLines(facts),
    t('feedback.report.graphics', {
      name: machine.graphics ?? unknown,
      software: machine.software ? t('feedback.report.software') : '',
      backend: facts.backend ?? t('feedback.report.noScene'),
    }),
    t('feedback.report.machine', {
      cores: machine.cores ?? unknown,
      memory: machine.memoryGb ?? unknown,
      width: machine.widthPx,
      height: machine.heightPx,
      ratio: Math.round(machine.pixelRatio * 100) / 100,
    }),
    t('feedback.report.browser', { browser: machine.browser }),
    ...machine.errors.map((message) => t('feedback.report.error', { message })),
  ];
}

/** ", automatikus, most egyszerűsítve" */
function qualityNotes({ automatic, eased, halfRate }: FeedbackFacts): string {
  const notes = [
    automatic && t('feedback.report.automatic'),
    eased && t('feedback.report.eased'),
    halfRate && t('feedback.report.halfRate'),
  ];
  return notes.map((note) => (note ? `, ${note}` : '')).join('');
}

function frameLines({ frames }: FeedbackFacts): string[] {
  if (frames.length === 0) return [t('feedback.report.noFrames')];
  return frames.map(({ place, middleMs, slowMs }) =>
    t('feedback.report.frames', {
      place: t(`feedback.report.place.${place}`),
      fps: Math.round(1_000 / middleMs),
      slow: Math.round(slowMs),
    }),
  );
}
