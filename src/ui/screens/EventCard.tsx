import { t } from '../i18n/t';
import styles from './DecisionNoteCard.module.css';

export interface EventCardProps<Answer extends string> {
  /** What the card is, for a screen reader. */
  readonly label: string;
  /** What happens, a paragraph each; the first is read out at once. */
  readonly lines: readonly string[];
  readonly answers: readonly {
    readonly id: Answer;
    readonly text: string;
    readonly hint: string;
  }[];
  /** What „Várjunk” leaves undone. */
  readonly waitHint: string;
  readonly testId: string;
  readonly minutes?: number;
  readonly onAnswer: (answer: Answer) => void;
  /** Puts the card away; null: it stays while the event lasts. */
  readonly onWait: (() => void) | null;
}

/** A great event's decision (M5-03): each button acts at once, the last one puts it away. */
export function EventCard<Answer extends string>(props: EventCardProps<Answer>) {
  const { lines, testId } = props;
  return (
    <fieldset
      className={`${styles.note} ${styles.lasting}`}
      aria-label={props.label}
      data-testid={`${testId}-card`}
      data-minutes={props.minutes}
    >
      {lines.map((line, k) => (
        <p key={line} className={styles.question} role={k === 0 ? 'alert' : undefined}>
          {line}
        </p>
      ))}
      <div className={styles.options}>
        {props.answers.map(({ id, text, hint }) => (
          <button
            key={id}
            type="button"
            className={styles.option}
            title={hint}
            onClick={() => props.onAnswer(id)}
            data-testid={`${testId}-${id}`}
          >
            {text}
          </button>
        ))}
        {props.onWait && (
          <button
            type="button"
            className={styles.keep}
            title={props.waitHint}
            onClick={props.onWait}
            data-testid={`${testId}-wait`}
          >
            {t('storm.wait')}
          </button>
        )}
      </div>
    </fieldset>
  );
}
