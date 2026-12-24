import type { ColonyController } from '@application/controllers/ColonyController';
import type { DirectivesViewModel, ShiftRow } from '@application/presenters/DirectivesPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import type { RationLevel } from '@domain/colony/Rationing';
import { useEffect } from 'react';
import { REJECTION_SHOW_MS, useBriefly } from '../hooks/useBriefly';
import { useViewModel } from '../hooks/useViewModel';
import { formatInteger, formatRoughDuration } from '../i18n/format';
import { t } from '../i18n/t';
import { reasonSentence } from '../reasonSentence';
import styles from './ColonyPanel.module.css';
import { PromptCard } from './console/PromptCard';
import type { DigSectionProps } from './DigSection';
import { type GroundsProps, GroundsSection } from './GroundsSection';
import { RulesSection } from './RulesSection';

export interface ColonyPanelProps {
  readonly panel: ViewModelSource<DirectivesViewModel>;
  readonly controller: ColonyController;
  /**
   * Digging the marked places of the slice (M3-01); omitted where nothing is dug. Shown on the
   * buildings sheet since M5-02h.
   */
  readonly dig?: Omit<DigSectionProps, 'idle'>;
}

/**
 * The work split's details (M1-08, ADR-0026; ADR-0105), opened from the console's „Munka”
 * heading above the console: where the workers are, the help from the reserve, a decision
 * note's shift while it runs (M2-06b), the aphid choice (M5-02h) and the marks on the garden.
 * The rows themselves are in the console (`WorkPanel`), the mark tools among its commands.
 */
export function ColonyDetails({
  panel: source,
  controller,
  grounds,
  onClose,
}: ColonyPanelProps & {
  readonly grounds?: GroundsProps['grounds'] | undefined;
  readonly onClose: () => void;
}) {
  const model = useViewModel(source);
  if (!model.available) return null;
  return (
    <section className={styles.panel} data-testid="colony-panel" aria-label={t('directives.label')}>
      <header className={styles.top}>
        <h2 className={styles.heading}>{t('layout.console.workLabel')}</h2>
        <button
          type="button"
          className={styles.link}
          data-testid="colony-panel-close"
          onClick={onClose}
        >
          {t('layout.console.detailsClose')}
        </button>
      </header>
      <p className={styles.crew} data-testid="directives-crew" title={t('directives.crewHint')}>
        {t('directives.crew', {
          workers: formatInteger(model.crew.workers),
          outside: formatInteger(model.crew.outside),
          nurses: formatInteger(model.crew.nurses),
          resting: formatInteger(model.crew.resting),
        })}
      </p>
      {model.help && (
        <p className={styles.help} role="status" data-testid="colony-panel-help">
          {t(`directives.help.${model.help}`)}
        </p>
      )}
      {model.shift && <ShiftLine shift={model.shift} />}
      <WorkReasons model={model} />
      {model.filling && (
        <p className={styles.filling} data-testid="colony-panel-filling">
          {t(`directives.filling.${model.filling}`)}
        </p>
      )}
      <Ration level={model.ration} controller={controller} />
      <label className={styles.choice} title={t('directives.quarantine.hint')}>
        <input
          type="checkbox"
          checked={model.quarantine}
          data-testid="crew-quarantine"
          onChange={(event) => controller.setQuarantine(event.target.checked)}
        />{' '}
        {t('directives.quarantine.label')}
      </label>
      {grounds && <GroundsSection grounds={grounds} />}
      <RulesSection model={model} controller={controller} />
      <h2 className={styles.heading}>{t('directives.marks')}</h2>
      <MarkList model={model} controller={controller} />
    </section>
  );
}

/** Why the works have the ants they have (M10-12); the player's own split is not repeated. */
function WorkReasons({ model }: { readonly model: DirectivesViewModel }) {
  return (
    <>
      {model.stayIn && (
        <p className={styles.help} data-testid="colony-stay-in">
          {t(`directives.stayIn.${model.stayIn}`)}
        </p>
      )}
      {model.works.map(
        ({ kind, reason }) =>
          reason &&
          reason.code !== 'split' && (
            <p key={kind} className={styles.crew} data-testid={`work-reason-${kind}`}>
              {t(`layout.work.${kind}`)}: {reasonSentence(reason)}
            </p>
          ),
      )}
    </>
  );
}

/**
 * The armed mark tool's prompt in the console's selection panel: what a click in the garden
 * does, and Mégse; a refused mark says why. Esc puts the tool away, before the cards' own Esc.
 */
export function MarkPrompt({ panel: source, controller }: ColonyPanelProps) {
  const model = useViewModel(source);
  const { tool } = model;
  const rejection = useBriefly(model.rejection, REJECTION_SHOW_MS);
  useEffect(() => {
    if (!tool) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      controller.arm(null);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [tool, controller]);
  if (!model.available || (!tool && !rejection)) return null;
  return (
    <PromptCard
      icon={tool ?? 'avoid'}
      title={t(tool ? `layout.cmd.${tool}` : 'layout.prompt.refused')}
      text={tool ? t(`directives.toolHint.${tool}`) : undefined}
      warning={
        rejection && {
          text: t('directives.rejected', { reason: t(`rejection.${rejection}`) }),
          testId: 'colony-panel-rejection',
        }
      }
      onCancel={tool ? () => controller.arm(null) : undefined}
    />
  );
}

/** How sparingly the colony eats (M10-02, ADR-0133). */
function Ration({ level, controller }: { level: RationLevel; controller: ColonyController }) {
  return (
    <label className={styles.choice} title={t('directives.ration.hint')}>
      {t('directives.ration.label')}{' '}
      <select
        value={level}
        data-testid="crew-ration"
        onChange={(event) => controller.setRation(event.target.value)}
      >
        {controller.rations.map((option) => (
          <option key={option} value={option}>
            {t(`directives.ration.${option}`)}
          </option>
        ))}
      </select>
    </label>
  );
}

/** A decision note's answer at work (M2-06b): what it does, and how long at most. */
function ShiftLine({ shift }: { shift: ShiftRow }) {
  return (
    <p className={styles.shift} role="status" data-testid="colony-panel-shift">
      {t(`directives.shift.${shift.option}`)}{' '}
      {t('directives.shiftLeft', { time: formatRoughDuration(shift.leftMinutes) })}
    </p>
  );
}

function MarkList({
  model,
  controller,
}: {
  model: DirectivesViewModel;
  controller: ColonyController;
}) {
  if (model.marks.length === 0) return <p className={styles.hint}>{t('directives.noMarks')}</p>;
  return (
    <>
      <ol className={styles.marks} data-testid="colony-panel-marks">
        {model.marks.map((mark) => (
          <li key={mark.id} className={styles.mark} data-kind={mark.kind}>
            <span>{t(`directives.kind.${mark.kind}`)}</span>
            <button
              type="button"
              className={styles.link}
              title={t('directives.clearHint')}
              onClick={() => controller.clearMark(mark.id)}
            >
              {t('directives.clear')}
            </button>
          </li>
        ))}
      </ol>
      {model.marks.length >= model.maxMarks && (
        <p className={styles.hint}>{t('directives.limit', { count: model.maxMarks })}</p>
      )}
    </>
  );
}
