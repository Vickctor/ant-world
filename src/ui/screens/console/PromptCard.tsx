import type { ReactNode } from 'react';
import { t } from '../../i18n/t';
import type { CommandIcon } from './commandIcons';
import { IconWell } from './IconWell';
import styles from './PromptCard.module.css';

export interface PromptCardProps {
  readonly icon: CommandIcon;
  readonly title: string;
  /** What to do now: a click in the forest or on the slice. */
  readonly text?: string;
  /** Why it cannot be done, in red. */
  readonly warning?: { readonly text: string; readonly testId?: string } | null;
  readonly testId?: string;
  readonly data?: Readonly<Record<`data-${string}`, string | number | boolean>>;
  /** The controls: before the text, so a low window scrolls the text away and not them. */
  readonly children?: ReactNode;
  /** The main button, before „Mégse”. */
  readonly action?: ReactNode;
  /** „Mégse”; omitted where there is nothing to put away. */
  readonly onCancel?: () => void;
  readonly cancelTestId?: string;
}

/**
 * What a tool asks for in the console's selection panel (ADR-0105, M5-02j): its icon in the well
 * where a card has its portrait, its name, what to do, and „Mégse” with its key.
 */
export function PromptCard(props: PromptCardProps) {
  const { icon, title, text, warning, onCancel } = props;
  return (
    <section
      className={styles.prompt}
      aria-label={title}
      data-testid={props.testId}
      {...props.data}
    >
      <IconWell icon={icon} lively={onCancel !== undefined} />
      <div className={styles.body}>
        <h2 className={styles.title}>{title}</h2>
        {warning && (
          <p className={styles.warning} role="status" data-testid={warning.testId}>
            {warning.text}
          </p>
        )}
        {props.children}
        {text && (
          <p className={styles.text} role="status">
            {text}
          </p>
        )}
        {(props.action || onCancel) && (
          <div className={styles.actions}>
            {props.action}
            {onCancel && (
              <button
                type="button"
                className={styles.cancel}
                data-testid={props.cancelTestId}
                onClick={onCancel}
              >
                {t('layout.prompt.cancel')}
                <kbd className={styles.key}>{t('layout.prompt.cancelKey')}</kbd>
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
