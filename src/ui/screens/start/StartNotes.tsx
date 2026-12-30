import { t } from '../../i18n/t';
import styles from './StartNotes.module.css';

/** What the start page has to tell about the colony it shows (ADR-0168). */
export type StartNoteId =
  | 'elsewhere'
  | 'cloud'
  | 'cloud-kept'
  | 'offline'
  | 'signed-out'
  | 'unreadable'
  | 'over'
  | 'update'
  | 'keep-failed'
  | 'go-on-failed';

export function StartNotes({ notes }: { readonly notes: readonly StartNoteId[] }) {
  return notes.map((note) => (
    <p key={note} className={styles.note} role="status" data-testid={`start-note-${note}`}>
      {t(`startPage.note.${note}`)}
    </p>
  ));
}
