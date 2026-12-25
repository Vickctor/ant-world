import type { FeedbackFacts } from '@application/feedback';
import { useId, useState } from 'react';
import { feedbackLines, feedbackReport } from '../feedbackReport';
import { t } from '../i18n/t';
import styles from './SettingsMenu.module.css';

type Copied = 'no' | 'yes' | 'refused';

/**
 * A problem told in the player's words, with what helps to find it (ADR-0156). It only goes to
 * the clipboard: what is in it can be read first, and the player sends it.
 */
export function FeedbackRow({ facts }: { facts: () => FeedbackFacts }) {
  const id = useId();
  const [words, setWords] = useState('');
  // As it was when the page opened: the frames before it are the ones the player tells about.
  const [known] = useState(facts);
  const [copied, setCopied] = useState<Copied>('no');
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(feedbackReport(words, known));
      setCopied('yes');
    } catch {
      setCopied('refused');
    }
  };
  return (
    <div className={styles.row} data-testid="settings-feedback">
      <h3 className={styles.heading}>{t('feedback.title')}</h3>
      <label htmlFor={id}>{t('feedback.ask')}</label>
      <textarea
        id={id}
        className={styles.words}
        rows={3}
        value={words}
        onChange={(event) => {
          setWords(event.currentTarget.value);
          setCopied('no');
        }}
        // The game's keys must not fire while the player writes.
        onKeyDown={(event) => event.stopPropagation()}
        data-testid="feedback-words"
      />
      <button
        type="button"
        className={styles.tier}
        onClick={() => void copy()}
        data-testid="feedback-copy"
      >
        {t('feedback.copy')}
      </button>
      <p className={styles.hint} role="status" data-testid="feedback-state" data-copied={copied}>
        {copied === 'no' && t('feedback.hint')}
        {copied === 'yes' && t('feedback.copied')}
        {copied === 'refused' && t('feedback.refused')}
      </p>
      <details open={copied === 'refused' || undefined}>
        <summary>{t('feedback.details')}</summary>
        <pre className={styles.report} data-testid="feedback-report">
          {copied === 'refused' ? feedbackReport(words, known) : feedbackLines(known).join('\n')}
        </pre>
      </details>
    </div>
  );
}
