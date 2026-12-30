import type { CloudController } from '@application/controllers/CloudController';
import { type FormEvent, useId, useState } from 'react';
import { useViewModel } from '../../hooks/useViewModel';
import { t } from '../../i18n/t';
import styles from './CloudSection.module.css';

/** The invite or the other device's link, and what goes to the cloud with it (ADR-0168). */
export function SignInForm({ cloud, hint }: { cloud: CloudController; hint: string }) {
  const { busy, problem, offered } = useViewModel(cloud);
  const [code, setCode] = useState(offered);
  const id = useId();
  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    void cloud.signIn(code);
  };
  return (
    <form onSubmit={onSubmit}>
      <label htmlFor={id}>{t('cloud.codeLabel')}</label>
      <input
        id={id}
        className={styles.code}
        value={code}
        placeholder={t('cloud.codePlaceholder')}
        autoComplete="off"
        spellCheck={false}
        onChange={(event) => setCode(event.target.value)}
        data-testid="cloud-code"
      />
      <button
        type="submit"
        className={styles.button}
        disabled={busy || code.trim() === ''}
        data-testid="cloud-sign-in"
      >
        {t(busy ? 'cloud.signingIn' : 'cloud.signIn')}
      </button>
      {problem && (
        <p className={styles.problem} role="alert" data-testid="cloud-problem">
          {t(`cloud.problem.${problem}`)}
        </p>
      )}
      <p className={styles.hint}>{hint}</p>
      <PrivacyNote />
    </form>
  );
}

export function PrivacyNote() {
  return (
    <details className={styles.privacy}>
      <summary>{t('cloud.privacyTitle')}</summary>
      <p>{t('cloud.privacy')}</p>
    </details>
  );
}
