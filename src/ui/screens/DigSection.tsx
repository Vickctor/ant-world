import type { DigController, DigTool } from '@application/controllers/DigController';
import type { DigMarkRow, DigViewModel } from '@application/presenters/DigPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import type { ChamberPurpose } from '@domain/world/Zone';
import { REJECTION_SHOW_MS, useBriefly } from '../hooks/useBriefly';
import { useDisarm } from '../hooks/useDisarm';
import { useViewModel } from '../hooks/useViewModel';
import { formatInteger } from '../i18n/format';
import { t } from '../i18n/t';
import styles from './ColonyPanel.module.css';
import { PromptCard } from './console/PromptCard';

export interface DigSectionProps {
  readonly panel: ViewModelSource<DigViewModel>;
  readonly controller: DigController;
  /** Arming the tool shows the nest slice, where the marks are drawn. */
  readonly onArm: () => void;
  /** The dig share is 0%: nobody digs what is marked. */
  readonly idle: boolean;
}

/**
 * The colony panel's digging (M3-01, ADR-0053; M3-02, ADR-0055): a tool for each kind of
 * chamber, armed, then a click on the slice marks the chamber there; the marks in the order
 * they are dug with how far each is, and the soil carried out. Esc puts the tool away.
 */
export function DigSection({ panel, controller, onArm, idle }: DigSectionProps) {
  const model = useViewModel(panel);
  const { armed } = model;
  useDisarm(armed !== null, controller);
  if (!model.available) return null;
  const arm = (purpose: ChamberPurpose) => {
    if (armed === purpose) {
      controller.arm(null);
      return;
    }
    controller.arm(purpose);
    onArm();
  };
  const full = model.marks.length >= model.maxMarks;
  return (
    <section data-testid="dig-section">
      <h2 className={styles.heading}>{t('directives.digMarks.heading')}</h2>
      <div className={styles.tools}>
        {model.purposes.map((purpose) => (
          <button
            key={purpose}
            type="button"
            className={styles.tool}
            data-kind="dig"
            aria-pressed={armed === purpose}
            data-testid={`dig-tool-${purpose}`}
            title={t(`directives.digMarks.about.${purpose}`)}
            disabled={armed !== purpose && full}
            onClick={() => arm(purpose)}
          >
            {t(`directives.digMarks.tool.${purpose}`)}
          </button>
        ))}
      </div>
      {armed && (
        <p className={styles.armed} role="status">
          {armedText(armed)}{' '}
          <button type="button" className={styles.link} onClick={() => controller.arm(null)}>
            {t('directives.cancel')}
          </button>
        </p>
      )}
      {idle && model.marks.length > 0 && (
        <p className={styles.hint}>{t('directives.digMarks.noShare')}</p>
      )}
      <DigList model={model} controller={controller} />
    </section>
  );
}

/**
 * The armed chamber tool's prompt in the console's selection panel (ADR-0105): what a click on
 * the slice does, Mégse, and why a mark was refused.
 */
export function DigPrompt({ panel, controller }: Pick<DigSectionProps, 'panel' | 'controller'>) {
  const model = useViewModel(panel);
  const rejection = useBriefly(model.rejection, REJECTION_SHOW_MS);
  const { armed } = model;
  useDisarm(armed !== null, controller);
  if (!model.available || (armed === null && !rejection)) return null;
  return (
    <PromptCard
      icon={armed === null || armed === 'entrance' ? 'dig' : armed}
      title={armed ? t(`directives.digMarks.tool.${armed}`) : t('layout.prompt.refused')}
      text={armed ? armedText(armed) : undefined}
      warning={
        rejection && {
          text: t('directives.rejected', { reason: t(`rejection.${rejection}`) }),
          testId: 'dig-rejection',
        }
      }
      onCancel={armed ? () => controller.arm(null) : undefined}
    />
  );
}

/** What the armed tool marks, and where to click. */
function armedText(armed: DigTool): string {
  const hint = armed === 'entrance' ? 'entranceHint' : 'toolHint';
  return `${t(`directives.digMarks.about.${armed}`)} ${t(`directives.digMarks.${hint}`)}`;
}

/** What a mark will be: its name's key under `directives.digMarks.place`. */
export function digMarkPlace(mark: Pick<DigMarkRow, 'upgrade' | 'purpose' | 'entrance'>) {
  return mark.entrance ? 'entrance' : (mark.upgrade ?? mark.purpose ?? 'plain');
}

function DigList({ model, controller }: { model: DigViewModel; controller: DigController }) {
  if (model.marks.length === 0) {
    return <p className={styles.hint}>{t('directives.digMarks.noMarks')}</p>;
  }
  return (
    <>
      <ol className={styles.marks} data-testid="dig-marks">
        {model.marks.map((mark) => (
          <li key={mark.id} className={styles.mark} data-kind="dig">
            <span>
              {t(mark.order === 1 ? 'directives.digMarks.now' : 'directives.digMarks.waiting', {
                place: t(`directives.digMarks.place.${digMarkPlace(mark)}`),
                percent: formatInteger(mark.percentDug),
              })}
            </span>
            {mark.upgrade === null && (
              <button
                type="button"
                className={styles.link}
                title={t('directives.clearHint')}
                onClick={() => controller.clear(mark.id)}
              >
                {t('directives.clear')}
              </button>
            )}
          </li>
        ))}
      </ol>
      {model.pellets > 0 && (
        <p className={styles.hint} data-testid="dig-mound">
          {t('directives.digMarks.mound', {
            pellets: formatInteger(model.pellets),
            volume: formatInteger(model.moundMm3),
          })}
        </p>
      )}
    </>
  );
}
