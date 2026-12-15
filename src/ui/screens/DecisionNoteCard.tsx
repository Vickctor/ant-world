import type { DecisionNoteViewModel } from '@application/presenters/DecisionNotePresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import type { NoteOption } from '@domain/notes/NoteOption';
import { useViewModel } from '../hooks/useViewModel';
import { t } from '../i18n/t';
import styles from './DecisionNoteCard.module.css';

/** How quickly a note comes in. */
const APPEAR_MS = 300;

export interface DecisionNoteCardProps {
  readonly notes: ViewModelSource<DecisionNoteViewModel>;
  readonly onChoose: (option: NoteOption) => void;
  readonly onDismiss: () => void;
}

/**
 * A decision note (M2-06b, ADR-0039): a quiet card among the news under the colony's card,
 * with two or three answers and „Maradjon így”. The game runs on; unanswered, the card fades
 * in two minutes, and nothing changes.
 */
export function DecisionNoteCard({ notes, onChoose, onDismiss }: DecisionNoteCardProps) {
  const { note, showMs } = useViewModel(notes);
  if (!note) return null;
  return (
    <fieldset
      key={note.key}
      className={styles.note}
      style={{ animationDuration: `${APPEAR_MS}ms, ${showMs}ms` }}
      aria-label={t('notes.label')}
      data-testid="decision-note"
      data-occasion={note.occasion}
    >
      <p className={styles.question}>{t(`notes.occasion.${note.occasion}`)}</p>
      <div className={styles.options}>
        {note.options.map((option) => (
          <button
            key={option}
            type="button"
            className={styles.option}
            title={t(`notes.optionHint.${option}`)}
            onClick={() => onChoose(option)}
            data-testid={`decision-note-${option}`}
          >
            {t(`notes.option.${option}`)}
          </button>
        ))}
        <button
          type="button"
          className={styles.keep}
          title={t('notes.keepHint')}
          onClick={onDismiss}
          data-testid="decision-note-keep"
        >
          {t('notes.keep')}
        </button>
      </div>
    </fieldset>
  );
}
