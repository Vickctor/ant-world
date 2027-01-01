import type { GuideController } from '@application/guide/GuideController';
import type { GuideTask, GuideViewModel } from '@application/presenters/GuidePresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { type ReactNode, useEffect } from 'react';
import type { AppUi } from '../../appUi';
import { useViewModel } from '../../hooks/useViewModel';
import { formatInteger } from '../../i18n/format';
import { t } from '../../i18n/t';
import styles from './GuideNote.module.css';

export interface GuideProps {
  readonly presenter: ViewModelSource<GuideViewModel>;
  readonly controller: GuideController;
}

/** The pages whose opening a note may ask for, as the screen's own state tells them. */
function opened(ui: AppUi): GuideTask[] {
  const tasks: GuideTask[] = [];
  if (ui.book.open) tasks.push('openJournal');
  if (ui.page === 'queen') tasks.push('openQueen');
  if (ui.page === 'upgrades') tasks.push('openUpgrades');
  if (ui.gauge !== null) tasks.push('openMeter');
  if (ui.details) tasks.push('openWork');
  return tasks;
}

/**
 * The guided introduction (M11-01, ADR-0184): a note of the journal top left, in the place of the
 * missions, which wait as `children` until the guide is over. What a note asks for shines on the
 * screen (`data-guide` on the document), and the note tells when it is done; it never holds the
 * player up. It is told of the pages opened even while it is not `shown`.
 */
export function GuideNote(
  props: GuideProps & { readonly ui: AppUi; readonly shown: boolean; readonly children: ReactNode },
) {
  const { controller, ui, shown } = props;
  const model = useViewModel(props.presenter);
  const { note, task, done } = model;
  useEffect(() => {
    for (const one of opened(ui)) controller.did(one);
  });
  useGuideMark(note !== null && !done ? task : null);
  if (!shown) return null;
  return note === null ? props.children : <Note model={model} controller={controller} />;
}

/** Marks the document with the open task, which the stylesheet reads to light up its button. */
function useGuideMark(task: GuideTask | null): void {
  useEffect(() => {
    if (!task) return;
    const root = document.documentElement;
    root.dataset.guide = task;
    return () => {
      delete root.dataset.guide;
    };
  }, [task]);
}

function Note(props: { readonly model: GuideViewModel; readonly controller: GuideController }) {
  const { model, controller } = props;
  const { note, number, count, task, done, simple } = model;
  if (!note) return null;
  const last = number === count;
  const nextText = last ? 'guide.finish' : task && !done ? 'guide.skip' : 'guide.next';
  return (
    <section
      className={styles.note}
      aria-label={t('guide.label')}
      data-testid="guide"
      data-note={note}
      data-done={done}
    >
      <button
        type="button"
        className={styles.close}
        aria-label={t('guide.leave')}
        title={`${t('guide.leave')}. ${t('guide.leaveHint')}`}
        onClick={() => controller.leave()}
        data-testid="guide-leave"
      >
        ×
      </button>
      <p className={styles.number}>
        {t('guide.label')}{' '}
        {t('guide.number', { number: formatInteger(number), count: formatInteger(count) })}
      </p>
      <div aria-live="polite">
        <h2 className={styles.title}>{t(`guide.note.${note}.title`)}</h2>
        <p className={styles.text}>{t(`guide.note.${note}.${simple ? 'simple' : 'full'}`)}</p>
      </div>
      <div className={styles.actions}>
        {number > 1 && (
          <button
            type="button"
            className={styles.back}
            onClick={() => controller.back()}
            data-testid="guide-back"
          >
            {t('guide.back')}
          </button>
        )}
        {done && (
          <span className={styles.done} role="status" data-testid="guide-done">
            ✓ {t('guide.done')}
          </span>
        )}
        <button
          type="button"
          className={task && !done ? styles.skip : styles.next}
          onClick={() => controller.next()}
          data-testid="guide-next"
        >
          {t(nextText)}
        </button>
      </div>
    </section>
  );
}
